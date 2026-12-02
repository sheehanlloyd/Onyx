/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Amendment 6, A6.2: the committed easy-tier task set is what its generator builds. The check rebuilds
 * the repository in a temporary directory, verifies every task again (the parent fails the change's
 * tests and keeps the kept ones, a no-op fails, the reference passes) and compares every commit hash.
 * It needs node and python3, nothing else.
 *
 *   node --test test/onyx/checks/easy-tier.test.mts
 */

import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const tasksFile = path.join(repoRoot, 'docs', 'research', 'results', '2026-12-01-easy-tier', 'tasks.json');

test('Amendment 6: the easy tier rebuilds with the committed commit hashes, every task verified', () => {
	const environment = { ...process.env };
	// A nested `node --test` that inherits this variable reports to this process instead of exiting non-zero.
	delete environment.NODE_TEST_CONTEXT;
	const run = spawnSync(process.execPath, [path.join(repoRoot, 'test', 'onyx', 'lab', 'make-easy-tier.mts'), '--check', tasksFile], { cwd: repoRoot, encoding: 'utf8', env: environment, timeout: 20 * 60_000 });
	const committed: { counts: { total: number; byHalf: Record<string, number> }; tasks: { band: number; half: string }[] } = JSON.parse(fs.readFileSync(tasksFile, 'utf8'));
	assert.deepStrictEqual({
		exit: run.status,
		said: /rebuilt with the committed hashes/.test(run.stdout),
		total: committed.tasks.length,
		bands: [1, 2, 3].map(band => committed.tasks.filter(task => task.band === band).length),
		halves: committed.counts.byHalf,
	}, { exit: 0, said: true, total: 63, bands: [21, 21, 21], halves: { development: 30, 'held-out': 33 } }, `${run.stdout}${run.stderr}`);
});
