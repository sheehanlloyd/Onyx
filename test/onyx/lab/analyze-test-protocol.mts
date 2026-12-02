/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The protocol comparison scored by tests (PREREGISTRATION.md, Amendment 6, A6.6), from a campaign's
 * records and results only; written before the campaign had a record (A6.9).
 *
 *   node test/onyx/lab/analyze-test-protocol.mts docs/research/results/<campaign>
 *
 * Per model and half of the easy tier: each arm's share of runs solved by tests (Wilson), and the paired
 * difference between each pair of arms by task (bootstrap over tasks, 1,000 resamples, seed 1). The
 * decision is on the held-out half: an arm leads another when the difference's interval excludes 0. The
 * recommendation to the owner (the default is not changed here): an arm is recommended when, on the
 * held-out half, it leads `constrained-envelope` for both pinned models, or leads it for the 7B and is
 * not behind it for the 1.5B (lower bound at least -0.05); otherwise keep the default. A model whose arms
 * together solve fewer than 5 held-out runs is at a floor (A6.8), and a rule that needs it decides
 * nothing. The 14B is reported and does not enter the rule.
 *
 * Writes `protocol-tests.json`, `outcome-A6.6.json` and `test-scored.json`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { testScoredRuns, writeTestScored, type ITestScoredRun } from './analyze-test-scored.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const directory = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
if (!directory) {
	console.error('usage: node test/onyx/lab/analyze-test-protocol.mts docs/research/results/<campaign>');
	process.exit(2);
}

interface IInterval { readonly value: number; readonly low: number; readonly high: number }
const stats: { wilsonInterval(successes: number, trials: number): IInterval; pairedDifference(first: readonly number[], second: readonly number[], options?: { resamples?: number; seed?: number }): IInterval } = await import(pathToFileURL(path.join(repoRoot, 'out', 'vs', 'workbench', 'contrib', 'onyx', 'common', 'onyxAttribution.js')).href);

const PRODUCT = 'constrained-envelope';
const ARMS = ['constrained-envelope', 'repaired-text', 'constrained-edit-first'];
const PAIRS: readonly (readonly [string, string])[] = [['repaired-text', PRODUCT], ['constrained-edit-first', PRODUCT], ['constrained-edit-first', 'repaired-text']];
const PINNED = { larger: 'qwen2.5-coder:7b', smaller: 'qwen2.5-coder:1.5b' };
const FLOOR = 5;

const runs = testScoredRuns(directory);
const models = [...new Set(runs.map(run => run.model))].sort();
const HALVES = ['held-out', 'development'] as const;

function compare(model: string, half: string) {
	const mine = runs.filter(run => run.model === model && run.half === half);
	const byArm = new Map(ARMS.map(arm => [arm, new Map(mine.filter(run => run.configuration === arm).map(run => [run.task, run]))]));
	const arms = ARMS.map(arm => {
		const selected = [...(byArm.get(arm)?.values() ?? [])];
		const count = (pick: (run: ITestScoredRun) => boolean) => selected.filter(pick).length;
		return { arm, runs: selected.length, solved: count(run => run.solved), solvedShare: stats.wilsonInterval(count(run => run.solved), selected.length), staged: count(run => run.staged), exact: count(run => run.exact), testsNotRun: count(run => run.notRun) };
	});
	const solvedInAll = arms.reduce((sum, arm) => sum + arm.solved, 0);
	const pairs = PAIRS.map(([first, second]) => {
		const tasks = [...(byArm.get(first)?.keys() ?? [])].filter(task => byArm.get(second)?.has(task)).sort();
		const column = (arm: string) => tasks.map(task => byArm.get(arm)!.get(task)!.solved ? 1 : 0);
		const difference = tasks.length ? stats.pairedDifference(column(first), column(second), { resamples: 1000, seed: 1 }) : { value: 0, low: 0, high: 0 };
		return { first, second, pairedTasks: tasks.length, solvedDifference: difference, leads: difference.low > 0 ? first : difference.high < 0 ? second : null };
	});
	return { model, half, arms, solvedInAll, atFloor: solvedInAll < FLOOR, pairs };
}

const perModel = models.map(model => ({ model, halves: Object.fromEntries(HALVES.map(half => [half, compare(model, half)])) }));
const heldOut = (model: string) => perModel.find(entry => entry.model === model)?.halves['held-out'];

// The recommendation, on the held-out half only.
const larger = heldOut(PINNED.larger);
const smaller = heldOut(PINNED.smaller);
const candidates = ARMS.filter(arm => arm !== PRODUCT).map(arm => {
	const against = (comparison: ReturnType<typeof compare> | undefined) => comparison?.pairs.find(pair => pair.first === arm && pair.second === PRODUCT);
	const largerPair = against(larger);
	const smallerPair = against(smaller);
	const leadsLarger = largerPair?.leads === arm;
	const leadsSmaller = smallerPair?.leads === arm;
	const notBehindSmaller = !!smallerPair && smallerPair.solvedDifference.low >= -0.05;
	return { arm, leadsLarger, leadsSmaller, notBehindSmaller, recommended: leadsLarger && (leadsSmaller || notBehindSmaller), largerDifference: largerPair?.solvedDifference, smallerDifference: smallerPair?.solvedDifference };
});
const floor = !larger || !smaller || larger.atFloor || smaller.atFloor;
const recommended = floor ? [] : candidates.filter(candidate => candidate.recommended).sort((first, second) => (second.largerDifference?.value ?? 0) - (first.largerDifference?.value ?? 0));
const recommendation = floor
	? `inconclusive at a floor: ${[larger, smaller].filter(comparison => !comparison || comparison.atFloor).map(comparison => comparison ? `${comparison.model} solved ${comparison.solvedInAll} held-out runs over its three arms` : 'a pinned model has no held-out runs').join('; ')}, fewer than ${FLOOR}; keep the default`
	: recommended.length ? `recommend ${recommended[0].arm} to the owner as the default (the product's default is not changed here)` : 'keep the default: no arm leads constrained-envelope for the 7B on the held-out half while not falling behind for the 1.5B';

const analysis = {
	question: 'Which tool-call protocol solves more tasks by tests, on the held-out half of the easy tier (PREREGISTRATION.md, Amendment 6, A6.6)',
	records: runs.length,
	perModel,
	candidates,
	recommendation,
	howItIsCounted: 'Solved by tests: the change\'s tests fail on the parent and pass with the run\'s staged file, and the kept tests pass on both sides. Differences are paired by task, bootstrap over tasks, 1,000 resamples, seed 1; shares have Wilson intervals. A model whose three arms together solve fewer than 5 held-out runs is at a floor. The 14B is reported and does not enter the recommendation.',
};
fs.writeFileSync(path.join(directory, 'protocol-tests.json'), JSON.stringify(analysis, undefined, '\t') + '\n');
const line = (comparison: ReturnType<typeof compare>) => `${comparison.model} (${comparison.half}): ${comparison.arms.map(arm => `${arm.arm} ${arm.solved} of ${arm.runs} solved, ${arm.staged} staged`).join('; ')}`;
fs.writeFileSync(path.join(directory, 'outcome-A6.6.json'), JSON.stringify({
	question: analysis.question,
	outcome: recommendation,
	number: perModel.map(entry => line(entry.halves['held-out'])).join(' | '),
	development: perModel.map(entry => line(entry.halves.development)).join(' | '),
	thresholds: 'PREREGISTRATION.md, Amendment 6, A6.6 and A6.8: decided on the held-out half; an arm leads when the bootstrap interval of the paired difference in solved share excludes 0; recommended when it leads constrained-envelope for both pinned models, or for the 7B with a lower bound of at least -0.05 for the 1.5B; a floor below 5 solved runs decides nothing.',
	decidedFrom: ['protocol-tests.json', 'results.jsonl', 'traces/records.jsonl', 'tasks.json'],
	regenerate: `node test/onyx/lab/analyze-test-protocol.mts docs/research/results/${path.basename(directory)}`,
}, undefined, '\t') + '\n');
await writeTestScored(directory);
for (const entry of perModel) {
	console.log(line(entry.halves['held-out']));
}
console.log(`A6.6: ${recommendation}`);
