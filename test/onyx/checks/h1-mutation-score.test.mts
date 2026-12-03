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
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { type IMutantRow, productAssurance as assurance, scoreMutation } from '../sim/mutation-score.mts';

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
	const row = (id: string, killedAtSeed: number | null, killedByScenario: string | null): IMutantRow => ({ id, fixedBy: 'x', generic: null, detects: 'I-01/x', killedByItsScript: true, cleanWithoutMutant: true, hasClass: true, killedAtSeed, killedByScenario, killedByTheCampaign: killedAtSeed !== null || killedByScenario !== null, firstDetectedAt: killedAtSeed ?? killedByScenario });
	const ids = ['a', 'b', 'c'];
	const run = { testExitStatus: 0, episodesPerMutant: 2000 };
	const productAssurance = (rows: readonly IMutantRow[], violations: number, tableIds: readonly string[]) => assurance(rows, violations, tableIds, run);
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
		aLostRow: { passed: false, undetected: [], withoutAControl: [], candidateViolations: 0, missingRows: ['c'], testFailed: false, noSeededSample: false },
	});
});

test('the product assurance fails when the mutant test itself failed, when a detector fires with no mutant applied, and when no seed was tried', () => {
	const row = (id: string, control: Partial<IMutantRow> = {}): IMutantRow => ({ id, fixedBy: 'x', generic: null, detects: 'I-01/x', killedByItsScript: true, cleanWithoutMutant: true, hasClass: true, killedAtSeed: null, killedByScenario: 's', killedByTheCampaign: true, firstDetectedAt: 's', ...control });
	const ids = ['a', 'b'];
	const sound = [row('a'), row('b')];
	const passes = { testExitStatus: 0, episodesPerMutant: 2000 };
	const verdict = (rows: readonly IMutantRow[], run = passes) => {
		const result = assurance(rows, 0, ids, run);
		return { passed: result.passed, withoutAControl: result.withoutAControl, testFailed: result.testFailed, noSeededSample: result.noSeededSample };
	};
	// A row of a run before the control was recorded: it has neither field.
	const { cleanWithoutMutant: _clean, hasClass: _class, ...earlier } = row('b');
	assert.deepStrictEqual({
		sound: verdict(sound),
		// The test's assertions (the clean control among them) failed, so its exit status is not 0, whatever the rows say.
		theTestFailed: verdict(sound, { ...passes, testExitStatus: 1 }),
		killedByASignal: verdict(sound, { ...passes, testExitStatus: null }),
		// A detector that fires on the unmutated harness proves nothing about the mutant.
		firesWithoutTheMutant: verdict([row('a'), row('b', { cleanWithoutMutant: false })]),
		noClass: verdict([row('a', { hasClass: false }), row('b')]),
		noRecordedControl: verdict([row('a'), earlier]),
		// --mutant-episodes 0, or a value that is not a number, tries no seed: every kill would be script-only.
		noSeeds: verdict(sound, { ...passes, episodesPerMutant: 0 }),
		notANumber: verdict(sound, { ...passes, episodesPerMutant: Number.NaN }),
		aFraction: verdict(sound, { ...passes, episodesPerMutant: 0.5 }),
	}, {
		sound: { passed: true, withoutAControl: [], testFailed: false, noSeededSample: false },
		theTestFailed: { passed: false, withoutAControl: [], testFailed: true, noSeededSample: false },
		killedByASignal: { passed: false, withoutAControl: [], testFailed: true, noSeededSample: false },
		firesWithoutTheMutant: { passed: false, withoutAControl: ['b'], testFailed: false, noSeededSample: false },
		noClass: { passed: false, withoutAControl: ['a'], testFailed: false, noSeededSample: false },
		noRecordedControl: { passed: false, withoutAControl: ['b'], testFailed: false, noSeededSample: false },
		noSeeds: { passed: false, withoutAControl: [], testFailed: false, noSeededSample: true },
		notANumber: { passed: false, withoutAControl: [], testFailed: false, noSeededSample: true },
		aFraction: { passed: false, withoutAControl: [], testFailed: false, noSeededSample: true },
	});
});

test('write-assurance refuses a mutant sample of 0, or one that is not a whole number, before it runs anything', () => {
	const script = path.join(repoRoot, 'test', 'onyx', 'sim', 'write-assurance.mts');
	const out = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-assurance-'));
	try {
		const refused = (...args: string[]) => {
			const result = spawnSync(process.execPath, [script, '--out', path.join(out, 'run'), ...args], { cwd: repoRoot, encoding: 'utf8', timeout: 60_000 });
			return { status: result.status, said: /takes a whole number of at least 1/.test(result.stderr), wroteNothing: !fs.existsSync(path.join(out, 'run')) };
		};
		assert.deepStrictEqual({
			zero: refused('--mutant-episodes', '0'),
			notANumber: refused('--mutant-episodes', 'many'),
			negative: refused('--mutant-episodes', '-5'),
			aFraction: refused('--mutant-episodes', '1.5'),
			noEpisodes: refused('--episodes', '0'),
		}, {
			zero: { status: 2, said: true, wroteNothing: true },
			notANumber: { status: 2, said: true, wroteNothing: true },
			negative: { status: 2, said: true, wroteNothing: true },
			aFraction: { status: 2, said: true, wroteNothing: true },
			noEpisodes: { status: 2, said: true, wroteNothing: true },
		});
	} finally {
		fs.rmSync(out, { recursive: true, force: true });
	}
});
