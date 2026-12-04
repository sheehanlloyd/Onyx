/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';

/** What the user decided this session, as counts (improvement c.1). Every count is of something the user did. */
export interface IOnyxDecisionCounts {
	/** Hunks proposed this session: decided plus still open. */
	readonly proposed: number;
	readonly accepted: number;
	readonly rejected: number;
	/** Hunks staged now, waiting for a decision. */
	readonly open: number;
	/** Commands allowed to run once, and commands denied. */
	readonly allowed: number;
	readonly denied: number;
}

/** One past approval decision, as the terminal service keeps it. */
export interface IOnyxDecidedApproval {
	readonly at: number;
	readonly decision: 'allow-once' | 'deny';
}

/**
 * Counts this session's decisions: hunks accepted and rejected, hunks still open, and the
 * approvals answered since `since` (the session's start). Pure, so the line it feeds can be tested.
 */
export function tallyDecisions(hunks: { readonly accepted: number; readonly rejected: number }, open: number, approvals: readonly IOnyxDecidedApproval[], since: number): IOnyxDecisionCounts {
	const answered = approvals.filter(approval => approval.at >= since);
	return {
		proposed: hunks.accepted + hunks.rejected + open,
		accepted: hunks.accepted,
		rejected: hunks.rejected,
		open,
		allowed: answered.filter(approval => approval.decision === 'allow-once').length,
		denied: answered.filter(approval => approval.decision === 'deny').length,
	};
}

/**
 * The decision record as one line: "This session: 9 hunks proposed · 5 accepted · 3 rejected · 1 open ·
 * 2 commands allowed, 1 denied". Undefined when nothing has been decided, so a fresh session shows nothing.
 */
export function describeDecisions(counts: IOnyxDecisionCounts): string | undefined {
	const decidedHunks = counts.accepted + counts.rejected;
	const commands = counts.allowed + counts.denied;
	if (decidedHunks === 0 && commands === 0) {
		return undefined;
	}
	const parts: string[] = [];
	if (counts.proposed > 0) {
		parts.push(counts.proposed === 1
			? localize('onyx.decisions.proposed.one', "1 hunk proposed")
			: localize('onyx.decisions.proposed', "{0} hunks proposed", counts.proposed));
		parts.push(localize('onyx.decisions.accepted', "{0} accepted", counts.accepted));
		parts.push(localize('onyx.decisions.rejected', "{0} rejected", counts.rejected));
		parts.push(localize('onyx.decisions.open', "{0} open", counts.open));
	}
	if (commands > 0) {
		parts.push(counts.allowed === 1
			? localize('onyx.decisions.commands.one', "1 command allowed, {0} denied", counts.denied)
			: localize('onyx.decisions.commands', "{0} commands allowed, {1} denied", counts.allowed, counts.denied));
	}
	return localize('onyx.decisions.line', "This session: {0}", parts.join(' · '));
}
