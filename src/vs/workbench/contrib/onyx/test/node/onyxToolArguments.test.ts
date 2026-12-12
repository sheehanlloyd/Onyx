/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { ONYX_OWN_TOOL_INPUT_SCHEMAS } from '../../common/onyxToolInputSchemas.js';
import { toolSchemaKeywords, validateToolArguments } from '../../common/onyxToolArguments.js';

/**
 * The argument checker against the input schemas Onyx's own tools advertise.
 * A call each of those tools accepts today must still pass; a string is not
 * a number.
 */
suite('OnyxToolArguments', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('unknown schema types, pattern, length, numeric bounds, oneOf/anyOf and every array item are enforced without coercing strings', () => {
		assert.deepStrictEqual({
			unknownType: validateToolArguments({ type: 'date' }, 'tomorrow'),
			pattern: [validateToolArguments({ type: 'string', pattern: '^[a-z]+$' }, 'ok'), validateToolArguments({ type: 'string', pattern: '^[a-z]+$' }, 'No')],
			length: [validateToolArguments({ type: 'string', minLength: 2, maxLength: 4 }, 'hey'), validateToolArguments({ type: 'string', minLength: 2, maxLength: 4 }, 'x')],
			bounds: [validateToolArguments({ type: 'number', minimum: 1, maximum: 3 }, 2), validateToolArguments({ type: 'number', minimum: 1, maximum: 3 }, 9), validateToolArguments({ type: 'number' }, '2')],
			oneOf: [validateToolArguments({ oneOf: [{ type: 'string' }, { type: 'number' }] }, 'a'), validateToolArguments({ oneOf: [{ type: 'string' }, { type: 'number' }] }, true)],
			anyOf: [validateToolArguments({ anyOf: [{ type: 'boolean' }, { type: 'null' }] }, false), validateToolArguments({ anyOf: [{ type: 'boolean' }, { type: 'null' }] }, 1)],
			invalidPattern: validateToolArguments({ type: 'string', pattern: '(' }, 'anything'),
			longArray: [validateToolArguments({ type: 'array', items: { type: 'number' } }, Array.from({ length: 150 }, (_, i) => i)), validateToolArguments({ type: 'array', items: { type: 'number' } }, Array.from({ length: 150 }, (_, i) => i === 140 ? 'x' : i))],
		}, {
			unknownType: ['arguments has unknown schema type "date"'],
			pattern: [[], ['arguments must match /^[a-z]+$/']],
			length: [[], ['arguments must be at least 2 characters']],
			bounds: [[], ['arguments must be ≤ 3'], ['arguments must be number, got string']],
			oneOf: [[], ['arguments must match exactly one of 2 schemas']],
			anyOf: [[], ['arguments must match at least one of 2 schemas']],
			invalidPattern: [],
			longArray: [[], ['arguments[140] must be number, got string']],
		});
	});

	test('every Onyx tool input schema\'s keywords are listed, and a call each tool accepts today still passes', () => {
		const accepted: Record<keyof typeof ONYX_OWN_TOOL_INPUT_SCHEMAS, unknown> = {
			debugState: {},
			docs: { query: 'express middleware' },
			editFile: { path: 'src/app.ts', search: 'const x = 1;', replace: 'const x = 2;' },
			findFiles: { pattern: '**/*.ts' },
			grep: { pattern: 'TODO', regex: false },
			listDirectory: { path: '.' },
			playbook: { name: 'review' },
			readFile: { path: 'src/app.ts', startLine: 1, endLine: 20 },
			remember: { note: 'This repository uses tabs.' },
			repoSymbols: { query: 'AgentLoop', expand: true },
			terminal: { command: 'npm test', timeoutSeconds: 30 },
		};
		assert.deepStrictEqual({
			keywords: [...new Set(Object.values(ONYX_OWN_TOOL_INPUT_SCHEMAS).flatMap(schema => toolSchemaKeywords(schema)))].sort(),
			problems: Object.fromEntries((Object.keys(ONYX_OWN_TOOL_INPUT_SCHEMAS) as (keyof typeof ONYX_OWN_TOOL_INPUT_SCHEMAS)[]).map(name => [name, validateToolArguments(ONYX_OWN_TOOL_INPUT_SCHEMAS[name], accepted[name])])),
			stringNotNumber: validateToolArguments(ONYX_OWN_TOOL_INPUT_SCHEMAS.terminal, { command: 'npm test', timeoutSeconds: '30' }),
		}, {
			keywords: ['description', 'items', 'maxItems', 'properties', 'required', 'type'],
			problems: {
				debugState: [],
				docs: [],
				editFile: [],
				findFiles: [],
				grep: [],
				listDirectory: [],
				playbook: [],
				readFile: [],
				remember: [],
				repoSymbols: [],
				terminal: [],
			},
			stringNotNumber: ['arguments.timeoutSeconds must be number, got string'],
		});
	});
});
