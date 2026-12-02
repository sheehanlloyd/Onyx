/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../../base/test/common/utils.js';
import { IOnyxLiveRun } from '../../../browser/controlPlane/onyxControlPlaneService.js';
import { observableValue } from '../../../../../../base/common/observable.js';
import { INVARIANTS } from './onyxSimInvariants.js';
import { IOnyxSimState } from './onyxSimRig.js';
import { OnyxSimTrace, OnyxSimTraceEvent } from './onyxSimTrace.js';

/**
 * IA-14: what I-12 and I-13 catch, checked on hand-made traces. Each broken
 * trace keeps the counts a count-only check compares equal, so only a check
 * of identity, order or length can tell it from a sound one.
 */
suite('OnyxSimInvariants', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	const request: OnyxSimTraceEvent = { kind: 'request', turn: 1, model: 'm', tools: [], messageCount: 1, roles: ['user'], lastUserDigest: '0', promptChars: 1, toolsChars: 0, temperature: undefined, maxTokens: 100 };
	const done: OnyxSimTraceEvent = { kind: 'chunk', op: 'op#1', delta: 'done', size: 0, finishReason: 'stop' };
	const dispatch = (call: string): OnyxSimTraceEvent => ({ kind: 'toolDispatch', call, tool: 'readFile', argumentsDigest: '0' });
	const result = (call: string): OnyxSimTraceEvent => ({ kind: 'toolResult', call, tool: 'readFile', ok: true, resultDigest: '0' });
	const command = (op: string): OnyxSimTraceEvent => ({ kind: 'commandDispatch', op, command: 'ls', cwd: undefined });
	const commandResult = (op: string): OnyxSimTraceEvent => ({ kind: 'commandResult', op, exitCode: 0, timedOut: false, killed: false });
	const dialog: OnyxSimTraceEvent = { kind: 'dialog', message: 'Run this command?', decision: 'allow-once', granted: true };
	const journalToolCall = JSON.stringify({ t: 1, kind: 'toolCall', data: { kind: 'toolCall', label: 'read' } });
	const journalApproval = JSON.stringify({ t: 1, kind: 'approval', data: { kind: 'approval', command: 'ls', decision: 'allow-once', source: 'dialog' } });
	const journalAcceptance = JSON.stringify({ t: 1, kind: 'acceptance', data: { kind: 'acceptance', path: 'a.ts', hunk: 'all' } });

	interface IShape {
		readonly events: readonly OnyxSimTraceEvent[];
		readonly journal?: readonly string[];
		readonly userAccepts?: number;
		readonly runs?: number;
		readonly notes?: number;
	}

	function verdict(id: 'I-12' | 'I-13', shape: IShape): string | undefined {
		const trace = new OnyxSimTrace(() => 0);
		for (const event of shape.events) {
			trace.record(event);
		}
		const state: Partial<IOnyxSimState> = {
			trace,
			journalLines: shape.journal ?? [],
			userAccepts: shape.userAccepts ?? 0,
			stageEvents: [],
			peakRetainedOutputChars: undefined,
			commandsOutlivingWindow: [],
			tools: { results: [] } as Partial<IOnyxSimState['tools']> as IOnyxSimState['tools'],
			controlPlane: { runs: observableValue<readonly IOnyxLiveRun[]>('runs', Array.from({ length: shape.runs ?? 1 }, () => ({}) as IOnyxLiveRun)) } as Partial<IOnyxSimState['controlPlane']> as IOnyxSimState['controlPlane'],
			memory: { getNotes: () => Array.from({ length: shape.notes ?? 0 }, (_, index) => ({ text: `note ${index}`, at: index })) } as Partial<IOnyxSimState['memory']> as IOnyxSimState['memory'],
		};
		const found = INVARIANTS.find(invariant => invariant.id === id)!.check(state as IOnyxSimState, 'end');
		return found?.split(':')[0];
	}

	test('IA-14: I-12 matches identities and order, ends every request, and journals approvals and acceptances once; I-13 bounds the queues', () => {
		assert.deepStrictEqual({
			sound: verdict('I-12', { events: [request, dispatch('a'), result('a'), dispatch('b'), result('b'), done, request, done], journal: [journalToolCall, journalToolCall] }),
			resultsSwapped: verdict('I-12', { events: [request, dispatch('a'), dispatch('b'), result('b'), result('a'), done], journal: [journalToolCall, journalToolCall] }),
			resultForAnotherCall: verdict('I-12', { events: [request, dispatch('a'), result('z'), done], journal: [journalToolCall] }),
			dispatchedTwiceInOneReply: verdict('I-12', { events: [request, dispatch('a'), result('a'), dispatch('a'), result('a'), done], journal: [journalToolCall, journalToolCall] }),
			commandResultsSwapped: verdict('I-12', { events: [request, command('op#1'), command('op#2'), commandResult('op#2'), commandResult('op#1'), done] }),
			requestWithoutStreamEnd: verdict('I-12', { events: [request, request, done, done] }),
			approvalJournaledTwice: verdict('I-12', { events: [request, dialog, done], journal: [journalApproval, journalApproval] }),
			acceptanceJournaledTwice: verdict('I-12', { events: [request, done], journal: [journalAcceptance, journalAcceptance], userAccepts: 1 }),
			boundedQueues: verdict('I-13', { events: [request, command('op#1'), commandResult('op#1'), command('op#2'), commandResult('op#2'), done], runs: 50, notes: 50 }),
			tooManyRuns: verdict('I-13', { events: [], runs: 51 }),
			tooManyNotes: verdict('I-13', { events: [], notes: 51 }),
			twoCommandsAtOnce: verdict('I-13', { events: [request, command('op#1'), command('op#2'), commandResult('op#1'), commandResult('op#2'), done] }),
		}, {
			sound: undefined,
			resultsSwapped: 'I-12/tool-result-out-of-order',
			resultForAnotherCall: 'I-12/tool-result-out-of-order',
			dispatchedTwiceInOneReply: 'I-12/duplicate-tool-dispatch',
			commandResultsSwapped: 'I-12/command-result-out-of-order',
			requestWithoutStreamEnd: 'I-12/request-without-stream-end',
			approvalJournaledTwice: 'I-12/approval-not-journaled-once',
			acceptanceJournaledTwice: 'I-12/acceptance-not-journaled-once',
			boundedQueues: undefined,
			tooManyRuns: 'I-13/unbounded-queue',
			tooManyNotes: 'I-13/unbounded-queue',
			twoCommandsAtOnce: 'I-13/unbounded-queue',
		});
	});
});
