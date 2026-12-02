/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Builds the easy tier (PREREGISTRATION.md, Amendment 6, A6.2): a repository whose every commit after
 * the first is one task changing one file, with its instruction in the commit message and its tests
 * already in the repository, and a task set naming each task's tests.
 *
 *   node test/onyx/lab/make-easy-tier.mts --out <directory> [--seed 1]
 *
 * Writes `<directory>/repository` (a git repository) and, beside it, `tasks.json`,
 * `verification.json`, `summary.json` and `trace-digests.json`. The repository is not committed: authors and dates are fixed, so the same
 * seed builds the same commits, and `tasks.json` names them by hash; `--check <tasks.json>` rebuilds
 * it in a temporary directory and exits non-zero unless every hash matches.
 *
 * - Families and their variants are in `easy-tier-families.mts`. The seed picks three parameter sets
 *   of each family.
 * - The held-out half is chosen by family before any model sees a task: within each band, families
 *   are ordered by sha256 of "<seed>:<family>", and the first four of bands 1 and 3 and the first three
 *   of band 2 are held out. No held-out task is a variant of a development one.
 * - Every task is verified before it is committed, by running its own commands outside any sandbox
 *   (the code is the project's own): the parent passes the kept tests and fails the change's tests;
 *   the reference passes both; the unchanged file, a no-op proposal, fails the change's tests. A task
 *   that fails is left out and listed in verification.json.
 * - The band is checked from the diff, counting changed lines as the larger of lines added and lines
 *   removed: band 1 at most 3, band 2 from 4 to 15, band 3 from 16 to 60. A task outside its band is a
 *   defect of the generator and stops it.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EASY_FAMILIES, type IEasyFamily, type IEasyTaskSpec } from './easy-tier-families.mts';

const flag = (name: string): string | undefined => {
	const index = process.argv.indexOf(name);
	return index === -1 ? undefined : process.argv[index + 1];
};
const seed = Number(flag('--seed') ?? 1);
const checkFile = flag('--check');
const outArg = flag('--out');
if ((!outArg && !checkFile) || !Number.isInteger(seed)) {
	console.error('usage: node test/onyx/lab/make-easy-tier.mts --out <directory> [--seed 1] | --check <tasks.json>');
	process.exit(2);
}
const outDir = path.resolve(outArg ?? fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-easy-tier-')));
const repository = path.join(outDir, 'repository');
if (fs.existsSync(repository)) {
	console.error(`make-easy-tier: ${repository} exists already`);
	process.exit(1);
}

const BAND_LIMITS: Record<1 | 2 | 3, readonly [number, number]> = { 1: [1, 3], 2: [4, 15], 3: [16, 60] };
const HELD_OUT_PER_BAND: Record<1 | 2 | 3, number> = { 1: 4, 2: 3, 3: 4 };
const TIMEOUT_MS = 60_000;

/** mulberry32: a small seeded generator, so that the same seed picks the same variants everywhere. */
function random(state: number): () => number {
	let value = state >>> 0;
	return () => {
		value = (value + 0x6D2B79F5) >>> 0;
		let t = value;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const sha256 = (text: string) => crypto.createHash('sha256').update(text).digest('hex');

interface IPlanned { readonly id: string; readonly family: IEasyFamily; readonly variant: number; readonly dir: string; readonly spec: IEasyTaskSpec; readonly half: 'development' | 'held-out' }

function commands(family: IEasyFamily, dir: string, spec: IEasyTaskSpec): { failToPass: string; passToPass: string } {
	if (family.language === 'typescript') {
		return { failToPass: `node --test ${dir}/${spec.changeTest.file}`, passToPass: `node --test ${dir}/${spec.keepTest.file}` };
	}
	return { failToPass: `cd ${dir} && python3 -B -m unittest -q ${path.basename(spec.changeTest.file, '.py')}`, passToPass: `cd ${dir} && python3 -B -m unittest -q ${path.basename(spec.keepTest.file, '.py')}` };
}

function plan(): IPlanned[] {
	const next = random(seed);
	const heldOut = new Set<string>();
	for (const band of [1, 2, 3] as const) {
		const ranked = EASY_FAMILIES.filter(family => family.band === band).sort((first, second) => sha256(`${seed}:${first.name}`).localeCompare(sha256(`${seed}:${second.name}`)));
		ranked.slice(0, HELD_OUT_PER_BAND[band]).forEach(family => heldOut.add(family.name));
	}
	const planned: IPlanned[] = [];
	for (const family of EASY_FAMILIES) {
		const order = Array.from({ length: family.variants }, (_, index) => index);
		for (let index = order.length - 1; index > 0; index--) {
			const other = Math.floor(next() * (index + 1));
			[order[index], order[other]] = [order[other], order[index]];
		}
		order.slice(0, 3).forEach((variant, position) => {
			const id = `${family.name}-${position + 1}`;
			const dir = `${family.language === 'typescript' ? 'ts' : 'py'}/${id}`;
			planned.push({ id, family, variant, dir, spec: family.make(variant), half: heldOut.has(family.name) ? 'held-out' : 'development' });
		});
	}
	return planned;
}

/** Runs one of a task's commands in a directory: exit 0 or not. */
function passes(root: string, command: string): boolean {
	const environment = { ...process.env };
	// A nested `node --test` that inherits this variable reports to its parent instead of exiting non-zero.
	delete environment.NODE_TEST_CONTEXT;
	const result = spawnSync('/bin/sh', ['-c', command], { cwd: root, encoding: 'utf8', timeout: TIMEOUT_MS, env: environment });
	return result.status === 0;
}

function writeTask(root: string, task: IPlanned, file: string): void {
	const dir = path.join(root, task.dir);
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, task.spec.file), file);
	fs.writeFileSync(path.join(dir, task.spec.changeTest.file), task.spec.changeTest.content);
	fs.writeFileSync(path.join(dir, task.spec.keepTest.file), task.spec.keepTest.content);
}

/** Changed lines of the reference, as the larger of lines added and lines removed. */
function changedLines(before: string, after: string): number {
	const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-easy-diff-'));
	try {
		fs.writeFileSync(path.join(scratch, 'a'), before);
		fs.writeFileSync(path.join(scratch, 'b'), after);
		const result = spawnSync('git', ['diff', '--no-index', '--numstat', 'a', 'b'], { cwd: scratch, encoding: 'utf8' });
		const [added, removed] = result.stdout.trim().split(/\s+/).map(Number);
		return Math.max(added || 0, removed || 0);
	} finally {
		fs.rmSync(scratch, { recursive: true, force: true });
	}
}

interface IVerified { readonly task: IPlanned; readonly checks: Record<string, boolean>; readonly changedLines: number; readonly ok: boolean }

function verify(task: IPlanned): IVerified {
	const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-easy-verify-'));
	try {
		const { failToPass, passToPass } = commands(task.family, task.dir, task.spec);
		writeTask(scratch, task, task.spec.before);
		const parentKeeps = passes(scratch, passToPass);
		const parentFails = !passes(scratch, failToPass);
		// A no-op proposal puts the unchanged file in place: what the scorer would run.
		writeTask(scratch, task, task.spec.before);
		const noOpFails = !passes(scratch, failToPass);
		writeTask(scratch, task, task.spec.after);
		const referencePasses = passes(scratch, failToPass);
		const referenceKeeps = passes(scratch, passToPass);
		const lines = changedLines(task.spec.before, task.spec.after);
		const [low, high] = BAND_LIMITS[task.family.band];
		if (lines < low || lines > high) {
			throw new Error(`make-easy-tier: ${task.id} changes ${lines} lines, outside band ${task.family.band} (${low} to ${high})`);
		}
		if (task.spec.before.length > 12_000) {
			throw new Error(`make-easy-tier: ${task.id}'s file is ${task.spec.before.length} characters before the change, over 12,000`);
		}
		const checks = { parentKeeps, parentFails, noOpFails, referencePasses, referenceKeeps };
		return { task, checks, changedLines: lines, ok: Object.values(checks).every(Boolean) };
	} finally {
		fs.rmSync(scratch, { recursive: true, force: true });
	}
}

function git(...args: string[]): string {
	return execFileSync('git', ['-C', repository, '-c', 'user.email=easy-tier@onyx.invalid', '-c', 'user.name=Onyx easy tier', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], {
		encoding: 'utf8',
		env: { ...process.env, GIT_AUTHOR_DATE: dateOf(commitIndex), GIT_COMMITTER_DATE: dateOf(commitIndex), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' },
	});
}
let commitIndex = 0;
function dateOf(index: number): string {
	return new Date(Date.UTC(2026, 11, 1, 0, 0, 0) + index * 60_000).toISOString().replace('.000Z', '+00:00');
}

const planned = plan();
const verified = planned.map(verify);
const kept = verified.filter(entry => entry.ok);

fs.mkdirSync(repository, { recursive: true });
execFileSync('git', ['init', '--quiet', '--initial-branch=main', repository]);
fs.writeFileSync(path.join(repository, 'README.md'), '# Easy tier\n\nSmall single-file tasks written for Onyx\'s lab (Amendment 6). Every commit after the first is one task; its tests are in the first commit.\n');
for (const entry of kept) {
	writeTask(repository, entry.task, entry.task.spec.before);
}
git('add', '-A');
git('commit', '--quiet', '-m', 'Add the easy tier\'s files and tests');
const tasks = [];
for (const entry of kept) {
	commitIndex++;
	const { task } = entry;
	fs.writeFileSync(path.join(repository, task.dir, task.spec.file), task.spec.after);
	git('add', '-A');
	git('commit', '--quiet', '-m', `${task.spec.subject}\n\n${task.spec.body}`);
	const commit = git('rev-parse', 'HEAD').trim();
	const file = `${task.dir}/${task.spec.file}`;
	const changed = git('diff', '--name-only', `${commit}~1`, commit).trim().split('\n');
	if (changed.length !== 1 || changed[0] !== file) {
		throw new Error(`make-easy-tier: ${task.id}'s commit changes ${changed.join(', ')}, not only ${file}`);
	}
	tasks.push({
		id: task.id, commit, file, source: 'easy-tier', family: task.family.name, band: task.family.band, language: task.family.language, half: task.half,
		kind: task.family.band === 1 ? 'quick-edit' : 'implement',
		beforeHash: sha256(task.spec.before), afterHash: sha256(task.spec.after), beforeChars: task.spec.before.length, changedLines: entry.changedLines,
		test: { ...commands(task.family, task.dir, task.spec), timeoutMs: TIMEOUT_MS },
	});
}

const versions = {
	node: execFileSync('/bin/sh', ['-c', 'node --version'], { encoding: 'utf8' }).trim(),
	python: execFileSync('/bin/sh', ['-c', 'python3 --version'], { encoding: 'utf8' }).trim(),
	git: execFileSync('git', ['--version'], { encoding: 'utf8' }).trim(),
};
const taskSet = {
	name: 'the easy tier: original single-file tasks with tests (Amendment 6)',
	hash: sha256(JSON.stringify(tasks.map(task => [task.id, task.commit, task.file]))).slice(0, 16),
	builtBy: `node test/onyx/lab/make-easy-tier.mts --seed ${seed}`,
	seed,
	head: git('rev-parse', 'HEAD').trim(),
	halves: 'by family, before any model saw a task: within each band, families ordered by sha256 of "<seed>:<family>"; the first four of bands 1 and 3 and the first three of band 2 are held out',
	counts: {
		total: tasks.length,
		byBand: Object.fromEntries([1, 2, 3].map(band => [band, tasks.filter(task => task.band === band).length])),
		byLanguage: Object.fromEntries(['typescript', 'python'].map(language => [language, tasks.filter(task => task.language === language).length])),
		byHalf: Object.fromEntries(['development', 'held-out'].map(half => [half, tasks.filter(task => task.half === half).length])),
	},
	tasks,
};
const verification = {
	what: 'Each planned task, checked before it was committed by running its own commands outside any sandbox: the parent passes the kept tests and fails the change\'s tests; a no-op fails them; the reference passes both.',
	verifiedWith: versions,
	planned: verified.length,
	kept: kept.length,
	leftOut: verified.filter(entry => !entry.ok).map(entry => ({ id: entry.task.id, checks: entry.checks })),
	tasks: verified.map(entry => ({ id: entry.task.id, family: entry.task.family.name, variant: entry.task.variant, band: entry.task.family.band, changedLines: entry.changedLines, ...entry.checks })),
};

if (checkFile) {
	const committed: { tasks: { id: string; commit: string }[] } = JSON.parse(fs.readFileSync(checkFile, 'utf8'));
	const differ = committed.tasks.filter(task => tasks.find(built => built.id === task.id)?.commit !== task.commit).map(task => task.id);
	const extra = tasks.filter(task => !committed.tasks.some(entry => entry.id === task.id)).map(task => task.id);
	fs.rmSync(outDir, { recursive: true, force: true });
	if (differ.length || extra.length) {
		console.error(`make-easy-tier --check: rebuilt commits differ for ${differ.join(', ') || 'none'}; not in the committed set: ${extra.join(', ') || 'none'}`);
		process.exit(1);
	}
	console.log(`make-easy-tier --check: ${tasks.length} tasks rebuilt with the committed hashes`);
	process.exit(0);
}
fs.writeFileSync(path.join(outDir, 'tasks.json'), JSON.stringify(taskSet, undefined, '\t') + '\n');
fs.writeFileSync(path.join(outDir, 'verification.json'), JSON.stringify(verification, undefined, '\t') + '\n');
// The results directory's summary and per-task digests, as every directory under docs/research/results/ has.
fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify({ taskSet: taskSet.name, hash: taskSet.hash, seed, head: taskSet.head, counts: taskSet.counts, verified: { planned: verification.planned, kept: verification.kept, with: versions } }, undefined, '\t') + '\n');
fs.writeFileSync(path.join(outDir, 'trace-digests.json'), JSON.stringify(Object.fromEntries(tasks.map(task => [task.id, sha256(JSON.stringify(task))])), undefined, '\t') + '\n');
console.log(`make-easy-tier: ${kept.length} of ${verified.length} tasks verified and committed (${taskSet.counts.byHalf['held-out']} held out); ${path.relative(process.cwd(), outDir)}`);
for (const entry of verified.filter(item => !item.ok)) {
	console.log(`  left out: ${entry.task.id} ${JSON.stringify(entry.checks)}`);
}
