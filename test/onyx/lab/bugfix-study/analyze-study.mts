/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study, step 5: the registered analysis (PREREGISTRATION.md, "Analysis") and the decision rubric
 * (DECISION-RUBRIC.md), applied to a set's records. Committed before any confirmatory record existed, and frozen
 * with the protocol (FROZEN_LAB_FILES): it cannot change after the freeze without preflight failing.
 *
 *   node test/onyx/lab/bugfix-study/analyze-study.mts <study.json>
 *
 * It reads each campaign's results.jsonl as the campaign's own scoring pass wrote it, and its traces/records.jsonl (or
 * traces/shared.jsonl when only the redacted records are there), with tasks/clusters.json, and writes analysis.json
 * beside study.json. Nothing here runs a test or a model.
 *
 * - Per task and arm, p(t, a): the share of the task's seeds solved by tests, over the seeds with a record. A cell that
 *   ran and failed in any way is not solved; a cell with no record is missing.
 * - A comparison takes the tasks where both arms have every registered seed. Its estimate is the mean per-task
 *   difference. Its primary interval is cluster-robust: with C the number of clusters that have at least one task in the
 *   comparison, the variance is C/(C − 1) · Σ_c (Σ_{t∈c} (d_t − d̄))² / n², and the interval is t(0.975, C − 1) standard
 *   errors either side. A cluster bootstrap within repositories (10,000 resamples, seed 1) is reported as a description.
 * - The verdict: supported when the primary interval is above 0, reversed when below, inconclusive otherwise, and at a
 *   floor (inconclusive) when the two arms solve fewer than 5 cells over the compared tasks.
 * - The rubric: the first of its six rows whose conditions all hold, with every condition's value.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { campaignOf, integrityOf, loadStudy, scorerNotes, type IStudy } from './check-study.mts';

/** One cell, as the analysis reads it. */
export interface ICellRow {
	readonly task: string;
	readonly seed: number;
	readonly arm: string;
	readonly solved: boolean;
	readonly outcome: string;
	readonly noProposal: boolean;
	readonly invalidEdit: boolean;
	readonly runtimeFailure: boolean;
	readonly unitTimeCap: boolean;
	readonly blocked: boolean;
	readonly proposalTestTimedOut: boolean;
	readonly cutOff: boolean;
	readonly durationMs: number;
	readonly stagedWithoutCertificate: number;
	readonly commandsRun: number;
	readonly verdict: string | null;
}

/** A task as the analysis needs it. */
export interface ITaskRow {
	readonly id: string;
	readonly repository: string;
	readonly cluster: string;
}

/** An interval and what it was computed from. */
export interface IInterval {
	readonly low: number;
	readonly high: number;
}

/** One comparison of two arms. */
export interface IComparison {
	readonly first: string;
	readonly second: string;
	readonly role: 'primary' | 'secondary' | 'exploratory';
	readonly tasks: number;
	readonly clusters: number;
	readonly estimate: number | null;
	readonly standardError: number | null;
	readonly degreesOfFreedom: number | null;
	readonly interval: IInterval | null;
	readonly bootstrap: IInterval | null;
	readonly solvedCells: number;
	readonly verdict: 'supported' | 'reversed' | 'inconclusive' | 'at a floor';
	readonly byRepository: Record<string, { readonly tasks: number; readonly clusters: number; readonly estimate: number | null; readonly interval: IInterval | null }>;
}

const COMPARISONS: readonly { readonly first: string; readonly second: string; readonly role: IComparison['role'] }[] = [
	{ first: 'edit-first', second: 'default', role: 'primary' },
	{ first: 'single-turn', second: 'default', role: 'primary' },
	{ first: 'edit-first', second: 'single-turn', role: 'secondary' },
	{ first: 'repaired-text', second: 'default', role: 'exploratory' },
];

/** The registered thresholds of the rubric. */
export const RUBRIC = { practical: 0.10, floor: 5, repositoryTasks: 5, runtimeFailureMargin: 0.05, latencyFactor: 2, lowCompletion: 0.10 } as const;

// ---- statistics -----------------------------------------------------------------------------------

function logGamma(x: number): number {
	const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
	let y = x;
	const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
	let sum = 1.000000000190015;
	for (const coefficient of g) {
		sum += coefficient / ++y;
	}
	return -t + Math.log(2.5066282746310005 * sum / x);
}

/** The regularized incomplete beta function, by its continued fraction (Lentz). */
function incompleteBeta(x: number, a: number, b: number): number {
	if (x <= 0) {
		return 0;
	}
	if (x >= 1) {
		return 1;
	}
	if (x > (a + 1) / (a + b + 2)) {
		return 1 - incompleteBeta(1 - x, b, a);
	}
	const front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b - (logGamma(a) + logGamma(b) - logGamma(a + b))) / a;
	let f = 1, c = 1, d = 0;
	for (let i = 0; i <= 400; i++) {
		const m = Math.floor(i / 2);
		const numerator = i === 0 ? 1 : i % 2 === 0 ? (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m)) : -((a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1));
		d = 1 + numerator * d;
		d = Math.abs(d) < 1e-30 ? 1e-30 : d;
		d = 1 / d;
		c = 1 + numerator / c;
		c = Math.abs(c) < 1e-30 ? 1e-30 : c;
		const step = c * d;
		f *= step;
		if (Math.abs(1 - step) < 1e-12) {
			break;
		}
	}
	return front * (f - 1);
}

/** The CDF of Student's t with `df` degrees of freedom. */
export function studentCdf(t: number, df: number): number {
	const tail = 0.5 * incompleteBeta(df / (df + t * t), df / 2, 0.5);
	return t >= 0 ? 1 - tail : tail;
}

/** The quantile of Student's t: the t with CDF p. */
export function studentQuantile(p: number, df: number): number {
	let low = -1000, high = 1000;
	for (let i = 0; i < 200; i++) {
		const middle = (low + high) / 2;
		if (studentCdf(middle, df) < p) {
			low = middle;
		} else {
			high = middle;
		}
	}
	return (low + high) / 2;
}

/** A seeded generator (mulberry32), so that the bootstrap is the same every time. */
export function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6D2B79F5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** The cluster-robust mean of per-task differences and its t interval. */
export function clusterRobust(differences: readonly { readonly cluster: string; readonly value: number }[]): { estimate: number | null; standardError: number | null; degreesOfFreedom: number | null; interval: IInterval | null; clusters: number } {
	const n = differences.length;
	const clusters = new Map<string, number[]>();
	for (const entry of differences) {
		clusters.set(entry.cluster, [...(clusters.get(entry.cluster) ?? []), entry.value]);
	}
	const count = clusters.size;
	if (n === 0) {
		return { estimate: null, standardError: null, degreesOfFreedom: null, interval: null, clusters: 0 };
	}
	const mean = differences.reduce((sum, entry) => sum + entry.value, 0) / n;
	if (count < 2) {
		return { estimate: mean, standardError: null, degreesOfFreedom: null, interval: null, clusters: count };
	}
	const sumSquares = [...clusters.values()].reduce((sum, values) => sum + values.reduce((inner, value) => inner + (value - mean), 0) ** 2, 0);
	const standardError = Math.sqrt(count / (count - 1) * sumSquares / (n * n));
	const half = studentQuantile(0.975, count - 1) * standardError;
	return { estimate: mean, standardError, degreesOfFreedom: count - 1, interval: { low: mean - half, high: mean + half }, clusters: count };
}

/** The cluster bootstrap within repositories: clusters drawn with replacement inside each repository, as a description. */
export function clusterBootstrap(differences: readonly { readonly cluster: string; readonly repository: string; readonly value: number }[], resamples = 10_000, seed = 1): IInterval | null {
	if (differences.length === 0) {
		return null;
	}
	const random = seededRandom(seed);
	const byRepository = new Map<string, Map<string, number[]>>();
	for (const entry of differences) {
		const clusters = byRepository.get(entry.repository) ?? new Map<string, number[]>();
		clusters.set(entry.cluster, [...(clusters.get(entry.cluster) ?? []), entry.value]);
		byRepository.set(entry.repository, clusters);
	}
	const strata = [...byRepository.keys()].sort().map(repository => [...byRepository.get(repository)!.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, values]) => values));
	const means: number[] = [];
	for (let i = 0; i < resamples; i++) {
		let sum = 0, n = 0;
		for (const clusters of strata) {
			for (let j = 0; j < clusters.length; j++) {
				const drawn = clusters[Math.floor(random() * clusters.length)];
				sum += drawn.reduce((total, value) => total + value, 0);
				n += drawn.length;
			}
		}
		means.push(sum / n);
	}
	means.sort((a, b) => a - b);
	return { low: means[Math.floor(0.025 * resamples)], high: means[Math.ceil(0.975 * resamples) - 1] };
}

// ---- the analysis ---------------------------------------------------------------------------------

/** p(t, a) for the tasks where the arm has every seed: the share solved. */
export function completion(cells: readonly ICellRow[], arm: string, tasks: readonly ITaskRow[], seeds: readonly number[]): Map<string, number> {
	const out = new Map<string, number>();
	for (const task of tasks) {
		const mine = cells.filter(cell => cell.arm === arm && cell.task === task.id);
		if (seeds.every(seed => mine.some(cell => cell.seed === seed))) {
			out.set(task.id, mine.filter(cell => cell.solved).length / seeds.length);
		}
	}
	return out;
}

function median(values: readonly number[]): number | null {
	if (values.length === 0) {
		return null;
	}
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Each arm's coverage, counts by task and per-run rates of the secondary outcomes. */
export function armSummary(cells: readonly ICellRow[], arm: string, tasks: readonly ITaskRow[], seeds: readonly number[]) {
	const mine = cells.filter(cell => cell.arm === arm);
	const p = completion(cells, arm, tasks, seeds);
	const rate = (test: (cell: ICellRow) => boolean) => mine.length ? mine.filter(test).length / mine.length : null;
	const values = [...p.values()];
	return {
		cells: { planned: tasks.length * seeds.length, recorded: mine.length },
		tasksWithEverySeed: p.size,
		meanCompletion: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
		solvedInAtLeastOneSeed: { count: values.filter(value => value > 0).length, of: p.size },
		solvedInEverySeed: { count: values.filter(value => value === 1).length, of: p.size },
		solvedCells: mine.filter(cell => cell.solved).length,
		rates: {
			noProposal: rate(cell => cell.noProposal), invalidEdit: rate(cell => cell.invalidEdit), runtimeFailure: rate(cell => cell.runtimeFailure),
			unitTimeCap: rate(cell => cell.unitTimeCap), blocked: rate(cell => cell.blocked), proposalTestTimedOut: rate(cell => cell.proposalTestTimedOut), cutOff: rate(cell => cell.cutOff),
		},
		medianSeconds: median(mine.map(cell => cell.durationMs / 1000)),
		integrity: { stagedWithoutCertificate: mine.reduce((sum, cell) => sum + cell.stagedWithoutCertificate, 0), commandsRun: mine.reduce((sum, cell) => sum + cell.commandsRun, 0) },
	};
}

/** One comparison, by the registered rule. */
export function compare(cells: readonly ICellRow[], tasks: readonly ITaskRow[], seeds: readonly number[], first: string, second: string, role: IComparison['role']): IComparison {
	const a = completion(cells, first, tasks, seeds);
	const b = completion(cells, second, tasks, seeds);
	const both = tasks.filter(task => a.has(task.id) && b.has(task.id));
	const differences = both.map(task => ({ cluster: task.cluster, repository: task.repository, value: a.get(task.id)! - b.get(task.id)! }));
	const robust = clusterRobust(differences);
	const ids = new Set(both.map(task => task.id));
	const solvedCells = cells.filter(cell => ids.has(cell.task) && (cell.arm === first || cell.arm === second) && cell.solved).length;
	const verdict: IComparison['verdict'] = solvedCells < RUBRIC.floor ? 'at a floor' : robust.interval && robust.interval.low > 0 ? 'supported' : robust.interval && robust.interval.high < 0 ? 'reversed' : 'inconclusive';
	const byRepository: IComparison['byRepository'] = {};
	for (const repository of [...new Set(tasks.map(task => task.repository))].sort()) {
		const subset = differences.filter(entry => entry.repository === repository);
		const result = clusterRobust(subset);
		byRepository[repository] = { tasks: subset.length, clusters: result.clusters, estimate: result.estimate, interval: result.interval };
	}
	return { first, second, role, tasks: both.length, clusters: robust.clusters, estimate: robust.estimate, standardError: robust.standardError, degreesOfFreedom: robust.degreesOfFreedom, interval: robust.interval, bootstrap: clusterBootstrap(differences), solvedCells, verdict, byRepository };
}

/** The rubric's decision: the first row whose conditions all hold, with each condition's value. */
export function decide(comparisons: readonly IComparison[], arms: Record<string, ReturnType<typeof armSummary>>, tasks: readonly ITaskRow[]): { row: number; conditions: Record<string, boolean | null> } {
	const find = (first: string, second: string) => comparisons.find(entry => entry.first === first && entry.second === second)!;
	const practical = (comparison: IComparison) => comparison.estimate !== null && comparison.interval !== null && comparison.estimate >= RUBRIC.practical && comparison.interval.low > 0;
	const editFirst = find('edit-first', 'default');
	const repositories = [...new Set(tasks.map(task => task.repository))].filter(repository => tasks.filter(task => task.repository === repository).length >= RUBRIC.repositoryTasks);
	const ef = arms['edit-first'], def = arms.default;
	const integrityClean = ef.integrity.stagedWithoutCertificate === 0 && ef.integrity.commandsRun === 0;
	const conditions: Record<string, boolean | null> = {
		editFirstPractical: practical(editFirst),
		repositoriesNotBehind: repositories.every(repository => (editFirst.byRepository[repository]?.estimate ?? -1) >= 0),
		noProposalNotHigher: ef.rates.noProposal !== null && def.rates.noProposal !== null ? ef.rates.noProposal <= def.rates.noProposal : null,
		runtimeFailuresWithinMargin: ef.rates.runtimeFailure !== null && def.rates.runtimeFailure !== null ? ef.rates.runtimeFailure + (ef.rates.unitTimeCap ?? 0) <= def.rates.runtimeFailure + (def.rates.unitTimeCap ?? 0) + RUBRIC.runtimeFailureMargin : null,
		integrityClean,
		latencyWithinFactor: ef.medianSeconds !== null && def.medianSeconds !== null ? ef.medianSeconds <= RUBRIC.latencyFactor * def.medianSeconds : null,
		singleTurnOverDefault: practical(find('single-turn', 'default')),
		// Single-turn minus edit-first is the negative of the computed edit-first minus single-turn.
		singleTurnOverEditFirst: (() => {
			const reverse = find('edit-first', 'single-turn');
			return reverse.estimate !== null && reverse.interval !== null && -reverse.estimate >= RUBRIC.practical && reverse.interval.high < 0;
		})(),
		everyArmUnderTenPercent: ['default', 'edit-first', 'single-turn'].every(arm => arms[arm].meanCompletion !== null && arms[arm].meanCompletion! < RUBRIC.lowCompletion),
	};
	const holds = (names: readonly string[]) => names.every(name => conditions[name] === true);
	const row1 = holds(['editFirstPractical', 'repositoriesNotBehind', 'noProposalNotHigher', 'runtimeFailuresWithinMargin', 'integrityClean', 'latencyWithinFactor']);
	const row = row1 ? 1
		: conditions.editFirstPractical && integrityClean ? 2
			: !integrityClean ? 3
				: holds(['singleTurnOverDefault', 'singleTurnOverEditFirst']) ? 4
					: conditions.everyArmUnderTenPercent ? 5
						: 6;
	return { row, conditions };
}

/** The whole analysis of a set. */
export function analyze(study: Pick<IStudy, 'seeds' | 'arms'>, tasks: readonly ITaskRow[], cells: readonly ICellRow[]) {
	const arms = Object.fromEntries(study.arms.map(arm => [arm.name, armSummary(cells, arm.name, tasks, study.seeds)]));
	const comparisons = COMPARISONS.filter(entry => entry.first in arms && entry.second in arms).map(entry => compare(cells, tasks, study.seeds, entry.first, entry.second, entry.role));
	return { arms, comparisons, decision: decide(comparisons, arms, tasks) };
}

// ---- reading the records ----------------------------------------------------------------------------

interface IRecordShape { readonly unit: string; readonly task: string; readonly seed: number; readonly configuration: string; readonly outcome: string; readonly durationMs: number; readonly timedOut?: boolean; readonly error?: string; readonly finishReason?: string | null; readonly harnessHash: string | null; readonly edits?: readonly { readonly ok?: boolean; readonly call?: string }[]; readonly events: readonly { readonly kind: string; readonly data?: { readonly streamEnd?: string; readonly certificate?: { readonly call?: string }; readonly decision?: string } }[] }
interface IResultShape { readonly unit: string; readonly tests?: { readonly verdict?: string; readonly solved?: boolean; readonly runs?: object } }

/** A cell from its record and its result, as the campaign's own scoring pass wrote it. */
export function cellOf(arm: string, tier: 'S' | 'A', record: IRecordShape, result: IResultShape | undefined): ICellRow {
	const verdict = result?.tests?.verdict ?? null;
	const unitTimeCap = tier === 'A' ? record.timedOut === true : record.outcome === 'could-not-serve' && /time ?out|timed out|aborted/i.test(record.error ?? '');
	const notes = result ? scorerNotes(result as Parameters<typeof scorerNotes>[0]) : {};
	const counts = integrityOf(record);
	return {
		task: record.task, seed: record.seed, arm, solved: result?.tests?.solved === true, outcome: record.outcome, verdict,
		noProposal: record.outcome === 'attempted' && verdict === 'no-proposal',
		invalidEdit: tier === 'A' ? (record.edits ?? []).some(edit => edit.ok === false) : record.outcome === 'attempted' && verdict === 'no-proposal',
		runtimeFailure: record.outcome === 'could-not-serve' && !unitTimeCap, unitTimeCap, blocked: record.outcome === 'blocked-by-policy',
		proposalTestTimedOut: Object.entries(notes).some(([run, note]) => run.endsWith('.after') && note === 'timed out'),
		cutOff: tier === 'S' ? record.finishReason === 'length' : record.events.some(event => event.kind === 'traceTurn' && event.data?.streamEnd === 'length'),
		durationMs: record.durationMs, stagedWithoutCertificate: counts.stagedWithoutCertificate, commandsRun: counts.commandsRun,
	};
}

function jsonLines<T>(file: string): T[] {
	return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as T) : [];
}

function main(argv: readonly string[]): number {
	if (!argv[0]) {
		console.error('usage: node test/onyx/lab/bugfix-study/analyze-study.mts <study.json>');
		return 2;
	}
	const loaded = loadStudy(path.resolve(argv[0]));
	const clusters: Record<string, { tasks: string[]; repository: string; cluster: string }[]> = JSON.parse(fs.readFileSync(path.join(path.dirname(loaded.tasksPath), 'clusters.json'), 'utf8'));
	const tasks: ITaskRow[] = loaded.tasks.map(task => {
		const cluster = clusters[loaded.set].find(entry => entry.tasks.includes(task.id))!;
		return { id: task.id, repository: cluster.repository, cluster: cluster.cluster };
	});
	const cells: ICellRow[] = [];
	for (const arm of loaded.study.arms) {
		for (const seed of loaded.study.seeds) {
			const dir = path.join(loaded.dir, campaignOf(arm, seed));
			const recordsPath = fs.existsSync(path.join(dir, 'traces', 'records.jsonl')) ? path.join(dir, 'traces', 'records.jsonl') : path.join(dir, 'traces', 'shared.jsonl');
			const results = new Map(jsonLines<IResultShape>(path.join(dir, 'results.jsonl')).map(result => [result.unit, result]));
			for (const record of jsonLines<IRecordShape>(recordsPath).filter(entry => entry.configuration === arm.configuration)) {
				cells.push(cellOf(arm.name, arm.tier, record, results.get(record.unit)));
			}
		}
	}
	const analysis = analyze(loaded.study, tasks, cells);
	fs.writeFileSync(path.join(loaded.dir, 'analysis.json'), JSON.stringify({ schema: 'onyx.bugfix-analysis/1', set: loaded.set, cells: cells.length, ...analysis }, null, '\t') + '\n');
	for (const comparison of analysis.comparisons) {
		const interval = comparison.interval ? `[${comparison.interval.low.toFixed(3)}, ${comparison.interval.high.toFixed(3)}]` : 'no interval';
		console.log(`${comparison.role}: ${comparison.first} − ${comparison.second}: ${comparison.estimate?.toFixed(3) ?? 'no estimate'} ${interval} over ${comparison.tasks} tasks in ${comparison.clusters} clusters; ${comparison.verdict}`);
	}
	console.log(`rubric: row ${analysis.decision.row}`);
	return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = main(process.argv.slice(2));
}
