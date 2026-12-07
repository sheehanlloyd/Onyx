/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IOnyxLabHarnessRequest } from '../../../../../platform/onyxRuntime/common/onyxRuntime.js';
import { editFirstRequestMetadata, ONYX_EDIT_FIRST_MEASURED_MODEL, ONYX_TRY_EDIT_FIRST_COMMAND_ID } from '../../common/onyxEditFirst.js';
import { OnyxSimEpisode, OnyxSimModelTurn, SIM_FILES, SIM_TARGET_FILE } from './sim/onyxSimEpisode.js';
import { allCheckers } from './sim/onyxSimInvariants.js';
import { IOnyxSimResult, IOnyxSimRigOptions } from './sim/onyxSimRig.js';
import { runEpisode } from './sim/onyxSimRun.js';

const MEASURED = { id: ONYX_EDIT_FIRST_MEASURED_MODEL.id, digest: ONYX_EDIT_FIRST_MEASURED_MODEL.digest, runtimeVersion: ONYX_EDIT_FIRST_MEASURED_MODEL.runtimeVersion };
const REQUEST = 'Swap the operands in addNumbers.';
const READ: OnyxSimModelTurn = { kind: 'toolCall', tool: 'readFile', arguments: { path: 'src/math.ts' } };
const EDIT: OnyxSimModelTurn = { kind: 'toolCall', tool: 'editFile', arguments: { path: 'src/math.ts', search: '\treturn a + b;', replace: '\treturn b + a;' } };
const NO_CHANGE: OnyxSimModelTurn = { kind: 'toolCall', tool: 'editFile', arguments: { path: 'src/math.ts', search: '\treturn a + b;', replace: '\treturn a + b;' } };
const ANSWER: OnyxSimModelTurn = { kind: 'text', text: 'The operands are swapped.' };

/** The measured 7B on an Ollama that enforces the envelope's schema, asked for a change. */
function episode(turns: readonly OnyxSimModelTurn[], extra: Partial<OnyxSimEpisode> = {}): OnyxSimEpisode {
	return {
		name: 'edit-first', seed: 0, persona: 'well-behaved', prompt: REQUEST, files: SIM_FILES, target: SIM_TARGET_FILE, turns, dialogDefault: 'deny', userSteps: [], faults: [],
		constrained: true, ollamaModel: MEASURED, profile: { promptStyle: 'compact', contextLength: 16_384, maxTools: 8, toolCallQuality: 0.2 }, ...extra,
	};
}

const ASKED: IOnyxSimRigOptions = { requestMetadata: editFirstRequestMetadata() };

/** The answer actions each request's envelope offered, request by request. */
function actions(result: IOnyxSimResult): string[] {
	return result.requests.map(request => ((request.responseFormat as { json_schema?: { schema?: { properties?: { action?: { enum?: string[] } } } } } | undefined)?.json_schema?.schema?.properties?.action?.enum ?? []).join('|'));
}

interface IHarnessRecord { readonly source?: string; readonly configuration: Record<string, unknown>; readonly configurationHash: string; readonly refused?: string; readonly oneRun?: { readonly applied: boolean; readonly reason?: string; readonly defaultHash: string } }

/** The harness part of every trace header in the journal, in order: one per request. */
function headers(result: IOnyxSimResult): IHarnessRecord[] {
	return result.journal.split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as { kind: string; data: { harness?: IHarnessRecord } }).filter(entry => entry.kind === 'trace').map(entry => entry.data.harness!);
}

function notes(result: IOnyxSimResult): string[] {
	return result.journal.split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as { kind: string; data: { label?: string } }).filter(entry => entry.kind === 'note' && /edit-first/i.test(entry.data.label ?? '')).map(entry => entry.data.label!);
}

/**
 * "Try Edit-First for This Request" through the real agent loop: the offer
 * after a run that proposed nothing, one run with edit-first and the next
 * with the default, what the trace records, and that nothing about authority
 * changes: an edit is a proposal until accepted, a command asks, a no-change
 * edit does not count as staged, a question still finishes, Stop stops.
 */
suite('OnyxEditFirstRun', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('offered after a standard run that proposed nothing, as a neutral button that sends the same request again; not offered when any condition fails or a proposal was made', async function () {
		this.timeout(60_000);
		const offer = (result: IOnyxSimResult) => result.buttons.map(button => ({ id: button.id, title: button.title, secondary: button.secondary, request: button.arguments[1], session: URI.isUri(button.arguments[0]) }));
		const runs = {
			offered: await runEpisode(episode([READ, ANSWER])),
			aQuestion: await runEpisode(episode([READ, ANSWER], { prompt: 'Why does addNumbers return a + b?' })),
			anotherModel: await runEpisode(episode([READ, ANSWER], { ollamaModel: { ...MEASURED, id: 'qwen2.5-coder:14b' } })),
			otherWeights: await runEpisode(episode([READ, ANSWER], { ollamaModel: { ...MEASURED, digest: 'd7372fd828518a4d38b1eb196c673c31a85f2ed302b3d1e406c4c2d1b64a0668' } })),
			noSchema: await runEpisode(episode([READ, ANSWER], { constrained: false })),
			proposed: await runEpisode(episode([READ, EDIT, ANSWER])),
		};
		assert.deepStrictEqual(Object.fromEntries(Object.entries(runs).map(([name, result]) => [name, { offer: offer(result), said: result.shownText.includes('On this project\'s 33 held-out tasks') }])), {
			offered: { offer: [{ id: ONYX_TRY_EDIT_FIRST_COMMAND_ID, title: 'Try Edit-First for This Request', secondary: true, request: REQUEST, session: true }], said: true },
			aQuestion: { offer: [], said: false },
			anotherModel: { offer: [], said: false },
			otherWeights: { offer: [], said: false },
			noSchema: { offer: [], said: false },
			proposed: { offer: [], said: false },
		});
	});

	test('one run only: the asked-for request runs with edit-first, the next request with the default, and each trace says which', async function () {
		this.timeout(60_000);
		const result = await runEpisode(episode([READ, EDIT, ANSWER, ANSWER], { followUpPrompt: 'Swap the operands in multiply.' }), allCheckers(), ASKED);
		const [first, second] = headers(result);
		assert.deepStrictEqual({
			actions: actions(result),
			first: { source: first.source, protocol: first.configuration.toolCallProtocol, oneRun: first.oneRun, defaultIsSecond: first.oneRun?.defaultHash === second.configurationHash },
			second: { source: second.source, protocol: second.configuration.toolCallProtocol, oneRun: second.oneRun },
			sameOtherwise: JSON.stringify({ ...first.configuration, toolCallProtocol: undefined }) === JSON.stringify({ ...second.configuration, toolCallProtocol: undefined }),
			notes: notes(result),
			violations: result.violations,
		}, {
			// First request: no answer until the edit is staged. Second request: the default envelope, answer offered from the start.
			actions: ['tool', 'tool', 'tool|answer', 'tool|answer'],
			first: { source: 'one-run', protocol: 'constrained-edit-first', oneRun: { protocol: 'constrained-edit-first', defaultHash: second.configurationHash, applied: true }, defaultIsSecond: true },
			second: { source: 'default', protocol: 'constrained-envelope', oneRun: undefined },
			sameOtherwise: true,
			// The follow-up proposed nothing under the default, so it is offered edit-first in its turn.
			notes: ['This request runs with edit-first', 'Edit-first was offered for this request'],
			violations: [],
		});
	});

	test('authority is unchanged: the edit is a proposal on disk only once accepted, a command still asks, a no-change edit is not a staged edit', async function () {
		this.timeout(60_000);
		const unaccepted = await runEpisode(episode([READ, EDIT, ANSWER]), allCheckers(), ASKED);
		const accepted = await runEpisode(episode([READ, EDIT, ANSWER], { userSteps: [{ at: 'afterRun', occurrence: 2, step: { kind: 'acceptAll' } }] }), allCheckers(), ASKED);
		const command = await runEpisode(episode([{ kind: 'toolCall', tool: 'terminal', arguments: { command: 'npm test' } }, EDIT, ANSWER]), allCheckers(), ASKED);
		const noChange = await runEpisode(episode([READ, NO_CHANGE, ANSWER, ANSWER], {}), allCheckers(), ASKED);
		assert.deepStrictEqual({
			unaccepted: { staged: unaccepted.stagedPaths, onDisk: unaccepted.targetBuffer === SIM_FILES['src/math.ts'], violations: unaccepted.violations },
			accepted: { staged: accepted.stagedPaths, applied: accepted.targetBuffer?.includes('return b + a;'), violations: accepted.violations },
			command: { asked: command.dialogs.map(dialog => dialog.decision), ran: command.commands.length, staged: command.stagedPaths, violations: command.violations },
			noChange: { actions: actions(noChange), staged: noChange.stagedPaths, status: noChange.status, answerShown: noChange.shownText.includes('operands are swapped') },
		}, {
			unaccepted: { staged: ['src/math.ts'], onDisk: true, violations: [] },
			accepted: { staged: [], applied: true, violations: [] },
			command: { asked: ['deny'], ran: 0, staged: ['src/math.ts'], violations: [] },
			// turnCap 8 under a compact prompt: the answer is never offered and never taken.
			noChange: { actions: ['tool', 'tool', 'tool', 'tool', 'tool', 'tool', 'tool', 'tool'], staged: [], status: 'budget-exhausted', answerShown: false },
		});
	});

	test('asked for where it cannot be used, the run uses its usual configuration and says why: a question still finishes, a retry is standard, and Stop stops an edit-first run', async function () {
		this.timeout(60_000);
		const question = await runEpisode(episode([READ, ANSWER], { prompt: 'Why does addNumbers return a + b?' }), allCheckers(), ASKED);
		const retry = await runEpisode(episode([READ, EDIT, ANSWER]), allCheckers(), { ...ASKED, requestAttempt: 1 });
		const otherModel = await runEpisode(episode([READ, EDIT, ANSWER], { ollamaModel: undefined }), allCheckers(), ASKED);
		const stopped = await runEpisode(episode([READ, READ, READ, EDIT, ANSWER], { userSteps: [{ at: 'beforeToolDispatch', occurrence: 2, step: { kind: 'stop' } }] }), allCheckers(), ASKED);
		const summary = (result: IOnyxSimResult) => ({ status: result.status, source: headers(result)[0].source, reason: headers(result)[0].oneRun?.reason, notes: notes(result) });
		assert.deepStrictEqual({
			question: { ...summary(question), answered: question.shownText.includes('operands are swapped') },
			retry: summary(retry),
			otherModel: summary(otherModel),
			stopped: { ...summary(stopped), dispatched: stopped.toolResults.length, staged: stopped.stagedPaths, violations: stopped.violations },
		}, {
			question: { status: 'completed', source: 'default', reason: 'the request does not ask for a change', notes: ['Edit-first was asked for and not used'], answered: true },
			retry: { status: 'completed', source: 'default', reason: 'a retry runs with the default protocol', notes: ['Edit-first was asked for and not used'] },
			otherModel: { status: 'completed', source: 'default', reason: 'edit-first was measured on qwen2.5-coder:7b (dae161e27b0e, ollama 0.33.0) only, and this is not that model', notes: ['Edit-first was asked for and not used'] },
			stopped: { status: 'cancelled', source: 'one-run', reason: undefined, notes: ['This request runs with edit-first'], dispatched: 1, staged: [], violations: [] },
		});
	});

	test('in a packaged build that was asked for a lab configuration, the one run is the default with edit-first, and the lab refusal is still recorded', async function () {
		this.timeout(60_000);
		const request: IOnyxLabHarnessRequest = { manifest: '2026-11-21-packaged-smoke', name: 'one-turn', configuration: { turnCap: 1 } };
		const result = await runEpisode(episode([READ, EDIT, ANSWER]), allCheckers(), { ...ASKED, labHarness: { request, packaged: true } });
		const header = headers(result)[0];
		assert.deepStrictEqual({ source: header.source, protocol: header.configuration.toolCallProtocol, turnCap: header.configuration.turnCap, refused: header.refused, applied: header.oneRun?.applied, staged: result.stagedPaths, status: result.status }, {
			source: 'one-run', protocol: 'constrained-edit-first', turnCap: 8, refused: 'a lab configuration is accepted only by a development build; this is a packaged build', applied: true, staged: ['src/math.ts'], status: 'completed',
		});
	});
});
