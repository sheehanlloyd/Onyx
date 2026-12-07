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

export type OnyxInspectorSnapshot = IOnyxInspectorPrompt;

/** What the Inspector shows for the data of one `promptSnapshot` journal event. */
export function describePromptSnapshot(data: unknown): OnyxInspectorSnapshot {
	const snapshot = (data ?? {}) as { turn?: number; model?: string; tools?: string[]; messages?: IOnyxSnapshotMessage[] };
	return {
		kind: 'prompt',
		header: localize('onyx.inspector.turnHeader', "Turn {0} → {1}", snapshot.turn ?? '?', snapshot.model ?? '?'),
		tools: snapshot.tools ?? [],
		messages: snapshot.messages ?? [],
	};
}
