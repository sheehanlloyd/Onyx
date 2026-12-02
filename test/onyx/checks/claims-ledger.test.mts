/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The claims ledger (docs/CLAIMS.md): every strong public sentence it lists
 * must still appear in its file, and every path named as its support must
 * exist. The check does not run the named test or read the named record.
 *
 *   node --test test/onyx/checks/claims-ledger.test.mts
 */

import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

interface IClaim {
	readonly id: string;
	readonly file: string;
	readonly support: readonly string[];
	readonly sentence: string;
}

/** Collapse runs of white space, so a line wrap in the source does not matter. */
function normalize(text: string): string {
	return text.replace(/\s+/g, ' ').trim();
}

/** Read the ledger's entries; a malformed entry is reported as a problem. */
function parseLedger(markdown: string): { claims: IClaim[]; problems: string[] } {
	const claims: IClaim[] = [];
	const problems: string[] = [];
	const sections = markdown.split(/^## (?=C-\d+)/m).slice(1);
	for (const section of sections) {
		const id = /^(C-\d+)/.exec(section)?.[1] ?? '?';
		const file = /^File: `([^`]+)`/m.exec(section)?.[1];
		const supportLine = /^Support: (.+)$/m.exec(section)?.[1];
		const sentence = /^```text\n([\s\S]*?)\n```/m.exec(section)?.[1];
		if (!file || !supportLine || !sentence) {
			problems.push(`${id}: needs a File line, a Support line and a text fence`);
			continue;
		}
		const support = [...supportLine.matchAll(/`([^`]+)`/g)].map(match => match[1]);
		if (support.length === 0) {
			problems.push(`${id}: names no support`);
			continue;
		}
		claims.push({ id, file, support, sentence });
	}
	return { claims, problems };
}

/** Check a ledger against a tree; returns one line per problem. */
export function checkLedger(root: string, markdown: string): string[] {
	const { claims, problems } = parseLedger(markdown);
	const ids = new Set<string>();
	for (const claim of claims) {
		if (ids.has(claim.id)) {
			problems.push(`${claim.id}: listed twice`);
		}
		ids.add(claim.id);
		const filePath = path.join(root, claim.file);
		if (!fs.existsSync(filePath)) {
			problems.push(`${claim.id}: file ${claim.file} does not exist`);
		} else if (!normalize(fs.readFileSync(filePath, 'utf8')).includes(normalize(claim.sentence))) {
			problems.push(`${claim.id}: the sentence no longer appears in ${claim.file}: ${claim.sentence.slice(0, 80)}`);
		}
		for (const support of claim.support) {
			if (!fs.existsSync(path.join(root, support))) {
				problems.push(`${claim.id}: support ${support} does not exist`);
			}
		}
	}
	if (claims.length === 0) {
		problems.push('the ledger lists no claims');
	}
	return problems;
}

function fixtureTree(sentence: string): string {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-claims-'));
	fs.writeFileSync(path.join(root, 'README.md'), `A heading\n\n${sentence}\n`);
	fs.writeFileSync(path.join(root, 'record.json'), '{}');
	return root;
}

const entry = (sentence: string, support: string) => `## C-01\n\nFile: \`README.md\`\n\nSupport: \`${support}\`\n\n\`\`\`text\n${sentence}\n\`\`\`\n`;

test('the committed ledger matches the committed documents', () => {
	const markdown = fs.readFileSync(path.join(repoRoot, 'docs', 'CLAIMS.md'), 'utf8');
	assert.deepEqual(checkLedger(repoRoot, markdown), []);
});

test('a ledger entry that matches passes, across a line wrap', () => {
	const root = fixtureTree('Every command asks\nbefore it runs.');
	assert.deepEqual(checkLedger(root, entry('Every command asks before it runs.', 'record.json')), []);
});

test('a sentence that was reworded fails and is named', () => {
	const root = fixtureTree('Each command asks before it runs.');
	const problems = checkLedger(root, entry('Every command asks before it runs.', 'record.json'));
	assert.equal(problems.length, 1);
	assert.match(problems[0], /C-01: the sentence no longer appears in README\.md/);
});

test('a support path that does not exist fails and is named', () => {
	const root = fixtureTree('Every command asks before it runs.');
	const problems = checkLedger(root, entry('Every command asks before it runs.', 'missing/test.ts'));
	assert.deepEqual(problems, ['C-01: support missing/test.ts does not exist']);
});

test('an entry without a sentence, and an empty ledger, fail', () => {
	const root = fixtureTree('x');
	assert.deepEqual(checkLedger(root, '## C-01\n\nFile: `README.md`\n\nSupport: `record.json`\n'), ['C-01: needs a File line, a Support line and a text fence', 'the ledger lists no claims']);
	assert.deepEqual(checkLedger(root, '# Claims ledger\n'), ['the ledger lists no claims']);
});
