/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { runMarkLabel } from '../../browser/controlPlane/onyxActivityView.js';
import { runMark } from '../../common/onyxWaiting.js';
import { OnyxRunEnding, OnyxRunStatus } from '../../common/onyxTypes.js';
import { OnyxSimEpisode, OnyxSimModelTurn, SIM_FILES, SIM_TARGET_FILE } from './sim/onyxSimEpisode.js';
import { allCheckers } from './sim/onyxSimInvariants.js';
import { IOnyxSimResult, OnyxSimRig } from './sim/onyxSimRig.js';
import { runEpisode } from './sim/onyxSimRun.js';

const READ: OnyxSimModelTurn = { kind: 'toolCall', tool: 'readFile', arguments: { path: SIM_TARGET_FILE } };
const REFUSED_EDIT: OnyxSimModelTurn = { kind: 'toolCall', tool: 'editFile', arguments: { path: SIM_TARGET_FILE, search: 'no such text in the file', replace: 'x' } };
/** A reply that describes the change instead of making it: the patch is prose and a fence, and no tool is called. */
const DESCRIBED_PATCH = 'Change line 2 of `src/math.ts` so the operands are swapped:\n\n```diff\n-\treturn a + b;\n+\treturn b + a;\n```\n\nThat fixes it.';
const STAGED_EDIT: OnyxSimModelTurn = { kind: 'toolCall', tool: 'editFile', arguments: { path: SIM_TARGET_FILE, search: '\treturn a + b;', replace: '\treturn b + a;' } };

function episode(extra: Partial<OnyxSimEpisode>): OnyxSimEpisode {
	return { name: 'endings', seed: 0, persona: 'well-behaved', prompt: 'Fix the operand order in addNumbers in src/math.ts', files: SIM_FILES, target: SIM_TARGET_FILE, turns: [{ kind: 'text', text: 'Done.' }], dialogDefault: 'allow-once', userSteps: [], faults: [], profile: { promptStyle: 'full', contextLength: 8192, maxTools: 8 }, ...extra };
}

interface IJournalLine { readonly kind: string; readonly data: { readonly kind?: string; readonly label?: string; readonly status?: string; readonly ending?: string } }

/**
 * How one run ended, as each place that says so says it: the run's status
 * and the mark Agent Activity gives it, the last words in the chat, the
 * error the chat shows, the timeline's last note, and the journal's outcome.
 */
function ending(result: IOnyxSimResult): unknown {
	const lines = result.journal.split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as IJournalLine);
	const outcome = lines.find(line => line.kind === 'outcome')?.data;
	const notes = lines.filter(line => line.kind === 'note' && line.data.kind !== 'route' && !/^Verification|^Model reasoning/.test(line.data.label ?? '')).map(line => line.data.label);
	const status = result.status as OnyxRunStatus;
	return {
		status,
		activity: runMarkLabel(runMark(status, result.stagedPaths.length > 0, false), status, outcome?.ending as OnyxRunEnding | undefined),
		chatEnd: result.shownText.trim().split('\n').slice(-1)[0]?.slice(0, 160) ?? '',
		error: result.errorMessage?.slice(0, 160) ?? null,
		lastNote: notes[notes.length - 1]?.slice(0, 160) ?? null,
		outcome,
		staged: result.stagedPaths,
	};
}

/**
 * H2: a run's ending is said truthfully and the same way everywhere. Text
 * the model generated, a proposal staged, an accept, a save and a check are
 * different things; a reply that only describes a patch is not an edit, and
 * a reply cut off, a stop, the turn cap and an edit refused each end as
 * themselves.
 */
suite('OnyxRunEndings', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('a question answered, an edit staged, a reply cut off, a stream gone silent, a stop, the turn cap, and edits refused until the cap: as the chat, the timeline, Agent Activity and the journal\'s outcome say each', async function () {
		this.timeout(60_000);
		const runs: Record<string, IOnyxSimResult> = {
			questionAnswered: await runEpisode(episode({ prompt: 'Why does addNumbers take two numbers?', turns: [READ, { kind: 'text', text: 'Because it adds them.' }] }), allCheckers()),
			staged: await runEpisode(episode({ turns: [READ, STAGED_EDIT, { kind: 'text', text: 'Swapped them.' }] }), allCheckers()),
			cutOff: await runEpisode(episode({ turns: [READ, { kind: 'truncated', text: 'I will swap the' }] }), allCheckers()),
			stalled: await runEpisode(episode({ turns: [READ, { kind: 'stall' }] }), allCheckers()),
			stopped: await runEpisode(episode({ turns: [{ kind: 'text', text: 'Thinking about it at some length.', chunks: 4 }], userSteps: [{ at: 'betweenChunks', occurrence: 2, step: { kind: 'stop' } }] }), allCheckers()),
			turnCap: await runEpisode(episode({ turns: Array.from({ length: 20 }, () => READ) }), allCheckers()),
			editRefused: await runEpisode(episode({ turns: Array.from({ length: 20 }, () => REFUSED_EDIT) }), allCheckers()),
		};
		assert.deepStrictEqual(Object.fromEntries(Object.entries(runs).map(([name, result]) => [name, ending(result)])), {
			questionAnswered: {
				status: 'completed',
				activity: 'Completed · nothing of it was accepted',
				chatEnd: 'Because it adds them.',
				error: null,
				lastNote: null,
				outcome: {
					status: 'completed',
				},
				staged: [],
			},
			staged: {
				status: 'completed',
				activity: 'Completed · waiting for you',
				chatEnd: 'Staged for review, not applied: `src/math.ts`. The file does not change until you accept the change in Onyx Changes.',
				error: null,
				lastNote: null,
				outcome: {
					status: 'completed',
				},
				staged: ['src/math.ts'],
			},
			cutOff: {
				status: 'failed',
				activity: 'Failed · the reply was cut off',
				chatEnd: 'I will swap the',
				error: 'The model\'s reply ended before it was finished: the connection closed without a finish signal. Nothing from that reply was run or staged. You can send the reque',
				lastNote: 'The model\'s reply was cut off before it finished',
				outcome: {
					status: 'failed',
					ending: 'cut-off',
				},
				staged: [],
			},
			stalled: {
				status: 'failed',
				activity: 'Failed · the model stopped responding',
				chatEnd: '',
				error: 'The model stopped sending anything, so the request was stopped. Nothing from that reply was run or staged. Check that the runtime is still running, then send th',
				lastNote: 'The model stopped responding',
				outcome: {
					status: 'failed',
					ending: 'stalled',
				},
				staged: [],
			},
			stopped: {
				status: 'cancelled',
				activity: 'Stopped',
				chatEnd: 'Thinking',
				error: null,
				lastNote: null,
				outcome: {
					status: 'cancelled',
				},
				staged: [],
			},
			turnCap: {
				status: 'budget-exhausted',
				activity: 'Ended at its turn or time limit, unfinished',
				chatEnd: '',
				error: 'Stopped after the maximum of 16 agent turns.',
				lastNote: null,
				outcome: {
					status: 'budget-exhausted',
				},
				staged: [],
			},
			editRefused: {
				status: 'budget-exhausted',
				activity: 'Ended at its turn or time limit, unfinished · its last edit was refused',
				chatEnd: '`editFile` did not complete: Edit refused for src/math.ts (staged content included). The "search" text is not in the file exactly as quoted. The first line that',
				error: 'Onyx could not stage an edit in 16 turns: the last edit was refused (Error: Edit refused for src/math.ts (staged content included). The "search" text is not in ',
				lastNote: null,
				outcome: {
					status: 'budget-exhausted',
					ending: 'edit-refused',
				},
				staged: [],
			},
		});
	});

	test('an edit request answered with a reply that describes the patch ends as "no change proposed" in the chat, on the timeline, in Agent Activity and in the journal, and no file changes', async function () {
		this.timeout(60_000);
		const result = await runEpisode(episode({ turns: [READ, { kind: 'text', text: DESCRIBED_PATCH }] }), allCheckers());
		assert.deepStrictEqual({ ending: ending(result), buffer: result.targetBuffer === SIM_FILES[SIM_TARGET_FILE] }, {
			ending: {
				status: 'completed',
				activity: 'Completed · no change proposed',
				chatEnd: 'No change was proposed: the reply is text, and nothing was staged, so no file was changed. If it describes an edit you want, ask for the edit itself, or make it',
				error: null,
				lastNote: 'No change was proposed',
				outcome: {
					status: 'completed',
					ending: 'no-proposal',
				},
				staged: [],
			},
			buffer: true,
		});
	});

	test('Stop wins: an ending reported after the run was stopped changes nothing, and the journal has one outcome, the stop', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const rig = new OnyxSimRig(episode({ turns: [] }));
		try {
			await rig.prepare();
			const run = rig.controlPlane.beginRun({ sessionResource: URI.parse('onyx-test://endings'), requestId: 'late', title: 'late', task: 'chat', modelKey: 'auto' });
			rig.controlPlane.stop(run.runId);
			// The loop finishes its turn after the stop and reports what it would have ended as.
			run.complete('completed', 'no-proposal');
			const live = rig.controlPlane.getRun(run.runId);
			const outcomes = (rig.journalsByRun.get(run.runId) ?? []).map(line => JSON.parse(line) as IJournalLine).filter(line => line.kind === 'outcome').map(line => line.data);
			assert.deepStrictEqual({ status: live?.status.get(), ending: live?.ending.get() ?? null, outcomes }, { status: 'cancelled', ending: null, outcomes: [{ status: 'cancelled' }] });
		} finally {
			await rig.dispose();
		}
	}));
});
