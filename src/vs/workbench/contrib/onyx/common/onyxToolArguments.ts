/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Checks a tool call's arguments against the schema the tool was advertised
 * with, before the tool is invoked (B12, R-28, I-06). A call that does not
 * match is answered with what is wrong and never reaches the tool.
 *
 * The subset of JSON Schema that tool schemas use: `type` (one or several),
 * `enum`, `required`, `properties`, `additionalProperties: false`, `items`,
 * `maxItems`, `pattern`, `minLength`/`maxLength`, `minimum`/`maximum`, and
 * `oneOf`/`anyOf`. An unknown `type` is rejected rather than left to the
 * tool. Nothing is coerced: `"30"` is not a number. Array items past
 * {@link MAX_ITEMS_CHECKED} are not silently accepted: the result says they
 * were not checked.
 */

const MAX_PROBLEMS = 5;
const MAX_ITEMS_CHECKED = 100;

const KNOWN_TYPES = new Set(['object', 'array', 'string', 'boolean', 'number', 'integer', 'null']);

/** JSON Schema keywords this checker recognises on a schema node. */
const SCHEMA_KEYWORDS = [
	'additionalProperties',
	'anyOf',
	'description',
	'enum',
	'items',
	'maxItems',
	'maxLength',
	'maximum',
	'minItems',
	'minLength',
	'minimum',
	'oneOf',
	'pattern',
	'properties',
	'required',
	'type',
] as const;

type Schema = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function typeOf(value: unknown): string {
	if (value === null) {
		return 'null';
	}
	if (Array.isArray(value)) {
		return 'array';
	}
	return typeof value === 'number' && !Number.isFinite(value) ? 'not a finite number' : typeof value;
}

function matchesType(value: unknown, type: string): boolean {
	switch (type) {
		case 'object': return isRecord(value);
		case 'array': return Array.isArray(value);
		case 'string': return typeof value === 'string';
		case 'boolean': return typeof value === 'boolean';
		case 'number': return typeof value === 'number' && Number.isFinite(value);
		case 'integer': return typeof value === 'number' && Number.isInteger(value);
		case 'null': return value === null;
		default: return false;
	}
}

function declaredTypes(schema: Schema): string[] {
	if (typeof schema.type === 'string') {
		return [schema.type];
	}
	if (Array.isArray(schema.type)) {
		return schema.type.filter((type): type is string => typeof type === 'string');
	}
	return isRecord(schema.properties) ? ['object'] : [];
}

function subschemaMatches(schema: unknown, value: unknown): boolean {
	const inner: string[] = [];
	check(schema, value, 'arguments', inner);
	return inner.length === 0;
}

function check(schema: unknown, value: unknown, path: string, problems: string[]): void {
	if (!isRecord(schema) || problems.length >= MAX_PROBLEMS) {
		return;
	}
	const declared: Schema = schema;
	const types = declaredTypes(declared);
	const unknownTypes = types.filter(type => !KNOWN_TYPES.has(type));
	if (unknownTypes.length > 0) {
		problems.push(`${path} has unknown schema type ${unknownTypes.map(type => JSON.stringify(type)).join(', ')}`);
		return;
	}
	if (types.length > 0 && !types.some(type => matchesType(value, type))) {
		problems.push(`${path} must be ${types.join(' or ')}, got ${typeOf(value)}`);
		return;
	}
	if (Array.isArray(declared.enum) && !declared.enum.some(allowed => allowed === value || JSON.stringify(allowed) === JSON.stringify(value))) {
		problems.push(`${path} must be one of ${declared.enum.map(allowed => JSON.stringify(allowed)).join(', ')}`);
		return;
	}
	if (typeof value === 'string') {
		if (typeof declared.minLength === 'number' && value.length < declared.minLength) {
			problems.push(`${path} must be at least ${declared.minLength} characters`);
		}
		if (typeof declared.maxLength === 'number' && value.length > declared.maxLength) {
			problems.push(`${path} must be at most ${declared.maxLength} characters`);
		}
		if (typeof declared.pattern === 'string') {
			try {
				if (!new RegExp(declared.pattern).test(value)) {
					problems.push(`${path} must match /${declared.pattern}/`);
				}
			} catch {
				problems.push(`${path} has an invalid pattern`);
			}
		}
	}
	if (typeof value === 'number' && Number.isFinite(value)) {
		if (typeof declared.minimum === 'number' && value < declared.minimum) {
			problems.push(`${path} must be ≥ ${declared.minimum}`);
		}
		if (typeof declared.maximum === 'number' && value > declared.maximum) {
			problems.push(`${path} must be ≤ ${declared.maximum}`);
		}
	}
	if (Array.isArray(declared.oneOf) && declared.oneOf.length > 0) {
		const matches = declared.oneOf.filter(entry => subschemaMatches(entry, value)).length;
		if (matches !== 1) {
			problems.push(`${path} must match exactly one of ${declared.oneOf.length} schemas`);
		}
	}
	if (Array.isArray(declared.anyOf) && declared.anyOf.length > 0) {
		if (!declared.anyOf.some(entry => subschemaMatches(entry, value))) {
			problems.push(`${path} must match at least one of ${declared.anyOf.length} schemas`);
		}
	}
	if (isRecord(value)) {
		const properties = isRecord(declared.properties) ? declared.properties : {};
		for (const key of Array.isArray(declared.required) ? declared.required : []) {
			if (typeof key === 'string' && value[key] === undefined) {
				problems.push(`${path}.${key} is required`);
			}
		}
		for (const [key, entry] of Object.entries(value)) {
			if (entry === undefined) {
				continue;
			}
			if (properties[key] !== undefined) {
				check(properties[key], entry, `${path}.${key}`, problems);
			} else if (declared.additionalProperties === false) {
				problems.push(`${path}.${key} is not an argument of this tool`);
			}
		}
	} else if (Array.isArray(value) && (declared.items !== undefined || typeof declared.maxItems === 'number' || typeof declared.minItems === 'number')) {
		if (typeof declared.minItems === 'number' && value.length < declared.minItems) {
			problems.push(`${path} must have at least ${declared.minItems} items`);
		}
		if (typeof declared.maxItems === 'number' && value.length > declared.maxItems) {
			problems.push(`${path} must have at most ${declared.maxItems} items`);
		}
		if (declared.items !== undefined) {
			const checked = Math.min(value.length, MAX_ITEMS_CHECKED);
			for (let index = 0; index < checked; index++) {
				check(declared.items, value[index], `${path}[${index}]`, problems);
			}
			if (value.length > MAX_ITEMS_CHECKED) {
				problems.push(`${path} has ${value.length} items; only the first ${MAX_ITEMS_CHECKED} were checked`);
			}
		}
	}
}

/** JSON Schema keywords present on this schema and its nested schemas, sorted. */
export function toolSchemaKeywords(schema: unknown): string[] {
	const found = new Set<string>();
	const visit = (node: unknown): void => {
		if (!isRecord(node)) {
			return;
		}
		for (const key of Object.keys(node)) {
			if ((SCHEMA_KEYWORDS as readonly string[]).includes(key)) {
				found.add(key);
			}
		}
		if (isRecord(node.properties)) {
			for (const entry of Object.values(node.properties)) {
				visit(entry);
			}
		}
		visit(node.items);
		if (Array.isArray(node.oneOf)) {
			node.oneOf.forEach(visit);
		}
		if (Array.isArray(node.anyOf)) {
			node.anyOf.forEach(visit);
		}
	};
	visit(schema);
	return [...found].sort();
}

/** What is wrong with `value` as arguments for a tool with this input schema; empty when nothing is. */
export function validateToolArguments(schema: unknown, value: unknown): string[] {
	const problems: string[] = [];
	check(schema, value, 'arguments', problems);
	return problems.slice(0, MAX_PROBLEMS);
}
