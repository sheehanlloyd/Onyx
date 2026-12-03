/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * A sensitivity analysis of the protocol comparison of Amendment 6 (A6.6), not registered and written after
 * its records existed: it decides nothing. The registered analysis (`analyze-test-protocol.mts`) resamples
 * tasks, as if the tasks of a half were independent. They are not: the easy tier's tasks come from template
 * families, three tasks a family, and a half is 11 or 10 families. This writes, beside each registered paired
 * difference, the same difference with a bootstrap that resamples families whole (1,000 resamples, seed 1),
 * and whether the registered reading (which arm leads) still holds under it. Every run is single: one seed,
 * temperature 0, one repetition a unit.
 *
 *   node test/onyx/lab/analyze-family-intervals.mts docs/research/results/<campaign>
 *
 * Writes `family-intervals.json`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { testScoredRuns } from './analyze-test-scored.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const directory = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
if (!directory) {
	console.error('usage: node test/onyx/lab/analyze-family-intervals.mts docs/research/results/<campaign>');
	process.exit(2);
}

interface IInterval { readonly value: number; readonly low: number; readonly high: number }
const stats: {
	pairedDifference(first: readonly number[], second: readonly number[], options?: { resamples?: number; seed?: number }): IInterval;
	clusteredPairedDifference(first: readonly number[], second: readonly number[], clusters: readonly string[], options?: { resamples?: number; seed?: number }): IInterval & { clusters: number };
} = await import(pathToFileURL(path.join(repoRoot, 'out', 'vs', 'workbench', 'contrib', 'onyx', 'common', 'onyxAttribution.js')).href);

const PRODUCT = 'constrained-envelope';
const PAIRS: readonly (readonly [string, string])[] = [['repaired-text', PRODUCT], ['constrained-edit-first', PRODUCT], ['constrained-edit-first', 'repaired-text']];
const HALVES = ['held-out', 'development'] as const;

const taskSet: { tasks: { id: string; family?: string }[] } = JSON.parse(fs.readFileSync(path.join(directory, 'tasks.json'), 'utf8'));
const familyOf = new Map(taskSet.tasks.map(task => [task.id, task.family ?? task.id]));
const runs = testScoredRuns(directory);
const models = [...new Set(runs.map(run => run.model))].sort();
const leads = (interval: IInterval, first: string, second: string) => interval.low > 0 ? first : interval.high < 0 ? second : null;
const round = (interval: IInterval) => ({ value: interval.value, low: interval.low, high: interval.high });

const rows = models.flatMap(model => HALVES.flatMap(half => {
	const mine = runs.filter(run => run.model === model && run.half === half);
	const byArm = (arm: string) => new Map(mine.filter(run => run.configuration === arm).map(run => [run.task, run]));
	return PAIRS.map(([first, second]) => {
		const firstRuns = byArm(first);
		const secondRuns = byArm(second);
		const tasks = [...firstRuns.keys()].filter(task => secondRuns.has(task)).sort();
		const column = (arm: Map<string, { solved: boolean }>) => tasks.map(task => arm.get(task)!.solved ? 1 : 0);
		const byTask = tasks.length ? stats.pairedDifference(column(firstRuns), column(secondRuns), { resamples: 1000, seed: 1 }) : { value: 0, low: 0, high: 0 };
		const byFamily = tasks.length ? stats.clusteredPairedDifference(column(firstRuns), column(secondRuns), tasks.map(task => familyOf.get(task) ?? task), { resamples: 1000, seed: 1 }) : { value: 0, low: 0, high: 0, clusters: 0 };
		const registered = leads(byTask, first, second);
		const clustered = leads(byFamily, first, second);
		return { model, half, first, second, tasks: tasks.length, families: byFamily.clusters, byTask: round(byTask), byFamily: round(byFamily), leadsByTask: registered, leadsByFamily: clustered, readingHolds: registered === clustered };
	});
}));

const file = {
	question: 'Do the protocol comparison\'s paired differences (Amendment 6, A6.6) keep their reading when the bootstrap resamples template families instead of tasks?',
	registered: false,
	decides: 'nothing: a sensitivity analysis written after the records existed; the registered analysis resamples tasks',
	runs: 'single: one seed (1), temperature 0, one repetition a unit',
	howItIsCounted: 'Solved by tests, paired by task as in analyze-test-protocol.mts. byTask: the registered percentile bootstrap over tasks. byFamily: the same statistic, with families (three tasks each) drawn whole with replacement. Both 1,000 resamples, seed 1. An arm leads when the interval excludes 0.',
	rows,
	readingsThatDoNotHold: rows.filter(row => !row.readingHolds).map(row => `${row.model} ${row.half}: ${row.first} less ${row.second}`),
	regenerate: `node test/onyx/lab/analyze-family-intervals.mts docs/research/results/${path.basename(directory)}`,
};
fs.writeFileSync(path.join(directory, 'family-intervals.json'), JSON.stringify(file, undefined, '\t') + '\n');
for (const row of rows.filter(entry => entry.half === 'held-out')) {
	console.log(`${row.model} ${row.half} ${row.first} less ${row.second}: by task [${row.byTask.low.toFixed(3)}, ${row.byTask.high.toFixed(3)}], by family (${row.families}) [${row.byFamily.low.toFixed(3)}, ${row.byFamily.high.toFixed(3)}]${row.readingHolds ? '' : ' (the reading changes)'}`);
}
