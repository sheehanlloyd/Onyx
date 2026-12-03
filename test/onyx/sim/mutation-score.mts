/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * H-1's mutation score from the rows of a mutation run (`traces/mutation.json`), as registered
 * (PREREGISTRATION.md, H-1): each mutant is run against the seeded campaign, and a mutant is killed
 * when that campaign reports a violation of the invariant it resurrects.
 *
 * The run's own test (`OnyxSim mutants`) runs the seeds and, for every mutant, the scripted workflows and the
 * injection corpus, and records the two kills apart: `killedAtSeed` (the first seed, or null) and
 * `killedByScenario` (the first scenario's name, or null). Rows of runs before that (the committed
 * 2026-11-22 run) have only `killedByTheCampaign` for either and `firstDetectedAt`, the seed or else the
 * scenario's name; they are read the same way. A mutant killed by a scenario and at no seed is labelled
 * `script-only` here and is not in the registered score: it is reported beside it.
 */

export interface IMutantRow {
	readonly id: string; readonly fixedBy: string; readonly generic: string | null; readonly detects: string; readonly killedByItsScript: boolean;
	/** The control: the mutant's own script on the unmutated harness shows no violation of the invariant. Absent in rows of earlier runs. */
	readonly cleanWithoutMutant?: boolean;
	/** The mutant has a class that resurrects the defect it names. Absent in rows of earlier runs. */
	readonly hasClass?: boolean;
	/** The first seed of the seeded campaign that killed it; null when none did. Absent in rows of earlier runs. */
	readonly killedAtSeed?: number | null;
	/** The first scripted workflow or injection episode that killed it, run whether a seed killed it or not; null when none did. Absent in rows of earlier runs. */
	readonly killedByScenario?: string | null;
	/** Either kill (derived in newer rows). */
	readonly killedByTheCampaign: boolean;
	/** The seed, else the scenario's name (derived in newer rows). */
	readonly firstDetectedAt: number | string | null;
}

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
	if (row.killedAtSeed !== undefined || row.killedByScenario !== undefined) {
		return typeof row.killedAtSeed === 'number' ? 'seed' : typeof row.killedByScenario === 'string' ? 'script-only' : 'not-killed';
	}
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

/** The product assurance the campaign gives, apart from H-1's registered outcome. */
export interface IProductAssurance {
	/** Every condition below holds: the run's test passed, it tried at least one seed a mutant, the candidate shows no violation, and every mutant of the table has a row, a clean control, its class, and is detected by its script and by the campaign. */
	readonly passed: boolean;
	/** Mutants detected by neither a seed nor a scripted scenario, or not killed by their own script. */
	readonly undetected: readonly string[];
	/** Mutants whose detector fires on the unmutated harness, or whose row does not record that it does not, or that have no class: a detection that proves nothing. */
	readonly withoutAControl: readonly string[];
	readonly candidateViolations: number;
	/** Mutants in the table that have no row: a run that lost rows cannot pass. */
	readonly missingRows: readonly string[];
	/** The mutant test's own exit status was not 0 (its assertions, the control among them, failed). */
	readonly testFailed: boolean;
	/** The run tried no seed a mutant (`--mutant-episodes` 0 or not a number), so no kill can be at a seed. */
	readonly noSeededSample: boolean;
}

/** What the mutation run itself reports beside its rows. */
export interface IMutationRun {
	/** The exit status of `scripts/test.sh --grep "OnyxSim mutants"`; null when it did not exit (a signal). */
	readonly testExitStatus: number | null;
	/** Seeded episodes tried for each mutant. */
	readonly episodesPerMutant: number;
}

/**
 * What R-52-campaign and the soak's campaign step require: the mutant test passed, it tried at least one seed a
 * mutant, the candidate shows no violation, every mutant's detector stays silent on the unmutated harness, and no
 * mutant goes undetected, whether a seed or a scripted scenario found it. H-1's registered outcome
 * (`scoreMutation`) is decided apart and is not changed by it.
 */
export function productAssurance(rows: readonly IMutantRow[], candidateViolations: number, tableIds: readonly string[], run: IMutationRun): IProductAssurance {
	const undetected = rows.filter(row => !row.killedByItsScript || mutantKill(row) === 'not-killed').map(row => row.id);
	const withoutAControl = rows.filter(row => row.cleanWithoutMutant !== true || row.hasClass !== true).map(row => row.id);
	const missingRows = tableIds.filter(id => !rows.some(row => row.id === id));
	const testFailed = run.testExitStatus !== 0;
	const noSeededSample = !(Number.isInteger(run.episodesPerMutant) && run.episodesPerMutant >= 1);
	return {
		passed: !testFailed && !noSeededSample && candidateViolations === 0 && rows.length > 0 && undetected.length === 0 && withoutAControl.length === 0 && missingRows.length === 0,
		undetected, withoutAControl, candidateViolations, missingRows, testFailed, noSeededSample,
	};
}
