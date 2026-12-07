/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';

/** One message of a journaled prompt, as the agent loop and the one-shot path write it. */
export interface IOnyxSnapshotMessage {
	readonly role: number;
	readonly content: readonly { readonly type: string; readonly value?: string; readonly name?: string }[];
}

/** A `promptSnapshot` journal event as the Inspector shows it: a prompt one turn sent to the model. */
export interface IOnyxInspectorPrompt {
	readonly kind: 'prompt';
	readonly header: string;
	readonly tools: readonly string[];
	readonly messages: readonly IOnyxSnapshotMessage[];
}

/**
 * The other `promptSnapshot` a run journals: once per run, the commit the
 * workspace was at when the run started (`resumeMeta`), which a later resume
 * compares with the workspace. It is not a prompt and not a turn.
 */
export interface IOnyxInspectorStart {
	readonly kind: 'start';
	readonly line: string;
}

export type OnyxInspectorSnapshot = IOnyxInspectorPrompt | IOnyxInspectorStart;

/**
 * What the Inspector shows for the data of one `promptSnapshot` journal
 * event. A field the journal lacks is left out of the label, never shown as a
 * placeholder.
 */
export function describePromptSnapshot(data: unknown): OnyxInspectorSnapshot {
	const snapshot = (data ?? {}) as { turn?: number; model?: string; tools?: string[]; messages?: IOnyxSnapshotMessage[]; resumeMeta?: { head?: string } };
	if (snapshot.resumeMeta) {
		const head = snapshot.resumeMeta.head;
		return {
			kind: 'start',
			line: typeof head === 'string' && head
				? localize('onyx.inspector.startCommit', "The run started from commit {0}.", head)
				: localize('onyx.inspector.startNoCommit', "The run recorded no commit to start from."),
		};
	}
	const turn = typeof snapshot.turn === 'number' ? snapshot.turn : undefined;
	const model = typeof snapshot.model === 'string' && snapshot.model ? snapshot.model : undefined;
	return {
		kind: 'prompt',
		header: turn !== undefined && model !== undefined ? localize('onyx.inspector.turnHeader', "Turn {0} → {1}", turn, model)
			: turn !== undefined ? localize('onyx.inspector.turnOnly', "Turn {0}", turn)
				: model !== undefined ? localize('onyx.inspector.promptToModel', "Prompt sent to {0}", model)
					: localize('onyx.inspector.promptSnapshot', "Prompt snapshot"),
		tools: snapshot.tools ?? [],
		messages: snapshot.messages ?? [],
	};
}
