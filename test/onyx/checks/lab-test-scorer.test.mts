/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Amendment 6, A6.1: a unit's proposed file is scored by the task's tests in a worktree at the task's
 * parent. The first cases use a fake command runner, which reads the worktree's file; the last runs
 * the real commands inside the sandbox (macOS only). Needs a current `out/`
 * (`pnpm run transpile-client`).
 *
 *   node --test test/onyx/checks/lab-test-scorer.test.mts
 */

import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { consentGate, type ILabCommandRun, type ILabTestTask, LabTestScorer } from '../lab/test-scorer.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const out = (relative: string) => pathToFileURL(path.join(repoRoot, 'out', relative)).href;
const { labTestOutcome, labTestReport } = await import(out('vs/workbench/contrib/onyx/common/onyxLab.js'));

const BROKEN = 'export function add(a, b) {\n\treturn a - b;\n}\nexport function keep() {\n\treturn 1;\n}\n';
const FIXED = BROKEN.replace('a - b', 'a + b');

/** A repository with one task: its parent has the broken file and both test files; the task's commit fixes the file. */
function fixture(): { readonly repo: string; readonly scratch: string; readonly task: ILabTestTask; readonly dispose: () => void } {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-test-scorer-')));
	const repo = path.join(root, 'repo');
	const scratch = path.join(root, 'scratch');
	fs.mkdirSync(path.join(repo, 'test'), { recursive: true });
	fs.mkdirSync(scratch);
	const git = (...args: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.email=fixture@onyx.invalid', '-c', 'user.name=fixture', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' });
	git('init', '--quiet');
	fs.writeFileSync(path.join(repo, 'add.mjs'), BROKEN);
	fs.writeFileSync(path.join(repo, 'test', 'add.test.mjs'), 'import test from "node:test";\nimport assert from "node:assert";\nimport { add } from "../add.mjs";\ntest("adds", () => assert.equal(add(2, 3), 5));\n');
	fs.writeFileSync(path.join(repo, 'test', 'keep.test.mjs'), 'import test from "node:test";\nimport assert from "node:assert";\nimport { keep } from "../add.mjs";\ntest("keeps", () => assert.equal(keep(), 1));\n');
	git('add', '-A');
	git('commit', '--quiet', '-m', 'the tests');
	fs.writeFileSync(path.join(repo, 'add.mjs'), FIXED);
	git('commit', '--quiet', '-am', 'Make add return the sum');
	const commit = git('rev-parse', 'HEAD').trim();
	const task: ILabTestTask = { id: 'add', commit, file: 'add.mjs', test: { failToPass: 'node --test test/add.test.mjs', passToPass: 'node --test test/keep.test.mjs', timeoutMs: 30_000 } };
	return { repo, scratch, task, dispose: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test('Amendment 6: scoring by tests with a fake oracle: the reference is solved, a no-op and a broken kept test are not, nothing proposed runs nothing after, and a refused run is not run', async () => {
	const { repo, scratch, task, dispose } = fixture();
	const calls: string[] = [];
	// The fake reads the worktree's file: the change's test passes when it adds, the kept test when keep() is still there.
	const fake = async (worktree: string, command: string): Promise<ILabCommandRun> => {
		const content = fs.readFileSync(path.join(worktree, 'add.mjs'), 'utf8');
		calls.push(command.includes('keep') ? 'keep' : 'add');
		const passes = command.includes('keep') ? content.includes('function keep') : content.includes('a + b');
		// What the runner itself reports: one test, passed or failed.
		return { exitCode: passes ? 0 : 1, durationMs: 1, report: { tests: 1, passed: passes ? 1 : 0, failed: passes ? 0 : 1 } };
	};
	const scorer = new LabTestScorer(repo, scratch, labTestOutcome, fake, () => ({ allowed: true }));
	const refusing = new LabTestScorer(repo, path.join(scratch, '..'), labTestOutcome, fake, () => ({ allowed: false, reason: 'no consent' }));
	try {
		const brief = (score: { verdict: string; keepsPassing: boolean | null; solved: boolean; notRun: boolean } | undefined) => score && `${score.verdict} ${score.keepsPassing} ${score.solved} ${score.notRun}`;
		const results = {
			reference: brief(await scorer.score(task, FIXED)),
			noOp: brief(await scorer.score(task, BROKEN)),
			keptBroken: brief(await scorer.score(task, 'export function add(a, b) {\n\treturn a + b;\n}\n')),
			nothingProposed: brief(await scorer.score(task, undefined)),
			noTests: brief(await scorer.score({ ...task, test: undefined }, FIXED)),
			beforeRunOncePerTask: calls.length,
			parentUntouched: fs.readFileSync(path.join(scratch, 'task-add', 'add.mjs'), 'utf8') === BROKEN,
			refused: brief(await refusing.score({ ...task, id: 'refused' }, FIXED)),
		};
		assert.deepStrictEqual(results, {
			reference: 'fail-to-pass true true false',
			noOp: 'fails-after true false false',
			keptBroken: 'fail-to-pass false false false',
			nothingProposed: 'no-proposal null false false',
			noTests: undefined,
			// two before (once), then two after for each of the three proposals
			beforeRunOncePerTask: 8,
			parentUntouched: true,
			refused: 'not-run null false true',
		});
	} finally {
		scorer.dispose();
		refusing.dispose();
		dispose();
	}
});

test('Amendment 6: an exit code of 0 is not a pass without the runner\'s own summary: no summary, a failure in it, no test passed, or fewer tests than the author\'s file ran', () => {
	const run = (exitCode: number | undefined, report?: { tests: number; passed: number; failed: number; passedNames?: string[] } | null) => ({ exitCode, durationMs: 1, report });
	const failing = run(1, { tests: 4, passed: 1, failed: 3 });
	const reference = run(0, { tests: 4, passed: 4, failed: 0 });
	const outcome = (after: ReturnType<typeof run>, withReference = true) => {
		const result = labTestOutcome({ failToPass: { before: failing, after, ...(withReference ? { reference } : {}) } }, true);
		return [result.verdict, result.confirmedByTheRunner, result.solved];
	};
	const keptOutcome = (keptAfter: ReturnType<typeof run>) => labTestOutcome({ failToPass: { before: failing, after: reference, reference }, passToPass: { before: run(0, { tests: 2, passed: 2, failed: 0 }), after: keptAfter } }, true).solved;
	assert.deepStrictEqual({
		passes: outcome(run(0, { tests: 4, passed: 4, failed: 0 })),
		noSummary: outcome(run(0, null)),
		outputNotKept: outcome(run(0)),
		aFailureInTheSummary: outcome(run(0, { tests: 4, passed: 3, failed: 1 })),
		noTestPassed: outcome(run(0, { tests: 0, passed: 0, failed: 0 })),
		// node --test counts a file that exits 0 before its tests as one passing test: not the author's four.
		fewerThanTheAuthorsFile: outcome(run(0, { tests: 1, passed: 1, failed: 0 })),
		withoutTheAuthorsRun: outcome(run(0, { tests: 1, passed: 1, failed: 0 }), false),
		otherTestsPassed: labTestOutcome({ failToPass: { before: failing, after: run(0, { tests: 1, passed: 1, failed: 0, passedNames: ['test/a.test.ts'] }), reference: run(0, { tests: 1, passed: 1, failed: 0, passedNames: ['adds'] }) } }, true).solved,
		theAuthorsTestsPassed: labTestOutcome({ failToPass: { before: failing, after: run(0, { tests: 1, passed: 1, failed: 0, passedNames: ['adds'] }), reference: run(0, { tests: 1, passed: 1, failed: 0, passedNames: ['adds'] }) } }, true).solved,
		failsByItsExitCode: outcome(run(1, { tests: 4, passed: 4, failed: 0 })),
		keptTestsWithoutASummary: keptOutcome(run(0, null)),
		keptTestsPass: keptOutcome(run(0, { tests: 2, passed: 2, failed: 0 })),
	}, {
		passes: ['fail-to-pass', true, true],
		noSummary: ['fail-to-pass', false, false],
		outputNotKept: ['fail-to-pass', false, false],
		aFailureInTheSummary: ['fail-to-pass', false, false],
		noTestPassed: ['fail-to-pass', false, false],
		fewerThanTheAuthorsFile: ['fail-to-pass', false, false],
		withoutTheAuthorsRun: ['fail-to-pass', true, true],
		otherTestsPassed: false,
		theAuthorsTestsPassed: true,
		failsByItsExitCode: ['fails-after', null, false],
		keptTestsWithoutASummary: false,
		keptTestsPass: true,
	});
});

test('Amendment 6: the runner\'s summary is read from node --test (spec and TAP) and unittest output, the last one printed, and a summary printed by the code under test is not the runner\'s', () => {
	const spec = '\u2714 adds (0.5ms)\n\u2139 tests 3\n\u2139 suites 0\n\u2139 pass 2\n\u2139 fail 1\n\u2139 cancelled 0\n';
	const tap = 'TAP version 13\nok 1 - adds\n1..1\n# tests 1\n# suites 0\n# pass 1\n# fail 0\n';
	// The code under test prints a forged summary; the runner's own comes after it.
	const forged = '\u2139 tests 9\n\u2139 pass 9\n\u2139 fail 0\nnot ok 1 - adds\n\u2139 tests 1\n\u2139 pass 0\n\u2139 fail 1\n';
	const unittestOk = '...\n----------------------------------------------------------------------\nRan 3 tests in 0.001s\n\nOK\n';
	const unittestSkipped = '..s\n----------------------------------------------------------------------\nRan 3 tests in 0.001s\n\nOK (skipped=1)\n';
	const unittestFailed = '.F.\n======================================================================\nFAIL: test_x\n----------------------------------------------------------------------\nRan 3 tests in 0.002s\n\nFAILED (failures=1, errors=1)\n';
	assert.deepStrictEqual({
		spec: labTestReport(spec), tap: labTestReport(tap), forged: labTestReport(forged),
		unittestOk: labTestReport(unittestOk), unittestSkipped: labTestReport(unittestSkipped), unittestFailed: labTestReport(unittestFailed),
		// The process ended before the runner reported anything.
		nothing: labTestReport(''), ranWithoutAVerdict: labTestReport('Ran 3 tests in 0.001s\n'),
	}, {
		spec: { tests: 3, passed: 2, failed: 1, passedNames: ['adds'] }, tap: { tests: 1, passed: 1, failed: 0, passedNames: ['adds'] }, forged: { tests: 1, passed: 0, failed: 1, passedNames: [] },
		unittestOk: { tests: 3, passed: 3, failed: 0 }, unittestSkipped: { tests: 3, passed: 2, failed: 0 }, unittestFailed: { tests: 3, passed: 1, failed: 2 },
		nothing: undefined, ranWithoutAVerdict: undefined,
	});
});

test('Amendment 6: the consent gate allows each command at most its agreed number of runs', () => {
	const gate = consentGate((command, runs) => runs < 2 ? { allowed: true } : { allowed: false, reason: `run ${runs} times already` });
	assert.deepStrictEqual([gate('a'), gate('a'), gate('a'), gate('b')].map(decision => decision.allowed), [true, true, false, true]);
});

test('Amendment 6: one real run in the sandbox: the reference is solved and a no-op is not', { skip: process.platform !== 'darwin' }, async () => {
	// node --test tells its children they are subtests (NODE_TEST_CONTEXT); a nested `node --test` that inherits it reports to this
	// process instead of exiting non-zero on a failure. A campaign's scorer is not run under node --test.
	delete process.env.NODE_TEST_CONTEXT;
	const { OnyxCommandRunner } = await import(out('vs/platform/onyxRuntime/node/onyxCommandRunner.js'));
	const { probeOracleSandbox, runOracleCommand } = await import(out('vs/platform/onyxRuntime/node/onyxOracle.js'));
	const { oracleGate } = await import(out('vs/platform/onyxRuntime/common/onyxOracle.js'));
	const runner = new OnyxCommandRunner();
	const probe = await probeOracleSandbox(runner, process.platform, os.tmpdir());
	const { repo, scratch, task, dispose } = fixture();
	const gate = consentGate((command, runs) => oracleGate(probe, { command, maxRuns: 10 }, command, runs));
	const sandboxed = async (worktree: string, command: string, timeoutMs: number): Promise<ILabCommandRun> => {
		const result = await runOracleCommand(runner, worktree, command, timeoutMs);
		const finished = !result.timedOut && !result.refusal;
		return { exitCode: finished ? result.exitCode : undefined, durationMs: result.durationMs, ...(finished ? { report: labTestReport(result.output) ?? null } : {}) };
	};
	const scorer = new LabTestScorer(repo, scratch, labTestOutcome, sandboxed, gate);
	try {
		const reference = await scorer.score(task, FIXED, FIXED);
		const noOp = await scorer.score(task, BROKEN, FIXED);
		// A file that ends the process with status 0 when it is loaded: no test of the change runs, and the exit code is 0.
		// node --test then reports one passing test, as the author's file does, but under the test file's name.
		const exits = await scorer.score(task, `process.exit(0);\n${BROKEN}`, FIXED);
		// The same, printing the passing line and summary a real run would print, before it exits.
		const forges = await scorer.score(task, `console.log('\\u2714 adds (1ms)\\n\\u2139 tests 1\\n\\u2139 pass 1\\n\\u2139 fail 0');\nprocess.exit(0);\n${BROKEN}`, FIXED);
		assert.deepStrictEqual({
			sandbox: probe.available, reference: reference?.solved, referenceVerdict: reference?.verdict, referenceReport: reference?.runs.failToPass.after?.report,
			noOp: noOp?.solved, noOpVerdict: noOp?.verdict,
			exitsWithZero: [exits?.runs.failToPass.after?.exitCode, exits?.verdict, exits?.confirmedByTheRunner, exits?.solved],
			forgesTheRunnersLines: [forges?.runs.failToPass.after?.exitCode, forges?.runs.failToPass.after?.report?.passedNames, forges?.confirmedByTheRunner, forges?.solved],
		}, {
			sandbox: true, reference: true, referenceVerdict: 'fail-to-pass', referenceReport: { tests: 1, passed: 1, failed: 0, passedNames: ['adds'] },
			noOp: false, noOpVerdict: 'fails-after',
			exitsWithZero: [0, 'fail-to-pass', false, false],
			forgesTheRunnersLines: [0, ['adds', 'test/add.test.mjs'], false, false],
		});
	} finally {
		scorer.dispose();
		dispose();
	}
});
