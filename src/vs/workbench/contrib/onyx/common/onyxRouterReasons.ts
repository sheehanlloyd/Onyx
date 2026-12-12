/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { OnyxTaskKind } from './onyxTypes.js';

/** The observed numbers `_score` may mention, none of them invented. */
export interface IRoutingScoreReasonInput {
	readonly task: OnyxTaskKind;
	readonly parameterB: number;
	readonly wantedSize: number;
	readonly tokensPerSecond: number | undefined;
	readonly toolCallQuality: number;
	readonly toolCallSamples: number;
	readonly acceptRate: number | undefined;
	readonly acceptSampleCount: number;
	readonly bench: number | undefined;
	readonly benchSamples: number;
}

/**
 * Human-readable reasons for a routing pick. Scoring is unchanged; this is
 * only the text the control plane shows. When this machine has no
 * tokens-per-second, tool-call, or accept-rate sample, the pick is named as a
 * size heuristic and not as a measurement, and no guessed rate is shown.
 */
export function routingScoreReasons(input: IRoutingScoreReasonInput): string[] {
	const hasThroughput = input.tokensPerSecond !== undefined && input.tokensPerSecond > 0;
	const hasToolCall = input.toolCallSamples > 0;
	const hasAccept = input.acceptSampleCount >= 3;
	const reasons: string[] = [];
	if (!hasThroughput && !hasToolCall && !hasAccept) {
		reasons.push(localize('onyx.router.reason.sizeHeuristic', "Picked by a size heuristic, not by a measurement on this machine (no tokens-per-second, tool-call, or accept-rate sample)."));
	} else {
		reasons.push(localize('onyx.router.reason.sizeFit', "{0}B vs about {1}B wanted for {2}", String(input.parameterB), String(input.wantedSize), input.task));
		if (hasThroughput && input.tokensPerSecond !== undefined) {
			reasons.push(localize('onyx.router.reason.toks', "{0} tok/s measured", String(Math.round(input.tokensPerSecond))));
		}
		if (input.toolCallQuality < 0.99) {
			reasons.push(localize('onyx.router.reason.toolCall', "tool-call quality {0}", input.toolCallQuality.toFixed(2)));
		}
		if (hasAccept && input.acceptRate !== undefined) {
			reasons.push(localize('onyx.router.reason.accept', "{0}% accept rate", String(Math.round(input.acceptRate * 100))));
		}
	}
	if (input.bench !== undefined) {
		reasons.push(localize('onyx.router.reason.bench', "repo bench {0} on {1} ({2} tasks)", input.bench.toFixed(2), input.task, String(input.benchSamples)));
	}
	return reasons;
}

export function pinnedRoutingReason(task: OnyxTaskKind): string {
	return localize('onyx.router.reason.pinned', "pinned for {0} in .onyx/config.json", task);
}
