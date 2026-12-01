/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Verification of what was accepted (C2, R-21). Pure: what a problem's
 * identity is, how two sets of problems are compared, and the states a
 * verification can be in. A count of problems hides one error being swapped
 * for another; an identity does not.
 */

import { localize } from '../../../../nls.js';

/** A diagnostic as the comparison sees it. */
export interface IOnyxProblem {
	/** The file, as the change set names it. */
	readonly path: string;
	/** `error` or `warning`; hints and information are not problems here. */
	readonly severity: 'error' | 'warning';
	/** Who reported it (`ts`, `eslint`). */
	readonly source: string;
	readonly code: string;
	readonly message: string;
	/** 1-based. Shown to the reader; not part of the identity, because an edit above a problem moves it without changing it. */
	readonly line: number;
}

/**
 * What makes two diagnostics the same problem: the file, who reported it,
 * its code, its severity and its message. Not its line: an accepted edit
 * moves the lines below it, and a problem that only moved is not new.
 */
export function problemIdentity(problem: IOnyxProblem): string {
	return JSON.stringify([problem.path, problem.severity, problem.source, problem.code, problem.message]);
}

export interface IOnyxProblemDiff {
	/** Problems that are there now and were not before, each one counted as often as it is new. */
	readonly introduced: readonly IOnyxProblem[];
	/** Problems that were there before and are not now. */
	readonly resolved: readonly IOnyxProblem[];
	readonly before: number;
	readonly after: number;
}

/**
 * Compares the problems before an acceptance with those after it, by
 * identity and with multiplicity: three copies of a message where there
 * were two is one new problem. One error swapped for another is one
 * introduced and one resolved, although the count did not move.
 */
export function diffProblems(before: readonly IOnyxProblem[], after: readonly IOnyxProblem[]): IOnyxProblemDiff {
	const remaining = new Map<string, number>();
	for (const problem of before) {
		const identity = problemIdentity(problem);
		remaining.set(identity, (remaining.get(identity) ?? 0) + 1);
	}
	const introduced: IOnyxProblem[] = [];
	for (const problem of after) {
		const identity = problemIdentity(problem);
		const left = remaining.get(identity) ?? 0;
		if (left > 0) {
			remaining.set(identity, left - 1);
		} else {
			introduced.push(problem);
		}
	}
	const resolved: IOnyxProblem[] = [];
	for (const problem of before) {
		const identity = problemIdentity(problem);
		const left = remaining.get(identity) ?? 0;
		if (left > 0) {
			remaining.set(identity, left - 1);
			resolved.push(problem);
		}
	}
	return { introduced, resolved, before: before.length, after: after.length };
}

/** How long a verification waits for diagnostics of the accepted content, and how long it lets them settle. */
export const ONYX_VERIFICATION_TIMING = {
	/** After an acceptance, fresh diagnostics for the file have this long to arrive. */
	refreshTimeoutMs: 15_000,
	/** Once they arrive, this much quiet ends the wait: language services report in several steps. */
	settleMs: 750,
} as const;

export type OnyxVerificationState =
	/** Something is staged for the file and nothing of it was accepted: there is nothing to verify yet. */
	| 'not applied'
	/** A hunk was accepted; fresh diagnostics for that content are awaited. */
	| 'running'
	/**
	 * A diagnostics report for the file arrived after the acceptance, while
	 * the buffer held the accepted content, and none of its problems is new
	 * (IA-03). Nothing else earns it: a language service that is merely
	 * attached to the file has not shown that it examined the accepted
	 * content.
	 */
	| 'verified'
	/**
	 * No problem before, none after, and no diagnostics report in the wait
	 * (C2, IA-03). The marker service sends nothing when an empty set stays
	 * empty, so silence cannot tell a clean result from no examination at all:
	 * nothing shows the accepted content was looked at. `languageService` says
	 * whether one is attached to the file all the same.
	 */
	| 'not checked'
	/** Fresh diagnostics arrived, and some are problems that were not there before the acceptance. */
	| 'new problems'
	/** No fresh diagnostics arrived in time for a file that had problems before: nothing is known about the accepted content. */
	| 'timed out'
	/** The file changed after the acceptance, so the result is about content that is no longer there. */
	| 'stale';

/** What the diagnostics source did after an acceptance. */
export type OnyxDiagnosticsObservation = 'problems reported' | 'no problems reported' | 'no response';

/** What is known about the verification of one file's accepted content. */
export interface IOnyxVerificationResult {
	readonly path: string;
	/** The proposal generation the accepted hunks belonged to. */
	readonly generation: number;
	readonly state: OnyxVerificationState;
	/** A digest of the content that was verified, or is being verified: the buffer right after the acceptance. */
	readonly contentHash: string | null;
	/** Hunks of the file's proposal that are still staged. Above zero after an acceptance, the result is partial: it covers what was accepted and not these. */
	readonly stagedHunksLeft: number;
	readonly diff: IOnyxProblemDiff | null;
	/**
	 * What the diagnostics source did after the acceptance, once that is known:
	 * it reported problems, it reported none (a report that cleared the file),
	 * or it sent no response in the wait. "No problems reported" and "no
	 * response" are different observations, and only a report verifies.
	 */
	readonly diagnostics?: OnyxDiagnosticsObservation;
	/** For `not checked`: what a language service attached to the file answers for it (`symbols`, `definitions`, `hovers`, `references`), when one is. Attached is not examined. */
	readonly languageService?: readonly string[];
	/** What a project check found for this content, when one ran, and what it ran on. */
	readonly check: IOnyxCheckOutcome | null;
}

/** A project check (a task that reads the disk) after an acceptance. */
export type IOnyxCheckOutcome =
	/** The accepted file has unsaved changes. The check reads the disk, and Onyx does not save for the user. */
	| { readonly kind: 'not run'; readonly reason: 'unsaved'; readonly unsavedFiles: readonly string[] }
	| { readonly kind: 'not run'; readonly reason: 'not approved' | 'no task' }
	| { readonly kind: 'ran'; readonly task: string; readonly passed: boolean; readonly exitCode: number | null; readonly seconds: number; readonly savedFiles: readonly { readonly path: string; readonly contentHash: string }[] };

/** One line that says where a verification stands, for the timeline and the review. Never more than was checked. */
export function describeVerification(result: IOnyxVerificationResult): string {
	const line = describeVerificationState(result);
	if (result.state === 'not applied' || result.stagedHunksLeft === 0) {
		return line;
	}
	return result.stagedHunksLeft === 1
		? localize('onyx.verification.partialOne', "{0}. Partial: 1 hunk is still staged and not part of this", line)
		: localize('onyx.verification.partialMany', "{0}. Partial: {1} hunks are still staged and not part of this", line, result.stagedHunksLeft);
}

function describeVerificationState(result: IOnyxVerificationResult): string {
	const file = result.path;
	switch (result.state) {
		case 'not applied': return localize('onyx.verification.notApplied', "Verification: not applied — {0} has staged changes and none was accepted, so nothing was checked", file);
		case 'running': return localize('onyx.verification.running', "Verification: running — waiting for diagnostics of the accepted content of {0}", file);
		case 'timed out': return localize('onyx.verification.timedOut', "Verification: timed out — no fresh diagnostics for {0} arrived, so nothing is known about what was accepted", file);
		case 'stale': return localize('onyx.verification.stale', "Verification: stale — {0} changed after the acceptance; the result was for content that is no longer there", file);
		case 'not checked': return result.languageService?.length
			? localize('onyx.verification.notCheckedAttached', "Verification: not checked — no diagnostics for {0} arrived after the acceptance; a language service is attached to the file ({1}), but nothing shows it examined the accepted content", file, result.languageService.join(', '))
			: localize('onyx.verification.notChecked', "Verification: not checked — no diagnostics for {0} arrived after the acceptance, and no language service answers for its language, so nothing looked at the accepted content", file);
		case 'verified': {
			const after = result.diff?.after ?? 0;
			const resolved = result.diff?.resolved.length ?? 0;
			if (after === 0) {
				return resolved
					? localize('onyx.verification.verifiedCleanResolved', "Verification: verified — diagnostics for {0} arrived after the acceptance and report no problems ({1} resolved)", file, resolved)
					: localize('onyx.verification.verifiedClean', "Verification: verified — diagnostics for {0} arrived after the acceptance and report no problems", file);
			}
			return resolved
				? localize('onyx.verification.verifiedResolved', "Verification: verified — no new problems in {0} after the acceptance ({1} in all, {2} resolved)", file, after, resolved)
				: localize('onyx.verification.verified', "Verification: verified — no new problems in {0} after the acceptance ({1} in all)", file, after);
		}
		case 'new problems': {
			const introduced = result.diff?.introduced ?? [];
			const first = introduced[0];
			return first
				? localize('onyx.verification.newProblemsFirst', "Verification: new problems — {0} in {1} after the acceptance, first at line {2}: {3}", introduced.length, file, first.line, first.message)
				: localize('onyx.verification.newProblems', "Verification: new problems — {0} in {1} after the acceptance", introduced.length, file);
		}
	}
}
