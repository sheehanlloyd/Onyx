/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { OnyxRunStatus } from './onyxTypes.js';

/** What a run's mark says (improvement c.2): shape first, then colour. */
export type OnyxRunMark =
	/** A dashed gold ring: the run has a proposal or a command waiting for the user's decision. */
	| 'waiting'
	/** A solid progress dot. */
	| 'running'
	/** A muted ring: the user paused it, and nothing waits on them. */
	| 'paused'
	/** A solid ink disc: it finished and the user accepted some of what it proposed. */
	| 'accepted'
	/** A solid muted disc: it finished and nothing it proposed was accepted. */
	| 'nothing-accepted'
	/** A dotted ring: stopped, or ended at its turn or time limit. Not a failure, not a success. */
	| 'stopped'
	/** An error disc. */
	| 'failed';

/** One run as the waiting state sees it. */
export interface IOnyxWaitingRun {
	readonly runId: string;
	readonly status: OnyxRunStatus;
}

/** What is waiting for the user right now, in the order the user is taken to it. */
export interface IOnyxWaiting {
	/** Approvals (commands, network calls, checks) open now. They come first: a run is blocked on each. */
	readonly approvals: number;
	/** Hunks staged and not yet decided, across every file. */
	readonly hunks: number;
	/** The runs something waits on: an open approval or a staged hunk of theirs, in run order. */
	readonly runs: readonly string[];
}

/**
 * Collects what waits for the user's decision (improvement c.2): open approvals, staged hunks, and the
 * runs they belong to. A finished run can still be waiting: its staged edits outlive it.
 */
export function whatIsWaiting(input: { readonly approvalRuns: readonly (string | undefined)[]; readonly stagedByRun: readonly { readonly runId: string | undefined; readonly hunks: number }[]; readonly runs: readonly IOnyxWaitingRun[] }): IOnyxWaiting {
	const waitingRuns = new Set<string>();
	for (const runId of input.approvalRuns) {
		if (runId) {
			waitingRuns.add(runId);
		}
	}
	for (const staged of input.stagedByRun) {
		if (staged.runId && staged.hunks > 0) {
			waitingRuns.add(staged.runId);
		}
	}
	return {
		approvals: input.approvalRuns.length,
		hunks: input.stagedByRun.reduce((count, staged) => count + staged.hunks, 0),
		runs: input.runs.filter(run => waitingRuns.has(run.runId)).map(run => run.runId),
	};
}

/**
 * The mark of one run (improvement c.2). Waiting beats every other state: a run that stopped to ask, or
 * whose edits are still staged, shows the dashed gold ring whatever its status. A finished run is ink only
 * when the user accepted something of it; finishing is not a success, and nothing here is green.
 */
export function runMark(status: OnyxRunStatus, waiting: boolean, accepted: boolean): OnyxRunMark {
	if (waiting) {
		return 'waiting';
	}
	switch (status) {
		case 'running': return 'running';
		case 'paused': return 'paused';
		case 'completed': return accepted ? 'accepted' : 'nothing-accepted';
		case 'cancelled':
		case 'budget-exhausted': return 'stopped';
		case 'failed': return 'failed';
	}
}
