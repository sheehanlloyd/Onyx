/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * H-1's score as registered (IA-08): a mutant counts as killed only when a seed of the seeded
 * campaign killed it. The mutation run falls back to the scripted workflows and the injection
 * corpus when no seed does, and marks either as `killedByTheCampaign`; a kill that names a scenario
 * is labelled script-only and is not in the registered score. Read against the committed run.
 *
 *   node --test test/onyx/checks/h1-mutation-score.test.mts
 */

import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { type IMutantRow, scoreMutation } from '../sim/mutation-score.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const committed = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs', 'research', 'results', '2026-11-22-assurance', 'traces', 'mutation.json'), 'utf8')) as { mutants: IMutantRow[] };

test('IA-08: a kill found only by a scripted scenario is labelled script-only and is not in the registered score', () => {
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

test('IA-08: every mutant killed at a seed, and no violation on the candidate, is the only way to support H-1', () => {
	const allSeeded = committed.mutants.map((row, index) => ({ ...row, firstDetectedAt: index + 1 }));
	assert.deepStrictEqual({
		supported: scoreMutation(allSeeded, 0).outcome,
		violation: scoreMutation(allSeeded, 2).outcome,
		empty: scoreMutation([], 0).outcome,
	}, { supported: 'supported', violation: 'refuted', empty: 'refuted' });
});
