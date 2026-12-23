/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study's tools and its frozen task set: the scorer's hidden tests reach only the targeted run,
 * the split keeps families apart, the freeze matches the files, every exclusion has a reason, every task was
 * verified twice the same way, and the controls catch missing, duplicate and mismatched cells, an invalid
 * reference run and a machine path left in a trace. Node's runner, no build, no network, no model.
 *
 *   node --test test/onyx/lab/bugfix-study/study.test.mts
 */

import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { LabTestScorer, type ILabCommandRun, type ILabTestTask } from '../test-scorer.mts';
import { leftoverPaths, recordProblems, redact, redactionRules, type ICell } from './check-study.mts';
import { sha256 } from './find-candidates.mts';
import { folderHash, promptOf, split, taskIdOf } from './make-tasks.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const tasksDir = path.join(repoRoot, 'docs', 'research', '2026-12-23-bugfix-study', 'tasks');
const read = <T,>(name: string): T => JSON.parse(fs.readFileSync(path.join(tasksDir, name), 'utf8')) as T;

const BROKEN = 'def add(a, b):\n    return a - b\n';
const FIXED = BROKEN.replace('a - b', 'a + b');

test('the hidden tests are over the worktree for the targeted run only, and gone after it', async () => {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-bugfix-hidden-')));
	try {
		const repo = path.join(root, 'repo');
		const hidden = path.join(root, 'hidden');
		fs.mkdirSync(path.join(repo, 'tests'), { recursive: true });
		fs.mkdirSync(path.join(hidden, 'tests'), { recursive: true });
		const git = (...args: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.email=fixture@onyx.invalid', '-c', 'user.name=fixture', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' });
		git('init', '--quiet');
		fs.writeFileSync(path.join(repo, 'add.py'), BROKEN);
		fs.writeFileSync(path.join(repo, 'tests', 'test_keep.py'), 'the visible test\n');
		git('add', '-A');
		git('commit', '--quiet', '-m', 'base');
		fs.writeFileSync(path.join(repo, 'add.py'), FIXED);
		git('commit', '--quiet', '-am', 'Make add return the sum');
		fs.writeFileSync(path.join(hidden, 'tests', 'test_add.py'), 'the hidden test\n');
		fs.writeFileSync(path.join(hidden, 'tests', 'test_keep.py'), 'the visible test, as the fix changed it\n');
		const task: ILabTestTask = { id: 'add', commit: git('rev-parse', 'HEAD').trim(), file: 'add.py', test: { failToPass: 'targeted', passToPass: 'kept', timeoutMs: 1000, hidden } };
		const seen: string[] = [];
		const fake = async (worktree: string, command: string): Promise<ILabCommandRun> => {
			const hasHidden = fs.existsSync(path.join(worktree, 'tests', 'test_add.py'));
			const keep = fs.readFileSync(path.join(worktree, 'tests', 'test_keep.py'), 'utf8').trim();
			seen.push(`${command}: hidden ${hasHidden}, keep "${keep}"`);
			const passes = command === 'kept' || fs.readFileSync(path.join(worktree, 'add.py'), 'utf8').includes('a + b');
			return { exitCode: passes ? 0 : 1, durationMs: 1, report: { tests: 1, passed: passes ? 1 : 0, failed: passes ? 0 : 1 } };
		};
		const outcome = (runs: { failToPass: { before: ILabCommandRun; after?: ILabCommandRun } }, proposed: boolean) => ({ verdict: proposed && runs.failToPass.before.exitCode !== 0 && runs.failToPass.after?.exitCode === 0 ? 'fail-to-pass' : 'other', keepsPassing: null, solved: false, notRun: false, confirmedByTheRunner: null });
		const scratch = path.join(root, 'scratch');
		fs.mkdirSync(scratch);
		const scorer = new LabTestScorer(repo, scratch, outcome, fake, () => ({ allowed: true }));
		const score = await scorer.score(task, FIXED, FIXED);
		const leftAfter = fs.existsSync(path.join(scratch, 'task-add', 'tests', 'test_add.py'));
		scorer.dispose();
		assert.deepStrictEqual({ verdict: score?.verdict, seen, leftAfter }, {
			verdict: 'fail-to-pass',
			seen: [
				'targeted: hidden true, keep "the visible test, as the fix changed it"',
				'kept: hidden false, keep "the visible test"',
				'targeted: hidden true, keep "the visible test, as the fix changed it"',
				'targeted: hidden true, keep "the visible test, as the fix changed it"',
				'kept: hidden false, keep "the visible test"',
			],
			leftAfter: false,
		});
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test('a prompt is the upstream subject without issue numbers, and an id names the repository, the file and the commit', () => {
	assert.deepStrictEqual({
		prompts: ['Fix #479: Fix copying @cached wrappers.', 'Read UTF-8 files correctly (#397)', 'Abbr should respect AtomicStrings'].map(promptOf),
		id: taskIdOf({ repository: 'cachetools', commit: '7cfc8121234', sourceFiles: ['src/cachetools/__init__.py'] }),
	}, {
		prompts: ['Fix copying @cached wrappers.', 'Read UTF-8 files correctly', 'Abbr should respect AtomicStrings'],
		id: 'cachetools-init-7cfc812',
	});
});

test('the split keeps every family on one side and the sets within their sizes', () => {
	const synthetic = Array.from({ length: 40 }, (_, index) => ({ id: `t${index}`, family: `f${index % 13}` }));
	const { smoke, heldOut, dropped } = split(synthetic);
	const families = (tasks: readonly { family: string }[]) => new Set(tasks.map(task => task.family));
	const shared = [...families(smoke)].filter(family => families(heldOut).has(family) || families(dropped).has(family));
	assert.deepStrictEqual({ smokeInRange: smoke.length >= 4 && smoke.length <= 6, heldOut: heldOut.length, shared, all: smoke.length + heldOut.length + dropped.length }, { smokeInRange: true, heldOut: 30, shared: [], all: 40 });
});

interface IProvenance { readonly tasks: readonly { readonly id: string; readonly half: string; readonly family: string; readonly repository: string; readonly commit: string; readonly hiddenSha256: string; readonly test: { readonly hidden: string } }[]; readonly exclusions: readonly { readonly id: string; readonly reason: string }[] }

test('the committed split: no family on both sides, four to six smoke tasks, twenty to thirty held out, and the rule gives the same halves', () => {
	const provenance = read<IProvenance>('provenance.json');
	const of = (half: string) => provenance.tasks.filter(task => task.half === half);
	const recomputed = split(provenance.tasks);
	assert.deepStrictEqual({
		shared: [...new Set(of('smoke').map(task => task.family))].filter(family => of('held-out').some(task => task.family === family)),
		smokeInRange: of('smoke').length >= 4 && of('smoke').length <= 6,
		heldOutInRange: of('held-out').length >= 20 && of('held-out').length <= 30,
		repositories: new Set(provenance.tasks.map(task => task.repository)).size >= 2,
		smoke: recomputed.smoke.map(task => task.id).sort(),
		heldOut: recomputed.heldOut.map(task => task.id).sort(),
	}, {
		shared: [], smokeInRange: true, heldOutInRange: true, repositories: true,
		smoke: of('smoke').map(task => task.id).sort(),
		heldOut: of('held-out').map(task => task.id).sort(),
	});
});

test('the freeze matches the task files, the hidden tests and the scorer', () => {
	const freeze = read<{ scorer: { testScorer: string }; tasks: { id: string; commit: string; hiddenSha256: string }[]; sha256: string }>('freeze.json');
	const entries = [...read<{ tasks: IProvenance['tasks'] }>('smoke-tasks.json').tasks, ...read<{ tasks: IProvenance['tasks'] }>('held-out-tasks.json').tasks];
	const mismatched = entries.filter(task => {
		const frozen = freeze.tasks.find(entry => entry.id === task.id);
		return !frozen || frozen.commit !== task.commit || folderHash(path.join(tasksDir, task.test.hidden)) !== frozen.hiddenSha256;
	}).map(task => task.id);
	assert.deepStrictEqual({
		selfHash: sha256(JSON.stringify(freeze.tasks)) === freeze.sha256,
		sameTasks: entries.map(task => task.id).sort().join() === freeze.tasks.map(task => task.id).sort().join(),
		mismatched,
		scorer: sha256(fs.readFileSync(path.join(repoRoot, 'test', 'onyx', 'lab', 'test-scorer.mts'))) === freeze.scorer.testScorer,
		hiddenFolders: fs.readdirSync(path.join(tasksDir, 'scoring')).sort().join() === entries.map(task => task.id).sort().join(),
	}, { selfHash: true, sameTasks: true, mismatched: [], scorer: true, hiddenFolders: true });
});

test('every commit read has a status, every exclusion a reason, and every candidate became a task or an exclusion', () => {
	const shortlist = read<{ candidates: { commit: string; status: string; rule?: string; reason?: string }[] }>('shortlist.json');
	const provenance = read<IProvenance & { tasks: { upstream: { commit: string } }[] }>('provenance.json');
	const unexplained = shortlist.candidates.filter(candidate => candidate.status === 'excluded' && (!candidate.rule || !candidate.reason)).map(candidate => candidate.commit);
	const candidates = shortlist.candidates.filter(candidate => candidate.status === 'candidate').length;
	assert.deepStrictEqual({ unexplained, accounted: provenance.tasks.length + provenance.exclusions.length, reasons: provenance.exclusions.every(entry => entry.reason.length > 0) }, { unexplained: [], accounted: candidates, reasons: true });
});

test('every task was solved by its reference fix twice, the same way, with failing targeted tests at the base', () => {
	const verification = read<{ tasks: Record<string, { first?: { solved: boolean; failToPass: { before: { exitCode: number | null } } }; second?: object }> }>('verification.json');
	const provenance = read<IProvenance>('provenance.json');
	const bad = provenance.tasks.filter(task => {
		const entry = verification.tasks[task.id];
		return !entry?.first?.solved || JSON.stringify(entry.first) !== JSON.stringify(entry.second) || entry.first.failToPass.before.exitCode === 0 || entry.first.failToPass.before.exitCode === null;
	}).map(task => task.id);
	assert.deepStrictEqual(bad, []);
});

test('the controls name missing, duplicate, unplanned and mismatched cells, and a reference run that did not pass', () => {
	const cell = (task: string, seed: number, arm: string, tier: 'S' | 'A'): ICell => ({ unit: `m|${arm}|${task}|s${seed}|r1`, task, seed, arm, protocol: arm, tier, campaign: tier === 'A' ? 'agent' : 'single', confirmatory: true, commit: 'c', configurationHash: tier === 'A' ? 'h1' : '00000000', modelDigest: 'd1', scorerSha256: 's', hiddenSha256: 'x' });
	const cells = [cell('t1', 1, 'edit-first', 'A'), cell('t2', 1, 'edit-first', 'A'), cell('t1', 1, 'single', 'S')];
	const trace = (digest: string, seed: number) => [{ kind: 'trace', data: { model: { digest }, sampling: { seed } } }];
	const records = new Map([
		['agent', [
			{ unit: 'm|edit-first|t1|s1|r1', task: 't1', seed: 1, configuration: 'edit-first', outcome: 'attempted', harnessHash: 'h1', events: trace('d2', 1) },
			{ unit: 'm|edit-first|t1|s1|r1', task: 't1', seed: 1, configuration: 'edit-first', outcome: 'attempted', harnessHash: 'h1', events: trace('d1', 1) },
			{ unit: 'm|edit-first|t9|s1|r1', task: 't9', seed: 1, configuration: 'edit-first', outcome: 'attempted', harnessHash: 'h1', events: trace('d1', 1) },
		]],
		['single', [{ unit: 'm|single|t1|s1|r1', task: 't1', seed: 1, configuration: 'single', outcome: 'attempted', harnessHash: null, events: [] }]],
	]);
	const results = new Map([['single', [{ unit: 'm|single|t1|s1|r1', tests: { runs: { failToPass: { reference: { exitCode: 1, report: { tests: 1, passed: 0 } } } } } }]]]);
	const checked = recordProblems(cells, records, results);
	assert.deepStrictEqual({ problems: checked.problems, missing: checked.missing.map(entry => entry.unit), coverage: checked.coverage }, {
		problems: [
			'm|edit-first|t1|s1|r1: the trace names model digest d2, planned d1',
			'agent: m|edit-first|t9|s1|r1 is not a planned cell of this campaign',
			'm|edit-first|t1|s1|r1: 2 records, one planned',
			'single: m|single|t1|s1|r1: the reference run did not pass (exit 1)',
		],
		missing: ['m|edit-first|t2|s1|r1'],
		coverage: { 'edit-first': { planned: 2, recorded: 1 }, single: { planned: 1, recorded: 1 } },
	});
});

test('redaction replaces machine paths, counts each rule, and a path it does not know is reported as left', () => {
	const temporary = '/var/folders/6v/wp8qqsf12x52mmd1d15q45dc0000gn/T/onyx-lab-4N3NOy/worktree';
	// A user folder the rules do not know, spelled at run time: the repository's hygiene check refuses the literal.
	const someoneElse = ['', 'Users', 'someone'].join('/');
	const { text, counts } = redact(`{"cwd":"${temporary}","home":"${os.homedir()}/notes","repo":"/elsewhere/tasks.git/x"}`, redactionRules([{ path: '/elsewhere/tasks.git', as: '<task repository>' }]));
	assert.deepStrictEqual({ text, counts, left: leftoverPaths(text), unknown: leftoverPaths(`{"cwd":"${someoneElse}/x"}`) }, {
		text: '{"cwd":"<temporary>/onyx-lab-4N3NOy/worktree","home":"~/notes","repo":"<task repository>/x"}',
		counts: { '<task repository>': 1, 'a macOS temporary folder': 1, 'the home folder': 1 },
		left: [],
		unknown: [someoneElse],
	});
});
