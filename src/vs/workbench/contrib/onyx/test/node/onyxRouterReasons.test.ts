/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IRoutingScoreReasonInput, routingScoreReasons } from '../../common/onyxRouterReasons.js';

function input(partial: Partial<IRoutingScoreReasonInput> = {}): IRoutingScoreReasonInput {
	return {
		task: 'chat',
		parameterB: 7,
		wantedSize: 10,
		tokensPerSecond: undefined,
		toolCallQuality: 0.85,
		toolCallSamples: 0,
		acceptRate: undefined,
		acceptSampleCount: 0,
		bench: undefined,
		benchSamples: 0,
		...partial,
	};
}

suite('OnyxRouterReasons', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('with no tokens-per-second, tool-call, or accept-rate sample the reason names a size heuristic and invents no rates', () => {
		assert.deepStrictEqual(routingScoreReasons(input()), [
			'Picked by a size heuristic, not by a measurement on this machine (no tokens-per-second, tool-call, or accept-rate sample).',
		]);
	});

	test('measured samples are named with the numbers that exist, not with guessed ones', () => {
		assert.deepStrictEqual(routingScoreReasons(input({
			tokensPerSecond: 49.4,
			toolCallSamples: 4,
			toolCallQuality: 0.85,
			acceptSampleCount: 10,
			acceptRate: 0.91,
			bench: 0.7,
			benchSamples: 3,
			task: 'implement',
			parameterB: 14,
			wantedSize: 20,
		})), [
			'14B vs about 20B wanted for implement',
			'49 tok/s measured',
			'tool-call quality 0.85',
			'91% accept rate',
			'repo bench 0.70 on implement (3 tasks)',
		]);
	});
});
