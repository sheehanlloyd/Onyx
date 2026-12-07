/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * How a failed end-to-end check is named where it is read: at the end of the
 * suite's own output, and in the module gate's record of that output. The
 * suite prints a `  FAIL <name> — <detail>` line where a check fails, which on
 * a run of eighty checks is hundreds of lines above the end; the gate kept only
 * the last few lines, so a hosted run said "1 of 83 checks failed" and not which.
 *
 * Pure functions, so `checks/e2e-report.test.mts` can test them without an app.
 */

/** A check that failed, or the run itself when it aborted (`harness`). */
export interface IFailedCheck {
	readonly name: string;
	readonly detail?: string;
}

/**
 * The line the suite prints where a check fails; the summary repeats it
 * verbatim. A detail of several lines (a driver's output) is kept on the one
 * line, so that whoever reads only FAIL lines reads all of it.
 */
export function failLine(failure: IFailedCheck): string {
	const detail = failure.detail?.trim().replace(/\s*\n\s*/g, ' ⏎ ');
	return `  FAIL ${failure.name}${detail ? ` — ${detail}` : ''}`;
}

/**
 * The suite's closing lines. On a failure, every failed check's line is
 * repeated under one heading before the count, and the count stays the last
 * line, which the soak and the egress audit read.
 */
export function failureSummary(failures: readonly IFailedCheck[], checksRun: number): string {
	if (!failures.length) {
		return '';
	}
	return [
		'',
		`failed checks (${failures.length}):`,
		...failures.map(failLine),
		'',
		`${failures.length} of ${checksRun} checks failed`,
	].join('\n');
}

/**
 * The FAIL lines and the abort line in a suite's output, each once, in order.
 * The gate puts these in a failed check's detail ahead of the output's tail.
 */
export function failedCheckLines(output: string): string[] {
	const lines: string[] = [];
	for (const line of output.split('\n')) {
		const trimmed = line.trimEnd();
		if ((/^\s*FAIL\s/.test(trimmed) || /^E2E aborted:/.test(trimmed)) && !lines.includes(trimmed.trim())) {
			lines.push(trimmed.trim());
		}
	}
	return lines;
}
