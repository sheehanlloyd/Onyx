/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The pull-request gates, run locally in the order CI runs them, stopping at the first failure.
 *
 *   node test/onyx/run-pr-checks.mts [--base <commit>] [--full] [--list]
 *
 * By default it runs what needs no display and no second process on the machine's ports: the commit and tree
 * policy against `--base` (default origin/main), hygiene, the type check, the layer check, lint, the Onyx unit
 * tests, the simulation smoke campaign, the trace replay and the research reproduction. `--full` adds what CI
 * also runs and a laptop may not want on every change: the end-to-end suite, the pure-logic benchmarks and the
 * harness's own checks. `--list` prints the steps and runs nothing.
 *
 * It installs nothing and compiles only what the unit tests need (`transpile-client`). The packaged smoke is
 * not here: it builds the application, which CI does on macOS (.github/workflows/onyx-packaged.yml).
 */

import { spawnSync } from 'node:child_process';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const argValue = (flag: string): string | undefined => {
	const index = process.argv.indexOf(flag);
	return index === -1 ? undefined : process.argv[index + 1];
};
const full = process.argv.includes('--full');
const base = argValue('--base') ?? 'origin/main';

interface IStep { readonly name: string; readonly command: string; readonly args: readonly string[]; readonly env?: Record<string, string>; readonly fullOnly?: boolean }

const node = process.execPath;
const steps: IStep[] = [
	{ name: 'Commit and tree policy', command: node, args: ['test/onyx/run-policy.mts', '--base', base] },
	{ name: 'Policy fixtures and workflow rules', command: node, args: ['--test', 'test/onyx/checks/policy.test.mts', 'test/onyx/checks/workflows.test.mts'] },
	{ name: 'Hygiene', command: node, args: ['test/onyx/run-hygiene.mts'] },
	{ name: 'Hygiene fixtures and claims ledger', command: node, args: ['--test', 'test/onyx/checks/hygiene.test.mts', 'test/onyx/checks/claims-ledger.test.mts'] },
	{ name: 'Type check', command: 'pnpm', args: ['run', 'typecheck-client'] },
	{ name: 'Layer check', command: 'pnpm', args: ['run', 'valid-layers-check'] },
	{ name: 'Lint Onyx sources', command: 'pnpm', args: ['run', 'oxlint', 'src/vs/platform/onyxRuntime', 'src/vs/workbench/contrib/onyx', 'test/onyx'] },
	{ name: 'Stylelint', command: 'pnpm', args: ['run', 'stylelint'] },
	{ name: 'Transpile for the tests', command: 'pnpm', args: ['run', 'transpile-client'] },
	{ name: 'Onyx unit tests', command: './scripts/test.sh', args: ['--grep', 'Onyx'] },
	{ name: 'Simulation smoke campaign (2,000 episodes)', command: './scripts/test.sh', args: ['--grep', 'OnyxSim R-42'], env: { ONYX_SIM_EPISODES: '2000', ONYX_SIM_SEED: '1' } },
	{ name: 'Trace conformance replay', command: './scripts/test.sh', args: ['--grep', 'OnyxTraceReplay'] },
	{ name: 'Research reproduces from committed data', command: node, args: ['test/onyx/reproduce.mts'] },
	{ name: 'Onyx end-to-end', command: node, args: ['test/onyx/run-e2e.mts'], fullOnly: true },
	{ name: 'Onyx benchmarks (pure logic)', command: node, args: ['test/onyx/run-benchmarks.mts', '--skip-models'], fullOnly: true },
	{ name: 'Harness self-checks', command: node, args: ['--test', '--test-concurrency=1', 'test/onyx/checks/*.test.mts'], fullOnly: true },
];

const selected = steps.filter(step => full || !step.fullOnly);
if (process.argv.includes('--list')) {
	for (const step of steps) {
		console.log(`${step.fullOnly ? '(--full) ' : ''}${step.name}: ${[path.basename(step.command), ...step.args].join(' ')}`);
	}
	process.exit(0);
}

const started = Date.now();
for (const [index, step] of selected.entries()) {
	console.log(`\npr-checks ${index + 1}/${selected.length}: ${step.name}`);
	const stepStarted = Date.now();
	const run = spawnSync(step.command, step.args, { cwd: repoRoot, stdio: 'inherit', env: { ...process.env, ...step.env } });
	if (run.status !== 0) {
		console.error(`\npr-checks: failed at step ${index + 1} (${step.name}), exit ${run.status ?? run.signal}`);
		process.exit(1);
	}
	console.log(`pr-checks ${index + 1}/${selected.length}: passed in ${Math.round((Date.now() - stepStarted) / 1000)} s`);
}
console.log(`\npr-checks: ${selected.length} steps passed in ${Math.round((Date.now() - started) / 1000)} s${full ? '' : ' (the end-to-end suite, the benchmarks and the harness self-checks run with --full, and in CI)'}`);
