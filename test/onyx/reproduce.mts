/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The research results, checked from committed data in one command. No model, no runtime, no network.
 *
 *   node test/onyx/reproduce.mts          about five minutes on the reference machine
 *   node test/onyx/reproduce.mts --slow   also runs the analysis behind H-3 to H-5 again, about ten minutes more
 *
 * It transpiles the sources into `out/` (the analyses import compiled modules), runs
 * `make-report.mts --check`, which recomputes every analysis from the committed raw records and fails when a
 * table of REPORT.md, a number of `data/numbers.json`, an index under `data/` or the results figure differs from
 * what the data give, and then the checks of the published charts, H-1's registered score and the operator
 * mutation record. Running a campaign again needs a local runtime and the models: see
 * docs/research/REPRODUCE.md, section (b). Running the operator mutation again needs no model but about three
 * hours: `node test/onyx/mutation/run.mts --fraction <the record's fraction>`.
 */

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const slow = process.argv.includes('--slow');

const major = Number(process.versions.node.split('.')[0]);
if (major < 24) {
	console.error(`reproduce: Node ${process.versions.node}; the scripts are .mts files run directly and need Node 24 (.nvmrc)`);
	process.exit(2);
}

const steps: readonly { readonly name: string; readonly args: readonly string[] }[] = [
	{ name: 'transpile the sources into out/', args: ['build/next/index.ts', 'transpile'] },
	{ name: 'recompute every analysis and check the report, the numbers, the indexes and the figure', args: ['test/onyx/lab/make-report.mts', '--check', ...(slow ? ['--slow'] : [])] },
	{ name: 'check the published charts, H-1\'s registered score and the operator mutation record', args: ['--test', '--test-concurrency=1', 'test/onyx/checks/c8-published-charts.test.mts', 'test/onyx/checks/h1-mutation-score.test.mts', 'test/onyx/checks/operator-mutation.test.mts'] },
];

const started = Date.now();
for (const [index, step] of steps.entries()) {
	const stepStarted = Date.now();
	console.log(`\nreproduce ${index + 1}/${steps.length}: ${step.name}`);
	const run = spawnSync(process.execPath, step.args, { cwd: repoRoot, stdio: 'inherit' });
	if (run.status !== 0) {
		console.error(`\nreproduce: failed at step ${index + 1} (${step.name}), exit ${run.status}`);
		process.exit(1);
	}
	console.log(`reproduce ${index + 1}/${steps.length}: done in ${Math.round((Date.now() - stepStarted) / 1000)} s`);
}
console.log(`\nreproduce: every table, number and figure agrees with the committed data (${Math.round((Date.now() - started) / 1000)} s)`);
