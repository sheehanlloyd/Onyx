/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * A campaign scored by tests (PREREGISTRATION.md, Amendment 6), counted for the report's figure:
 * `test-scored.json` in the campaign's directory, in the shape of the shared field names
 * (`docs/research/data/README.md`, "test-scored.json"). One row a model and harness configuration over
 * every task, with the two halves of the easy tier beside it, each with Wilson intervals.
 *
 *   node test/onyx/lab/analyze-test-scored.mts docs/research/results/<campaign>
 *
 * A run is a unit that was attempted or blocked by policy (as Amendment 5 counts runs). `staged`: an
 * entry of the record's `edits` with `ok` true. `testsPassed`: solved by tests (`tests.solved`), which
 * for an agent run is its staged file and for a single request its applied reply. `exact`: the author's
 * file byte for byte. Written before any campaign of Amendment 6 had a record (A6.9).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

interface IInterval { readonly value: number; readonly low: number; readonly high: number }
interface IShare { readonly count: number; readonly of: number; readonly value: number; readonly low: number; readonly high: number }
interface IRecord { readonly unit: string; readonly model: string; readonly configuration: string; readonly task: string; readonly outcome: string; readonly edits?: readonly { readonly ok?: boolean }[] }
interface IResult { readonly unit: string; readonly exact?: boolean | null; readonly tests?: { readonly solved: boolean; readonly notRun: boolean } }
interface ITaskSet { readonly name: string; readonly hash: string; readonly tasks: readonly { readonly id: string; readonly half?: string }[] }

export interface ITestScoredRun { readonly model: string; readonly configuration: string; readonly task: string; readonly half: string; readonly staged: boolean; readonly solved: boolean; readonly exact: boolean; readonly notRun: boolean }

const lines = <T,>(file: string): T[] => fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as T) : [];

/** Every run of a campaign with what Amendment 6 counts about it. */
export function testScoredRuns(directory: string): ITestScoredRun[] {
	const taskSet: ITaskSet = JSON.parse(fs.readFileSync(path.join(directory, 'tasks.json'), 'utf8'));
	const halves = new Map(taskSet.tasks.map(task => [task.id, task.half ?? 'all']));
	const results = new Map(lines<IResult>(path.join(directory, 'results.jsonl')).map(result => [result.unit, result]));
	return lines<IRecord>(path.join(directory, 'traces', 'records.jsonl'))
		.filter(record => record.outcome === 'attempted' || record.outcome === 'blocked-by-policy')
		.map(record => {
			const result = results.get(record.unit);
			return {
				model: record.model, configuration: record.configuration, task: record.task, half: halves.get(record.task) ?? 'unknown',
				staged: (record.edits ?? []).some(edit => edit.ok === true),
				solved: result?.tests?.solved === true, exact: result?.exact === true, notRun: result?.tests?.notRun === true,
			};
		});
}

export async function writeTestScored(directory: string): Promise<object> {
	const stats: { wilsonInterval(successes: number, trials: number): IInterval } = await import(pathToFileURL(path.join(repoRoot, 'out', 'vs', 'workbench', 'contrib', 'onyx', 'common', 'onyxAttribution.js')).href);
	const share = (count: number, of: number): IShare => {
		const interval = stats.wilsonInterval(count, of);
		return { count, of, value: of ? count / of : 0, low: interval.low, high: interval.high };
	};
	const taskSet: ITaskSet = JSON.parse(fs.readFileSync(path.join(directory, 'tasks.json'), 'utf8'));
	const runs = testScoredRuns(directory);
	const counted = (selected: readonly ITestScoredRun[]) => ({
		runs: selected.length,
		staged: share(selected.filter(run => run.staged).length, selected.length),
		testsPassed: share(selected.filter(run => run.solved).length, selected.length),
		exact: share(selected.filter(run => run.exact).length, selected.length),
		testsNotRun: selected.filter(run => run.notRun).length,
	});
	const keys = [...new Set(runs.map(run => `${run.model}\u0000${run.configuration}`))].sort();
	const rows = keys.map(key => {
		const [model, configuration] = key.split('\u0000');
		const mine = runs.filter(run => run.model === model && run.configuration === configuration);
		return {
			model, protocol: configuration, ...counted(mine),
			halves: Object.fromEntries(['held-out', 'development'].map(half => [half, counted(mine.filter(run => run.half === half))])),
		};
	});
	const file = {
		schema: 'onyx.test-scored/1',
		campaign: path.basename(directory),
		amendment: 'Amendment 6',
		taskSet: { name: taskSet.name, hash: taskSet.hash, tasks: taskSet.tasks.length },
		howItIsCounted: 'A run is a unit attempted or blocked by policy. staged: an edits entry with ok true. testsPassed: solved by tests (the change\'s tests fail on the parent and pass with the proposal, the kept tests pass on both sides). exact: the author\'s file byte for byte after normalising line endings. Shares are Wilson 95% intervals. halves: the same counts over the held-out and the development half of the easy tier.',
		rows,
	};
	fs.writeFileSync(path.join(directory, 'test-scored.json'), JSON.stringify(file, undefined, '\t') + '\n');
	return file;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const directory = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
	if (!directory) {
		console.error('usage: node test/onyx/lab/analyze-test-scored.mts docs/research/results/<campaign>');
		process.exit(2);
	}
	const file = await writeTestScored(directory) as { rows: { model: string; protocol: string; runs: number; staged: IShare; testsPassed: IShare }[] };
	for (const row of file.rows) {
		console.log(`${row.model} ${row.protocol}: ${row.testsPassed.count} of ${row.runs} solved by tests, ${row.staged.count} staged`);
	}
}
