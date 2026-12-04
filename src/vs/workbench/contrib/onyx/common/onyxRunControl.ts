/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { OnyxRunStatus } from './onyxTypes.js';

/** What a run-control command does to a live run. */
export type OnyxRunControl = 'pause' | 'resume' | 'stop' | 'redirect';

/** Whether a run in this status can take this control: pause only a running run, resume only a paused one. */
export function canControlRun(control: OnyxRunControl, status: OnyxRunStatus): boolean {
	switch (control) {
		case 'pause': return status === 'running';
		case 'resume': return status === 'paused';
		case 'stop':
		case 'redirect': return status === 'running' || status === 'paused';
	}
}

/**
 * The run a run-control command acts on: the selected run when it can take the control, otherwise the most
 * recent run that can. Undefined when none can, so the command does nothing rather than act on a finished run.
 */
export function runToControl(control: OnyxRunControl, runs: readonly { readonly runId: string; readonly status: OnyxRunStatus }[], selectedRunId: string | undefined): string | undefined {
	const selected = runs.find(run => run.runId === selectedRunId);
	if (selected && canControlRun(control, selected.status)) {
		return selected.runId;
	}
	for (let index = runs.length - 1; index >= 0; index--) {
		if (canControlRun(control, runs[index].status)) {
			return runs[index].runId;
		}
	}
	return undefined;
}
