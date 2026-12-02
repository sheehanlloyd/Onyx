/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The mutation operators of the operator-based mutation run. Each operator finds places in one
 * TypeScript source file and proposes a single text replacement there; a mutant is that file with
 * exactly one replacement applied. Nothing here runs a test or writes a file.
 *
 * Operators (the `operator` field of a mutant):
 *   boundary         `<` ↔ `<=`, `>` ↔ `>=`
 *   negation         `<` → `>=`, `<=` → `>`, `>` → `<=`, `>=` → `<`, `===` ↔ `!==`, `==` ↔ `!=`
 *   remove-not       `!x` → `x`
 *   boolean          `true` ↔ `false`
 *   logical          `&&` ↔ `||`
 *   nullish          `a ?? b` → `a`
 *   return           `return e` → a value of the same kind: `!(e)` for a boolean, `''` for a string, `[]` for
 *                    an array, `undefined` otherwise (which does not compile where undefined is not allowed)
 *   remove-statement an expression statement (a call, an assignment, an increment) or a `throw` statement is
 *                    removed
 *   numeric          a numeric literal `n` → `n + 1`, and → `n - 1` when n is at least 1
 *   string           a non-empty string literal, or a template literal without substitutions, → empty
 *   regex            a regular expression literal → `/(?:)/` with the same flags, which matches everywhere
 *   optional-chain   `a?.b`, `a?.[b]`, `a?.()` → without the `?.`
 *   default          a parameter's default value is removed
 *
 * Not mutated, by design: anything inside a type (annotations, literal types, `as` targets, interfaces, type
 * aliases); import and export specifiers; enum member values; property names; the arguments of `localize`,
 * `localize2` and `createDecorator` (message keys, default messages and service identifiers); and the
 * arguments of log calls (`.trace`, `.debug`, `.info`, `.warn`, `.error` on a receiver whose name ends in
 * `log`, `logService` or `logger`). Each of these produces mutants a unit test cannot observe or that do not
 * change behaviour, and would only add equivalent survivors.
 */

import ts from 'typescript';

export type Operator = 'boundary' | 'negation' | 'remove-not' | 'boolean' | 'logical' | 'nullish' | 'return' | 'remove-statement' | 'numeric' | 'string' | 'regex' | 'optional-chain' | 'default';

export const OPERATORS: readonly Operator[] = ['boundary', 'negation', 'remove-not', 'boolean', 'logical', 'nullish', 'return', 'remove-statement', 'numeric', 'string', 'regex', 'optional-chain', 'default'];

export interface IMutant {
	/** Stable within a revision of the file: the operator, the start offset and the replacement's index there. */
	readonly id: string;
	readonly operator: Operator;
	/** 1-based. */
	readonly line: number;
	readonly column: number;
	readonly start: number;
	readonly end: number;
	readonly original: string;
	readonly replacement: string;
}

/** The kind of value an expression has, for the return operator. Without a checker every return is `undefined`. */
export type ValueKind = 'boolean' | 'string' | 'array' | 'other';

export interface IOperatorOptions {
	/** The kind of a returned expression. */
	readonly kindOf?: (expression: ts.Expression) => ValueKind;
}

const BOUNDARY = new Map<ts.SyntaxKind, string>([
	[ts.SyntaxKind.LessThanToken, '<='],
	[ts.SyntaxKind.LessThanEqualsToken, '<'],
	[ts.SyntaxKind.GreaterThanToken, '>='],
	[ts.SyntaxKind.GreaterThanEqualsToken, '>'],
]);

const NEGATION = new Map<ts.SyntaxKind, string>([
	[ts.SyntaxKind.LessThanToken, '>='],
	[ts.SyntaxKind.LessThanEqualsToken, '>'],
	[ts.SyntaxKind.GreaterThanToken, '<='],
	[ts.SyntaxKind.GreaterThanEqualsToken, '<'],
	[ts.SyntaxKind.EqualsEqualsEqualsToken, '!=='],
	[ts.SyntaxKind.ExclamationEqualsEqualsToken, '==='],
	[ts.SyntaxKind.EqualsEqualsToken, '!='],
	[ts.SyntaxKind.ExclamationEqualsToken, '=='],
]);

const QUIET_CALLS = /^(?:localize2?|nls\.localize2?|createDecorator)$/;
const LOG_CALL = /(?:^|\.)(?:_?log|_?logService|_?logger)\.(?:trace|debug|info|warn|error)$/i;

function isInsideType(node: ts.Node): boolean {
	for (let current: ts.Node | undefined = node.parent; current; current = current.parent) {
		if (ts.isTypeNode(current) || ts.isInterfaceDeclaration(current) || ts.isTypeAliasDeclaration(current)) {
			return true;
		}
		if (ts.isExpressionWithTypeArguments(current) && current.parent && ts.isHeritageClause(current.parent)) {
			return true;
		}
	}
	return false;
}

function isQuiet(node: ts.Node, source: ts.SourceFile): boolean {
	for (let current: ts.Node | undefined = node.parent; current; current = current.parent) {
		if (ts.isImportDeclaration(current) || ts.isExportDeclaration(current) || ts.isEnumMember(current) || ts.isDecorator(current) || ts.isExternalModuleReference(current)) {
			return true;
		}
		if (ts.isCallExpression(current)) {
			const callee = current.expression.getText(source);
			if (QUIET_CALLS.test(callee) || LOG_CALL.test(callee)) {
				return true;
			}
		}
		if (ts.isImportTypeNode(current) || ts.isLiteralTypeNode(current)) {
			return true;
		}
		// `import('x')` and `require('x')`
		if (ts.isCallExpression(current) && (current.expression.kind === ts.SyntaxKind.ImportKeyword)) {
			return true;
		}
	}
	return false;
}

/** A string literal that names a property, a module or a directive rather than being a value. */
function isNameLike(node: ts.StringLiteral | ts.NoSubstitutionTemplateLiteral): boolean {
	const parent = node.parent;
	if (!parent) {
		return true;
	}
	if ((ts.isPropertyAssignment(parent) || ts.isPropertyDeclaration(parent) || ts.isMethodDeclaration(parent) || ts.isPropertySignature(parent) || ts.isGetAccessor(parent) || ts.isSetAccessor(parent) || ts.isEnumMember(parent)) && parent.name === node) {
		return true;
	}
	if (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) {
		return false;
	}
	if (ts.isExpressionStatement(parent)) {
		return true; // 'use strict' and other directives
	}
	if (ts.isModuleDeclaration(parent)) {
		return true;
	}
	return false;
}

/**
 * Every mutant of a source file, in source order. `kindOf` decides the replacement of the return operator;
 * without it, every replacement is `undefined`.
 */
export function mutantsOf(source: ts.SourceFile, options: IOperatorOptions = {}): IMutant[] {
	const mutants: IMutant[] = [];
	const text = source.text;
	const at = new Map<string, number>();
	const push = (operator: Operator, start: number, end: number, replacement: string) => {
		const original = text.slice(start, end);
		if (original === replacement) {
			return;
		}
		const key = `${operator}@${start}`;
		const index = at.get(key) ?? 0;
		at.set(key, index + 1);
		const position = source.getLineAndCharacterOfPosition(start);
		mutants.push({ id: `${operator}:${position.line + 1}:${position.character + 1}:${index}`, operator, line: position.line + 1, column: position.character + 1, start, end, original, replacement });
	};

	const visit = (node: ts.Node): void => {
		if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isEnumDeclaration(node) || (ts.isModuleDeclaration(node) && (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Ambient))) {
			return;
		}
		if (ts.isDecorator(node)) {
			return;
		}

		if (ts.isBinaryExpression(node)) {
			const kind = node.operatorToken.kind;
			const tokenStart = node.operatorToken.getStart(source);
			const tokenEnd = node.operatorToken.getEnd();
			const boundary = BOUNDARY.get(kind);
			if (boundary) {
				push('boundary', tokenStart, tokenEnd, boundary);
			}
			const negation = NEGATION.get(kind);
			if (negation) {
				push('negation', tokenStart, tokenEnd, negation);
			}
			if (kind === ts.SyntaxKind.AmpersandAmpersandToken) {
				push('logical', tokenStart, tokenEnd, '||');
			} else if (kind === ts.SyntaxKind.BarBarToken) {
				push('logical', tokenStart, tokenEnd, '&&');
			} else if (kind === ts.SyntaxKind.QuestionQuestionToken) {
				push('nullish', node.getStart(source), node.getEnd(), node.left.getText(source));
			}
		}

		if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
			push('remove-not', node.getStart(source), node.getEnd(), node.operand.getText(source));
		}

		if (node.kind === ts.SyntaxKind.TrueKeyword && !isInsideType(node)) {
			push('boolean', node.getStart(source), node.getEnd(), 'false');
		} else if (node.kind === ts.SyntaxKind.FalseKeyword && !isInsideType(node)) {
			push('boolean', node.getStart(source), node.getEnd(), 'true');
		}

		if (ts.isReturnStatement(node) && node.expression) {
			const kind = options.kindOf?.(node.expression) ?? 'other';
			const expression = node.expression.getText(source);
			const replacement = kind === 'boolean' ? `!(${expression})` : kind === 'string' ? '\'\'' : kind === 'array' ? '[]' : 'undefined';
			push('return', node.expression.getStart(source), node.expression.getEnd(), replacement);
		}

		if (ts.isExpressionStatement(node) && !(ts.isStringLiteral(node.expression))) {
			const expression = ts.isAwaitExpression(node.expression) ? node.expression.expression : node.expression;
			const isSuper = ts.isCallExpression(expression) && expression.expression.kind === ts.SyntaxKind.SuperKeyword;
			if (!isSuper && !isQuiet(expression, source) && !(ts.isCallExpression(expression) && LOG_CALL.test(expression.expression.getText(source)))) {
				push('remove-statement', node.getStart(source), node.getEnd(), ';');
			}
		}
		if (ts.isThrowStatement(node)) {
			push('remove-statement', node.getStart(source), node.getEnd(), ';');
		}

		if (ts.isNumericLiteral(node) && !isInsideType(node) && !isQuiet(node, source) && !(node.parent && (ts.isPropertyAssignment(node.parent) || ts.isPropertyDeclaration(node.parent)) && node.parent.name === node)) {
			const value = Number(node.text);
			if (Number.isFinite(value)) {
				const negative = node.parent && ts.isPrefixUnaryExpression(node.parent) && node.parent.operator === ts.SyntaxKind.MinusToken;
				const plus = negative ? value - 1 : value + 1;
				const minus = negative ? value + 1 : value - 1;
				push('numeric', node.getStart(source), node.getEnd(), String(plus));
				if (value >= 1 && minus >= 0) {
					push('numeric', node.getStart(source), node.getEnd(), String(minus));
				}
			}
		}

		if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && node.text.length > 0 && !isInsideType(node) && !isQuiet(node, source) && !isNameLike(node)) {
			push('string', node.getStart(source), node.getEnd(), ts.isStringLiteral(node) ? '\'\'' : '``');
		}

		if (ts.isRegularExpressionLiteral(node) && !isQuiet(node, source)) {
			const flags = /\/(?<flags>[a-z]*)$/.exec(node.text)?.groups?.flags ?? '';
			push('regex', node.getStart(source), node.getEnd(), `/(?:)/${flags}`);
		}

		if ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node) || ts.isCallExpression(node)) && node.questionDotToken) {
			const token = node.questionDotToken;
			// `a?.b` → `a.b`; `a?.[b]` and `a?.()` → `a[b]` and `a()`.
			push('optional-chain', token.getStart(source), token.getEnd(), ts.isPropertyAccessExpression(node) ? '.' : '');
		}

		if (ts.isParameter(node) && node.initializer && !isInsideType(node) && ts.isIdentifier(node.name)) {
			// `x: T = d` → `x?: T`: the default is gone and the parameter stays optional, so the callers still compile.
			push('default', node.name.getEnd(), node.initializer.getEnd(), `?${node.type ? `: ${node.type.getText(source)}` : ''}`);
		}

		ts.forEachChild(node, visit);
	};
	visit(source);
	return mutants;
}

/** The file with one mutant applied. */
export function apply(text: string, mutant: IMutant): string {
	return text.slice(0, mutant.start) + mutant.replacement + text.slice(mutant.end);
}

/** A small, deterministic generator (mulberry32), so a sample is the same for the same seed. */
export function random(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6D2B79F5) >>> 0;
		let value = state;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

/** `count` of `items` chosen by a seeded shuffle, returned in their original order. */
export function sample<T>(items: readonly T[], count: number, seed: number): T[] {
	if (count >= items.length) {
		return [...items];
	}
	const next = random(seed);
	const indices = items.map((_, index) => index);
	for (let index = indices.length - 1; index > 0; index--) {
		const other = Math.floor(next() * (index + 1));
		[indices[index], indices[other]] = [indices[other], indices[index]];
	}
	return indices.slice(0, count).sort((first, second) => first - second).map(index => items[index]);
}
