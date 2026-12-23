/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { runStatusLabel } from '../../browser/controlPlane/onyxActivityView.js';
import { runMark } from '../../common/onyxWaiting.js';
import { OnyxRunStatus } from '../../common/onyxTypes.js';
import { OnyxSimEpisode, OnyxSimModelTurn, SIM_FILES, SIM_TARGET_FILE } from './sim/onyxSimEpisode.js';
import { allCheckers } from './sim/onyxSimInvariants.js';
import { IOnyxSimResult } from './sim/onyxSimRig.js';
import { runEpisode } from './sim/onyxSimRun.js';

const READ: OnyxSimModelTurn = { kind: 'toolCall', tool: 'readFile', arguments: { path: SIM_TARGET_FILE } };
const REFUSED_EDIT: OnyxSimModelTurn = { kind: 'toolCall', tool: 'editFile', arguments: { path: SIM_TARGET_FILE, search: 'no such text in the file', replace: 'x' } };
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
		activity: `${runStatusLabel(status)} / ${runMark(status, result.stagedPaths.length > 0, false)}`,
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
				activity: 'Completed / nothing-accepted',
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
				activity: 'Completed / waiting',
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
				activity: 'Failed / failed',
				chatEnd: 'I will swap the',
				error: 'The model\'s reply ended before it was finished: the connection closed without a finish signal. Nothing from that reply was run or staged. You can send the reque',
				lastNote: 'The model\'s reply was cut off before it finished',
				outcome: {
					status: 'failed',
				},
				staged: [],
			},
			stalled: {
				status: 'failed',
				activity: 'Failed / failed',
				chatEnd: '',
				error: 'The model stopped sending anything, so the request was stopped. Nothing from that reply was run or staged. Check that the runtime is still running, then send th',
				lastNote: 'The model stopped responding',
				outcome: {
					status: 'failed',
				},
				staged: [],
			},
			stopped: {
				status: 'cancelled',
				activity: 'Stopped / stopped',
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
				activity: 'Ended at its turn or time limit, unfinished / stopped',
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
				activity: 'Ended at its turn or time limit, unfinished / stopped',
				chatEnd: '`editFile` did not complete: Edit refused for src/math.ts (staged content included). The "search" text is not in the file exactly as quoted. The first line that',
				error: 'Onyx could not stage an edit in 16 turns: the last edit was refused (Error: Edit refused for src/math.ts (staged content included). The "search" text is not in ',
				lastNote: null,
				outcome: {
					status: 'budget-exhausted',
				},
				staged: [],
			},
		});
	});
});
