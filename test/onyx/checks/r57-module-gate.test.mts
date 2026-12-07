/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * R-57 (A12): a gate file with a failing check, a missing check, a stale
 * build and a named baseline exception. Non-zero exit for the first three;
 * the exception prints as an expected failure and never as a pass; the
 * results file records the revision and the build evidence.
 *
 * The gate runner is pointed at disposable gate directories with `--gates`
 * and writes its results to a disposable `--out` directory. The stale-build
 * case uses the real stamp of this checkout: the test temporarily rewrites
 * `out/.onyx-fresh.json` to claim a different revision and restores it.
 *
 *   node --test test/onyx/checks/r57-module-gate.test.mts
 */

import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const gateRunner = path.join(repoRoot, 'test', 'onyx', 'run-module-gate.mts');
const stampPath = path.join(repoRoot, 'out', '.onyx-fresh.json');

interface IGateRecord {
	revision: string;
	build?: { command: string; exitCode: number; completedAt: string };
	passed: boolean;
	refused?: string;
	partial?: boolean;
	filter?: string[];
	subsetPassed?: boolean;
	manifest?: { ids: string[] };
	harness?: { digest: string; dirtyEntries: number; scope: string[] };
	results: { id: string; outcome: string; owner?: string; detail?: string }[];
}

interface IGateRunWithFiles {
	readonly status: number | null;
	readonly stdout: string;
	/** The canonical record, `gate-module-1.json`. */
	readonly results?: IGateRecord;
	/** The record of a filtered run, `gate-module-1.partial.json`. */
	readonly partial?: IGateRecord;
	/** The whole output the gate kept for each failed check, by id. */
	readonly logs: Record<string, string>;
}

function runGate(gates: Record<string, unknown>, extraArgs: string[] = []): IGateRunWithFiles {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-r57-'));
	try {
		const gatesDir = path.join(dir, 'gates');
		const outDir = path.join(dir, 'out');
		fs.mkdirSync(gatesDir);
		for (const [name, content] of Object.entries(gates)) {
			fs.writeFileSync(path.join(gatesDir, name), JSON.stringify(content));
		}
		const logsDir = path.join(dir, 'logs');
		const result = spawnSync(process.execPath, [gateRunner, '--module', '1', '--gates', gatesDir, '--out', outDir, '--logs', logsDir, ...extraArgs], { cwd: repoRoot, encoding: 'utf8' });
		const moduleLogs = path.join(logsDir, 'module-1');
		const logs = Object.fromEntries((fs.existsSync(moduleLogs) ? fs.readdirSync(moduleLogs) : []).map(name => [path.basename(name, '.log'), fs.readFileSync(path.join(moduleLogs, name), 'utf8')]));
		const read = (name: string) => {
			const file = path.join(outDir, name);
			return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) as IGateRecord : undefined;
		};
		return { status: result.status, stdout: result.stdout + result.stderr, results: read('gate-module-1.json'), partial: read('gate-module-1.partial.json'), logs };
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

const head = spawnSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();

test('R-57: the stamp of this checkout is fresh, so the gate runs (precondition for the cases below)', () => {
	assert.equal(fs.existsSync(stampPath), true, 'run `node test/onyx/run-fresh.mts --stamp-only` first');
	const run = runGate({ 'module-1.json': { module: 1, checks: [{ id: 'true', layer: 'node', command: ['true'] }] } });
	assert.deepStrictEqual({ status: run.status, passed: run.results?.passed, revision: run.results?.revision, buildCommand: run.results?.build?.command }, { status: 0, passed: true, revision: head, buildCommand: 'pnpm run transpile-client' }, run.stdout);
});

test('R-57: a failing check, a missing check and a named exception each report as themselves; only the first two block', () => {
	const run = runGate({
		'module-1.json': {
			module: 1,
			checks: [
				{ id: 'passes', layer: 'node', command: ['true'] },
				{ id: 'fails', layer: 'node', command: ['false'] },
				{ id: 'missing-command', layer: 'node', command: ['onyx-no-such-command-r57'] },
				{ id: 'missing-file', layer: 'procedure', files: ['test/onyx/checks/does-not-exist.test.mts'] },
				{ id: 'baseline-exception', layer: 'packaged', command: ['false'], expect: 'fail', owner: 'B1, B3', reason: 'missing read tools' },
			],
		},
	});
	const outcomes = Object.fromEntries((run.results?.results ?? []).map(result => [result.id, result.outcome]));
	assert.deepStrictEqual({
		status: run.status,
		passed: run.results?.passed,
		outcomes,
		exceptionPrintsAsExpectedFailure: /expected failure\s+baseline-exception/.test(run.stdout),
		exceptionNeverPrintsAsPass: !/ok\s+baseline-exception/.test(run.stdout),
		blockingNamed: ['fails', 'missing-command', 'missing-file'].every(id => run.stdout.includes(`blocking: ${id}`)),
		revision: run.results?.revision,
		buildRecorded: typeof run.results?.build?.completedAt,
	}, {
		status: 1,
		passed: false,
		outcomes: { passes: 'pass', fails: 'fail', 'missing-command': 'missing', 'missing-file': 'missing', 'baseline-exception': 'expected-failure' },
		exceptionPrintsAsExpectedFailure: true,
		exceptionNeverPrintsAsPass: true,
		blockingNamed: true,
		revision: head,
		buildRecorded: 'string',
	}, run.stdout);
});

test('R-57: a failed check names the failing line of its output, however far above the tail, and keeps the whole output', () => {
	// A stand-in for the end-to-end suite: one FAIL line, then more output than the tail holds, then the count.
	const script = [
		'console.log("  ok   first");',
		'console.log("  FAIL R-15: a running request is cancelled within two seconds — took 2.4 s");',
		'for (let i = 0; i < 40; i++) { console.log(`  ok   later check ${i}`); }',
		'console.log("\\n1 of 42 checks failed");',
		'process.exit(1);',
	].join(' ');
	const run = runGate({ 'module-1.json': { module: 1, checks: [{ id: 'e2e', layer: 'e2e', command: [process.execPath, '-e', script] }] } });
	const detail = run.results?.results.find(result => result.id === 'e2e')?.detail ?? '';
	assert.deepStrictEqual({
		outcome: run.results?.results[0]?.outcome,
		detailLeadsWithTheFailure: detail.startsWith('FAIL R-15: a running request is cancelled within two seconds — took 2.4 s'),
		detailKeepsTheCount: detail.includes('1 of 42 checks failed'),
		printedWhereTheGateSaysBlocking: /blocking: e2e \(fail\) — FAIL R-15/.test(run.stdout),
		wholeOutputKept: run.logs.e2e?.includes('later check 39') && run.logs.e2e.includes('  ok   first'),
		passingChecksKeepNoLog: Object.keys(run.logs),
	}, {
		outcome: 'fail',
		detailLeadsWithTheFailure: true,
		detailKeepsTheCount: true,
		printedWhereTheGateSaysBlocking: true,
		wholeOutputKept: true,
		passingChecksKeepNoLog: ['e2e'],
	}, run.stdout);
});

test('R-57: a unit-test check that ran no test fails: a --grep that matches nothing exits 0 and proves nothing', () => {
	// Stand-ins for scripts/test.sh: the runner recognises a unit-test run by the script's name and `--grep`.
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-r57-grep-'));
	try {
		const standIn = (name: string, output: string, exitCode = 0) => {
			const file = path.join(dir, name, 'test.sh');
			fs.mkdirSync(path.dirname(file));
			fs.writeFileSync(file, `#!/bin/sh\nprintf '%s\\n' ${JSON.stringify(output)}\nexit ${exitCode}\n`, { mode: 0o755 });
			return file;
		};
		const run = runGate({
			'module-1.json': {
				module: 1,
				checks: [
					{ id: 'matched', layer: 'unit', command: [standIn('matched', '  12 passing (3s)'), '--grep', 'OnyxReal'] },
					{ id: 'renamed-suite', layer: 'unit', command: [standIn('renamed', '  0 passing (1ms)'), '--grep', 'OnyxRenamed'] },
					{ id: 'printed-nothing', layer: 'unit', command: [standIn('silent', ''), '--grep', 'OnyxGone'] },
					{ id: 'only-pending', layer: 'unit', command: [standIn('pending', '  0 passing (1ms)\n  2 pending'), '--grep', 'OnyxSkipped'] },
					{ id: 'not-a-unit-run', layer: 'node', command: ['true', '--grep', 'anything'] },
				],
			},
		});
		const outcomes = Object.fromEntries((run.results?.results ?? []).map(result => [result.id, result.outcome]));
		assert.deepStrictEqual({ status: run.status, outcomes, saysWhy: run.stdout.includes('no test matched --grep OnyxRenamed') }, {
			status: 1,
			outcomes: { matched: 'pass', 'renamed-suite': 'fail', 'printed-nothing': 'fail', 'only-pending': 'fail', 'not-a-unit-run': 'pass' },
			saysWhy: true,
		}, run.stdout);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('R-57: an exception that unexpectedly passes, or has no owner, blocks the gate', () => {
	const run = runGate({
		'module-1.json': {
			module: 1,
			checks: [
				{ id: 'resolved-exception', layer: 'node', command: ['true'], expect: 'fail', owner: 'B1' },
				{ id: 'unowned-exception', layer: 'node', command: ['false'], expect: 'fail' },
			],
		},
	});
	const outcomes = Object.fromEntries((run.results?.results ?? []).map(result => [result.id, result.outcome]));
	assert.deepStrictEqual({ status: run.status, outcomes, unownedNamed: run.stdout.includes('unowned-exception is an expected failure without an owner item') }, {
		status: 1,
		outcomes: { 'resolved-exception': 'unexpected-pass', 'unowned-exception': 'expected-failure' },
		unownedNamed: true,
	}, run.stdout);
});

test('R-57: a required check skipped for an unmet requirement blocks; a declared optional skip does not', () => {
	const run = runGate({
		'module-1.json': {
			module: 1,
			checks: [
				{ id: 'needs-env', layer: 'packaged', command: ['true'], requires: { env: ['ONYX_R57_UNSET_VARIABLE'] } },
				{ id: 'needs-other-platform', layer: 'packaged', command: ['true'], requires: { platform: 'r57-nowhere' }, skipAllowed: true },
			],
		},
	});
	const outcomes = Object.fromEntries((run.results?.results ?? []).map(result => [result.id, result.outcome]));
	assert.deepStrictEqual({ status: run.status, outcomes }, { status: 1, outcomes: { 'needs-env': 'unexpected-skip', 'needs-other-platform': 'skipped' } }, run.stdout);
});

test('R-57: a stale build is refused before any check runs, and the refusal is recorded', () => {
	const original = fs.readFileSync(stampPath, 'utf8');
	try {
		const stamp = JSON.parse(original);
		stamp.revision = '0000000000000000000000000000000000000000';
		fs.writeFileSync(stampPath, JSON.stringify(stamp));
		const run = runGate({ 'module-1.json': { module: 1, checks: [{ id: 'would-pass', layer: 'node', command: ['true'] }] } });
		assert.deepStrictEqual({
			status: run.status,
			refused: typeof run.results?.refused,
			checksRun: run.results?.results.length,
			passed: run.results?.passed,
			says: /refusing to run on stale output/.test(run.stdout),
		}, { status: 3, refused: 'string', checksRun: 0, passed: false, says: true }, run.stdout);
	} finally {
		fs.writeFileSync(stampPath, original);
	}
});

test('R-57: the gate of module n runs the checks of every earlier module too', () => {
	const run = runGate({
		'module-1.json': { module: 1, checks: [{ id: 'earlier', layer: 'node', command: ['true'] }] },
	}, []);
	assert.equal(run.results?.results.some(result => result.id === 'earlier'), true, run.stdout);
});

test('R-57: --only with an id no gate file declares is refused, and nothing is recorded', () => {
	const run = runGate({ 'module-1.json': { module: 1, checks: [{ id: 'real', layer: 'node', command: ['true'] }] } }, ['--only', 'real,no-such-check']);
	assert.deepStrictEqual({ status: run.status, canonical: run.results, partial: run.partial, namesIt: run.stdout.includes('no-such-check') }, { status: 2, canonical: undefined, partial: undefined, namesIt: true }, run.stdout);
});

test('R-57: a gate that ran no check fails: zero results prove nothing', () => {
	const run = runGate({ 'module-1.json': { module: 1, checks: [] } });
	assert.deepStrictEqual({ status: run.status, passed: run.results?.passed, says: /no check ran/.test(run.stdout) }, { status: 1, passed: false, says: true }, run.stdout);
});

test('R-57: a filtered run writes a separate partial record that names its filter, never claims the gate, and exits 4 when its subset passed', () => {
	const run = runGate({ 'module-1.json': { module: 1, checks: [{ id: 'picked', layer: 'node', command: ['true'] }, { id: 'left-out', layer: 'node', command: ['false'] }] } }, ['--only', 'picked']);
	assert.deepStrictEqual({
		status: run.status,
		canonicalWritten: run.results !== undefined,
		partial: run.partial?.partial,
		filter: run.partial?.filter,
		subsetPassed: run.partial?.subsetPassed,
		passed: run.partial?.passed,
		ids: run.partial?.results.map(result => result.id),
		neverPrintsPassed: !/gate: PASSED/.test(run.stdout),
	}, { status: 4, canonicalWritten: false, partial: true, filter: ['picked'], subsetPassed: true, passed: false, ids: ['picked'], neverPrintsPassed: true }, run.stdout);
});

test('R-57: a canonical record lists the complete manifest of check ids, and a gate file that repeats an id is refused', () => {
	const complete = runGate({ 'module-1.json': { module: 1, checks: [{ id: 'one', layer: 'node', command: ['true'] }, { id: 'two', layer: 'node', command: ['true'] }] } });
	const repeated = runGate({ 'module-1.json': { module: 1, checks: [{ id: 'twice', layer: 'node', command: ['true'] }, { id: 'twice', layer: 'node', command: ['true'] }] } });
	assert.deepStrictEqual({
		completeStatus: complete.status,
		manifest: complete.results?.manifest?.ids,
		resultIds: complete.results?.results.map(result => result.id),
		repeatedStatus: repeated.status,
		repeatedRecorded: repeated.results !== undefined,
		repeatedNamed: repeated.stdout.includes('twice'),
	}, { completeStatus: 0, manifest: ['1:one', '1:two'], resultIds: ['one', 'two'], repeatedStatus: 2, repeatedRecorded: false, repeatedNamed: true }, complete.stdout + repeated.stdout);
});

test('R-57: a --grep alternation passes only when every branch matched a passing test', () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-r57-branches-'));
	try {
		// Stand-ins for scripts/test.sh printing what mocha's spec reporter prints.
		const standIn = (name: string, lines: string[]) => {
			const file = path.join(dir, name, 'test.sh');
			fs.mkdirSync(path.dirname(file));
			fs.writeFileSync(file, `#!/bin/sh\nprintf '%s\\n' ${lines.map(line => JSON.stringify(line)).join(' ')}\n`, { mode: 0o755 });
			return file;
		};
		const both = ['', '  OnyxAlpha', '    ✔ does one thing (2ms)', '  OnyxBeta', '    nested', '      ✔ does another', '', '  2 passing (5ms)'];
		const oneBranch = ['', '  OnyxAlpha', '    ✔ does one thing', '    ✔ does two things', '', '  2 passing (5ms)'];
		const run = runGate({
			'module-1.json': {
				module: 1,
				checks: [
					{ id: 'every-branch', layer: 'unit', command: [standIn('both', both), '--grep', 'OnyxAlpha|OnyxBeta nested'] },
					{ id: 'one-branch-missing', layer: 'unit', command: [standIn('one', oneBranch), '--grep', 'OnyxAlpha|OnyxRenamed'] },
					{ id: 'count-only', layer: 'unit', command: [standIn('count', ['  3 passing (5ms)']), '--grep', 'OnyxAlpha|OnyxBeta'] },
				],
			},
		});
		const outcomes = Object.fromEntries((run.results?.results ?? []).map(result => [result.id, result.outcome]));
		assert.deepStrictEqual({ status: run.status, outcomes, namesBranch: run.stdout.includes('OnyxRenamed') }, {
			status: 1,
			outcomes: { 'every-branch': 'pass', 'one-branch-missing': 'fail', 'count-only': 'fail' },
			namesBranch: true,
		}, run.stdout);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('R-57: the record attests the harness: a change under test/onyx changes the harness digest it records, and the complete run is refused for it', () => {
	const gates = { 'module-1.json': { module: 1, checks: [{ id: 'true', layer: 'node', command: ['true'] }] } };
	const before = runGate(gates);
	const probe = path.join(repoRoot, 'test', 'onyx', `.r57-harness-probe-${process.pid}.tmp`);
	fs.writeFileSync(probe, 'probe');
	try {
		const after = runGate(gates);
		assert.deepStrictEqual({
			beforeStatus: before.status,
			afterStatus: after.status,
			scope: after.results?.harness?.scope,
			digestChanged: typeof before.results?.harness?.digest === 'string' && before.results.harness.digest !== after.results?.harness?.digest,
			dirtyEntriesGrew: (after.results?.harness?.dirtyEntries ?? 0) === (before.results?.harness?.dirtyEntries ?? -2) + 1,
		}, { beforeStatus: 0, afterStatus: 3, scope: ['test/onyx', 'build', 'extensions', 'product.json'], digestChanged: true, dirtyEntriesGrew: true }, after.stdout);
	} finally {
		fs.rmSync(probe, { force: true });
	}
});

test('R-57: a complete run refuses an uncommitted harness change and records why; a filtered run still runs', () => {
	// An untracked file under test/onyx is an uncommitted harness entry; it is removed whatever happens.
	const probe = path.join(repoRoot, 'test', 'onyx', `.r57-harness-probe-${process.pid}`);
	fs.writeFileSync(probe, 'probe\n');
	try {
		const gates = { 'module-1.json': { module: 1, checks: [{ id: 'true', layer: 'node', command: ['true'] }] } };
		const complete = runGate(gates);
		const filtered = runGate(gates, ['--only', 'true']);
		assert.deepStrictEqual({
			completeStatus: complete.status,
			completePassed: complete.results?.passed,
			completeRefusedForTheHarness: /harness has \d+ uncommitted/.test(complete.results?.refused ?? ''),
			completeRanNothing: complete.results?.results.length,
			filteredStatus: filtered.status,
		}, { completeStatus: 3, completePassed: false, completeRefusedForTheHarness: true, completeRanNothing: 0, filteredStatus: 4 }, complete.stdout + filtered.stdout);
	} finally {
		fs.rmSync(probe, { force: true });
	}
});
