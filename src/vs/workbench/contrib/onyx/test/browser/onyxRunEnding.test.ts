/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { incompleteReplyEnding, IOnyxRunEndingDecision, IOnyxTextReplyFacts, IOnyxTurnCapFacts, textReplyEnding, turnCapEnding } from '../../common/onyxRunEnding.js';

/** Renders a decision as one short line, so a table of cases reads at a glance. */
function show(decision: IOnyxRunEndingDecision): string {
	return decision.ending ? `${decision.status} · ${decision.ending}` : decision.status;
}

/**
 * How a run ends (`onyxRunEnding.ts`), decided from facts alone: the agent
 * loop's run endings tests (`onyxRunEndings.test.ts`) show the same rule
 * through whole runs.
 */
suite('OnyxRunEnding', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('a reply that stopped before it finished fails, and the ending says how', () => {
		assert.deepStrictEqual({
			truncated: show(incompleteReplyEnding('truncated')),
			stalled: show(incompleteReplyEnding('stalled')),
			thinking: show(incompleteReplyEnding('thinking')),
		}, {
			truncated: 'failed · cut-off',
			stalled: 'failed · stalled',
			thinking: 'failed · unfinished-thinking',
		});
	});

	test('a text reply completes, and is no change proposed only when an edit was asked for, routed as one, and none is held', () => {
		const asked: IOnyxTextReplyFacts = { routedAsEdit: true, explicitEditRequest: true, holdsProposal: false };
		assert.deepStrictEqual({
			askedAndNothingHeld: show(textReplyEnding(asked)),
			askedAndAProposalHeld: show(textReplyEnding({ ...asked, holdsProposal: true })),
			aQuestion: show(textReplyEnding({ ...asked, explicitEditRequest: false })),
			routedReadOnly: show(textReplyEnding({ ...asked, routedAsEdit: false })),
		}, {
			askedAndNothingHeld: 'completed · no-proposal',
			askedAndAProposalHeld: 'completed',
			aQuestion: 'completed',
			routedReadOnly: 'completed',
		});
	});

	test('out of turns is budget exhausted, Stop is cancelled whatever else holds, and a run that could not stage an edit says why', () => {
		const plain: IOnyxTurnCapFacts = { stopped: false, holdsProposal: false, editRefused: false, editFirst: false, editStaged: false };
		assert.deepStrictEqual({
			outOfTurns: show(turnCapEnding(plain)),
			lastEditRefused: show(turnCapEnding({ ...plain, editRefused: true })),
			editFirstAndNothingStaged: show(turnCapEnding({ ...plain, editFirst: true })),
			editFirstAndStaged: show(turnCapEnding({ ...plain, editFirst: true, editStaged: true })),
			refusedUnderEditFirst: show(turnCapEnding({ ...plain, editFirst: true, editRefused: true })),
			refusedButAnEarlierProposalHeld: show(turnCapEnding({ ...plain, editRefused: true, holdsProposal: true })),
			stoppedAfterARefusal: show(turnCapEnding({ ...plain, stopped: true, editRefused: true })),
		}, {
			outOfTurns: 'budget-exhausted',
			lastEditRefused: 'budget-exhausted · edit-refused',
			editFirstAndNothingStaged: 'budget-exhausted · no-proposal',
			editFirstAndStaged: 'budget-exhausted',
			refusedUnderEditFirst: 'budget-exhausted · edit-refused',
			refusedButAnEarlierProposalHeld: 'budget-exhausted',
			stoppedAfterARefusal: 'cancelled',
		});
	});
});
