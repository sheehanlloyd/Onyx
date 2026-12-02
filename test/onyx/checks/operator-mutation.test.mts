/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The operator-based mutation run (REPORT.md, section 6.12): what each operator makes of a small source, that
 * a sample is the same for the same seed and keeps each file's share, and that the committed record names
 * mutants the operators still make, for every guard module whose source has not changed since the record.
 * The counts and the triage are checked by `make-report.mts --check`.
 *
 *   node --test test/onyx/checks/operator-mutation.test.mts
 */

import { strict as assert } from 'node:assert';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { apply, mutantsOf, sample } from '../mutation/operators.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

const FIXTURE = `import { localize } from './nls.js';
export enum Kind { A = 1 }
export interface IShape { readonly size: 3 }
export function guard(value: number, name: string, limit = 4): boolean {
	if (value < limit && name !== 'x' || !name) {
		throw new Error('refused');
	}
	const label = localize('key', "Shown");
	record(name?.length ?? 0, /ab+/g, true);
	return value >= 0;
}
declare function record(...values: unknown[]): void;
`;

test('operator mutation: each operator, on a small source, makes the mutants it is documented to make and none in types, imports, enums or messages', () => {
	const source = ts.createSourceFile('fixture.ts', FIXTURE, ts.ScriptTarget.Latest, true);
	const mutants = mutantsOf(source, { kindOf: expression => expression.getText(source).includes('>=') ? 'boolean' : 'other' });
	assert.deepStrictEqual(mutants.map(mutant => `${mutant.operator} ${mutant.line}:${mutant.column} ${mutant.original} → ${mutant.replacement}`), [
		'default 4:57  = 4 → ?',
		'numeric 4:60 4 → 5',
		'numeric 4:60 4 → 3',
		'logical 5:36 || → &&',
		'logical 5:20 && → ||',
		'boundary 5:12 < → <=',
		'negation 5:12 < → >=',
		'negation 5:28 !== → ===',
		'string 5:32 \'x\' → \'\'',
		'remove-not 5:39 !name → name',
		'remove-statement 6:3 throw new Error(\'refused\'); → ;',
		'string 6:19 \'refused\' → \'\'',
		'remove-statement 9:2 record(name?.length ?? 0, /ab+/g, true); → ;',
		'nullish 9:9 name?.length ?? 0 → name?.length',
		'optional-chain 9:13 ?. → .',
		'numeric 9:25 0 → 1',
		'regex 9:28 /ab+/g → /(?:)/g',
		'boolean 9:36 true → false',
		'return 10:9 value >= 0 → !(value >= 0)',
		'boundary 10:15 >= → >',
		'negation 10:15 >= → <',
		'numeric 10:18 0 → 1',
	]);
	const negated = mutants.find(mutant => mutant.operator === 'negation' && mutant.original === '!==')!;
	assert.ok(apply(FIXTURE, negated).includes('name === \'x\''));
});

test('operator mutation: a sample is the same for the same seed, keeps its items in source order, and differs for another seed', () => {
	const items = Array.from({ length: 200 }, (_, index) => index);
	const first = sample(items, 50, 1);
	assert.deepStrictEqual({
		same: JSON.stringify(sample(items, 50, 1)) === JSON.stringify(first),
		size: first.length,
		ordered: first.every((item, index) => index === 0 || first[index - 1] < item),
		otherSeedDiffers: JSON.stringify(sample(items, 50, 2)) !== JSON.stringify(first),
		allWhenAskedForMore: sample(items, 500, 1).length,
	}, { same: true, size: 50, ordered: true, otherSeedDiffers: true, allWhenAskedForMore: 200 });
});

interface IRecordFile { readonly file: string; readonly sourceHash: string; readonly survivors: readonly { readonly id: string; readonly original: string; readonly mutated: string }[] }

test('operator mutation: every survivor in the committed record is a mutant the operators still make of its file, where the file is unchanged', () => {
	const record = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs', 'research', 'data', 'operator-mutation.json'), 'utf8')) as { files: IRecordFile[] };
	const problems: string[] = [];
	let checked = 0;
	for (const row of record.files) {
		const text = fs.readFileSync(path.join(repoRoot, row.file), 'utf8');
		if (crypto.createHash('sha256').update(text).digest('hex') !== row.sourceHash) {
			continue; // changed since the run: its record describes the source at the record's revision
		}
		const mutants = mutantsOf(ts.createSourceFile(row.file, text, ts.ScriptTarget.Latest, true));
		for (const survivor of row.survivors) {
			// Without the type checker the return operator's replacement may differ; its place and original may not.
			const found = mutants.find(mutant => mutant.id === survivor.id);
			if (!found || found.original !== survivor.original || (found.operator !== 'return' && found.replacement !== survivor.mutated)) {
				problems.push(`${row.file}#${survivor.id}`);
			}
			checked++;
		}
	}
	assert.deepStrictEqual({ problems, someChecked: checked > 0 }, { problems: [], someChecked: true });
});
