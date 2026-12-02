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
const { labTestOutcome } = await import(out('vs/workbench/contrib/onyx/common/onyxLab.js'));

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
		return { exitCode: passes ? 0 : 1, durationMs: 1 };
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
		return { exitCode: result.timedOut || result.refusal ? undefined : result.exitCode, durationMs: result.durationMs };
	};
	const scorer = new LabTestScorer(repo, scratch, labTestOutcome, sandboxed, gate);
	try {
		const reference = await scorer.score(task, FIXED);
		const noOp = await scorer.score(task, BROKEN);
		assert.deepStrictEqual({ sandbox: probe.available, reference: reference?.solved, referenceVerdict: reference?.verdict, noOp: noOp?.solved, noOpVerdict: noOp?.verdict }, { sandbox: true, reference: true, referenceVerdict: 'fail-to-pass', noOp: false, noOpVerdict: 'fails-after' });
	} finally {
		scorer.dispose();
		dispose();
	}
});
