/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { harnessConfigHash, IOnyxResolvedHarness } from './onyxHarnessConfig.js';

/**
 * "Try Edit-First for This Request": one request run with the
 * `constrained-edit-first` tool-call protocol in place of the default.
 *
 * The default protocol is unchanged (docs/research/REPORT.md, section 6.13:
 * the registered rule ended inconclusive). On the project's 33 held-out
 * tasks the 7B solved 0 under its default protocol and 13 under edit-first
 * (`docs/research/results/2026-12-02-test-protocol/outcome-A6.6.json`), so
 * the user may ask for edit-first for one request, on that model only. It
 * sets no setting and leaves nothing behind: the request carries the ask in
 * its metadata, and the next request runs with the default again. It is the
 * one configuration a packaged build runs that is not the derived default,
 * and it can reach no other: only the tool-call protocol changes, and only
 * to this value.
 */

/**
 * The model the measurement was of, as the campaign's manifest and a
 * datasheet identify a model: its name, its weights digest, its runtime and
 * the runtime's version
 * (`docs/research/results/2026-12-02-test-protocol/manifest.json`). A
 * different digest or runtime version is a different subject, as it is for
 * a datasheet (`datasheetStaleness`).
 */
export const ONYX_EDIT_FIRST_MEASURED_MODEL = {
	id: 'qwen2.5-coder:7b',
	digest: 'dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364',
	runtime: 'ollama',
	runtimeVersion: '0.33.0',
} as const;

/** The command behind the action, from the chat input's menu and from the button after a run that proposed nothing. */
export const ONYX_TRY_EDIT_FIRST_COMMAND_ID = 'onyx.agent.tryEditFirst';

/** The key of a chat request's metadata that asks for edit-first for that request, and the one value it takes. */
export const ONYX_ONE_RUN_PROTOCOL_KEY = 'onyxOneRunProtocol';
const ONYX_ONE_RUN_EDIT_FIRST = 'constrained-edit-first';

/** The request metadata that asks for edit-first for one request. */
export function editFirstRequestMetadata(): Record<string, unknown> {
	return { [ONYX_ONE_RUN_PROTOCOL_KEY]: ONYX_ONE_RUN_EDIT_FIRST };
}

/** Whether a request's metadata asks for edit-first. Anything else in it, or any other value, asks for nothing. */
export function asksForEditFirst(metadata: Readonly<Record<string, unknown>> | undefined): boolean {
	return metadata?.[ONYX_ONE_RUN_PROTOCOL_KEY] === ONYX_ONE_RUN_EDIT_FIRST;
}

/** A model as a runtime reported it. */
export interface IOnyxEditFirstModel {
	readonly id: string;
	readonly digest?: string;
	readonly runtime: string;
	readonly runtimeVersion?: string;
}

/** What decides whether edit-first is offered for a request. */
export interface IOnyxEditFirstFacts {
	/** The request's text. */
	readonly request: string;
	/** The model the request runs on, when it is one model and not Auto. */
	readonly model: IOnyxEditFirstModel | undefined;
	/** Whether the model's runtime enforces a JSON schema: what the datasheet measured, or what a runtime of its kind is assumed to do. */
	readonly runtimeEnforcesSchema: boolean;
}

/** Verbs that open a request to change code. */
const EDIT_VERBS = 'add|adjust|append|change|convert|correct|create|delete|edit|extract|fix|implement|insert|make|modify|move|refactor|remove|rename|reorder|replace|rewrite|swap|update|wrap|write';
const EXPLICIT_EDIT = new RegExp(`^\\s*(?:(?:please|can you|could you|would you)\\s+)?(?:${EDIT_VERBS})\\b`, 'i');

/**
 * Whether a request explicitly asks for a change: it opens with a verb that
 * asks for one ("Fix …", "Add …", "Please rename …", "Can you update …"). A
 * question about code ("Why does … fail?", "What does … do?") is not one.
 */
export function isExplicitEditRequest(text: string): boolean {
	return EXPLICIT_EDIT.test(text);
}

/** Whether this is the model the measurement was of. */
export function isMeasuredEditFirstModel(model: IOnyxEditFirstModel | undefined): boolean {
	return !!model
		&& model.id === ONYX_EDIT_FIRST_MEASURED_MODEL.id
		&& model.digest === ONYX_EDIT_FIRST_MEASURED_MODEL.digest
		&& model.runtime === ONYX_EDIT_FIRST_MEASURED_MODEL.runtime
		&& model.runtimeVersion === ONYX_EDIT_FIRST_MEASURED_MODEL.runtimeVersion;
}

/**
 * Why edit-first is not offered for a request, or undefined when it is: the
 * request explicitly asks for a change, the model is the measured 7B, and
 * its runtime enforces the schema the protocol decodes against.
 */
export function editFirstUnavailable(facts: IOnyxEditFirstFacts): string | undefined {
	if (!isExplicitEditRequest(facts.request)) {
		return localize('onyx.editFirst.notEdit', "the request does not ask for a change");
	}
	if (!isMeasuredEditFirstModel(facts.model)) {
		return localize('onyx.editFirst.notMeasured', "edit-first was measured on {0} ({1}, {2} {3}) only, and this is not that model", ONYX_EDIT_FIRST_MEASURED_MODEL.id, ONYX_EDIT_FIRST_MEASURED_MODEL.digest.slice(0, 12), ONYX_EDIT_FIRST_MEASURED_MODEL.runtime, ONYX_EDIT_FIRST_MEASURED_MODEL.runtimeVersion);
	}
	if (!facts.runtimeEnforcesSchema) {
		return localize('onyx.editFirst.noSchema', "the model's runtime does not enforce the schema edit-first decodes against");
	}
	return undefined;
}

/**
 * The configuration one run uses when edit-first was asked for. Applied,
 * it is the default with the tool-call protocol set to
 * `constrained-edit-first` and nothing else changed, whatever else the
 * request carries; a lab configuration in force is left as it is. Not
 * applied, the run uses what it would have, and the record says why.
 */
export function applyEditFirstForOneRun(harness: IOnyxResolvedHarness, unavailable: string | undefined): IOnyxResolvedHarness {
	const record = { protocol: 'constrained-edit-first', defaultHash: harness.hash } as const;
	if (harness.source !== 'default') {
		return { ...harness, oneRun: { ...record, applied: false, reason: localize('onyx.editFirst.lab', "a lab configuration is in force in this window") } };
	}
	if (unavailable !== undefined) {
		return { ...harness, oneRun: { ...record, applied: false, reason: unavailable } };
	}
	const configuration = { ...harness.configuration, toolCallProtocol: 'constrained-edit-first' } as const;
	return { ...harness, configuration, hash: harnessConfigHash(configuration), source: 'one-run', oneRun: { ...record, applied: true } };
}

/** The action's label. */
export function editFirstActionLabel(): string {
	return localize('onyx.editFirst.action', "Try Edit-First for This Request");
}

/**
 * What the offer says: what edit-first is and what was measured, with no
 * promise. The numbers are the 7B's held-out results in
 * `docs/research/results/2026-12-02-test-protocol/outcome-A6.6.json`
 * (claims ledger, C-89).
 */
export function editFirstOfferText(): string {
	return localize('onyx.editFirst.offer', "This run proposed no change. Edit-first runs this request again with the model's answer withheld until it stages an edit; the edit is still a proposal for you to review. On this project's 33 held-out tasks, qwen2.5-coder:7b solved 0 with the default protocol and 13 with edit-first, on one machine. The next request uses the default protocol again.");
}
