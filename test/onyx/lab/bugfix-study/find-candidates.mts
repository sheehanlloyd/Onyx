/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study, step 1: the shortlist. Reads every first-parent commit of each repository in
 * sources.json, from `since` to the pinned head, and keeps a commit as a candidate or excludes it with
 * the first rule it fails. Nothing here runs a test or a model; make-tasks.mts verifies the candidates.
 *
 *   node test/onyx/lab/bugfix-study/find-candidates.mts --sources <folder for the clones> [--out <shortlist.json>]
 *
 * A clone that is missing from the folder is made with `git clone --no-checkout` (a full clone: make-tasks.mts
 * copies its objects); one that is there has to hold the pinned head. The rules, in the order they are applied (the `rule` field of an exclusion):
 *
 *   repository   the repository's suite cannot be run by the lab (sources.json says why)
 *   merge        a merge commit
 *   source       the commit does not change exactly one source file (tests, docs and other files aside)
 *   tests        the commit changes no test file, so it brings no test to score by
 *   size         the source file is longer than `maxSourceChars` at the commit's parent
 *   housekeeping a release, a revert, tooling or a clean-up, by its subject
 *   resource     a performance or resource-exhaustion fix (quadratic, backtracking, infinite loop, recursion
 *                limit and the like), by its subject: the study takes no denial-of-service fixes, and their
 *                tests depend on timing
 *   security     an advisory, a CVE or a vulnerability, by its subject
 *   judgement    a person's reading of the commit, in judgements.json with its reason
 *
 * The output lists every commit read, so that each exclusion has its reason beside it.
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');

/** One repository as sources.json describes it. */
export interface ISource {
	readonly name: string;
	readonly url: string;
	readonly head: string;
	readonly licence: { readonly spdx: string; readonly file: string };
	readonly language: string;
	readonly sourcePattern: string;
	readonly testPattern: string;
	readonly runner: string | null;
	readonly setup: string | null;
	readonly runnable: boolean;
	readonly notRunnableBecause?: string;
}

/** sources.json. */
export interface ISources {
	readonly surveyedOn: string;
	readonly since: string;
	readonly maxSourceChars: number;
	readonly repositories: readonly ISource[];
}

/** One commit read, kept or excluded. */
export interface ICandidate {
	readonly repository: string;
	readonly commit: string;
	readonly parent: string | null;
	readonly date: string;
	readonly subject: string;
	readonly sourceFiles: readonly string[];
	readonly testFiles: readonly string[];
	readonly sourceChars: number | null;
	readonly status: 'candidate' | 'excluded';
	readonly rule?: string;
	readonly reason?: string;
}

const HOUSEKEEPING = /^(?:revert\b|release\b|bump\b|\[pre-commit\.ci\]|replace flake8|minor cleanups?\b|merge\b)|\bversion bump\b/i;
const RESOURCE = /\b(?:quadratic|cubic|backtrack\w*|infinite loop|recursion (?:limit|error)|performance|faster|rescan\w*|time complexity)\b/i;
const SECURITY = /\b(?:security|cve-\d+|vulnerab\w*|advisory|ghsa)\b|merge commit from fork/i;

export function git(cwd: string, args: readonly string[]): string {
	return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

/** The clone of a source in `folder`, made if it is missing; fails when it does not hold the pinned head. */
export function cloneOf(folder: string, source: ISource): string {
	const clone = path.join(folder, source.name);
	if (!fs.existsSync(clone)) {
		fs.mkdirSync(folder, { recursive: true });
		execFileSync('git', ['clone', '--quiet', '--no-checkout', source.url, clone], { stdio: ['ignore', 'pipe', 'pipe'] });
	}
	try {
		git(clone, ['cat-file', '-e', `${source.head}^{commit}`]);
	} catch {
		git(clone, ['fetch', '--quiet', 'origin', source.head]);
	}
	return clone;
}

export function sha256(data: string | Buffer): string {
	return crypto.createHash('sha256').update(data).digest('hex');
}

/** Every first-parent commit of a source from `since` to its head, each with the first rule it fails. */
export function readCandidates(clone: string, source: ISource, sources: ISources, judgements: Readonly<Record<string, string>>): ICandidate[] {
	const log = git(clone, ['log', '--first-parent', `--since=${sources.since}`, '--format=%H%x09%P%x09%cs%x09%s', source.head]).trim();
	const sourcePattern = new RegExp(source.sourcePattern);
	const testPattern = new RegExp(source.testPattern);
	const candidates: ICandidate[] = [];
	for (const line of log ? log.split('\n') : []) {
		const [commit, parents, date, subject] = line.split('\t');
		const parentList = parents ? parents.split(' ') : [];
		const parent = parentList[0] ?? null;
		const files = parent ? git(clone, ['diff-tree', '--no-commit-id', '-r', '--name-only', parent, commit]).trim().split('\n').filter(Boolean) : [];
		const testFiles = files.filter(file => testPattern.test(file));
		const sourceFiles = files.filter(file => sourcePattern.test(file) && !testPattern.test(file));
		let sourceChars: number | null = null;
		if (parent && sourceFiles.length === 1) {
			try {
				sourceChars = git(clone, ['show', `${parent}:${sourceFiles[0]}`]).length;
			} catch {
				sourceChars = null; // the file is new in the commit
			}
		}
		const base = { repository: source.name, commit, parent, date, subject, sourceFiles, testFiles, sourceChars };
		const exclude = (rule: string, reason: string): ICandidate => ({ ...base, status: 'excluded', rule, reason });
		if (!source.runnable) {
			candidates.push(exclude('repository', source.notRunnableBecause ?? 'the lab cannot run its tests'));
		} else if (parentList.length !== 1) {
			candidates.push(exclude('merge', parentList.length ? 'a merge commit' : 'a root commit'));
		} else if (sourceFiles.length !== 1) {
			candidates.push(exclude('source', `changes ${sourceFiles.length} source files`));
		} else if (testFiles.length === 0) {
			candidates.push(exclude('tests', 'changes no test file'));
		} else if (sourceChars === null) {
			candidates.push(exclude('size', 'the source file does not exist at the parent'));
		} else if (sourceChars > sources.maxSourceChars) {
			candidates.push(exclude('size', `the source file is ${sourceChars} characters at the parent, over ${sources.maxSourceChars}`));
		} else if (HOUSEKEEPING.test(subject)) {
			candidates.push(exclude('housekeeping', 'a release, a revert, tooling or a clean-up, by its subject'));
		} else if (RESOURCE.test(subject)) {
			candidates.push(exclude('resource', 'a performance or resource-exhaustion fix, by its subject'));
		} else if (SECURITY.test(subject)) {
			candidates.push(exclude('security', 'an advisory or a vulnerability, by its subject'));
		} else if (judgements[commit]) {
			candidates.push(exclude('judgement', judgements[commit]));
		} else {
			candidates.push({ ...base, status: 'candidate' });
		}
	}
	return candidates;
}

function main(argv: readonly string[]): number {
	const value = (name: string) => {
		const index = argv.indexOf(name);
		return index >= 0 ? argv[index + 1] : undefined;
	};
	const folder = value('--sources');
	if (!folder) {
		console.error('usage: node test/onyx/lab/bugfix-study/find-candidates.mts --sources <folder for the clones> [--out <shortlist.json>]');
		return 2;
	}
	const outPath = path.resolve(value('--out') ?? path.join(repoRoot, 'docs', 'research', '2026-12-23-bugfix-study', 'tasks', 'shortlist.json'));
	const sources: ISources = JSON.parse(fs.readFileSync(path.join(here, 'sources.json'), 'utf8'));
	const judgements: Record<string, string> = JSON.parse(fs.readFileSync(path.join(here, 'judgements.json'), 'utf8')).exclusions;
	const repositories = [];
	const candidates: ICandidate[] = [];
	for (const source of sources.repositories) {
		const clone = cloneOf(path.resolve(folder), source);
		const licence = git(clone, ['show', `${source.head}:${source.licence.file}`]);
		repositories.push({ name: source.name, url: source.url, head: source.head, headDate: git(clone, ['log', '-1', '--format=%cs', source.head]).trim(), licence: { ...source.licence, sha256: sha256(licence), firstLine: licence.split('\n').find(line => line.trim())?.trim() ?? '' } });
		candidates.push(...readCandidates(clone, source, sources, judgements));
	}
	const used = new Set(candidates.filter(candidate => candidate.rule === 'judgement').map(candidate => candidate.commit));
	const unused = Object.keys(judgements).filter(commit => !used.has(commit) && !candidates.some(candidate => candidate.commit === commit && candidate.status === 'excluded'));
	if (unused.length) {
		console.error(`find-candidates: judgements.json names commits that no rule reached: ${unused.join(', ')}`);
		return 1;
	}
	const counts: Record<string, number> = {};
	for (const candidate of candidates) {
		const key = candidate.status === 'candidate' ? 'candidate' : candidate.rule!;
		counts[key] = (counts[key] ?? 0) + 1;
	}
	fs.mkdirSync(path.dirname(outPath), { recursive: true });
	fs.writeFileSync(outPath, JSON.stringify({
		schema: 'onyx.bugfix-shortlist/1', generatedBy: 'node test/onyx/lab/bugfix-study/find-candidates.mts --sources <folder>', surveyedOn: sources.surveyedOn, since: sources.since, maxSourceChars: sources.maxSourceChars,
		repositories, counts, candidates,
	}, null, '\t') + '\n');
	console.log(`${candidates.length} commits read in ${repositories.length} repositories: ${Object.entries(counts).map(([key, count]) => `${count} ${key}`).join(', ')}`);
	return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = main(process.argv.slice(2));
}
