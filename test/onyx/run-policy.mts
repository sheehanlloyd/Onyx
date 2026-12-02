/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Commit and tree policy: what may not enter the repository, whatever the code does.
 *
 *   node test/onyx/run-policy.mts [--repo <dir>] [--base <commit>] [--head <commit>]
 *
 * It reads the commits of `base..head` and the lines and files they add. Without a usable base (a first push,
 * a base that is not in the clone) it reads the head commit alone and says so. Checks, each printed as one line
 * and all run before the exit code is decided:
 *   assistant-credit   no commit message credits an AI assistant as an author or a generator
 *   private-documents  no planning or audit document that is kept out of the public tree is tracked at head
 *   conflict-markers   no added line is a merge-conflict marker
 *   focused-tests      no added line in an Onyx test marks a test `.only` or `.skip`
 *   large-files        no added or changed file is 10 MB or more (the largest committed trace record is about 6 MB)
 *
 * Exit code 1 when any check fails. The fixtures are in test/onyx/checks/policy.test.mts.
 */

import { execFileSync } from 'node:child_process';
import path from 'node:path';

function argValue(flag: string): string | undefined {
	const index = process.argv.indexOf(flag);
	return index === -1 ? undefined : process.argv[index + 1];
}

const repo = path.resolve(argValue('--repo') ?? path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..'));
const head = argValue('--head') || 'HEAD';
const requestedBase = argValue('--base') || '';

function git(...args: string[]): string {
	return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

function isCommit(name: string): boolean {
	try {
		execFileSync('git', ['-C', repo, 'cat-file', '-e', `${name}^{commit}`], { stdio: 'ignore' });
		return true;
	} catch {
		return false;
	}
}

/** The commit before the range: the merge base with the requested base, else the head's first parent, else nothing. */
function rangeStart(): { start: string | undefined; note: string } {
	if (requestedBase && !/^0+$/.test(requestedBase) && isCommit(requestedBase)) {
		try {
			return { start: git('merge-base', requestedBase, head).trim(), note: `commits of ${requestedBase}..${head}` };
		} catch {
			// No common ancestor: fall through to the head commit alone.
		}
	}
	if (isCommit(`${head}^`)) {
		return { start: git('rev-parse', `${head}^`).trim(), note: `no usable base (${requestedBase || 'none given'}): the head commit alone` };
	}
	return { start: undefined, note: 'the head commit has no parent: every file it holds' };
}

const { start, note } = rangeStart();
const range = start ? `${start}..${head}` : head;
/** git's empty tree, the "before" of a commit that has no parent. */
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const before = start ?? EMPTY_TREE;

const ASSISTANT_CREDIT = [
	/^co-authored-by:.*\b(claude|anthropic|copilot|chatgpt|openai|codex|cursor ?agent|gemini|devin)\b/im,
	/generated with \[?claude code/i,
	/^co-authored-by:.*noreply@anthropic\.com/im,
];

/** Documents the project keeps out of the public tree. The names are public (the hygiene check exempts them); the contents are not. */
const PRIVATE_DOCUMENTS = [/^docs\/ActionPlan\.md$/, /^docs\/FixPlan\.md$/, /^docs\/[^/]*Audit[^/]*\.md$/];

const ONYX_TESTS = /^(src\/vs\/workbench\/contrib\/onyx\/|src\/vs\/platform\/onyxRuntime\/|test\/onyx\/).*\.(ts|mts)$/;
/** The policy check and its fixtures name the things they look for. */
const SELF = /^test\/onyx\/(run-policy\.mts|checks\/policy\.test\.mts)$/;
const FOCUSED = /\b(?:test|it|suite|describe)\.(?<mark>only|skip)\s*\(/;
const CONFLICT = /^(?:<{7} |>{7} |={7}$|\|{7} )/;
const LARGE = 10 * 1024 * 1024;

interface ICheck { readonly name: string; readonly problems: string[] }
const checks: ICheck[] = [];

// assistant-credit
{
	const problems: string[] = [];
	const log = git('log', '--format=%H%x00%B%x01', range);
	for (const entry of log.split('\x01').map(text => text.trim()).filter(Boolean)) {
		const [hash, message = ''] = entry.split('\x00');
		const found = ASSISTANT_CREDIT.map(pattern => pattern.exec(message)?.[0]).find(Boolean);
		if (found) {
			problems.push(`${hash.slice(0, 12)}: "${found.trim()}"`);
		}
	}
	checks.push({ name: 'assistant-credit', problems });
}

// private-documents
{
	const tracked = git('ls-tree', '-r', '--name-only', head).split('\n').filter(Boolean);
	checks.push({ name: 'private-documents', problems: tracked.filter(file => PRIVATE_DOCUMENTS.some(pattern => pattern.test(file))) });
}

// conflict-markers and focused-tests: the lines the range adds, file by file.
{
	const conflicts: string[] = [];
	const focused: string[] = [];
	const diff = git('diff', '--unified=0', '--no-color', '--no-renames', '--diff-filter=AM', before, head);
	let file = '';
	let line = 0;
	for (const text of diff.split('\n')) {
		if (text.startsWith('+++ ')) {
			file = text.startsWith('+++ b/') ? text.slice(6) : '';
			continue;
		}
		const hunk = /^@@ -\d+(?:,\d+)? \+(?<line>\d+)/.exec(text);
		if (hunk?.groups) {
			line = Number(hunk.groups.line);
			continue;
		}
		if (!text.startsWith('+') || !file) {
			continue;
		}
		const added = text.slice(1);
		if (!SELF.test(file) && !/(^|\/)fixtures\//.test(file)) {
			// A line of seven `=` is also a heading underline in Markdown and reStructuredText.
			if (CONFLICT.test(added) && !(added.startsWith('=======') && /\.(md|rst|txt)$/.test(file))) {
				conflicts.push(`${file}:${line}`);
			}
			const mark = ONYX_TESTS.test(file) ? FOCUSED.exec(added)?.groups?.mark : undefined;
			if (mark) {
				focused.push(`${file}:${line} (.${mark})`);
			}
		}
		line++;
	}
	checks.push({ name: 'conflict-markers', problems: conflicts });
	checks.push({ name: 'focused-tests', problems: focused });
}

// large-files
{
	const problems: string[] = [];
	const changed = git('diff', '--name-only', '--no-renames', '--diff-filter=AM', '-z', before, head).split('\0').filter(Boolean);
	for (const file of changed) {
		let size = 0;
		try {
			size = Number(git('cat-file', '-s', `${head}:${file}`).trim());
		} catch {
			continue; // a submodule entry has no blob
		}
		if (size >= LARGE) {
			problems.push(`${file} (${(size / 1024 / 1024).toFixed(1)} MB)`);
		}
	}
	checks.push({ name: 'large-files', problems });
}

console.log(`policy: ${note}`);
for (const check of checks) {
	console.log(`${check.problems.length === 0 ? 'ok  ' : 'FAIL'} ${check.name}${check.problems.length === 0 ? '' : `: ${check.problems.length}`}`);
	for (const problem of check.problems) {
		console.log(`       ${problem}`);
	}
}
const failed = checks.filter(check => check.problems.length > 0).length;
console.log(failed === 0 ? 'policy: every check passed' : `policy: ${failed} check(s) failed`);
process.exit(failed === 0 ? 0 : 1);
