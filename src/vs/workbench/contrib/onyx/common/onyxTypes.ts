/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

export const ONYX_VENDOR = 'onyx';

/** Identifier of the synthetic routing model shown as "Onyx: Auto" in the model picker. */
export const ONYX_AUTO_MODEL_ID = 'auto';

/**
 * What kind of work a request is. The first five are what the router
 * classifies chat requests into; `review` is set explicitly by the review flow,
 * which knows its own shape and does not need guessing.
 */
export type OnyxTaskKind = 'quick-edit' | 'implement' | 'debug' | 'plan' | 'chat' | 'review';

/** How the harness should shape prompts and tool exposure for a model. */
export type OnyxPromptStyle = 'compact' | 'full';

/**
 * The effective harness profile for one model: static seed knowledge merged
 * with locally observed behavior and user overrides. This is what makes a
 * 7B model get a different agent harness than a 70B model.
 */
export interface IOnyxModelProfile {
	/** 0..1 — how reliably the model emits well-formed tool calls. */
	readonly toolCallQuality: number;
	/** The context to budget against, in tokens: the smallest of the numbers in `context` (B13). */
	readonly contextLength: number;
	/** Where `contextLength` came from: what the architecture allows, what the server allocates, what was observed to fit. */
	readonly context?: { readonly architectural?: number; readonly serverConfigured?: number; readonly observed?: number; readonly measured?: number; /** What Onyx asked the runtime for, what it reported and what a probe verified, when a requested context is in force (B15). */ readonly requested?: number; readonly reported?: number; readonly verified?: number; readonly assumed?: number; readonly source: 'verified' | 'measured' | 'observed' | 'server' | 'assumed' | 'architectural' | 'default' };
	/** Maximum number of tools to expose in a single request. */
	readonly maxTools: number;
	readonly temperature: number;
	readonly promptStyle: OnyxPromptStyle;
	readonly family: string;
	readonly parameterB: number | undefined;
	readonly supportsVision: boolean;
	/** Sent with every request when set (a profile override or a lab manifest); unset means the runtime samples freely (L3). */
	readonly seed?: number;
	/** Whether the runtime was measured to enforce a JSON schema (L5). Unset: not measured, and the runtime's kind decides. */
	readonly runtimeEnforcesSchema?: boolean;
	/** Which of the numbers a datasheet can supply were measured for this model and which are defaults (L5). */
	readonly provenance?: IOnyxProfileProvenance;
}

/** For each thing a datasheet measures: whether the profile's value was measured on this machine or is a default. */
export interface IOnyxProfileProvenance {
	readonly toolCallQuality: 'measured' | 'default';
	readonly contextLength: 'measured' | 'default';
	readonly schemaEnforcement: 'measured' | 'default';
}

/** Locally measured, per-model rolling statistics. All local; never leaves the machine. */
export interface IOnyxObservedStats {
	readonly sampleCount: number;
	/** Exponential moving averages. */
	readonly tokensPerSecond: number;
	readonly timeToFirstTokenMs: number;
	/** 0..1 rates over the sample window. */
	readonly toolCallParseFailureRate: number;
	/** How many requests carried a tool call on the tool channel, or one that failed to parse. */
	readonly toolCallSamples?: number;
	readonly acceptRate: number;
	/** How many accept/reject verdicts back the accept rate. */
	readonly acceptSampleCount: number;
	/** EMA of end-to-end inline-completion latency, and how many completions back it. */
	readonly fimLatencyMs: number;
	readonly fimSampleCount: number;
	/** First-token EMAs split by whether the model was already resident. */
	readonly ttftColdMs: number;
	readonly ttftColdSamples: number;
	readonly ttftWarmMs: number;
	readonly ttftWarmSamples: number;
	/** Grammar-constrained turns attempted, and how many failed to produce a valid envelope. */
	readonly constrainedTurns: number;
	readonly constrainedFailures: number;
	/** On-your-repo benchmark: mean score and task count per task kind. */
	readonly benchScores: Record<string, number>;
	readonly benchSamples: Record<string, number>;
	/** The largest request size, in estimated tokens, known to be too much for the runtime: learned from an overflow error (B13). */
	readonly observedContextTokens?: number;
}

/** One event in a run's journal. */
export interface IOnyxRunEvent {
	/** Milliseconds since the run started. */
	readonly t: number;
	readonly kind: 'promptSnapshot' | 'firstToken' | 'toolCall' | 'toolResult' | 'turn' | 'outcome' | 'note' | 'trace' | 'traceTurn' | 'approval' | 'acceptance' | 'editCertificate' | 'editCertificateOutcome';
	readonly data: unknown;
}

/**
 * `budget-exhausted` is a terminal status of its own (B10): the run was ended
 * by its turn cap or its time budget, not by finishing and not by the user.
 */
export type OnyxRunStatus = 'running' | 'paused' | 'completed' | 'failed' | 'cancelled' | 'budget-exhausted';

/** The statuses a run ends in. The first one a run reaches is its status; nothing replaces it (I-03). */
export type OnyxTerminalRunStatus = Extract<OnyxRunStatus, 'completed' | 'failed' | 'cancelled' | 'budget-exhausted'>;

/**
 * How a run ended, where its status alone does not say it (H2). Each is
 * written into the journal's outcome record and named in Agent Activity,
 * as the chat and the timeline name it:
 * - `no-proposal`: asked for a change, the run finished without staging
 *   one; a reply that describes a patch is not an edit;
 * - `edit-refused`: the run reached its turn cap and the last edit it tried
 *   was refused;
 * - `cut-off`, `stalled`, `unfinished-thinking`: the reply stream ended
 *   without a finish signal, sent nothing before the deadline, or ended
 *   inside unclosed reasoning.
 * A run that ended as its status says has none.
 */
export type OnyxRunEnding = 'no-proposal' | 'edit-refused' | 'cut-off' | 'stalled' | 'unfinished-thinking';

export function isTerminalRunStatus(status: string): status is OnyxTerminalRunStatus {
	return status === 'completed' || status === 'failed' || status === 'cancelled' || status === 'budget-exhausted';
}

/** How long a run may wait, in milliseconds (B10, I-03). */
export const ONYX_RUN_BUDGET = {
	/** A paused run that is not resumed ends as `budget-exhausted` after this long. */
	pausedMs: 10 * 60 * 1000,
} as const;

/** Summary of a run, as listed in the journal index and the timeline view. */
export interface IOnyxRunSummary {
	readonly runId: string;
	readonly startedAt: number;
	readonly title: string;
	readonly task: OnyxTaskKind;
	readonly modelKey: string;
	readonly status: OnyxRunStatus;
	readonly turnCount: number;
	readonly toolCallCount: number;
}

/** A full run record: summary plus its event journal. */
export interface IOnyxRequestRecord extends IOnyxRunSummary {
	readonly events: readonly IOnyxRunEvent[];
}

/** One slice of the context-budget breakdown for an in-flight request. */
export interface IOnyxBudgetSlice {
	readonly category: 'system' | 'history' | 'attachments' | 'toolSchemas' | 'toolResults' | 'workspace';
	readonly tokens: number;
}
