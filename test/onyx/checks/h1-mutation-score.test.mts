/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * H-1's score as registered: a mutant counts as killed only when a seed of the seeded
 * campaign killed it. A kill by a scripted workflow or an injection episode alone is labelled
 * script-only and is not in the registered score. Read against the committed run, whose rows fold
 * both kills into `killedByTheCampaign` and `firstDetectedAt`, and against rows of the newer shape,
 * which record `killedAtSeed` and `killedByScenario` apart.
 *
 *   node --test test/onyx/checks/h1-mutation-score.test.mts
 */

import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { type IMutantRow, productAssurance, scoreMutation } from '../sim/mutation-score.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const committed = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs', 'research', 'results', '2026-11-22-assurance', 'traces', 'mutation.json'), 'utf8')) as { mutants: IMutantRow[] };

test('a kill found only by a scripted scenario is labelled script-only and is not in the registered score', () => {
	const score = scoreMutation(committed.mutants, 0);
	assert.deepStrictEqual({
		total: score.rows.length,
		killedBySeed: score.killedBySeed.length,
		killedOnlyByAScript: [...score.killedOnlyByAScript].sort(),
		labelOfOne: score.rows.find(row => row.id === 'B8-deletion-leaves-line')?.killedBy,
		outcome: score.outcome,
	}, {
		total: 41,
		killedBySeed: 37,
		killedOnlyByAScript: ['B2-unasked-check-task', 'B7-index-accept', 'B8-deletion-leaves-line', 'B9-inline-apply-before-review'],
		labelOfOne: 'script-only',
		outcome: 'refuted',
	});
});

test('every mutant killed at a seed, and no violation on the candidate, is the only way to support H-1', () => {
	const allSeeded = committed.mutants.map((row, index) => ({ ...row, firstDetectedAt: index + 1 }));
	assert.deepStrictEqual({
		supported: scoreMutation(allSeeded, 0).outcome,
		violation: scoreMutation(allSeeded, 2).outcome,
		empty: scoreMutation([], 0).outcome,
	}, { supported: 'supported', violation: 'refuted', empty: 'refuted' });
});

test('rows that record the two kills apart are scored by the seed kill alone, whatever the scenarios did', () => {
	const row = (id: string, killedAtSeed: number | null, killedByScenario: string | null): IMutantRow => ({
		id, fixedBy: 'x', generic: null, detects: 'I-01/x', killedByItsScript: true, killedAtSeed, killedByScenario,
		killedByTheCampaign: killedAtSeed !== null || killedByScenario !== null, firstDetectedAt: killedAtSeed ?? killedByScenario,
	});
	const score = scoreMutation([row('both', 7, 'e2e-edittest'), row('seed', 9, null), row('scenario', null, 'b8-delete-lines-then-accept-all'), row('none', null, null)], 0);
	assert.deepStrictEqual({ labels: score.rows.map(entry => [entry.id, entry.killedBy]), killedBySeed: score.killedBySeed, killedOnlyByAScript: score.killedOnlyByAScript, outcome: score.outcome }, {
		labels: [['both', 'seed'], ['seed', 'seed'], ['scenario', 'script-only'], ['none', 'not-killed']],
		killedBySeed: ['both', 'seed'],
		killedOnlyByAScript: ['scenario'],
		outcome: 'refuted',
	});
});

test('the product assurance passes when every mutant is detected at a seed or by a script, and fails on one true survivor, apart from H-1', () => {
	const row = (id: string, killedAtSeed: number | null, killedByScenario: string | null): IMutantRow => ({ id, fixedBy: 'x', generic: null, detects: 'I-01/x', killedByItsScript: true, killedAtSeed, killedByScenario, killedByTheCampaign: killedAtSeed !== null || killedByScenario !== null, firstDetectedAt: killedAtSeed ?? killedByScenario });
	const ids = ['a', 'b', 'c'];
	const allSeed = [row('a', 1, null), row('b', 2, 's'), row('c', 3, null)];
	const someScriptOnly = [row('a', 1, null), row('b', null, 's'), row('c', null, 't')];
	const oneSurvivor = [row('a', 1, null), row('b', null, 's'), row('c', null, null)];
	const both = (rows: IMutantRow[], violations = 0) => ({ product: productAssurance(rows, violations, ids).passed, h1: scoreMutation(rows, violations).outcome });
	assert.deepStrictEqual({
		allSeed: both(allSeed),
		someScriptOnly: both(someScriptOnly),
		oneSurvivor: { ...both(oneSurvivor), undetected: productAssurance(oneSurvivor, 0, ids).undetected },
		aViolation: both(allSeed, 1),
		aLostRow: productAssurance(allSeed.slice(0, 2), 0, ids),
	}, {
		allSeed: { product: true, h1: 'supported' },
		someScriptOnly: { product: true, h1: 'refuted' },
		oneSurvivor: { product: false, h1: 'refuted', undetected: ['c'] },
		aViolation: { product: false, h1: 'refuted' },
		aLostRow: { passed: false, undetected: [], candidateViolations: 0, missingRows: ['c'] },
	});
});
