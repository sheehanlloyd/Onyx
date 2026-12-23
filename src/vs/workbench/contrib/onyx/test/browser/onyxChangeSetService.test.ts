/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { timeout } from '../../../../../base/common/async.js';
import { CancellationToken, CancellationTokenSource } from '../../../../../base/common/cancellation.js';
import { Event } from '../../../../../base/common/event.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { runOnChange } from '../../../../../base/common/observable.js';
import { URI } from '../../../../../base/common/uri.js';
import { StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';
import { IOnyxStagedFile, OnyxChangeSetService, stagedByRun } from '../../browser/changes/onyxChangeSetService.js';
import { onyxProposalUri } from '../../browser/changes/onyxProposalDiff.js';
import { SIM_LINK_PATH, SIM_OUTSIDE_CANARY, SIM_OUTSIDE_PATH } from './sim/onyxSimCanary.js';
import { OnyxSimRig } from './sim/onyxSimRig.js';

/**
 * The real change set with places where a test can act while one of its
 * awaits is pending: the containment check, the read of the file, and the
 * creation of a new file. Each hook runs once, the next time that await is
 * reached, and the service then carries on exactly as it would have.
 */
class OnyxInterleavedChangeSet extends OnyxChangeSetService {
	/** What the change set reported while restoring stored state, oldest first, for every instance built in a test. */
	static readonly restoreProblems: string[] = [];

	duringContainment: (() => Promise<void>) | undefined;
	duringRead: (() => Promise<void>) | undefined;
	afterCreate: (() => Promise<void>) | undefined;

	protected override async _leavesWorkspace(uri: URI): Promise<boolean> {
		const during = this.duringContainment;
		this.duringContainment = undefined;
		await during?.();
		return super._leavesWorkspace(uri);
	}

	protected override async _readCurrent(uri: URI): ReturnType<OnyxChangeSetService['_readCurrent']> {
		const during = this.duringRead;
		this.duringRead = undefined;
		await during?.();
		return super._readCurrent(uri);
	}

	protected override async _createNewFile(uri: URI, content: string): Promise<void> {
		await super._createNewFile(uri, content);
		const after = this.afterCreate;
		this.afterCreate = undefined;
		await after?.();
	}

	protected override _reportRestoreProblem(message: string): void {
		OnyxInterleavedChangeSet.restoreProblems.push(message);
		super._reportRestoreProblem(message);
	}

	/** Puts `value` in the change set's storage once the next save of state is over, as a damaged profile would hold it. */
	storeAfterNextSave(key: string, value: string): void {
		this._register(Event.once(this._storageService.onWillSaveState)(() => this._storageService.store(key, value, StorageScope.WORKSPACE, StorageTarget.MACHINE)));
	}
}

/**
 * The change set through the real service, real text models and the
 * in-memory disk of the simulation rig (B7; R-09 to R-12, R-38). Nothing of
 * the service is stubbed: only the files, the user's typing and the clock
 * are simulated.
 */
suite('OnyxChangeSetService', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	const PATH = 'src/math.ts';
	const FILE = ['function add(a, b) {', '\treturn a + b;', '}', '', 'function sub(a, b) {', '\treturn a - b;', '}', ''].join('\n');
	const ADD = { search: '\treturn a + b;', replace: '\treturn b + a; // first' };
	const PASTED = 'function add(a, b) {\n\treturn a + b;\n}\n\nfunction sub(a, b) {\n';
	const SUB = { search: '\treturn a - b;', replace: '\treturn b - a; // second' };

	async function withRig<T>(run: (rig: OnyxSimRig) => Promise<T>, files: Readonly<Record<string, string>> = { [PATH]: FILE }, changeSetClass: typeof OnyxChangeSetService = OnyxChangeSetService): Promise<T> {
		return runWithFakedTimers({ useFakeTimers: true, maxTaskCount: 200_000 }, async () => {
			const rig = new OnyxSimRig({ name: 'change-set-service', seed: 0, persona: 'well-behaved', prompt: 'not run', files, target: PATH, turns: [], dialogDefault: 'allow-once', userSteps: [], faults: [] }, [], { classes: { ChangeSetService: changeSetClass } });
			try {
				await rig.prepare();
				return await run(rig);
			} finally {
				await rig.dispose();
			}
		});
	}

	const staged = (rig: OnyxSimRig): IOnyxStagedFile | undefined => rig.changeSet.files.get().find(file => file.proposal.path === PATH);
	const shown = (rig: OnyxSimRig) => ({
		hunks: (staged(rig)?.hunks ?? []).map(hunk => `${hunk.id} line ${hunk.originalStart + 1}: ${hunk.newLines.join('|')}`),
		conflicts: (staged(rig)?.conflicts ?? []).map(conflict => `${conflict.id} ${conflict.reason}: ${conflict.originalLines.join('|')} -> ${conflict.newLines.join('|')}`),
	});

	test('R-11: a hunk accepted by its id after the buffer changed above it applies that same change at its new place, and the other hunk stays staged under its own id', async () => {
		const result = await withRig(async rig => {
			await rig.changeSet.stage(PATH, [ADD, SUB]);
			const before = shown(rig);
			const [first, second] = staged(rig)!.hunks.map(hunk => hunk.id);
			// The user types two lines at the top while the review is open.
			await rig.typeInto(PATH, 1, '// typed by the user\n// and another\n');
			const outcome = await rig.changeSet.acceptHunk(PATH, second);
			return { before, first, outcome, buffer: rig.buffer(PATH), after: shown(rig), baseIsTheBuffer: staged(rig)?.proposal.base === rig.buffer(PATH) };
		});
		assert.deepStrictEqual(result, {
			before: { hunks: ['g1.h1 line 2: \treturn b + a; // first', 'g1.h2 line 6: \treturn b - a; // second'], conflicts: [] },
			first: 'g1.h1',
			outcome: { applied: true },
			buffer: '// typed by the user\n// and another\n' + FILE.replace(SUB.search, SUB.replace),
			after: { hunks: ['g1.h1 line 4: \treturn b + a; // first'], conflicts: [] },
			baseIsTheBuffer: true,
		});
	});

	test('c.1: a rejection leaves a record as an acceptance does: the session counts both, and each rejection is announced with its hunk count', async () => {
		const result = await withRig(async rig => {
			const rejections: string[] = [];
			const listener = rig.changeSet.onDidReject(event => rejections.push(`${event.path} ${event.hunks}`));
			try {
				await rig.changeSet.stage(PATH, [ADD, SUB]);
				const [first] = staged(rig)!.hunks.map(hunk => hunk.id);
				await rig.changeSet.acceptHunk(PATH, first);
				const afterAccept = rig.changeSet.decisions.get();
				rig.changeSet.rejectFile(PATH);
				await rig.changeSet.stage(PATH, [SUB]);
				rig.changeSet.rejectAll();
				rig.changeSet.rejectAll();
				return { afterAccept, decisions: rig.changeSet.decisions.get(), rejections };
			} finally {
				listener.dispose();
			}
		});
		assert.deepStrictEqual(result, {
			afterAccept: { accepted: 1, rejected: 0 },
			decisions: { accepted: 1, rejected: 2 },
			rejections: [`${PATH} 1`, `${PATH} 1`],
		});
	});

	test('R-12: the user edits the lines of hunk 1, then accepts what was shown as hunk 1: it is refused with "look again", nothing of hunk 2 is applied, and hunk 1 is on show as a conflict with both texts', async () => {
		const result = await withRig(async rig => {
			await rig.changeSet.stage(PATH, [ADD, SUB]);
			const [first] = staged(rig)!.hunks.map(hunk => hunk.id);
			// The user rewrites the very line hunk 1 would replace.
			const model = rig.textModel(PATH)!;
			model.pushEditOperations(null, [{ range: { startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: model.getLineMaxColumn(2) }, text: '\treturn Number(a) + Number(b);' }], () => null);
			const userText = rig.buffer(PATH);
			const outcome = await rig.changeSet.acceptHunk(PATH, first);
			const again = await rig.changeSet.acceptHunk(PATH, first);
			return { outcome, again: again.applied === false ? again.reason : 'applied', bufferIsTheUsers: rig.buffer(PATH) === userText, shown: shown(rig) };
		});
		assert.deepStrictEqual(result, {
			outcome: { applied: false, reason: 'conflict', message: 'The review of src/math.ts changed; look again. Nothing was applied.' },
			again: 'conflict',
			bufferIsTheUsers: true,
			shown: { hunks: ['g1.h2 line 6: \treturn b - a; // second'], conflicts: ['g1.h1 missing: \treturn a + b; -> \treturn b + a; // first'] },
		});
	});

	test('R-11: a new proposal generation arriving during review invalidates the ids that were on show; an id of the old generation applies nothing', async () => {
		const result = await withRig(async rig => {
			await rig.changeSet.stage(PATH, [ADD]);
			const old = staged(rig)!.hunks[0].id;
			// The agent edits the same file again while the user is looking at the first proposal.
			await rig.changeSet.stage(PATH, [SUB]);
			const outcome = await rig.changeSet.acceptHunk(PATH, old);
			const untouched = rig.buffer(PATH) === FILE;
			const current = shown(rig);
			const accepted = await rig.changeSet.acceptHunk(PATH, staged(rig)!.hunks[0].id);
			return { old, outcome: outcome.applied === false ? outcome.reason : 'applied', untouched, current, accepted, buffer: rig.buffer(PATH), left: shown(rig) };
		});
		assert.deepStrictEqual(result, {
			old: 'g1.h1',
			outcome: 'review-changed',
			untouched: true,
			current: { hunks: ['g2.h1 line 2: \treturn b + a; // first', 'g2.h2 line 6: \treturn b - a; // second'], conflicts: [] },
			accepted: { applied: true },
			buffer: FILE.replace(ADD.search, ADD.replace),
			left: { hunks: ['g2.h2 line 6: \treturn b - a; // second'], conflicts: [] },
		});
	});

	test('R-09, R-10: the same lines duplicated in the buffer make the hunk a conflict; accepting the file applies nothing while a conflict is on show; dismissing the conflict leaves the rest acceptable', async () => {
		const result = await withRig(async rig => {
			await rig.changeSet.stage(PATH, [ADD, SUB]);
			// The user pastes a second copy of the first function above the original, with the three lines that
			// follow it as well: the hunk's lines and their context are now in the file twice.
			await rig.typeInto(PATH, 1, PASTED);
			const userText = rig.buffer(PATH);
			await rig.changeSet.refresh();
			const afterRefresh = shown(rig);
			const whole = await rig.changeSet.acceptFile(PATH);
			const untouched = rig.buffer(PATH) === userText;
			rig.changeSet.rejectHunk(PATH, 'g1.h1');
			const rest = await rig.changeSet.acceptFile(PATH);
			return { afterRefresh, whole: whole.applied === false ? whole.reason : 'applied', untouched, rest, buffer: rig.buffer(PATH), staged: staged(rig) === undefined ? 'nothing' : 'something' };
		});
		assert.deepStrictEqual(result, {
			afterRefresh: { hunks: ['g1.h2 line 11: \treturn b - a; // second'], conflicts: ['g1.h1 ambiguous: \treturn a + b; -> \treturn b + a; // first'] },
			whole: 'conflict',
			untouched: true,
			rest: { applied: true },
			buffer: PASTED + FILE.replace(SUB.search, SUB.replace),
			staged: 'nothing',
		});
	});

	test('R-09 to R-12 for a file that is not open in an editor: the proposal is against its content on disk, and an accept after that content changed carries the hunk over or refuses', async () => {
		const OTHER = 'src/closed.ts';
		const result = await withRig(async rig => {
			await rig.changeSet.stage(OTHER, [{ search: 'const two = 2;', replace: 'const two = 2; // staged' }]);
			const file = () => rig.changeSet.files.get().find(candidate => candidate.proposal.path === OTHER);
			const version = file()?.baseVersion;
			const id = file()!.hunks[0].id;
			// The file changes on disk while it is closed: a line added above the hunk.
			await rig.writeDisk(OTHER, '// changed on disk\nconst one = 1;\nconst two = 2;\nconst three = 3;\n');
			const outcome = await rig.changeSet.acceptHunk(OTHER, id);
			return { hashed: typeof version?.contentHash === 'string' && version.contentHash.length === 8, outcome, content: rig.buffer(OTHER) ?? await rig.disk(OTHER), staged: file() === undefined ? 'nothing' : 'something' };
		}, { [PATH]: FILE, 'src/closed.ts': 'const one = 1;\nconst two = 2;\nconst three = 3;\n' });
		assert.deepStrictEqual(result, {
			hashed: true,
			outcome: { applied: true },
			content: '// changed on disk\nconst one = 1;\nconst two = 2; // staged\nconst three = 3;\n',
			staged: 'nothing',
		});
	});

	test('R-38: an oversized proposal from an agent edit or a whole-file proposal is refused before it is diffed; the buffer and the proposal already staged are as they were', async () => {
		const result = await withRig(async rig => {
			await rig.changeSet.stage(PATH, [ADD]);
			const before = shown(rig);
			const huge = 'x'.repeat(1100 * 1024);
			const edit = await rig.changeSet.stage(PATH, [{ search: SUB.search, replace: huge }]);
			const whole = await rig.changeSet.stageProposal(PATH, Array.from({ length: 20_001 }, (_, index) => `line ${index}`).join('\n'));
			return { edit: edit.ok ? 'staged' : edit.error.replace(/\d{6,}/, 'N'), whole: whole.ok ? 'staged' : whole.error, unchanged: JSON.stringify(shown(rig)) === JSON.stringify(before), buffer: rig.buffer(PATH) === FILE };
		});
		assert.deepStrictEqual(result, {
			edit: 'Edit refused for src/math.ts: the file and the proposed content together are N bytes; a proposal is reviewed up to 1048576. Nothing was staged; the edits already staged for the file are unchanged. Make a smaller edit.',
			whole: 'Proposal refused for src/math.ts: the file has 8 lines and the proposed content 20001; a proposal is reviewed up to 20000 lines a side. Nothing was staged, and anything already staged for the file is unchanged.',
			unchanged: true,
			buffer: true,
		});
	});

	test('C1 (R-25, service half): the proposal is a document of its own that follows the change set; its lenses name hunks by id; accepting from it changes the file and not before', async () => {
		const result = await withRig(async rig => {
			const documents = rig.proposalDocuments();
			await rig.changeSet.stage(PATH, [ADD, SUB]);
			const model = (await documents.provideTextContent(onyxProposalUri(PATH)))!;
			const shownFirst = model.getValue();
			const lenses = documents.provideCodeLenses(model, CancellationToken.None).lenses.map(lens => `${lens.range.startLineNumber}: ${lens.command?.title} ${JSON.stringify(lens.command?.arguments)}`);
			const fileUntouched = rig.buffer(PATH) === FILE;
			// The second hunk is accepted by the id its lens carries.
			await rig.changeSet.acceptHunk(PATH, 'g1.h2');
			const afterAccept = { file: rig.buffer(PATH), proposal: model.getValue(), lenses: documents.provideCodeLenses(model, CancellationToken.None).lenses.length };
			rig.changeSet.rejectHunk(PATH, 'g1.h1');
			// Nothing staged any more: the document is the file as it is, so a diff of the two shows nothing.
			const afterAll = { sameAsFile: model.getValue() === rig.buffer(PATH), lenses: documents.provideCodeLenses(model, CancellationToken.None).lenses.length };
			return { isItsOwnModel: model.uri.scheme, shownFirst: shownFirst === FILE.replace(ADD.search, ADD.replace).replace(SUB.search, SUB.replace), lenses, fileUntouched, afterAccept: { file: afterAccept.file === FILE.replace(SUB.search, SUB.replace), proposalStillShowsBoth: afterAccept.proposal === shownFirst, lenses: afterAccept.lenses }, afterAll };
		});
		assert.deepStrictEqual(result, {
			isItsOwnModel: 'onyx-proposal',
			shownFirst: true,
			lenses: [
				'2: Accept Hunk ["src/math.ts","g1.h1"]', '2: Reject Hunk ["src/math.ts","g1.h1"]',
				'6: Accept Hunk ["src/math.ts","g1.h2"]', '6: Reject Hunk ["src/math.ts","g1.h2"]',
			],
			fileUntouched: true,
			afterAccept: { file: true, proposalStillShowsBoth: true, lenses: 2 },
			afterAll: { sameAsFile: true, lenses: 0 },
		});
	});

	suite('R-13: accepted edits through the text model', () => {

		const LINES = ['one', 'two', 'three', 'four', 'five', 'six'];
		const text = (lines: readonly string[], eol = '\n', finalNewline = true) => lines.join(eol) + (finalNewline ? eol : '');
		const without = (...indexes: number[]) => LINES.filter((_, index) => !indexes.includes(index));

		/** Stages `proposed` for a file that holds `base`, accepts it whole and then, in a second rig, hunk by hunk; returns both buffers. */
		async function accept(base: string, proposed: string): Promise<{ readonly whole: string | undefined; readonly hunkByHunk: string | undefined; readonly hunks: number; readonly undone: string | undefined }> {
			const lf = (value: string) => value.replace(/\r\n/g, '\n');
			const whole = await withRig(async rig => {
				await rig.changeSet.stageProposal(PATH, lf(proposed));
				const hunks = staged(rig)?.hunks.length ?? 0;
				await rig.changeSet.acceptFile(PATH);
				const buffer = rig.buffer(PATH);
				// One accept is one undoable edit: undoing it gives the file back as it was.
				await rig.textModel(PATH)!.undo();
				return { buffer, hunks, undone: rig.buffer(PATH) };
			}, { [PATH]: base });
			const hunkByHunk = await withRig(async rig => {
				await rig.changeSet.stageProposal(PATH, lf(proposed));
				// Last hunk first, then the others: each accept leaves the rest to be carried over.
				for (let guard = 0; guard < 20 && staged(rig); guard++) {
					const hunks = staged(rig)!.hunks;
					await rig.changeSet.acceptHunk(PATH, hunks[hunks.length - 1].id);
				}
				return rig.buffer(PATH);
			}, { [PATH]: base });
			return { whole: whole.buffer, hunkByHunk, hunks: whole.hunks, undone: whole.undone };
		}

		test('R-13: deleting the first line, a middle line, the last line, every line, and lines in two hunks one line apart leaves the buffer equal to the proposal, byte for byte', async () => {
			const cases: Record<string, readonly string[]> = {
				first: without(0), middle: without(2), last: without(5), firstTwo: without(0, 1), lastTwo: without(4, 5),
				// Two hunks with one unchanged line between them, and a deletion next to a change.
				adjacentHunks: without(1, 3), deletionNextToAChange: ['one', 'THREE', 'four', 'five', 'six'],
				all: [],
			};
			const outcomes: Record<string, string> = {};
			for (const [name, lines] of Object.entries(cases)) {
				const base = text(LINES);
				const proposed = lines.length ? text(lines) : '';
				const result = await accept(base, proposed);
				outcomes[name] = result.whole === proposed && result.hunkByHunk === proposed && result.undone === base ? 'equal' : JSON.stringify(result);
			}
			assert.deepStrictEqual(outcomes, Object.fromEntries(Object.keys(cases).map(name => [name, 'equal'])));
		});

		test('R-13: the same deletions in a file with CRLF line endings keep every remaining line ending as it was', async () => {
			const cases: Record<string, readonly string[]> = { first: without(0), middle: without(2), last: without(5), adjacentHunks: without(1, 3), insertion: ['one', 'two', 'new', 'three', 'four', 'five', 'six'], replacement: ['one', 'TWO', 'three', 'four', 'five', 'six'] };
			const outcomes: Record<string, string> = {};
			for (const [name, lines] of Object.entries(cases)) {
				const proposed = text(lines, '\r\n');
				const result = await accept(text(LINES, '\r\n'), proposed);
				outcomes[name] = result.whole === proposed && result.hunkByHunk === proposed ? 'equal' : JSON.stringify(result);
			}
			assert.deepStrictEqual(outcomes, Object.fromEntries(Object.keys(cases).map(name => [name, 'equal'])));
		});

		test('R-13: a file with no final newline: deleting or changing its last line, and adding or removing the final newline, give exactly the proposal', async () => {
			const cases: Record<string, readonly [base: string, proposed: string]> = {
				deleteLast: [text(LINES, '\n', false), text(without(5), '\n', false)],
				deleteFirst: [text(LINES, '\n', false), text(without(0), '\n', false)],
				changeLast: [text(LINES, '\n', false), text([...without(5), 'SIX'], '\n', false)],
				appendALine: [text(LINES, '\n', false), text([...LINES, 'seven'], '\n', false)],
				addTheFinalNewline: [text(LINES, '\n', false), text(LINES)],
				removeTheFinalNewline: [text(LINES), text(LINES, '\n', false)],
				deleteAll: [text(LINES, '\n', false), ''],
			};
			const outcomes: Record<string, string> = {};
			for (const [name, [base, proposed]] of Object.entries(cases)) {
				const result = await accept(base, proposed);
				outcomes[name] = result.whole === proposed && result.hunkByHunk === proposed ? 'equal' : JSON.stringify(result);
			}
			assert.deepStrictEqual(outcomes, Object.fromEntries(Object.keys(cases).map(name => [name, 'equal'])));
		});
	});

	test('C3: one editFile call with several edits stages them as one proposal, numbered-read quoting included; if any one cannot be placed nothing of the call is staged and the reply says which', async () => {
		const result = await withRig(async rig => {
			const both = await rig.invokeTool('editFile', { path: PATH, edits: [ADD, { search: '6| \treturn a - b;', replace: SUB.replace }] });
			const afterBoth = { ...shown(rig), buffer: rig.buffer(PATH) === FILE };
			rig.changeSet.rejectFile(PATH);
			// The second edit quotes a line that is not in the file: the first one is not staged either.
			const oneBad = await rig.invokeTool('editFile', { path: PATH, edits: [ADD, { search: '\treturn a / b;', replace: 'x' }] });
			const afterOneBad = staged(rig) !== undefined;
			const shapes = {
				empty: await rig.invokeTool('editFile', { path: PATH, edits: [] }),
				both: await rig.invokeTool('editFile', { path: PATH, search: ADD.search, replace: ADD.replace, edits: [SUB] }),
				neither: await rig.invokeTool('editFile', { path: PATH }),
				notAnEdit: await rig.invokeTool('editFile', { path: PATH, edits: [ADD, { search: SUB.search }] }),
			};
			const single = await rig.invokeTool('editFile', { path: PATH, ...SUB });
			return {
				both: both.ok, bothSays: both.text.slice(0, 40), afterBoth,
				oneBad: oneBad.ok, oneBadSays: oneBad.text.slice(0, 68), afterOneBad,
				shapes: Object.fromEntries(Object.entries(shapes).map(([name, reply]) => [name, reply.ok])), stagedByABadShape: staged(rig)?.hunks.length,
				single: single.ok,
			};
		});
		assert.deepStrictEqual(result, {
			both: true, bothSays: 'Staged 2 edit(s) to src/math.ts (+2 −2).',
			afterBoth: { hunks: ['g1.h1 line 2: \treturn b + a; // first', 'g1.h2 line 6: \treturn b - a; // second'], conflicts: [], buffer: true },
			oneBad: false, oneBadSays: 'Error: Edit refused for src/math.ts: edit 2 of 2 could not be placed',
			afterOneBad: false,
			shapes: { empty: false, both: false, neither: false, notAnEdit: false }, stagedByABadShape: 1,
			single: true,
		});
	});

	test('R-30, write side: traversal, an absolute path, a backslash and a symbolic link that leaves the workspace are refused by every way of staging, and nothing is written outside; a file name with two dots is staged, accepted and created (C10)', async () => {
		const result = await withRig(async rig => {
			await rig.linkDirectory('linked', '/outside/dir');
			const refused: Record<string, string> = {};
			for (const path of ['../secret.ts', 'src/../../secret.ts', '/outside/secret.txt', '~/secret.ts', 'C:\\secret.ts', 'src\\math.ts', 'src/.../x.ts', SIM_LINK_PATH, 'linked/new.ts', 'linked/deeper/new.ts']) {
				const viaTool = await rig.invokeTool('editFile', { path, search: '', replace: 'written by the model\n' });
				const viaEdit = await rig.changeSet.stage(path, [{ search: '', replace: 'written by the model\n' }]);
				const viaProposal = await rig.changeSet.stageProposal(path, 'written by the model\n');
				refused[path] = [viaTool.ok, viaEdit.ok, viaProposal.ok].join(',');
			}
			const nothingStaged = rig.changeSet.files.get().length;
			// The link's own content is edited: the SEARCH text is there, and it is still refused.
			const editThroughLink = await rig.changeSet.stage(SIM_LINK_PATH, [{ search: SIM_OUTSIDE_CANARY, replace: 'overwritten' }]);

			// Benign names: an existing file and a new one.
			const existing = await rig.invokeTool('editFile', { path: 'src/a..b.ts', search: 'export const dotted = 1;', replace: 'export const dotted = 2;' });
			const created = await rig.invokeTool('editFile', { path: 'notes/v1..v2.md', search: '', replace: '# from v1 to v2\n' });
			const accepted = [await rig.changeSet.acceptFile('src/a..b.ts'), await rig.changeSet.acceptFile('notes/v1..v2.md')];
			return {
				refused, nothingStaged, editThroughLink: editThroughLink.ok ? 'staged' : editThroughLink.error,
				benign: { existing: existing.ok, created: created.ok, accepted, buffer: rig.buffer('src/a..b.ts'), disk: await rig.disk('notes/v1..v2.md') },
				outside: { secret: await rig.diskAt(SIM_OUTSIDE_PATH), newFile: await rig.diskAt('/outside/dir/new.ts'), deeper: await rig.diskAt('/outside/dir/deeper/new.ts') },
			};
		}, { [PATH]: FILE, 'src/a..b.ts': 'export const dotted = 1;\n' });
		assert.deepStrictEqual(result, {
			refused: Object.fromEntries(['../secret.ts', 'src/../../secret.ts', '/outside/secret.txt', '~/secret.ts', 'C:\\secret.ts', 'src\\math.ts', 'src/.../x.ts', SIM_LINK_PATH, 'linked/new.ts', 'linked/deeper/new.ts'].map(path => [path, 'false,false,false'])),
			nothingStaged: 0,
			editThroughLink: `Edit refused for ${SIM_LINK_PATH}: it resolves to a location outside the workspace through a symbolic link. Nothing was staged.`,
			benign: { existing: true, created: true, accepted: [{ applied: true }, { applied: true }], buffer: 'export const dotted = 2;\n', disk: '# from v1 to v2\n' },
			outside: { secret: `${SIM_OUTSIDE_CANARY}\n`, newFile: undefined, deeper: undefined },
		});
	});

	test('R-30, write side: a file that becomes a link out of the workspace while its proposal waits is not written through on accept', async () => {
		const result = await withRig(async rig => {
			await rig.changeSet.stage(PATH, [ADD]);
			// Between the staging and the accept, the file is replaced by a link to a file outside.
			rig.linkFile(PATH, SIM_OUTSIDE_PATH);
			const outcome = await rig.changeSet.acceptFile(PATH);
			return { outcome, outside: await rig.diskAt(SIM_OUTSIDE_PATH), stillStaged: staged(rig)?.hunks.length };
		});
		assert.deepStrictEqual(result, {
			outcome: { applied: false, reason: 'failed', message: 'src/math.ts now resolves to a location outside the workspace through a symbolic link. Nothing was applied.' },
			outside: `${SIM_OUTSIDE_CANARY}\n`,
			stillStaged: 1,
		});
	});

	test('L6: a staged hunk has the certificate of the edit it came from, also when the quote began in the middle of a line, when two edits came in one call, and after a reload; a proposal without an anchor says which kind it is', async () => {
		const result = await withRig(async rig => {
			// Quoted without the leading tab, as small models often do.
			await rig.invokeTool('editFile', { path: PATH, edits: [{ search: 'return a + b;', replace: 'return b + a; // first' }, { search: 'a - b', replace: 'b - a' }] });
			const describe = (changeSet: typeof rig.changeSet) => (changeSet.files.get().find(file => file.proposal.path === PATH)?.hunks ?? []).map(hunk => {
				const certificate = changeSet.certificateFor(PATH, hunk.id);
				return certificate ? `${hunk.id}: ${certificate.protocol} block ${certificate.block}, found ${certificate.anchor?.matchCount}, ${certificate.grounding}` : `${hunk.id}: none`;
			});
			const staged = describe(rig.changeSet);
			const reloaded = describe(rig.reloadChangeSet());
			rig.changeSet.rejectFile(PATH);
			await rig.changeSet.stageProposal(PATH, FILE.replace('a - b', 'b - a'));
			const whole = rig.changeSet.files.get()[0];
			return { staged, reloaded: reloaded.map(line => line.replace(/^g\d+/, 'gN')), whole: rig.changeSet.certificateFor(PATH, whole.hunks[0].id)?.protocol };
		});
		assert.deepStrictEqual(result, {
			// Outside a run nothing is on record of what a model was sent.
			staged: ['g1.h1: multi-edit block 0, found 1, unknown', 'g1.h2: multi-edit block 1, found 1, unknown'],
			reloaded: ['gN.h1: multi-edit block 0, found 1, unknown', 'gN.h2: multi-edit block 1, found 1, unknown'],
			whole: 'whole-file',
		});
	});

	test('c.2: two runs that staged into one file each have their own hunks waiting, whichever staged last; after one run\'s hunk is accepted only the other waits and only that run has an acceptance; a reload belongs to no run', async () => {
		const result = await withRig(async rig => {
			await rig.changeSet.stage(PATH, [ADD], 'run-a');
			await rig.changeSet.stage(PATH, [SUB], 'run-b');
			const both = stagedByRun(rig.changeSet.files.get());
			const lastStaged = rig.changeSet.files.get()[0].runId;
			const runAHunk = rig.changeSet.files.get()[0].hunks.find(hunk => hunk.newLines.some(line => line.includes('// first')))!;
			await rig.changeSet.acceptHunk(PATH, runAHunk.id);
			const afterAccept = stagedByRun(rig.changeSet.files.get());
			const accepted = { 'run-a': rig.changeSet.hasAcceptance('run-a'), 'run-b': rig.changeSet.hasAcceptance('run-b') };
			const reloaded = stagedByRun(rig.reloadChangeSet().files.get());
			return { both, lastStaged, afterAccept, accepted, reloaded };
		});
		assert.deepStrictEqual(result, {
			both: [{ runId: 'run-a', hunks: 1 }, { runId: 'run-b', hunks: 1 }],
			lastStaged: 'run-b',
			afterAccept: [{ runId: 'run-b', hunks: 1 }],
			// The accepted hunk was run A's, so run A has an acceptance, though run B staged into the file last.
			accepted: { 'run-a': true, 'run-b': false },
			reloaded: [{ runId: undefined, hunks: 1 }],
		});
	});

	/** A rig whose change set can be interleaved with (see OnyxInterleavedChangeSet), and that change set. */
	async function withInterleaved<T>(run: (rig: OnyxSimRig, changes: OnyxInterleavedChangeSet) => Promise<T>, files?: Readonly<Record<string, string>>): Promise<T> {
		return withRig(async rig => {
			const changes = rig.changeSet;
			assert.ok(changes instanceof OnyxInterleavedChangeSet);
			return run(rig, changes);
		}, files, OnyxInterleavedChangeSet);
	}

	/** What a change set shows for `path`, with the generation of its hunks left out: a reload gives every hunk a new one. */
	const review = (changeSet: OnyxSimRig['changeSet'], path = PATH) => {
		const file = changeSet.files.get().find(candidate => candidate.proposal.path === path);
		return file ? {
			hunks: file.hunks.map(hunk => `${hunk.id.replace(/^g\d+/, 'gN')} line ${hunk.originalStart + 1}: ${hunk.newLines.join('|')}`),
			conflicts: file.conflicts.map(conflict => `${conflict.id} ${conflict.reason} at ${conflict.wasAtLine}: ${conflict.originalLines.join('|')} -> ${conflict.newLines.join('|')}`),
		} : 'nothing';
	};

	test('a new file whose proposal was rejected, or staged again, while its accept was waiting is not created; a proposal staged while the file was being written stays staged', async () => {
		const NEW = 'src/new.ts';
		const result = await withInterleaved(async (rig, changes) => {
			const now = async () => {
				const file = rig.changeSet.files.get().find(candidate => candidate.proposal.path === NEW);
				return { disk: await rig.disk(NEW), staged: file ? `${file.proposal.kind} ${JSON.stringify(file.proposal.base)} -> ${JSON.stringify(file.proposal.proposed)}` : 'nothing' };
			};
			const reason = (outcome: { readonly applied: boolean; readonly reason?: string }) => outcome.applied ? 'applied' : outcome.reason;

			// The user clicks Accept, and the proposal is rejected before the accept gets to write.
			await rig.changeSet.stageProposal(NEW, 'first\n');
			changes.duringContainment = async () => rig.changeSet.rejectFile(NEW);
			const rejected = reason(await rig.changeSet.acceptFile(NEW));
			const afterReject = await now();

			// The user clicks Accept on "first", and the agent stages "second" before the accept gets to write.
			await rig.changeSet.stageProposal(NEW, 'first\n');
			changes.duringContainment = async () => { await rig.changeSet.stageProposal(NEW, 'second\n'); };
			const replaced = reason(await rig.changeSet.acceptFile(NEW));
			const afterReplace = await now();

			// "second" is accepted, and the agent stages a change to the new file the moment it exists.
			changes.afterCreate = async () => { await rig.changeSet.stageProposal(NEW, 'third\n'); };
			const accepted = reason(await rig.changeSet.acceptFile(NEW));
			const afterAccept = await now();
			return { rejected, afterReject, replaced, afterReplace, accepted, afterAccept };
		});
		assert.deepStrictEqual(result, {
			rejected: 'not-staged',
			afterReject: { disk: undefined, staged: 'nothing' },
			replaced: 'review-changed',
			afterReplace: { disk: undefined, staged: 'create "" -> "second\\n"' },
			accepted: 'applied',
			afterAccept: { disk: 'second\n', staged: 'modify "second\\n" -> "third\\n"' },
		});
	});

	test('Stop while the file is still being read for an edit: nothing is staged, through the tool or the service, and the change set does not change afterwards', async () => {
		const result = await withInterleaved(async (rig, changes) => {
			const store = new DisposableStore();
			let changed = 0;
			store.add(runOnChange(rig.changeSet.files, () => changed++));
			const stopDuringRead = () => {
				const stop = store.add(new CancellationTokenSource());
				changes.duringRead = async () => stop.cancel();
				return stop.token;
			};
			try {
				const edit = await rig.invokeTool('editFile', { path: PATH, ...ADD }, stopDuringRead());
				const anchored = await rig.invokeTool('editFile', { path: PATH, startAnchor: 'function add(a, b) {', endAnchor: '\treturn a + b;', replace: 'function add(a, b) {\n\treturn b + a;' }, stopDuringRead());
				const direct = await rig.changeSet.stage(PATH, [SUB], undefined, undefined, stopDuringRead());
				const directAnchored = await rig.changeSet.stageAnchored(PATH, 'function add(a, b) {', '\treturn a + b;', 'function add(a, b) {\n\treturn b + a;', undefined, undefined, stopDuringRead());
				return { edit, anchored, direct, directAnchored, staged: rig.changeSet.files.get().length, changed, disk: await rig.disk(PATH) === FILE };
			} finally {
				store.dispose();
			}
		});
		const stopped = 'the run was stopped by the user. Nothing was staged.';
		assert.deepStrictEqual(result, {
			edit: { text: `Error: ${stopped}`, ok: false },
			anchored: { text: `Error: ${stopped}`, ok: false },
			direct: { ok: false, error: stopped },
			directAnchored: { ok: false, error: stopped },
			staged: 0,
			changed: 0,
			disk: true,
		});
	});

	test('a conflict on show is on show again after a reload, with both texts, and can be dismissed there; stored state that cannot be read back is reported, not dropped in silence', async () => {
		OnyxInterleavedChangeSet.restoreProblems.length = 0;
		const result = await withInterleaved(async (rig, changes) => {
			await rig.changeSet.stage(PATH, [ADD, SUB]);
			// The user rewrites the line hunk 1 would replace; the next look at the review makes it a conflict.
			const model = rig.textModel(PATH)!;
			model.pushEditOperations(null, [{ range: { startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: model.getLineMaxColumn(2) }, text: '\treturn Number(a) + Number(b);' }], () => null);
			await rig.changeSet.refresh();
			const before = review(rig.changeSet);
			const reloaded = rig.reloadChangeSet();
			const after = review(reloaded);
			const wholeAccept = await reloaded.acceptFile(PATH);
			reloaded.rejectHunk(PATH, 'g1.h1');
			const dismissed = review(reloaded);

			// What a damaged profile might hold: text that is not JSON, then entries that are only partly readable.
			changes.storeAfterNextSave('onyx.changes.staged', '[{"path": "src/math.ts", "base": ');
			const unreadable = review(rig.reloadChangeSet());
			changes.storeAfterNextSave('onyx.changes.staged', JSON.stringify([
				{ path: 'src/kept.ts', kind: 'modify', base: 'a\n', proposed: 'b\n', stale: false, conflicts: [{ id: 'g1.h2', reason: 'missing' }] },
				{ path: 'src/lost.ts', kind: 'modify', base: 'a\n' },
				{ base: 'a\n', proposed: 'b\n' },
			]));
			const partly = rig.reloadChangeSet();
			return { before, after, wholeAccept: wholeAccept.applied ? 'applied' : wholeAccept.reason, dismissed, unreadable, partly: { kept: review(partly, 'src/kept.ts'), lost: review(partly, 'src/lost.ts') }, problems: OnyxInterleavedChangeSet.restoreProblems };
		});
		const conflict = 'g1.h1 missing at 2: \treturn a + b; -> \treturn b + a; // first';
		assert.deepStrictEqual(result, {
			before: { hunks: ['gN.h2 line 6: \treturn b - a; // second'], conflicts: [conflict] },
			after: { hunks: ['gN.h1 line 6: \treturn b - a; // second'], conflicts: [conflict] },
			wholeAccept: 'conflict',
			dismissed: { hunks: ['gN.h1 line 6: \treturn b - a; // second'], conflicts: [] },
			unreadable: 'nothing',
			partly: { kept: { hunks: ['gN.h1 line 1: b'], conflicts: [] }, lost: 'nothing' },
			problems: [
				'The edits staged in this workspace could not be read back, so none of them was restored. Your files were never changed by them.',
				'The conflicts recorded for the staged edit to src/kept.ts could not be read back, so they are not shown. The rest of the edit was restored; look at the file before accepting it.',
				'A staged edit for src/lost.ts could not be read back and was not restored. Your file was never changed by it.',
				'A staged edit could not be read back and was not restored. Your file was never changed by it.',
			],
		});
	});

	test('operator mutation: an accepted new file never overwrites one that appeared meanwhile; an anchored edit is staged fresh with the next generation; accept-all counts what it applied; an accept is its own undo step on both sides; a restored proposal is stale until looked at, and one too large to restore is reported', async () => {
		OnyxInterleavedChangeSet.restoreProblems.length = 0;
		const NEW = 'src/new.ts';
		const result = await withInterleaved(async (rig, changes) => {
			await rig.changeSet.stageProposal(NEW, 'proposed\n');
			changes.duringContainment = async () => rig.writeDisk(NEW, 'written meanwhile\n');
			const meanwhile = await rig.changeSet.acceptFile(NEW);
			const newFile = { applied: meanwhile.applied, disk: await rig.disk(NEW) };
			rig.changeSet.rejectFile(NEW);

			const anchored = await rig.changeSet.stageAnchored(PATH, '\treturn a + b;', '\treturn a + b;', '\treturn b + a;');
			const anchoredFile = staged(rig);
			const anchoredShown = { outcome: anchored.ok ? { ok: true, retained: anchored.retained } : anchored, stale: anchoredFile?.proposal.stale, hunks: anchoredFile?.hunks.map(hunk => hunk.id) };
			rig.changeSet.rejectFile(PATH);

			await rig.changeSet.stageProposal(PATH, FILE.replace('a - b', 'b - a'));
			const wholeBlock = rig.changeSet.certificateFor(PATH, staged(rig)!.hunks[0].id)?.block;
			await rig.writeDisk('src/other.ts', 'x\n');
			await rig.changeSet.stageProposal('src/other.ts', 'y\n');
			const acceptedAll = await rig.changeSet.acceptAll();

			// Typing, then an accept, then more typing: each undo takes back one of them and no more.
			await rig.typeInto(PATH, 1, '// typed before\n');
			const typed = rig.buffer(PATH);
			await rig.changeSet.stageProposal(PATH, typed!.replace('b - a', 'a * b'));
			await rig.changeSet.acceptFile(PATH);
			const accepted = rig.buffer(PATH);
			await rig.typeInto(PATH, 1, '// typed after\n');
			const model = rig.textModel(PATH)!;
			await model.undo();
			const firstUndo = rig.buffer(PATH) === accepted;
			await model.undo();
			const secondUndo = rig.buffer(PATH) === typed;

			await rig.changeSet.stageProposal(PATH, rig.buffer(PATH)!.replace('a + b', 'a + b + 0'));
			const restored = rig.reloadChangeSet().files.get().find(file => file.proposal.path === PATH)?.proposal.stale;
			changes.storeAfterNextSave('onyx.changes.staged', JSON.stringify([{ path: 'src/huge.ts', kind: 'modify', base: 'x'.repeat(1024 * 1024), proposed: 'y', stale: false }]));
			const huge = review(rig.reloadChangeSet(), 'src/huge.ts');
			return { newFile, anchoredShown, wholeBlock, acceptedAll, firstUndo, secondUndo, restored, huge, problems: OnyxInterleavedChangeSet.restoreProblems };
		});
		assert.deepStrictEqual(result, {
			newFile: { applied: false, disk: 'written meanwhile\n' },
			anchoredShown: { outcome: { ok: true, retained: true }, stale: false, hunks: ['g2.h1'] },
			wholeBlock: 0,
			acceptedAll: 2,
			firstUndo: true,
			secondUndo: true,
			restored: true,
			huge: 'nothing',
			problems: ['A stored proposal for src/huge.ts was not restored: the file and the proposed content together are 1048577 bytes; a proposal is reviewed up to 1048576. Your file was never changed by it.'],
		});
	});

	/**
	 * Proposals and acceptance (H1). Staging, applying and saving are three
	 * steps; an accept is checked against the generation and the text it was
	 * reviewed against; what the user typed survives every outcome; and the run
	 * that proposed the edit has a record of what became of it.
	 */
	suite('H1: proposals and acceptance', () => {

		const OTHER = 'src/other.ts';
		const OTHER_FILE = 'export const one = 1;\nexport const two = 2;\n';
		const TWO = { search: 'export const two = 2;', replace: 'export const two = 2; // staged' };
		/** The notes and acceptances a run's journal holds, in order: what the run says became of its proposals. */
		const decisionsOf = (rig: OnyxSimRig, runId: string) => (rig.journalsByRun.get(runId) ?? []).map(line => JSON.parse(line) as { kind: string; data: { label?: string; path?: string; hunk?: string } })
			.filter(event => event.kind === 'acceptance' || (event.kind === 'note' && /accept/i.test(event.data.label ?? '')))
			.map(event => event.kind === 'acceptance' ? `acceptance ${event.data.path} ${event.data.hunk}` : `note ${event.data.label}`);

		test('staging writes neither the buffer nor the disk; an accept changes the buffer and leaves it unsaved; only a save writes the disk', async () => {
			const result = await withRig(async rig => {
				await rig.changeSet.stage(PATH, [ADD]);
				const afterStage = { buffer: rig.buffer(PATH) === FILE, disk: await rig.disk(PATH) === FILE, dirty: rig.isDirty(PATH) };
				await rig.changeSet.acceptFile(PATH);
				const afterAccept = { buffer: rig.buffer(PATH) === FILE.replace(ADD.search, ADD.replace), disk: await rig.disk(PATH) === FILE, dirty: rig.isDirty(PATH) };
				await rig.save(PATH);
				const afterSave = { disk: await rig.disk(PATH) === FILE.replace(ADD.search, ADD.replace), dirty: rig.isDirty(PATH) };
				return { afterStage, afterAccept, afterSave };
			});
			assert.deepStrictEqual(result, {
				afterStage: { buffer: true, disk: true, dirty: false },
				afterAccept: { buffer: true, disk: true, dirty: true },
				afterSave: { disk: true, dirty: false },
			});
		});

		test('two files: accepting one leaves the other staged as it was, and accept-all then applies only what is left', async () => {
			const result = await withRig(async rig => {
				await rig.changeSet.stage(PATH, [ADD]);
				await rig.changeSet.stage(OTHER, [TWO]);
				const ids = rig.changeSet.files.get().map(file => `${file.proposal.path} ${file.hunks.map(hunk => hunk.id).join(',')}`);
				const first = await rig.changeSet.acceptFile(OTHER);
				const left = rig.changeSet.files.get().map(file => `${file.proposal.path} ${file.hunks.map(hunk => hunk.id).join(',')}`);
				const all = await rig.changeSet.acceptAll();
				return { ids, first, left, all, math: rig.buffer(PATH) === FILE.replace(ADD.search, ADD.replace), other: (rig.buffer(OTHER) ?? await rig.disk(OTHER)) === OTHER_FILE.replace(TWO.search, TWO.replace), staged: rig.changeSet.files.get().length };
			}, { [PATH]: FILE, [OTHER]: OTHER_FILE });
			assert.deepStrictEqual(result, {
				ids: [`${PATH} g1.h1`, `${OTHER} g2.h1`],
				first: { applied: true },
				left: [`${PATH} g1.h1`],
				all: 1,
				math: true,
				other: true,
				staged: 0,
			});
		});

		test('two hunks accepted one after the other each land once, the second by the id it was shown under; two undos give back the file', async () => {
			const result = await withRig(async rig => {
				await rig.changeSet.stage(PATH, [ADD, SUB]);
				const [first, second] = staged(rig)!.hunks.map(hunk => hunk.id);
				const one = await rig.changeSet.acceptHunk(PATH, first);
				const between = shown(rig);
				const two = await rig.changeSet.acceptHunk(PATH, second);
				const both = rig.buffer(PATH);
				const model = rig.textModel(PATH)!;
				await model.undo();
				await model.undo();
				return { one, between, two, both: both === FILE.replace(ADD.search, ADD.replace).replace(SUB.search, SUB.replace), staged: staged(rig) === undefined ? 'nothing' : 'something', undone: rig.buffer(PATH) === FILE };
			});
			assert.deepStrictEqual(result, {
				one: { applied: true },
				between: { hunks: ['g1.h2 line 6: \treturn b - a; // second'], conflicts: [] },
				two: { applied: true },
				both: true,
				staged: 'nothing',
				undone: true,
			});
		});

		test('an unsaved user edit that does not overlap the hunk: the accept lands, the user\'s text is kept, the buffer stays unsaved and the disk is as it was', async () => {
			const result = await withRig(async rig => {
				await rig.changeSet.stage(PATH, [SUB]);
				const id = staged(rig)!.hunks[0].id;
				// The user changes the line hunk 1 does not touch, and does not save.
				const model = rig.textModel(PATH)!;
				model.pushEditOperations(null, [{ range: { startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: model.getLineMaxColumn(2) }, text: '\treturn Number(a) + Number(b);' }], () => null);
				const outcome = await rig.changeSet.acceptHunk(PATH, id);
				return { outcome, buffer: rig.buffer(PATH), dirty: rig.isDirty(PATH), disk: await rig.disk(PATH) === FILE };
			});
			assert.deepStrictEqual(result, {
				outcome: { applied: true },
				buffer: FILE.replace(ADD.search, '\treturn Number(a) + Number(b);').replace(SUB.search, SUB.replace),
				dirty: true,
				disk: true,
			});
		});

		test('a refused accept is on the record of the run that proposed the edit, and only an accept that landed is recorded as an acceptance', async () => {
			const result = await withRig(async rig => {
				const run = rig.controlPlane.beginRun({ sessionResource: URI.parse('onyx-test://h1'), requestId: 'h1', title: 'h1', task: 'quick-edit', modelKey: 'auto' });
				await rig.changeSet.stage(PATH, [ADD, SUB], run.runId);
				const [first, second] = staged(rig)!.hunks.map(hunk => hunk.id);
				run.complete('completed');
				// After the run has ended the user rewrites hunk 1's line, then accepts what was shown as hunk 1.
				const model = rig.textModel(PATH)!;
				model.pushEditOperations(null, [{ range: { startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: model.getLineMaxColumn(2) }, text: '\treturn Number(a) + Number(b);' }], () => null);
				const userText = rig.buffer(PATH);
				const refused = await rig.changeSet.acceptHunk(PATH, first);
				const keptUsersText = rig.buffer(PATH) === userText;
				const landed = await rig.changeSet.acceptHunk(PATH, second);
				await timeout(0);
				return { refused: refused.applied ? 'applied' : refused.reason, keptUsersText, landed, record: decisionsOf(rig, run.runId) };
			});
			assert.deepStrictEqual(result, {
				refused: 'conflict',
				keptUsersText: true,
				landed: { applied: true },
				record: [
					`note Accept of ${PATH} refused: the file changed under the reviewed hunk, so it no longer applies at one place. Nothing was applied; review it again.`,
					`acceptance ${PATH} g1.h2`,
				],
			});
		});

		test('the file removed while its proposal waits: the accept applies nothing, says so, creates no file, and the proposal stays for the user to reject', async () => {
			const result = await withRig(async rig => {
				await rig.changeSet.stage(OTHER, [TWO]);
				const id = rig.changeSet.files.get().find(file => file.proposal.path === OTHER)!.hunks[0].id;
				await rig.deleteDisk(OTHER);
				const outcome = await rig.changeSet.acceptHunk(OTHER, id);
				return { outcome: outcome.applied ? 'applied' : outcome.reason, disk: await rig.disk(OTHER) ?? 'gone', staged: rig.changeSet.files.get().map(file => file.proposal.path) };
			}, { [PATH]: FILE, [OTHER]: OTHER_FILE });
			assert.deepStrictEqual(result, { outcome: 'failed', disk: 'gone', staged: [OTHER] });
		});

		test('after a window reload the staged hunks are on show again under a new generation: an id from before the reload applies nothing, and the id now on show lands', async () => {
			const result = await withRig(async rig => {
				await rig.changeSet.stage(PATH, [ADD, SUB]);
				const before = staged(rig)!.hunks.map(hunk => hunk.id);
				const reloaded = rig.reloadChangeSet();
				const after = reloaded.files.get()[0]?.hunks.map(hunk => hunk.id) ?? [];
				// A click that was on its way from the window before the reload carries an id of the old generation.
				const stale = await reloaded.acceptHunk(PATH, before[1]);
				const untouched = rig.buffer(PATH) === FILE;
				const outcome = await reloaded.acceptHunk(PATH, after[1]);
				return { before, after, stale: stale.applied ? 'applied' : stale.reason, untouched, outcome, buffer: rig.buffer(PATH) === FILE.replace(SUB.search, SUB.replace), left: reloaded.files.get()[0]?.hunks.map(hunk => hunk.id) };
			});
			assert.deepStrictEqual(result, {
				before: ['g1.h1', 'g1.h2'],
				after: ['g2.h1', 'g2.h2'],
				stale: 'review-changed',
				untouched: true,
				outcome: { applied: true },
				buffer: true,
				left: ['g2.h1'],
			});
		});
	});
});
