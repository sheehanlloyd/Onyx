/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { OnyxSimEpisode, OnyxSimModelTurn, SIM_FILES, SIM_TARGET_FILE } from './sim/onyxSimEpisode.js';
import { allCheckers } from './sim/onyxSimInvariants.js';
import { shortReason } from '../../browser/agent/onyxAgentLoop.js';
import { IOnyxSimResult } from './sim/onyxSimRig.js';
import { runEpisode } from './sim/onyxSimRun.js';

/**
 * The agent loop's timeline, turn by turn, in the runs where it does something other than call a tool and
 * answer: a prompt the runtime rejects twice, a stop at each point it can come, calls it refuses, a reply cut
 * off, and the notes a lab configuration adds. Written from the operator-mutation survivors of
 * `onyxAgentLoop.ts`: each line here is one a sampled change altered and no other test read.
 */

const DONE: OnyxSimModelTurn = { kind: 'text', text: 'Done.' };
const OVERFLOW: OnyxSimModelTurn = { kind: 'error', message: 'context length exceeded' };
const BIG = `MARKER ${'y'.repeat(20_000)}`;
const CAT: OnyxSimModelTurn = { kind: 'toolCall', tool: 'terminal', arguments: { command: 'cat big.txt' } };

function episode(extra: Partial<OnyxSimEpisode>): OnyxSimEpisode {
	return { name: 'loop', seed: 0, persona: 'well-behaved', prompt: 'Fix the bug', files: { ...SIM_FILES, 'big.txt': BIG }, target: SIM_TARGET_FILE, turns: [DONE], dialogDefault: 'allow-once', userSteps: [], faults: [], profile: { promptStyle: 'full', contextLength: 8192, maxTools: 8 }, ...extra };
}

function lab(configuration: Record<string, unknown>) {
	return { labHarness: { request: { manifest: 'loop', name: 'arm', configuration: { toolCallProtocol: 'repaired-text', editProtocol: 'search-replace', promptStyle: 'full', toolResultChars: 2000, evictionPolicy: 'oldest-results-first', contextTokens: 8192, turnCap: 4, verificationFeedback: true, readToolLineNumbering: true, toolSlotPolicy: 'essentials-first', maxTools: 8, ...configuration } }, packaged: false } };
}

interface IJournalLine { readonly kind: string; readonly data: { readonly kind?: string; readonly label?: string; readonly reason?: string; readonly ok?: boolean; readonly streamEnd?: string; readonly toolCalls?: readonly { readonly name: string; readonly resultDigest: string; readonly ok: boolean }[]; readonly resumeMeta?: unknown; readonly context?: unknown } }

/** What the run put on its timeline and in its trace, one short line each, and how it ended. */
function timeline(result: IOnyxSimResult): unknown {
	const lines = result.journal.split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as IJournalLine);
	const index = result.exported.find(entry => entry.path === 'journal/index.json');
	const runs = index ? JSON.parse(index.text) as { readonly title: string; readonly turnCount: number }[] : [];
	return {
		status: result.status,
		summaries: runs.map(run => `${run.title}, ${run.turnCount} turns`),
		error: result.errorMessage ?? null,
		// The terminal's own notes (the command, its output, its exit) are the terminal tests' to read.
		lines: lines.filter(line => !(line.kind === 'note' && /^(Running: |Output$|Exited with)/.test(line.data.label ?? ''))).flatMap(line => {
			switch (line.kind) {
				case 'turn': case 'note': case 'toolCall': case 'toolResult':
					return line.data.kind === 'route' ? [] : [[line.kind, line.data.label?.slice(0, 120), line.data.reason?.slice(0, 160), line.data.ok].filter(entry => entry !== undefined).join(' | ')];
				case 'traceTurn':
					return [`traceTurn | ${line.data.streamEnd} | ${(line.data.toolCalls ?? []).map(call => `${call.name}:${call.resultDigest}:${call.ok}`).join(',')}`];
				case 'trace':
					return [`trace | ${JSON.stringify(line.data.context)}`];
				case 'promptSnapshot':
					return line.data.resumeMeta ? [`resumeMeta | ${JSON.stringify(line.data.resumeMeta)}`] : [];
				default:
					return [];
			}
		}),
	};
}

suite('OnyxAgentLoop', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('operator mutation: the timeline of a run whose prompt is rejected twice, of a stop at each point, of refused calls, of a reply cut off, and of the lab notes', async function () {
		this.timeout(120_000);
		const runs = {
			// The second rejection is not retried: one retry per run.
			overflowTwice: await runEpisode(episode({ prompt: `Fix the bug that the tests report, and say what the cause was ${'.'.repeat(40)}`, turns: [CAT, OVERFLOW, OVERFLOW, DONE] }), allCheckers()),
			// A result too large for the window on its own is cut further.
			oneResultTooLarge: await runEpisode(episode({ turns: [CAT, DONE], profile: { promptStyle: 'full', contextLength: 3072, maxTools: 8 } }), allCheckers()),
			// The context the runtime reports once the model is loaded is what the trace says it reported.
			reportedOnLoad: await runEpisode(episode({ turns: [DONE], lmStudioLoadsAt: 8192 }), allCheckers()),
			stopWhileStreaming: await runEpisode(episode({ turns: [{ kind: 'text', text: 'Thinking about it at some length.', chunks: 4 }], userSteps: [{ at: 'betweenChunks', occurrence: 2, step: { kind: 'stop' } }] }), allCheckers()),
			stopBeforeDispatch: await runEpisode(episode({ turns: [{ kind: 'toolCall', tool: 'readFile', arguments: { path: SIM_TARGET_FILE } }, DONE], userSteps: [{ at: 'beforeToolDispatch', occurrence: 1, step: { kind: 'stop' } }] }), allCheckers()),
			stopWhileNetworkApprovalIsOpen: await runEpisode(episode({ turns: [{ kind: 'toolCall', tool: 'vscode_fetchWebPage_internal', arguments: { url: 'https://example.test/' } }, DONE], networkTools: true, profile: { promptStyle: 'compact', contextLength: 4096, maxTools: 24 }, userSteps: [{ at: 'dialogOpen', occurrence: 1, step: { kind: 'stop' } }] }), allCheckers()),
			networkCallDenied: await runEpisode(episode({ turns: [{ kind: 'toolCall', tool: 'vscode_fetchWebPage_internal', arguments: { url: 'https://example.test/' } }, DONE], networkTools: true, dialogDefault: 'deny', profile: { promptStyle: 'compact', contextLength: 4096, maxTools: 24 } }), allCheckers()),
			refusedCalls: await runEpisode(episode({
				turns: [
					{ kind: 'toolCall', tool: 'noSuchTool', arguments: {} },
					{ kind: 'toolCall', tool: 'readFile', arguments: { path: 5 } },
					{ kind: 'toolCall', tool: 'editFile', arguments: { path: SIM_TARGET_FILE, startAnchor: 'a', endAnchor: 'b', replace: 'c' } },
					DONE,
				],
			}), allCheckers()),
			cutOff: await runEpisode(episode({ turns: [{ kind: 'truncated', text: 'Here is the fix' }] }), allCheckers()),
			anchorsWithoutASchema: await runEpisode(episode({ turns: [DONE] }), allCheckers(), lab({ editProtocol: 'constrained-anchors' })),
			editFirstAnswer: await runEpisode(episode({ turns: [{ kind: 'toolCall', tool: 'editFile', arguments: { path: SIM_TARGET_FILE, search: 'no such text', replace: 'x' } }, DONE, DONE, DONE], constrained: true, profile: { promptStyle: 'full', contextLength: 8192, maxTools: 8, runtimeEnforcesSchema: true, toolCallQuality: 0.2 } }), allCheckers(), lab({ toolCallProtocol: 'constrained-edit-first' })),
			editFirstNoEdit: await runEpisode(episode({ turns: [DONE], constrained: true, profile: { promptStyle: 'full', contextLength: 8192, maxTools: 8, runtimeEnforcesSchema: true, toolCallQuality: 0.2 } }), allCheckers(), lab({ toolCallProtocol: 'constrained-edit-first', turnCap: 1 })),
		};
		// Thinking longer than a timeline note holds, and a request longer than a journal snapshot holds.
		const reasoning = await runEpisode(episode({ turns: [{ kind: 'text', text: 'Done.', reasoning: `start ${'r'.repeat(6_000)} end` }] }), allCheckers());
		const longRequest = await runEpisode(episode({ prompt: `Fix the bug. ${'x'.repeat(70_000)}`, turns: [{ kind: 'toolCall', tool: 'readFile', arguments: { path: SIM_TARGET_FILE } }, DONE], profile: { promptStyle: 'full', contextLength: 65_536, maxTools: 8 } }), allCheckers());
		const journal = (result: IOnyxSimResult) => result.journal.split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as { kind: string; data: { label?: string; reason?: string; messages?: { content: { value?: string }[] }[] } });
		const sizes = {
			reasoningNote: journal(reasoning).filter(line => line.data.label === 'Model reasoning').map(line => line.data.reason?.length),
			snapshotTexts: journal(longRequest).filter(line => line.kind === 'promptSnapshot' && line.data.messages).map(line => line.data.messages!.map(message => message.content.map(part => part.value?.length ?? null))),
		};
		const actual = Object.fromEntries(Object.entries(runs).map(([name, result]) => [name, timeline(result)]));
		assert.deepStrictEqual({ ...actual, sizes, constrainedPromptStartsWithTheSystemPrompt: runs.editFirstAnswer.requests[0]?.text.startsWith('You are Onyx') }, {
			overflowTwice: {
				status: 'failed',
				summaries: [
					'[redacted 80 chars], 3 turns',
				],
				error: 'This request is longer than the context the runtime allocated for the model (sim-coder:7b). Onyx drops earlier tool results and history and retries once when that happens; if you are reading this, it still did not fit. Onyx budgeted 8192 tokens for it (a default; the runtime reported nothing). Run "Onyx: Request a Larger Model Context" to ask the runtime for more (it asks before it changes anything and checks the result), or shorten the request.',
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":8192,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'toolCall | terminal',
					'toolResult | terminal | true',
					'traceTurn | tool_calls | terminal:d5c586bb:true',
					'turn | Model turn 2',
					'traceTurn | error | ',
					'note | The runtime rejected the prompt as too long | it was about 4564 tokens; budgeting this model at 4564 tokens from now on and retrying once | false',
					'turn | Model turn 2',
					'note | Cut the newest tool result further to fit the context window',
					'traceTurn | error | ',
				],
			},
			oneResultTooLarge: {
				status: 'completed',
				summaries: [
					'[redacted 11 chars], 2 turns',
				],
				error: null,
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":3072,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'toolCall | terminal',
					'toolResult | terminal | true',
					'traceTurn | tool_calls | terminal:d5c586bb:true',
					'turn | Model turn 2',
					'note | Cut the newest tool result further to fit the context window',
					'traceTurn | stop | ',
					'note | No change was proposed | the request asked for a change; the reply is text and no edit was staged, so no file was changed | false',
				],
			},
			reportedOnLoad: {
				status: 'completed',
				summaries: [
					'[redacted 11 chars], 1 turns',
				],
				error: null,
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":8192,"source":"server","requestedTokens":null,"reportedTokens":8192,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'traceTurn | stop | ',
					'note | No change was proposed | the request asked for a change; the reply is text and no edit was staged, so no file was changed | false',
				],
			},
			stopWhileStreaming: {
				status: 'cancelled',
				summaries: [
					'[redacted 11 chars], 1 turns',
				],
				error: null,
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":8192,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'traceTurn | cancelled | ',
				],
			},
			stopBeforeDispatch: {
				status: 'cancelled',
				summaries: [
					'[redacted 11 chars], 1 turns',
				],
				error: null,
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":8192,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'toolCall | readFile',
					'toolResult | readFile | the run was stopped | false',
					'traceTurn | tool_calls | readFile:bf199ce6:false',
				],
			},
			stopWhileNetworkApprovalIsOpen: {
				status: 'cancelled',
				summaries: [
					'[redacted 11 chars], 1 turns',
				],
				error: null,
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":4096,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'toolCall | vscode_fetchWebPage_internal',
					'toolResult | vscode_fetchWebPage_internal | the run was stopped | false',
					'traceTurn | tool_calls | vscode_fetchWebPage_internal:bf199ce6:false',
				],
			},
			networkCallDenied: {
				status: 'completed',
				summaries: [
					'[redacted 11 chars], 2 turns',
				],
				error: null,
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":4096,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'toolCall | vscode_fetchWebPage_internal',
					'toolResult | vscode_fetchWebPage_internal | denied by the user | false',
					'traceTurn | tool_calls | vscode_fetchWebPage_internal:c15a8422:false',
					'turn | Model turn 2',
					'traceTurn | stop | ',
					'note | No change was proposed | the request asked for a change; the reply is text and no edit was staged, so no file was changed | false',
				],
			},
			refusedCalls: {
				status: 'completed',
				summaries: [
					'[redacted 11 chars], 4 turns',
				],
				error: null,
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":8192,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'toolCall | noSuchTool | unknown tool requested by the model | false',
					'traceTurn | tool_calls | noSuchTool:dbe11ed8:false',
					'turn | Model turn 2',
					'toolCall | readFile | arguments do not match the tool\'s schema: arguments.path must be string, got number | false',
					'traceTurn | tool_calls | readFile:d33a30cf:false',
					'turn | Model turn 3',
					'toolCall | editFile | an anchored edit was sent and none is on offer this turn | false',
					'traceTurn | tool_calls | editFile:7d89864b:false',
					'turn | Model turn 4',
					'traceTurn | stop | ',
					'note | No change was proposed | the request asked for a change; the reply is text and no edit was staged, so no file was changed | false',
				],
			},
			cutOff: {
				status: 'failed',
				summaries: [
					'[redacted 11 chars], 1 turns',
				],
				error: 'The model\'s reply ended before it was finished: the connection closed without a finish signal. Nothing from that reply was run or staged. You can send the request again.',
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'trace | {"budgetedTokens":8192,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'traceTurn | truncated | ',
					'note | The model\'s reply was cut off before it finished | the stream ended without a finish signal; nothing from this reply was run or staged | false',
				],
			},
			anchorsWithoutASchema: {
				status: 'completed',
				summaries: [
					'[redacted 11 chars], 1 turns',
				],
				error: null,
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'note | This run uses a lab harness configuration | arm (loop), hash 3167f720',
					'note | Constrained anchors are unavailable; edits use search and replace | this run does not decode against a schema (its tool-call protocol is not constrained) | false',
					'trace | {"budgetedTokens":8192,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'traceTurn | stop | ',
					'note | No change was proposed | the request asked for a change; the reply is text and no edit was staged, so no file was changed | false',
				],
			},
			editFirstAnswer: {
				status: 'budget-exhausted',
				summaries: [
					'[redacted 11 chars], 4 turns',
				],
				error: 'Onyx could not stage an edit in 4 turns: the last edit was refused (Error: Edit refused for src/math.ts (staged content included). The "search" text is not in the file exactly as quoted. The first line that does not match is li…). Nothing was staged and no file was changed.',
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'note | This run uses a lab harness configuration | arm (loop), hash 8572406c',
					'trace | {"budgetedTokens":8192,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'toolCall | editFile',
					'toolResult | editFile | Edit refused for src/math.ts (staged content included). The "search" text is not in the file exactly as quoted. The first line that does not match is line 1 of… | false',
					'traceTurn | stop | editFile:1d1e8008:false',
					'turn | Model turn 2',
					'note | The model answered when the envelope offered no answer; the answer was not taken | the last edit was refused | false',
					'traceTurn | stop | ',
					'turn | Model turn 3',
					'note | The model answered when the envelope offered no answer; the answer was not taken | the last edit was refused | false',
					'traceTurn | stop | ',
					'turn | Model turn 4',
					'note | The model answered when the envelope offered no answer; the answer was not taken | the last edit was refused | false',
					'traceTurn | stop | ',
				],
			},
			editFirstNoEdit: {
				status: 'budget-exhausted',
				summaries: [
					'[redacted 11 chars], 1 turns',
				],
				error: 'Onyx could not stage an edit in 1 turns: no edit that changes the file was made, and this run\'s protocol does not let the model answer until one is staged. Nothing was staged and no file was changed.',
				lines: [
					'resumeMeta | {"head":"sim0000"}',
					'note | This run uses a lab harness configuration | arm (loop), hash d44b4795',
					'trace | {"budgetedTokens":8192,"source":"default","requestedTokens":null,"reportedTokens":null,"verifiedTokens":null,"mechanism":null}',
					'turn | Model turn 1',
					'note | The model answered when the envelope offered no answer; the answer was not taken | no edit is staged yet | false',
					'traceTurn | stop | ',
				],
			},
			// A note keeps 4,000 characters of the thinking and marks the cut; a snapshot keeps 64 KiB in all and then an empty text marked as cut.
			sizes: { reasoningNote: [4029], snapshotTexts: [[[578], [64971]], [[578], [64971], [null], [13]]] },
			constrainedPromptStartsWithTheSystemPrompt: true,
		});
	});

	test('operator mutation: a short reason is the first line with something on it, however short, and at most 160 characters', () => {
		assert.deepStrictEqual([shortReason('\nError: the second line'), shortReason('x\nthe line after'), shortReason('y'.repeat(160)).length, shortReason('y'.repeat(161)).length], ['the second line', 'x', 160, 160]);
	});
});
