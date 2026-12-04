/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { describeDecisions, tallyDecisions } from '../../common/onyxDecisionRecord.js';

/** The decision record (improvement c.1): what the user decided this session, counted from what they did. */
suite('OnyxDecisionRecord', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('counts hunks decided and open, and only the approvals answered since the session began', () => {
		const counts = tallyDecisions({ accepted: 5, rejected: 3 }, 1, [
			{ at: 50, decision: 'allow-once' },
			{ at: 100, decision: 'allow-once' },
			{ at: 120, decision: 'allow-once' },
			{ at: 130, decision: 'deny' },
		], 100);
		assert.deepStrictEqual({ counts, line: describeDecisions(counts) }, {
			counts: { proposed: 9, accepted: 5, rejected: 3, open: 1, allowed: 2, denied: 1 },
			line: 'This session: 9 hunks proposed · 5 accepted · 3 rejected · 1 open · 2 commands allowed, 1 denied',
		});
	});

	test('says nothing until something is decided, and leaves out what did not happen', () => {
		assert.deepStrictEqual([
			describeDecisions(tallyDecisions({ accepted: 0, rejected: 0 }, 4, [], 0)),
			describeDecisions(tallyDecisions({ accepted: 0, rejected: 1 }, 0, [], 0)),
			describeDecisions(tallyDecisions({ accepted: 0, rejected: 0 }, 0, [{ at: 1, decision: 'allow-once' }], 0)),
		], [
			undefined,
			'This session: 1 hunk proposed · 0 accepted · 1 rejected · 0 open',
			'This session: 1 command allowed, 0 denied',
		]);
	});
});
