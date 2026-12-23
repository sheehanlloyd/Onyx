/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The standalone recount: its rules on synthetic result lines, that it reports a difference from an analysis,
 * and that it agrees with the committed held-out analysis. Node's runner, no build, no network, no model.
 *
 *   node --test test/onyx/lab/bugfix-study/recount.test.mts
 */

import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { differencesFrom, readResults, recount, type IResultLine } from './recount.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const heldOut = path.resolve(here, '..', '..', '..', '..', 'docs', 'research', '2026-12-23-bugfix-study', 'held-out');

function line(configuration: string, task: string, seed: number, verdict: string | null, solved: boolean, outcome = 'attempted', durationMs = 1000): IResultLine {
	return { unit: `m|${configuration}|${task}|s${seed}|r1`, configuration, task, seed, outcome, durationMs, tests: verdict === null ? undefined : { verdict, solved } };
}

test('the recount derives completion, counts and paired differences from result lines alone', () => {
	const lines: IResultLine[] = [];
	for (const seed of [1, 2, 3]) {
		lines.push(line('constrained-envelope', 'markdown-a-1', seed, 'no-proposal', false));
		lines.push(line('constrained-envelope', 'cachetools-b-2', seed, 'fails-after', false));
		lines.push(line('none-single-turn', 'markdown-a-1', seed, seed === 3 ? 'no-proposal' : 'fail-to-pass', seed !== 3, 'attempted', seed * 1000));
		lines.push(line('none-single-turn', 'cachetools-b-2', seed, 'fail-to-pass', true));
		lines.push(line('constrained-edit-first', 'markdown-a-1', seed, null, false, 'blocked-by-policy'));
	}
	lines.push(line('constrained-edit-first', 'cachetools-b-2', 1, 'fails-after', false));
	const counted = recount(lines);
	assert.deepStrictEqual({
		single: counted.arms['single-turn'],
		editFirstTasksWithEverySeed: counted.arms['edit-first'].tasksWithEverySeed,
		comparisons: counted.comparisons.map(({ first, second, tasks, estimate, solvedCells, atAFloor, byRepository }) => ({ pair: `${first}−${second}`, tasks, estimate: estimate === null ? null : Number(estimate.toFixed(4)), solvedCells, atAFloor, byRepository: Object.fromEntries(Object.entries(byRepository).map(([key, value]) => [key, value.tasks])) })),
		underTen: counted.everyConfirmatoryArmUnderTenPercent,
	}, {
		single: {
			cells: 6, tasks: 2, tasksWithEverySeed: 2,
			solvedCells: { count: 5, of: 6 }, meanCompletion: (2 / 3 + 1) / 2,
			solvedInAtLeastOneSeed: { count: 2, of: 2 }, solvedInEverySeed: { count: 1, of: 2 },
			noProposal: { count: 1, of: 6 }, blocked: { count: 0, of: 6 }, couldNotServe: { count: 0, of: 6 }, proposalTestTimedOut: { count: 0, of: 6 },
			invalidEdit: { count: 1, of: 6 }, medianSeconds: 1,
		},
		editFirstTasksWithEverySeed: 1,
		comparisons: [
			{ pair: 'edit-first−default', tasks: 1, estimate: 0, solvedCells: 0, atAFloor: true, byRepository: { markdown: 1 } },
			{ pair: 'single-turn−default', tasks: 2, estimate: 0.8333, solvedCells: 5, atAFloor: false, byRepository: { cachetools: 1, markdown: 1 } },
			{ pair: 'edit-first−single-turn', tasks: 1, estimate: -0.6667, solvedCells: 2, atAFloor: true, byRepository: { markdown: 1 } },
			{ pair: 'repaired-text−default', tasks: 0, estimate: null, solvedCells: 0, atAFloor: true, byRepository: {} },
		],
		underTen: false,
	});
});

test('the recount agrees with the committed held-out analysis, and names a difference when one is planted', () => {
	const counted = recount(readResults(heldOut));
	const analysis = JSON.parse(fs.readFileSync(path.join(heldOut, 'analysis.json'), 'utf8'));
	const planted = structuredClone(analysis);
	planted.arms['single-turn'].solvedCells = 7;
	assert.deepStrictEqual({ lines: counted.lines, committed: differencesFrom(counted, analysis), planted: differencesFrom(counted, planted) }, {
		lines: 312,
		committed: [],
		planted: ['single-turn solved cells: recount 6, analysis 7'],
	});
});
