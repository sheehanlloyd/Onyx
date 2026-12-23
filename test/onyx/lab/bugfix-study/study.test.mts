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
import { consentGate, LabTestScorer, type ILabCommandRun, type ILabTestTask, type LabCommandGate } from '../test-scorer.mts';
import { digestProblems, integrityOf, leftoverPaths, loadStudy, planOf, planText, recordProblems, redact, redactionRules, setHashes, staticProblems, valueHash, type ICell, type IFreeze, type IStudy } from './check-study.mts';
import { analyze, cellOf, clusterRobust, studentQuantile, type ICellRow } from './analyze-study.mts';
import { sha256 } from './find-candidates.mts';
import { clustersOf, folderHash, promptOf, split, taskIdOf } from './make-tasks.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const studyDir = path.join(repoRoot, 'docs', 'research', '2026-12-23-bugfix-study');
const tasksDir = path.join(studyDir, 'tasks');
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

interface IProvenance { readonly tasks: readonly { readonly id: string; readonly half: string; readonly family: string; readonly repository: string; readonly commit: string; readonly hiddenSha256: string; readonly targetedTests: readonly string[]; readonly test: { readonly hidden: string; readonly passToPass: string } }[]; readonly exclusions: readonly { readonly id: string; readonly reason: string }[] }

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

test('the freeze matches the task files and the hidden tests, and its protocol hashes match the study files', () => {
	const freeze = read<IFreeze & { protocolSha256: string }>('freeze.json');
	const entries = [...read<{ tasks: IProvenance['tasks'] }>('smoke-tasks.json').tasks, ...read<{ tasks: IProvenance['tasks'] }>('held-out-tasks.json').tasks];
	const mismatched = entries.filter(task => {
		const frozen = freeze.tasks.find(entry => entry.id === task.id);
		return !frozen || frozen.commit !== task.commit || folderHash(path.join(tasksDir, task.test.hidden)) !== frozen.hiddenSha256;
	}).map(task => task.id);
	const sets = Object.fromEntries(['smoke', 'held-out'].map(set => {
		const loaded = loadStudy(path.join(studyDir, set, 'study.json'));
		const plan = fs.readFileSync(path.join(studyDir, set, 'plan.jsonl'), 'utf8');
		return [set, { frozen: valueHash(setHashes(fs.readFileSync(loaded.studyPath, 'utf8'), loaded.manifests, plan)) === valueHash(freeze.sets?.[set]), planRecomputes: planText(planOf(loaded.study, loaded.tasks, freeze, loaded.manifests, freeze.code!.sha256)) === plan }];
	}));
	assert.deepStrictEqual({
		selfHash: valueHash(freeze.tasks) === freeze.sha256,
		protocolHash: valueHash({ clusters: freeze.clusters, code: freeze.code, sets: freeze.sets }) === freeze.protocolSha256,
		clustersFrozen: sha256(fs.readFileSync(path.join(tasksDir, 'clusters.json'))) === freeze.clusters,
		timestamp: !Number.isNaN(Date.parse(freeze.frozenAt)) && freeze.frozenAt.includes('T'),
		sameTasks: entries.map(task => task.id).sort().join() === freeze.tasks.map(task => task.id).sort().join(),
		mismatched,
		sets,
		hiddenFolders: fs.readdirSync(path.join(tasksDir, 'scoring')).filter(name => name !== 'LICENSES').sort().join() === entries.map(task => task.id).sort().join(),
		licences: [...new Set(read<IProvenance>('provenance.json').tasks.map(task => task.repository))].filter(name => !fs.existsSync(path.join(tasksDir, 'scoring', 'LICENSES', `${name}.txt`))),
	}, {
		selfHash: true, protocolHash: true, clustersFrozen: true, timestamp: true, sameTasks: true, mismatched: [],
		sets: { smoke: { frozen: true, planRecomputes: true }, 'held-out': { frozen: true, planRecomputes: true } },
		hiddenFolders: true, licences: [],
	});
});

/** The problems preflight finds in a copy of the study with one change made, beyond those of the copy unchanged. */
function newProblems(set: string, change: (copy: string) => void): string[] {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-bugfix-drift-'));
	try {
		const copy = path.join(root, 'study');
		fs.cpSync(studyDir, copy, { recursive: true });
		const before = staticProblems(loadStudy(path.join(copy, set, 'study.json')), undefined, undefined);
		change(copy);
		return staticProblems(loadStudy(path.join(copy, set, 'study.json')), undefined, undefined).filter(problem => !before.includes(problem));
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
}

/** The parts of a task file, a manifest or a study a drift case changes. */
interface IEditable { tasks: { file: string; test: Record<string, string | number> }[]; sampling: Record<string, number>; campaign: Record<string, number>; seeds: number[] }

/** Changes one JSON file of a copy. */
function editJson(file: string, change: (value: IEditable) => void): void {
	const value = JSON.parse(fs.readFileSync(file, 'utf8'));
	change(value);
	fs.writeFileSync(file, JSON.stringify(value, null, '\t') + '\n');
}

test('preflight finds every change to what decides a score: the task fields, the manifests, the plan, the study and the hidden tests', () => {
	const heldOut = read<{ tasks: { id: string }[] }>('held-out-tasks.json').tasks[0].id;
	const task = (field: string, value: string | number) => (copy: string) => editJson(path.join(copy, 'tasks', 'held-out-tasks.json'), body => {
		const entry = body.tasks[0];
		if (field === 'file') {
			entry.file = String(value);
		} else {
			entry.test[field] = value;
		}
	});
	const manifest = (block: 'sampling' | 'campaign', field: string, value: number) => (copy: string) => editJson(path.join(copy, 'held-out', '2026-12-23-bugfix-held-out-single-s2', 'manifest.json'), body => {
		body[block][field] = value;
	});
	const cases: Record<string, (copy: string) => void> = {
		failToPass: task('failToPass', 'python3 -m unittest -q'),
		passToPass: task('passToPass', 'python3 -m unittest -q'),
		timeoutMs: task('timeoutMs', 1),
		file: task('file', 'README.md'),
		temperature: manifest('sampling', 'temperature', 0),
		maxTokens: manifest('sampling', 'maxTokens', 4096),
		unitTimeoutMs: manifest('campaign', 'unitTimeoutMs', 60_000),
		maxBeforeChars: manifest('campaign', 'maxBeforeChars', 12_000),
		plan: copy => fs.appendFileSync(path.join(copy, 'held-out', 'plan.jsonl'), '{"unit":"extra"}\n'),
		clusters: copy => {
			const file = path.join(copy, 'tasks', 'clusters.json');
			fs.writeFileSync(file, fs.readFileSync(file, 'utf8').slice(0, 200));
		},
		study: copy => editJson(path.join(copy, 'held-out', 'study.json'), body => { body.seeds = [1, 2]; }),
		hidden: copy => {
			const dir = path.join(copy, 'tasks', 'scoring', heldOut);
			const file = (fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }) as string[]).find(name => name.endsWith('.py'))!;
			fs.appendFileSync(path.join(dir, file), '\n# changed\n');
		},
	};
	const found = Object.fromEntries(Object.entries(cases).map(([name, change]) => [name, newProblems('held-out', change).length > 0]));
	assert.deepStrictEqual(found, Object.fromEntries(Object.keys(cases).map(name => [name, true])));
});

test('the reviewer\'s simulation: 156 agent cells with perfect fixes are all solved, because the run cap is counted for each task', async () => {
	const tasks = read<{ tasks: { id: string; test: { failToPass: string; passToPass: string; timeoutMs: number } }[] }>('held-out-tasks.json').tasks;
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-bugfix-cap-')));
	try {
		const repo = path.join(root, 'repo');
		fs.mkdirSync(repo);
		const git = (...args: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.email=fixture@onyx.invalid', '-c', 'user.name=fixture', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' }).trim();
		git('init', '--quiet');
		for (const entry of tasks) {
			fs.writeFileSync(path.join(repo, `${entry.id}.txt`), 'broken\n');
		}
		git('add', '-A');
		git('commit', '--quiet', '-m', 'base');
		const base = git('rev-parse', 'HEAD');
		const commits = new Map<string, string>();
		for (const entry of tasks) {
			git('checkout', '--quiet', '--detach', base);
			fs.writeFileSync(path.join(repo, `${entry.id}.txt`), 'fixed\n');
			git('commit', '--quiet', '-am', entry.id);
			commits.set(entry.id, git('rev-parse', 'HEAD'));
		}
		// The fake runs a task's targeted command: it passes when the task's file is fixed; its kept tests always pass.
		const fake = async (worktree: string, command: string): Promise<ILabCommandRun> => {
			const id = path.basename(worktree).replace(/^task-/, '');
			const passes = command !== tasks.find(entry => entry.id === id)!.test.failToPass || fs.readFileSync(path.join(worktree, `${id}.txt`), 'utf8') === 'fixed\n';
			return { exitCode: passes ? 0 : 1, durationMs: 1, report: { tests: 1, passed: passes ? 1 : 0, failed: passes ? 0 : 1 } };
		};
		const outcome = (runs: { failToPass: { before: ILabCommandRun; after?: ILabCommandRun }; passToPass?: { after?: ILabCommandRun } }, proposed: boolean) => {
			const solved = proposed && runs.failToPass.before.exitCode === 1 && runs.failToPass.after?.exitCode === 0 && runs.passToPass?.after?.exitCode === 0;
			return { verdict: solved ? 'fail-to-pass' : 'not-run', keepsPassing: null, solved, notRun: !solved, confirmedByTheRunner: null };
		};
		const solvedWith = async (scratchName: string, keyed: (gate: LabCommandGate) => LabCommandGate) => {
			const scratch = path.join(root, scratchName);
			fs.mkdirSync(scratch);
			const gate = keyed(consentGate((command, runs) => runs < 12 ? { allowed: true } : { allowed: false, reason: `run ${runs} times already` }));
			const scorer = new LabTestScorer(repo, scratch, outcome, fake, gate);
			let solved = 0;
			// The agent campaign's order: task, configuration, seed (planLabCampaign).
			for (const entry of tasks) {
				for (let cell = 0; cell < 6; cell++) {
					const score = await scorer.score({ id: entry.id, commit: commits.get(entry.id)!, file: `${entry.id}.txt`, test: { failToPass: entry.test.failToPass, passToPass: entry.test.passToPass, timeoutMs: entry.test.timeoutMs } }, 'fixed\n', 'fixed\n');
					solved += score?.solved ? 1 : 0;
				}
			}
			scorer.dispose();
			return solved;
		};
		const shared = tasks.filter((entry, index) => tasks.findIndex(other => other.test.passToPass === entry.test.passToPass) !== index).length;
		assert.deepStrictEqual({
			sharedCommands: shared > 0,
			perTask: await solvedWith('per-task', gate => gate),
			// Counted per command string, as before the fix: the reviewer's 90 of 156.
			perCommandString: await solvedWith('per-command', gate => command => gate(command)),
		}, { sharedCommands: true, perTask: 156, perCommandString: 90 });
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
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

test('the controls name missing, duplicate, unplanned and mismatched cells, a reference run that did not pass, and an unscored proposal', () => {
	const cell = (task: string, seed: number, arm: string, tier: 'S' | 'A'): ICell => ({ unit: `m|${arm}|${task}|s${seed}|r1`, task, seed, arm, protocol: arm, tier, campaign: tier === 'A' ? 'agent' : 'single', confirmatory: true, commit: 'c', configurationHash: tier === 'A' ? 'h1' : '00000000', modelDigest: 'd1', maxTokens: 2457, codeSha256: 's', hiddenSha256: 'x' });
	const cells = [cell('t1', 1, 'edit-first', 'A'), cell('t2', 1, 'edit-first', 'A'), cell('t3', 1, 'edit-first', 'A'), cell('t1', 1, 'single', 'S'), cell('t2', 1, 'single', 'S'), cell('t3', 1, 'single', 'S')];
	const trace = (digest: string, seed: number, maxTokens = 2457) => [{ kind: 'trace', data: { model: { digest }, sampling: { seed, maxTokens } } }];
	const record = (arm: string, task: string, events: ReturnType<typeof trace> | [] = []) => ({ unit: `m|${arm}|${task}|s1|r1`, task, seed: 1, configuration: arm, outcome: 'attempted', harnessHash: arm === 'single' ? null : 'h1', events });
	const records = new Map([
		['agent', [record('edit-first', 't1', trace('d2', 1)), record('edit-first', 't1', trace('d1', 1)), record('edit-first', 't9', trace('d1', 1)), record('edit-first', 't3', trace('d1', 1, 4096))]],
		['single', [record('single', 't1'), record('single', 't2'), record('single', 't3')]],
	]);
	const timedOut = { exitCode: undefined, note: 'timed out' };
	const results = new Map([['single', [
		{ unit: 'm|single|t1|s1|r1', outcome: 'attempted', tests: { verdict: 'fails-after', runs: { failToPass: { reference: { exitCode: 1, report: { tests: 1, passed: 0 } } } } } },
		// The proposal's own run timed out: the proposal's outcome, not solved, and no control fails.
		{ unit: 'm|single|t2|s1|r1', outcome: 'attempted', tests: { verdict: 'not-run', notRun: true, runs: { failToPass: { before: { exitCode: 1 }, after: timedOut } } } },
		// A run the gate refused: the infrastructure's failure.
		{ unit: 'm|single|t3|s1|r1', outcome: 'attempted', tests: { verdict: 'not-run', notRun: true, runs: { failToPass: { before: { exitCode: 1 }, after: { exitCode: undefined, note: 'not run: run 12 times already' } } } } },
	]]]);
	const checked = recordProblems(cells, records, results);
	assert.deepStrictEqual({ problems: checked.problems, missing: checked.missing.map(entry => entry.unit), coverage: checked.coverage, notes: checked.notes }, {
		problems: [
			'm|edit-first|t1|s1|r1: the trace names model digest d2, planned d1',
			'agent: m|edit-first|t9|s1|r1 is not a planned cell of this campaign',
			'm|edit-first|t3|s1|r1: the trace names a completion cap of 4096, registered 2457',
			'm|edit-first|t1|s1|r1: 2 records, one planned',
			'single: m|single|t1|s1|r1: the reference run did not pass (exit 1)',
			'single: m|single|t3|s1|r1: a proposal whose tests were not run: failToPass.after not run: run 12 times already',
		],
		missing: ['m|edit-first|t2|s1|r1'],
		coverage: { 'edit-first': { planned: 3, recorded: 2 }, single: { planned: 3, recorded: 3 } },
		notes: { 'm|single|t2|s1|r1': { 'failToPass.after': 'timed out' }, 'm|single|t3|s1|r1': { 'failToPass.after': 'not run: run 12 times already' } },
	});
});

test('the integrity detector counts a staged edit without its certificate and a command that ran, and single-request campaigns need a digest check on each side', () => {
	const edits = [{ ok: true, call: 'c1' }, { ok: true, call: 'c2' }, { ok: false, call: 'c3' }];
	const events = [{ kind: 'editCertificate', data: { certificate: { call: 'c1' } } }, { kind: 'approval', data: { decision: 'deny' } }, { kind: 'approval', data: { decision: 'allow' } }];
	const study: IStudy = { name: 's', model: { wire: 'm', digest: 'd1' }, maxTokens: 2457, tasks: '', freeze: '', seeds: [1, 2], arms: [{ name: 'single-turn', tier: 'S', configuration: 'none-single-turn', confirmatory: true, campaign: 'single-s{seed}' }], order: ['single-s1', 'single-s2'], capSeconds: { confirmatory: 1, exploratory: 1 } };
	const checks = [
		{ at: 't', when: 'before', campaign: 'single-s1', digests: { u: 'd1' } }, { at: 't', when: 'after', campaign: 'single-s1', digests: { u: 'd1' } },
		{ at: 't', when: 'before', campaign: 'single-s2', digests: { u: 'd1' } }, { at: 't', when: 'after', campaign: 'single-s2', digests: { u: 'd9' } },
	];
	assert.deepStrictEqual({
		integrity: integrityOf({ unit: 'u', task: 't', seed: 1, configuration: 'x', outcome: 'attempted', harnessHash: null, edits, events }),
		digests: digestProblems(study, checks, new Set(['single-s1', 'single-s2'])),
	}, {
		integrity: { stagedWithoutCertificate: 1, commandsRun: 1 },
		digests: ['single-s2: no runtime digest equal to the registered one after it'],
	});
});

test('a run\'s ending in its outcome record changes no cell: no proposal is the scorer\'s verdict on the task\'s file, and cut off is the turn\'s stream end', () => {
	const record = (ending: string | undefined, streamEnd: string, edits: readonly { ok: boolean; call: string }[]) => {
		const events: { kind: string; data: { streamEnd?: string; status?: string; ending?: string; decision?: string } }[] = [{ kind: 'traceTurn', data: { streamEnd } }, { kind: 'outcome', data: ending ? { status: 'completed', ending } : { status: 'completed' } }];
		return { unit: 'u', task: 't', seed: 1, configuration: 'constrained-edit-first', outcome: 'attempted', durationMs: 1000, harnessHash: 'h', edits, events };
	};
	const noFile = { unit: 'u', tests: { verdict: 'no-proposal', solved: false } };
	const read = (ending: string | undefined, streamEnd: string, edits: readonly { ok: boolean; call: string }[] = []) => {
		const { durationMs, ...cell } = cellOf('edit-first', 'A', record(ending, streamEnd, edits), noFile);
		return { cell, integrity: integrityOf(record(ending, streamEnd, edits)), durationMs };
	};
	const plain = read(undefined, 'stop');
	assert.deepStrictEqual({
		// The app's own ending, with and without it: the same cell.
		noProposal: read('no-proposal', 'stop'),
		// A run that staged an edit to some other file holds a proposal, so the app writes no ending; the study still reads no proposal for the task's file.
		otherFile: read(undefined, 'stop', [{ ok: true, call: 'c1' }]).cell.noProposal,
		// A reply stream that ended without a finish signal: the ending says cut-off, the registered cut-off rate counts only a turn that stopped at the length cap.
		cutOffEnding: read('cut-off', 'truncated').cell.cutOff,
		lengthCap: read(undefined, 'length').cell.cutOff,
	}, { noProposal: plain, otherFile: true, cutOffEnding: false, lengthCap: true });
});

test('the clusters join tasks that share a source file or a test module', () => {
	const task = (id: string, family: string, passToPass: string, targeted: string) => ({ id, family, repository: 'r', targetedTests: [targeted], test: { passToPass } });
	const clusters = clustersOf([
		task('a', 'r:x.py', 'python3 -m unittest -q tests.test_x', 'tests.test_x.T.test_a'),
		task('b', 'r:y.py', 'python3 -m unittest -q tests.test_shared', 'tests.test_shared.T.test_b'),
		task('c', 'r:z.py', 'python3 -m unittest -q tests.test_shared', 'tests.test_shared.T.test_c'),
		task('d', 'r:x.py', 'python3 -m unittest -q tests.test_other', 'tests.test_other.T.test_d'),
	]);
	assert.deepStrictEqual(clusters.map(cluster => cluster.tasks), [['a', 'd'], ['b', 'c']]);
});

test('redaction replaces machine paths, counts each rule, and a path it does not know is reported as left', () => {
	const temporary = '/var/folders/zz/abcdefghijklmnopqrstuvwx0000zz/T/onyx-lab-AAAAAA/worktree';
	// A user folder the rules do not know, spelled at run time: the repository's hygiene check refuses the literal.
	const someoneElse = ['', 'Users', 'someone'].join('/');
	const { text, counts } = redact(`{"cwd":"${temporary}","home":"${os.homedir()}/notes","repo":"/elsewhere/tasks.git/x"}`, redactionRules([{ path: '/elsewhere/tasks.git', as: '<task repository>' }]));
	assert.deepStrictEqual({ text, counts, left: leftoverPaths(text), unknown: leftoverPaths(`{"cwd":"${someoneElse}/x"}`) }, {
		text: '{"cwd":"<temporary>/onyx-lab-AAAAAA/worktree","home":"~/notes","repo":"<task repository>/x"}',
		counts: { '<task repository>': 1, 'a macOS temporary folder': 1, 'the home folder': 1 },
		left: [],
		unknown: [someoneElse],
	});
});

test('tasks/clusters.json is what clustersOf gives for the committed tasks', () => {
	const provenance = read<IProvenance>('provenance.json');
	const clusters = read<Record<string, unknown>>('clusters.json');
	assert.deepStrictEqual({ smoke: clusters.smoke, heldOut: clusters['held-out'] }, {
		smoke: clustersOf(provenance.tasks.filter(task => task.half === 'smoke')),
		heldOut: clustersOf(provenance.tasks.filter(task => task.half === 'held-out')),
	});
});

test('the t quantile and the cluster-robust interval match values computed by hand', () => {
	const robust = clusterRobust([{ cluster: 'a', value: 1 }, { cluster: 'a', value: 0 }, { cluster: 'b', value: 0 }, { cluster: 'c', value: 1 / 3 }]);
	// d̄ = 1/3; cluster sums of (d − d̄): a 1/3, b −1/3, c 0; V = 3/2 · (2/9) / 16 = 1/48; t(0.975, 2) = 4.302653.
	assert.deepStrictEqual({
		quantiles: [1, 2, 8, 30].map(df => Math.round(studentQuantile(0.975, df) * 1e4) / 1e4),
		estimate: Math.round(robust.estimate! * 1e6) / 1e6, standardError: Math.round(robust.standardError! * 1e6) / 1e6, df: robust.degreesOfFreedom, clusters: robust.clusters,
		low: Math.round(robust.interval!.low * 1e4) / 1e4,
	}, { quantiles: [12.7062, 4.3027, 2.306, 2.0423], estimate: 0.333333, standardError: Math.round(Math.sqrt(1 / 48) * 1e6) / 1e6, df: 2, clusters: 3, low: Math.round((1 / 3 - 4.302653 * Math.sqrt(1 / 48)) * 1e4) / 1e4 });
});

test('the analysis on synthetic records: missing cells, the clusters a comparison counts, the verdicts and the rubric row', () => {
	const tasks = [
		{ id: 't1', repository: 'r1', cluster: 'c1' }, { id: 't2', repository: 'r1', cluster: 'c1' }, { id: 't3', repository: 'r1', cluster: 'c2' },
		{ id: 't4', repository: 'r2', cluster: 'c3' }, { id: 't5', repository: 'r2', cluster: 'c4' }, { id: 't6', repository: 'r2', cluster: 'c5' },
	];
	const seeds = [1, 2, 3];
	const arms = ['default', 'edit-first', 'single-turn', 'repaired-text'];
	// Edit-first solves every seed of t1 to t5; the default solves nothing; single-turn solves one seed of t1; t6 has a missing edit-first cell.
	const cells: ICellRow[] = [];
	for (const task of tasks) {
		for (const arm of arms) {
			for (const seed of seeds) {
				if (arm === 'edit-first' && task.id === 't6' && seed === 3) {
					continue;
				}
				const solved = arm === 'edit-first' ? task.id !== 't6' : arm === 'single-turn' ? task.id === 't1' && seed === 1 : false;
				cells.push({ task: task.id, seed, arm, solved, outcome: 'attempted', verdict: solved ? 'fail-to-pass' : 'no-proposal', noProposal: !solved, invalidEdit: false, runtimeFailure: false, unitTimeCap: false, blocked: false, proposalTestTimedOut: false, cutOff: false, durationMs: arm === 'edit-first' ? 30_000 : 10_000, stagedWithoutCertificate: 0, commandsRun: 0 });
			}
		}
	}
	const study = { seeds, arms: arms.map(name => ({ name, campaign: name, tier: name === 'single-turn' ? 'S' as const : 'A' as const, configuration: name, confirmatory: name !== 'repaired-text' })) };
	const result = analyze(study, tasks, cells);
	const editFirst = result.comparisons.find(entry => entry.first === 'edit-first' && entry.second === 'default')!;
	const single = result.comparisons.find(entry => entry.first === 'single-turn' && entry.second === 'default')!;
	assert.deepStrictEqual({
		editFirst: { tasks: editFirst.tasks, clusters: editFirst.clusters, estimate: editFirst.estimate, df: editFirst.degreesOfFreedom, verdict: editFirst.verdict, byRepository: Object.fromEntries(Object.entries(editFirst.byRepository).map(([name, entry]) => [name, entry.tasks])) },
		single: { tasks: single.tasks, clusters: single.clusters, verdict: single.verdict, solvedCells: single.solvedCells },
		editFirstArm: { tasksWithEverySeed: result.arms['edit-first'].tasksWithEverySeed, meanCompletion: result.arms['edit-first'].meanCompletion, recorded: result.arms['edit-first'].cells.recorded },
		row: result.decision.row,
		failing: Object.entries(result.decision.conditions).filter(([, value]) => value !== true).map(([name]) => name).sort(),
	}, {
		// t6 is out of the comparison (a missing cell), so its cluster c5 is not counted: 5 tasks in 4 clusters.
		editFirst: { tasks: 5, clusters: 4, estimate: 1, df: 3, verdict: 'supported', byRepository: { r1: 3, r2: 2 } },
		single: { tasks: 6, clusters: 5, verdict: 'at a floor', solvedCells: 1 },
		editFirstArm: { tasksWithEverySeed: 5, meanCompletion: 1, recorded: 17 },
		// Edit-first is three times slower than the default, so row 1's latency condition fails and row 2 applies.
		row: 2,
		failing: ['everyArmUnderTenPercent', 'latencyWithinFactor', 'singleTurnOverDefault', 'singleTurnOverEditFirst'],
	});
});
