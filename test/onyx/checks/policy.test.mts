/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The commit and tree policy (test/onyx/run-policy.mts) against disposable repositories: a clean change passes,
 * and each thing the policy forbids fails with the commit or the file named.
 *
 *   node --test test/onyx/checks/policy.test.mts
 */

import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const policyScript = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'run-policy.mts');

interface IChange { readonly files?: Record<string, string | Buffer>; readonly message?: string }

/** A repository with one base commit and one commit per change; returns its path and the base commit. */
function repository(...changes: IChange[]): { root: string; base: string } {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-policy-'));
	const git = (...args: string[]) => execFileSync('git', ['-C', root, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' }).trim();
	const commit = (change: IChange) => {
		for (const [relative, content] of Object.entries(change.files ?? {})) {
			const full = path.join(root, relative);
			fs.mkdirSync(path.dirname(full), { recursive: true });
			fs.writeFileSync(full, content);
		}
		git('add', '-A');
		git('commit', '--allow-empty', '-q', '-m', change.message ?? 'a change');
	};
	git('init', '-q');
	commit({ files: { 'README.md': 'base\n' }, message: 'base' });
	const base = git('rev-parse', 'HEAD');
	changes.forEach(commit);
	return { root, base };
}

/** The failing checks and the lines under them, as the script prints them. */
function run(fixture: { root: string; base: string }, base: string | null = fixture.base) {
	const result = spawnSync(process.execPath, [policyScript, '--repo', fixture.root, ...(base === null ? [] : ['--base', base])], { encoding: 'utf8' });
	const lines = result.stdout.split('\n');
	const failures: Record<string, string[]> = {};
	let current: string | undefined;
	for (const line of lines) {
		const failed = /^FAIL (?<name>[a-z-]+)/.exec(line)?.groups?.name;
		if (failed) {
			current = failed;
			failures[current] = [];
		} else if (/^ok /.test(line) || /^policy:/.test(line)) {
			current = undefined;
		} else if (current && line.trim()) {
			// A commit hash differs from run to run: keep what follows it.
			failures[current].push(line.trim().replace(/^[0-9a-f]{12}: /, ''));
		}
	}
	return { status: result.status, failures };
}

const TEST_FILE = 'src/vs/workbench/contrib/onyx/test/browser/example.test.ts';

test('policy: a clean change passes, and each forbidden thing fails with its commit or file named', () => {
	const marker = '<'.repeat(7);
	assert.deepStrictEqual({
		clean: run(repository({ files: { [TEST_FILE]: 'test(\'adds\', () => { });\n', 'docs/notes.md': 'Title\n=======\n' }, message: 'a clean change\n\nSigned-off-by: A Person <person@example.invalid>' })),
		assistantCoAuthor: run(repository({ message: 'a change\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>' })),
		assistantGenerator: run(repository({ message: 'a change\n\nGenerated with [Claude Code](https://claude.com/claude-code)' })),
		// A person as a co-author is fine.
		personCoAuthor: run(repository({ message: 'a change\n\nCo-Authored-By: A Person <person@example.invalid>' })),
		privateDocuments: run(repository({ files: { 'docs/ActionPlan.md': 'x\n', 'docs/IndependentAudit-2.md': 'x\n', 'docs/progress/audit-2026-11-26.md': 'a public record\n' } })),
		conflictMarker: run(repository({ files: { 'src/a.ts': `one\n${marker} HEAD\ntwo\n` } })),
		focusedAndSkipped: run(repository({ files: { [TEST_FILE]: 'test.only(\'one\', () => { });\nsuite.skip(\'two\', () => { });\n', 'src/vs/base/test/other.test.ts': 'test.skip(\'upstream\', () => { });\n' } })),
		largeFile: run(repository({ files: { 'docs/big.bin': Buffer.alloc(10 * 1024 * 1024) } })),
	}, {
		clean: { status: 0, failures: {} },
		assistantCoAuthor: { status: 1, failures: { 'assistant-credit': ['"Co-Authored-By: Claude Opus 5.5 <noreply@anthropic"'] } },
		assistantGenerator: { status: 1, failures: { 'assistant-credit': ['"Generated with [Claude Code"'] } },
		personCoAuthor: { status: 0, failures: {} },
		privateDocuments: { status: 1, failures: { 'private-documents': ['docs/ActionPlan.md', 'docs/IndependentAudit-2.md'] } },
		conflictMarker: { status: 1, failures: { 'conflict-markers': ['src/a.ts:2'] } },
		focusedAndSkipped: { status: 1, failures: { 'focused-tests': [`${TEST_FILE}:1 (.only)`, `${TEST_FILE}:2 (.skip)`] } },
		largeFile: { status: 1, failures: { 'large-files': ['docs/big.bin (10.0 MB)'] } },
	});
});

test('policy: only the commits after the base are read, and without a usable base the head commit alone', () => {
	const credited = { message: 'older\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>' };
	const fixture = repository(credited, { files: { 'a.txt': 'a\n' }, message: 'newer' });
	const afterTheCredit = execFileSync('git', ['-C', fixture.root, 'rev-parse', 'HEAD~1'], { encoding: 'utf8' }).trim();
	assert.deepStrictEqual({
		wholeRange: run(fixture).status,
		afterTheCreditedCommit: run(fixture, afterTheCredit).status,
		aBaseThatIsNotACommit: run(fixture, '0'.repeat(40)).status,
		noBase: run(fixture, null).status,
		headIsTheCreditedCommit: run(repository(credited), '0'.repeat(40)).status,
	}, {
		wholeRange: 1,
		afterTheCreditedCommit: 0,
		aBaseThatIsNotACommit: 0,
		noBase: 0,
		headIsTheCreditedCommit: 1,
	});
});
