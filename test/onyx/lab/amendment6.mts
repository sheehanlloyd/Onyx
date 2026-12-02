/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * What the registered analyses need to read a campaign of Amendment 6 (PREREGISTRATION.md, A6.1, A6.7):
 *
 *   --success tests              a unit's success is "solved by tests" (`tests.solved` in results.jsonl), not
 *                                the line comparison; a result without a test outcome is not solved
 *   --half held-out|development  only the tasks of that half of the easy tier (`half` in the campaign's
 *                                tasks.json); the decision is taken on the held-out half, the other is reported
 *
 * Without either flag nothing changes: an analysis reads and writes exactly as before, so the committed
 * outputs of earlier campaigns still regenerate byte for byte. With `--half`, every file an analysis writes
 * gets the half as a suffix (`analysis-held-out.json`), so the two halves sit side by side.
 */

import fs from 'node:fs';
import path from 'node:path';

export interface IAmendment6Options {
	readonly tests: boolean;
	readonly half: 'held-out' | 'development' | undefined;
}

export function amendment6Options(argv: readonly string[]): IAmendment6Options {
	const value = (name: string) => {
		const index = argv.indexOf(name);
		return index === -1 ? undefined : argv[index + 1];
	};
	const success = value('--success');
	const half = value('--half');
	if (success !== undefined && success !== 'tests') {
		throw new Error(`--success takes "tests", not "${success}"`);
	}
	if (half !== undefined && half !== 'held-out' && half !== 'development') {
		throw new Error(`--half takes "held-out" or "development", not "${half}"`);
	}
	return { tests: success === 'tests', half };
}

/** The arguments that are not these options, for a script that reads its directories from argv. */
export function withoutAmendment6Options(argv: readonly string[]): string[] {
	return argv.filter((argument, index) => !['--success', '--half'].includes(argument) && !['--success', '--half'].includes(argv[index - 1]));
}

/** The task ids of a campaign's tasks.json that are in the chosen half; every id when no half is chosen. */
export function tasksInHalf(directory: string, options: IAmendment6Options): ReadonlySet<string> | undefined {
	if (!options.half) {
		return undefined;
	}
	const tasks: { tasks: { id: string; half?: string }[] } = JSON.parse(fs.readFileSync(path.join(directory, 'tasks.json'), 'utf8'));
	if (!tasks.tasks.some(task => task.half)) {
		throw new Error(`${directory}/tasks.json names no halves: --half applies to the easy tier only`);
	}
	return new Set(tasks.tasks.filter(task => task.half === options.half).map(task => task.id));
}

/** Records or results kept by the half. */
export function inHalf<T extends { readonly task: string }>(rows: readonly T[], half: ReadonlySet<string> | undefined): T[] {
	return half ? rows.filter(row => half.has(row.task)) : [...rows];
}

/** A result with `success` read as solved by tests, when asked for. */
export function successByTests<T extends { readonly success: boolean | null; readonly outcome: string; readonly tests?: { readonly solved: boolean } }>(row: T, options: IAmendment6Options): T {
	if (!options.tests) {
		return row;
	}
	return { ...row, success: row.outcome === 'attempted' ? row.tests?.solved === true : null };
}

/** A file name with the half as a suffix before its extension, when a half is chosen. */
export function halfName(file: string, options: IAmendment6Options): string {
	if (!options.half) {
		return file;
	}
	const extension = path.extname(file);
	return `${file.slice(0, file.length - extension.length)}-${options.half}${extension}`;
}
