/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { runMark, whatIsWaiting } from '../../common/onyxWaiting.js';

/** The waiting state (improvement c.2): what waits for the user, and the mark each run shows. */
suite('OnyxWaiting', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('collects open approvals and staged hunks, and the runs they belong to, in run order', () => {
		assert.deepStrictEqual(whatIsWaiting({
			approvalRuns: ['r3', undefined],
			stagedByRun: [{ runId: 'r1', hunks: 2 }, { runId: undefined, hunks: 1 }, { runId: 'r2', hunks: 0 }],
			runs: [{ runId: 'r1', status: 'completed' }, { runId: 'r2', status: 'completed' }, { runId: 'r3', status: 'running' }],
		}), { approvals: 2, hunks: 3, runs: ['r1', 'r3'] });
	});

	test('waiting beats every status; a finished run is ink only when something was accepted; nothing is green', () => {
		assert.deepStrictEqual([
			runMark('completed', true, true),
			runMark('running', false, false),
			runMark('paused', false, false),
			runMark('completed', false, true),
			runMark('completed', false, false),
			runMark('cancelled', false, true),
			runMark('budget-exhausted', false, false),
			runMark('failed', false, true),
		], ['waiting', 'running', 'paused', 'accepted', 'nothing-accepted', 'stopped', 'stopped', 'failed']);
	});
});
