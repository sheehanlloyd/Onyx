/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * A standalone recount of the bug-fix study's numbers from the campaigns' results.jsonl files alone. It reads
 * no trace, no plan, no study file and no task file, and it imports none of the study's code: every rule below
 * is written out again from PREREGISTRATION.md ("Outcomes" and "Analysis"), so that a reader can check the
 * analysis without trusting analyze-study.mts.
 *
 *   node test/onyx/lab/bugfix-study/recount.mts docs/research/2026-12-23-bugfix-study/held-out
 *   node test/onyx/lab/bugfix-study/recount.mts docs/research/2026-12-23-bugfix-study/held-out --check
 *
 * With --check it also compares each number with the folder's analysis.json and exits 1 on any difference.
 *
 * What results.jsonl cannot give, and so is not recounted here: the agent arms' invalid-edit rate (it is in the
 * records' edit list), the cut-off rate (the records' stream ends), the integrity counts (the records' staged
 * edits and approvals), the split of a tier-A could-not-serve into time cap and runtime failure (the records'
 * timedOut flag), and the intervals (they need tasks/clusters.json). The recount reports could-not-serve as one
 * count instead.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** One line of a campaign's results.jsonl, as far as the recount reads it. */
export interface IResultLine {
	readonly unit: string;
	readonly configuration: string;
	readonly task: string;
	readonly seed: number;
	readonly outcome: string;
	readonly durationMs: number;
	readonly tests?: {
		readonly verdict?: string | null;
		readonly solved?: boolean | null;
		readonly runs?: Record<string, Record<string, { readonly note?: string } | undefined> | undefined>;
	};
}

/** The registered arms, by the configuration each one runs (PREREGISTRATION.md, "Arms"). */
const ARMS: readonly { readonly name: string; readonly configuration: string; readonly tier: 'A' | 'S' }[] = [
	{ name: 'default', configuration: 'constrained-envelope', tier: 'A' },
	{ name: 'edit-first', configuration: 'constrained-edit-first', tier: 'A' },
	{ name: 'single-turn', configuration: 'none-single-turn', tier: 'S' },
	{ name: 'repaired-text', configuration: 'repaired-text', tier: 'A' },
];

/** The registered comparisons: first minus second. */
const COMPARISONS: readonly { readonly first: string; readonly second: string; readonly role: string }[] = [
	{ first: 'edit-first', second: 'default', role: 'primary' },
	{ first: 'single-turn', second: 'default', role: 'primary' },
	{ first: 'edit-first', second: 'single-turn', role: 'secondary' },
	{ first: 'repaired-text', second: 'default', role: 'exploratory' },
];

const SEEDS = 3;
const FLOOR_CELLS = 5;
const PRACTICAL = 0.10;

/** A count with its denominator. */
export interface ICount { readonly count: number; readonly of: number }

/** What the recount derives for one arm. */
export interface IArmRecount {
	readonly cells: number;
	readonly tasks: number;
	readonly tasksWithEverySeed: number;
	readonly solvedCells: ICount;
	readonly meanCompletion: number | null;
	readonly solvedInAtLeastOneSeed: ICount;
	readonly solvedInEverySeed: ICount;
	readonly noProposal: ICount;
	readonly blocked: ICount;
	readonly couldNotServe: ICount;
	readonly proposalTestTimedOut: ICount;
	/** Single-turn only: a reply that places no block is the scorer's no-proposal verdict. */
	readonly invalidEdit: ICount | null;
	readonly medianSeconds: number | null;
}

/** What the recount derives for one comparison. */
export interface IComparisonRecount {
	readonly first: string;
	readonly second: string;
	readonly role: string;
	readonly tasks: number;
	readonly estimate: number | null;
	readonly solvedCells: number;
	readonly atAFloor: boolean;
	readonly byRepository: Record<string, { readonly tasks: number; readonly estimate: number | null }>;
}

/** The whole recount. */
export interface IRecount {
	readonly lines: number;
	readonly unknownConfigurations: readonly string[];
	readonly duplicateUnits: readonly string[];
	readonly arms: Record<string, IArmRecount>;
	readonly comparisons: readonly IComparisonRecount[];
	readonly everyConfirmatoryArmUnderTenPercent: boolean;
	readonly primaryEstimatesAtLeastTenPoints: Record<string, boolean>;
}

function countOf(lines: readonly IResultLine[], test: (line: IResultLine) => boolean): ICount {
	return { count: lines.filter(test).length, of: lines.length };
}

function medianOf(values: readonly number[]): number | null {
	if (!values.length) {
		return null;
	}
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function solved(line: IResultLine): boolean {
	return line.tests?.solved === true;
}

/** The repository a task comes from: the task id's first word (markdown-abbr-de29839 is from markdown). */
function repositoryOf(task: string): string {
	return task.split('-')[0];
}

/** p(t, a) for every task of an arm that has all three seeds. */
function completionByTask(lines: readonly IResultLine[]): Map<string, number> {
	const byTask = new Map<string, IResultLine[]>();
	for (const line of lines) {
		byTask.set(line.task, [...(byTask.get(line.task) ?? []), line]);
	}
	const completion = new Map<string, number>();
	for (const [task, cells] of byTask) {
		if (new Set(cells.map(cell => cell.seed)).size === SEEDS) {
			completion.set(task, cells.filter(solved).length / SEEDS);
		}
	}
	return completion;
}

function mean(values: readonly number[]): number | null {
	return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

/** Recounts every numerator and denominator from result lines. */
export function recount(lines: readonly IResultLine[]): IRecount {
	const known = new Set(ARMS.map(arm => arm.configuration));
	const seen = new Set<string>();
	const duplicateUnits: string[] = [];
	for (const line of lines) {
		if (seen.has(line.unit)) {
			duplicateUnits.push(line.unit);
		}
		seen.add(line.unit);
	}
	const arms: Record<string, IArmRecount> = {};
	const completions = new Map<string, Map<string, number>>();
	for (const arm of ARMS) {
		const mine = lines.filter(line => line.configuration === arm.configuration);
		const completion = completionByTask(mine);
		completions.set(arm.name, completion);
		const values = [...completion.values()];
		arms[arm.name] = {
			cells: mine.length,
			tasks: new Set(mine.map(line => line.task)).size,
			tasksWithEverySeed: completion.size,
			solvedCells: countOf(mine, solved),
			meanCompletion: mean(values),
			solvedInAtLeastOneSeed: { count: values.filter(value => value > 0).length, of: completion.size },
			solvedInEverySeed: { count: values.filter(value => value === 1).length, of: completion.size },
			noProposal: countOf(mine, line => line.outcome === 'attempted' && line.tests?.verdict === 'no-proposal'),
			blocked: countOf(mine, line => line.outcome === 'blocked-by-policy'),
			couldNotServe: countOf(mine, line => line.outcome === 'could-not-serve'),
			proposalTestTimedOut: countOf(mine, line => Object.values(line.tests?.runs ?? {}).some(sides => sides?.after?.note === 'timed out')),
			invalidEdit: arm.tier === 'S' ? countOf(mine, line => line.outcome === 'attempted' && line.tests?.verdict === 'no-proposal') : null,
			medianSeconds: medianOf(mine.map(line => line.durationMs / 1000)),
		};
	}
	const comparisons = COMPARISONS.map(({ first, second, role }) => {
		const a = completions.get(first)!;
		const b = completions.get(second)!;
		const shared = [...a.keys()].filter(task => b.has(task)).sort();
		const differences = (tasks: readonly string[]) => mean(tasks.map(task => a.get(task)! - b.get(task)!));
		const byRepository: Record<string, { tasks: number; estimate: number | null }> = {};
		for (const repository of [...new Set(shared.map(repositoryOf))].sort()) {
			const tasks = shared.filter(task => repositoryOf(task) === repository);
			byRepository[repository] = { tasks: tasks.length, estimate: differences(tasks) };
		}
		const solvedCells = lines.filter(line => solved(line) && shared.includes(line.task) && [first, second].some(name => ARMS.find(arm => arm.name === name)!.configuration === line.configuration)).length;
		return { first, second, role, tasks: shared.length, estimate: differences(shared), solvedCells, atAFloor: solvedCells < FLOOR_CELLS, byRepository };
	});
	const confirmatory = ['default', 'edit-first', 'single-turn'];
	return {
		lines: lines.length,
		unknownConfigurations: [...new Set(lines.map(line => line.configuration).filter(configuration => !known.has(configuration)))],
		duplicateUnits,
		arms,
		comparisons,
		everyConfirmatoryArmUnderTenPercent: confirmatory.every(name => arms[name].meanCompletion !== null && arms[name].meanCompletion! < PRACTICAL),
		primaryEstimatesAtLeastTenPoints: Object.fromEntries(comparisons.filter(comparison => comparison.role === 'primary').map(comparison => [`${comparison.first} − ${comparison.second}`, (comparison.estimate ?? 0) >= PRACTICAL])),
	};
}

/** Every results.jsonl one level below a study folder (one per campaign). */
export function readResults(folder: string): IResultLine[] {
	const lines: IResultLine[] = [];
	for (const entry of fs.readdirSync(folder, { withFileTypes: true }).filter(item => item.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
		const file = path.join(folder, entry.name, 'results.jsonl');
		if (fs.existsSync(file)) {
			lines.push(...fs.readFileSync(file, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as IResultLine));
		}
	}
	return lines;
}

/** The analysis.json fields the recount can be compared with. */
interface IAnalysisShape {
	readonly cells: number;
	readonly arms: Record<string, {
		readonly cells: { readonly recorded: number };
		readonly tasksWithEverySeed: number;
		readonly meanCompletion: number | null;
		readonly solvedInAtLeastOneSeed: ICount;
		readonly solvedInEverySeed: ICount;
		readonly solvedCells: number;
		readonly rates: Record<string, number | null>;
		readonly medianSeconds: number | null;
	}>;
	readonly comparisons: readonly { readonly first: string; readonly second: string; readonly tasks: number; readonly estimate: number | null; readonly solvedCells: number; readonly verdict: string; readonly byRepository: Record<string, { readonly tasks: number; readonly estimate: number | null }> }[];
	readonly decision: { readonly conditions: Record<string, boolean | null> };
}

function rate(count: ICount): number | null {
	return count.of ? count.count / count.of : null;
}

/** Each difference between the recount and an analysis.json, as a sentence; empty when they agree. */
export function differencesFrom(counted: IRecount, analysis: IAnalysisShape): string[] {
	const out: string[] = [];
	const same = (a: number | null | undefined, b: number | null | undefined) => (a ?? null) === null ? (b ?? null) === null : b !== null && b !== undefined && Math.abs(a! - b) < 1e-9;
	const compare = (what: string, mine: number | boolean | null | undefined, theirs: number | boolean | null | undefined) => {
		const equal = typeof mine === 'boolean' || typeof theirs === 'boolean' ? mine === theirs : same(mine as number | null, theirs as number | null);
		if (!equal) {
			out.push(`${what}: recount ${mine}, analysis ${theirs}`);
		}
	};
	compare('cells', counted.lines, analysis.cells);
	for (const [name, arm] of Object.entries(counted.arms)) {
		const theirs = analysis.arms[name];
		if (!theirs) {
			out.push(`${name}: not in the analysis`);
			continue;
		}
		compare(`${name} cells`, arm.cells, theirs.cells.recorded);
		compare(`${name} tasks with every seed`, arm.tasksWithEverySeed, theirs.tasksWithEverySeed);
		compare(`${name} mean completion`, arm.meanCompletion, theirs.meanCompletion);
		compare(`${name} solved cells`, arm.solvedCells.count, theirs.solvedCells);
		compare(`${name} solved in at least one seed`, arm.solvedInAtLeastOneSeed.count, theirs.solvedInAtLeastOneSeed.count);
		compare(`${name} solved in at least one seed, of`, arm.solvedInAtLeastOneSeed.of, theirs.solvedInAtLeastOneSeed.of);
		compare(`${name} solved in every seed`, arm.solvedInEverySeed.count, theirs.solvedInEverySeed.count);
		compare(`${name} no-proposal rate`, rate(arm.noProposal), theirs.rates.noProposal);
		compare(`${name} blocked rate`, rate(arm.blocked), theirs.rates.blocked);
		compare(`${name} could-not-serve rate`, rate(arm.couldNotServe), (theirs.rates.runtimeFailure ?? 0) + (theirs.rates.unitTimeCap ?? 0));
		compare(`${name} proposal-test time-out rate`, rate(arm.proposalTestTimedOut), theirs.rates.proposalTestTimedOut);
		if (arm.invalidEdit) {
			compare(`${name} invalid-edit rate`, rate(arm.invalidEdit), theirs.rates.invalidEdit);
		}
		compare(`${name} median seconds`, arm.medianSeconds, theirs.medianSeconds);
	}
	for (const comparison of counted.comparisons) {
		const label = `${comparison.first} − ${comparison.second}`;
		const theirs = analysis.comparisons.find(entry => entry.first === comparison.first && entry.second === comparison.second);
		if (!theirs) {
			out.push(`${label}: not in the analysis`);
			continue;
		}
		compare(`${label} tasks`, comparison.tasks, theirs.tasks);
		compare(`${label} estimate`, comparison.estimate, theirs.estimate);
		compare(`${label} solved cells`, comparison.solvedCells, theirs.solvedCells);
		compare(`${label} at a floor`, comparison.atAFloor, theirs.verdict === 'at a floor');
		for (const [repository, mine] of Object.entries(comparison.byRepository)) {
			compare(`${label} ${repository} tasks`, mine.tasks, theirs.byRepository[repository]?.tasks);
			compare(`${label} ${repository} estimate`, mine.estimate, theirs.byRepository[repository]?.estimate);
		}
	}
	compare('every confirmatory arm under ten percent', counted.everyConfirmatoryArmUnderTenPercent, analysis.decision.conditions.everyArmUnderTenPercent);
	return out;
}

function percent(count: ICount): string {
	return `${count.count}/${count.of}`;
}

function main(argv: readonly string[]): number {
	const folder = argv.find(arg => !arg.startsWith('--'));
	if (!folder) {
		console.error('usage: node test/onyx/lab/bugfix-study/recount.mts <study folder> [--check]');
		return 2;
	}
	const counted = recount(readResults(path.resolve(folder)));
	console.log(`${counted.lines} result lines; unknown configurations: ${counted.unknownConfigurations.length ? counted.unknownConfigurations.join(', ') : 'none'}; duplicate units: ${counted.duplicateUnits.length}`);
	for (const [name, arm] of Object.entries(counted.arms)) {
		console.log(`${name}: ${arm.cells} cells over ${arm.tasks} tasks (${arm.tasksWithEverySeed} with every seed); solved cells ${percent(arm.solvedCells)}; mean completion ${arm.meanCompletion?.toFixed(4) ?? 'none'}; solved in at least one seed ${percent(arm.solvedInAtLeastOneSeed)}, in every seed ${percent(arm.solvedInEverySeed)}; no proposal ${percent(arm.noProposal)}; blocked ${percent(arm.blocked)}; could not serve ${percent(arm.couldNotServe)}; proposal test timed out ${percent(arm.proposalTestTimedOut)}${arm.invalidEdit ? `; invalid edit ${percent(arm.invalidEdit)}` : ''}; median ${arm.medianSeconds?.toFixed(2) ?? 'none'} s`);
	}
	for (const comparison of counted.comparisons) {
		const repositories = Object.entries(comparison.byRepository).map(([repository, entry]) => `${repository} ${entry.estimate?.toFixed(4)} over ${entry.tasks}`).join(', ');
		console.log(`${comparison.role}: ${comparison.first} − ${comparison.second}: ${comparison.estimate?.toFixed(4) ?? 'none'} over ${comparison.tasks} tasks; ${comparison.solvedCells} solved cells${comparison.atAFloor ? ', at a floor' : ''}; ${repositories}`);
	}
	console.log(`every confirmatory arm under 10%: ${counted.everyConfirmatoryArmUnderTenPercent}; primary estimates at least 10 points: ${JSON.stringify(counted.primaryEstimatesAtLeastTenPoints)}`);
	if (counted.unknownConfigurations.length || counted.duplicateUnits.length) {
		return 1;
	}
	if (argv.includes('--check')) {
		const analysis = JSON.parse(fs.readFileSync(path.join(path.resolve(folder), 'analysis.json'), 'utf8')) as IAnalysisShape;
		const differences = differencesFrom(counted, analysis);
		console.log(differences.length ? `differs from analysis.json:\n${differences.join('\n')}` : 'agrees with analysis.json on every recounted number');
		return differences.length ? 1 : 0;
	}
	return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = main(process.argv.slice(2));
}
