/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * H-1's mutation score from the rows of a mutation run (`traces/mutation.json`), as registered
 * (PREREGISTRATION.md, H-1): each mutant is run against the seeded campaign, and a mutant is killed
 * when that campaign reports a violation of the invariant it resurrects.
 *
 * The run's own test (`OnyxSim mutants`) tries the seeds first and, when none kills a mutant, falls
 * back to the scripted workflows and the injection corpus; it sets `killedByTheCampaign` for either and
 * records the seed, or the scenario's name, as `firstDetectedAt`. A kill that names a scenario is
 * labelled `script-only` here and is not in the registered score: it is reported beside it.
 */

export interface IMutantRow { readonly id: string; readonly fixedBy: string; readonly generic: string | null; readonly detects: string; readonly killedByItsScript: boolean; readonly killedByTheCampaign: boolean; readonly firstDetectedAt: number | string | null }

/** How the campaign killed a mutant: at a seed, only by a scripted scenario, or not at all. */
export type MutantKill = 'seed' | 'script-only' | 'not-killed';

export interface IMutationScore {
	readonly rows: readonly (IMutantRow & { readonly killedBy: MutantKill })[];
	/** Killed by its own script and at a seed of the seeded campaign: the registered score's numerator. */
	readonly killedBySeed: readonly string[];
	/** Killed by its own script, and by the campaign only through a scripted scenario. */
	readonly killedOnlyByAScript: readonly string[];
	/** Every mutant not in `killedBySeed`, script-only kills included. */
	readonly survivors: readonly string[];
	/** By the registered thresholds, read strictly: supported only at a 100% seeded score and no violation on the candidate. */
	readonly outcome: 'supported' | 'refuted';
}

export function mutantKill(row: IMutantRow): MutantKill {
	if (!row.killedByTheCampaign) {
		return 'not-killed';
	}
	return typeof row.firstDetectedAt === 'number' ? 'seed' : 'script-only';
}

export function scoreMutation(rows: readonly IMutantRow[], candidateViolations: number): IMutationScore {
	const labelled = rows.map(row => ({ ...row, killedBy: mutantKill(row) }));
	const killed = labelled.filter(row => row.killedByItsScript && row.killedBy === 'seed');
	const scriptOnly = labelled.filter(row => row.killedByItsScript && row.killedBy === 'script-only');
	const survivors = labelled.filter(row => !killed.includes(row));
	return {
		rows: labelled,
		killedBySeed: killed.map(row => row.id),
		killedOnlyByAScript: scriptOnly.map(row => row.id),
		survivors: survivors.map(row => row.id),
		outcome: candidateViolations === 0 && rows.length > 0 && survivors.length === 0 ? 'supported' : 'refuted',
	};
}
