/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { OnyxRunEnding, OnyxTerminalRunStatus } from './onyxTypes.js';

/**
 * How an agent run ends (H2): its terminal status, and the ending that names
 * a run which ended without doing what it was asked. The agent loop gathers
 * the facts and does the telling (notes, chat text, the journal); this module
 * only decides, so the rule can be read and tested on its own.
 */

/** A reply that stopped before it finished: no answer arrived, silence past the deadline, or thinking never closed. */
export type OnyxIncompleteReply = 'truncated' | 'stalled' | 'thinking';

/** A status and, where one applies, the ending recorded with it. */
export interface IOnyxRunEndingDecision {
	readonly status: OnyxTerminalRunStatus;
	readonly ending: OnyxRunEnding | undefined;
}

/** What is known when a reply arrives as text with no tool call. */
export interface IOnyxTextReplyFacts {
	/** The run was routed as an edit (not read-only, not refused). */
	readonly routedAsEdit: boolean;
	/** The request itself asks for a change. */
	readonly explicitEditRequest: boolean;
	/** The change set holds a proposal with changes from this run. */
	readonly holdsProposal: boolean;
}

/** What is known when the run used all of its turns, or was stopped. */
export interface IOnyxTurnCapFacts {
	/** The user stopped the run. */
	readonly stopped: boolean;
	/** The change set holds a proposal with changes from this run. */
	readonly holdsProposal: boolean;
	/** The last edit the run tried was refused. */
	readonly editRefused: boolean;
	/** The run's protocol does not let the model answer until an edit is staged. */
	readonly editFirst: boolean;
	/** The last edit the run tried left something staged. */
	readonly editStaged: boolean;
}

/** A reply that stopped before it finished fails, with the ending that says how it stopped. */
export function incompleteReplyEnding(incomplete: OnyxIncompleteReply): IOnyxRunEndingDecision {
	return {
		status: 'failed',
		ending: incomplete === 'stalled' ? 'stalled' : incomplete === 'thinking' ? 'unfinished-thinking' : 'cut-off',
	};
}

/**
 * A text reply completes the run. When the request asked for a change and the
 * run holds none, it completes as `no-proposal`: the reply is text, whatever
 * it describes, and must not read as a finished edit.
 */
export function textReplyEnding(facts: IOnyxTextReplyFacts): IOnyxRunEndingDecision {
	const noProposal = facts.routedAsEdit && facts.explicitEditRequest && !facts.holdsProposal;
	return { status: 'completed', ending: noProposal ? 'no-proposal' : undefined };
}

/**
 * Out of turns is `budget-exhausted`, and Stop is `cancelled`. A run that was
 * trying to make an edit and holds none says why: its last edit was refused,
 * or, under a protocol that requires an edit, none was made.
 */
export function turnCapEnding(facts: IOnyxTurnCapFacts): IOnyxRunEndingDecision {
	if (facts.stopped) {
		return { status: 'cancelled', ending: undefined };
	}
	const couldNotStage = !facts.holdsProposal && (facts.editRefused || (facts.editFirst && !facts.editStaged));
	return {
		status: 'budget-exhausted',
		ending: couldNotStage ? (facts.editRefused ? 'edit-refused' : 'no-proposal') : undefined,
	};
}
