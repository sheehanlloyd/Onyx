/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { runToControl } from '../../common/onyxRunControl.js';

/** Run-control commands (pause, resume, stop, redirect): which live run each one acts on. */
suite('OnyxRunControl', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('the selected run when it can take the control, else the most recent that can, else none', () => {
		const runs = [
			{ runId: 'r1', status: 'running' as const },
			{ runId: 'r2', status: 'paused' as const },
			{ runId: 'r3', status: 'completed' as const },
		];
		assert.deepStrictEqual({
			pauseSelected: runToControl('pause', runs, 'r1'),
			pauseFinishedSelected: runToControl('pause', runs, 'r3'),
			resume: runToControl('resume', runs, 'r1'),
			stopLatest: runToControl('stop', runs, undefined),
			redirectSelected: runToControl('redirect', runs, 'r1'),
			nothingLive: runToControl('stop', [{ runId: 'r3', status: 'completed' }, { runId: 'r4', status: 'failed' }], 'r3'),
		}, {
			pauseSelected: 'r1',
			pauseFinishedSelected: 'r1',
			resume: 'r2',
			stopLatest: 'r2',
			redirectSelected: 'r1',
			nothingLive: undefined,
		});
	});
});
