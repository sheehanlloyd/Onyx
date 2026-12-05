/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { timeout } from '../../../../../base/common/async.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { ISettableObservable, observableValue } from '../../../../../base/common/observable.js';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IAccessibilityService } from '../../../../../platform/accessibility/common/accessibility.js';
import { TestAccessibilityService } from '../../../../../platform/accessibility/test/common/testAccessibilityService.js';
import { IViewDescriptorService } from '../../../../common/views.js';
import { ViewDescriptorService } from '../../../../services/views/browser/viewDescriptorService.js';
import { workbenchInstantiationService } from '../../../../test/browser/workbenchTestServices.js';
import { IOnyxChangeSetService, IOnyxStagedFile, OnyxAcceptOutcome } from '../../browser/changes/onyxChangeSetService.js';
import { giveViewTheRoom, OnyxChangesViewPane, placeCertificateNotes } from '../../browser/changes/onyxChangesView.js';
import { ONYX_INK_CLOSE_MS, ONYX_INK_MS } from '../../browser/onyxInk.js';
import { IOnyxVerificationService } from '../../browser/verification/onyxVerificationService.js';
import { IOnyxTerminalService } from '../../browser/terminal/onyxTerminalTool.js';
import { IOnyxReviewHunk } from '../../common/onyxChangeSet.js';
import { IOnyxEditCertificate, OnyxGrounding } from '../../common/onyxEditCertificate.js';
import { IOnyxVerificationResult } from '../../common/onyxVerification.js';

/** The test accessibility service reports reduced motion; this one lets a test choose. */
class OnyxMotionAccessibilityService extends TestAccessibilityService {
	constructor(private readonly _reduced: boolean) {
		super();
	}
	override isMotionReduced(): boolean {
		return this._reduced;
	}
}

/**
 * The acceptance moment in Onyx Changes (IDENTITY.md, Motion): the accept happens on the click, and the
 * accepted hunk's rule closes into ink, holds and fades before the view re-renders, unless motion is reduced.
 * And the keyboard path: move between hunks, accept or reject the one the keyboard is on.
 */
suite('OnyxChangesView', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	const PATH = 'src/math.ts';
	const hunk = (id: string, line: number): IOnyxReviewHunk => ({ id, originalStart: line, originalLength: 1, originalLines: [`old ${id}`], newLines: [`new ${id}`] });
	const stagedFile = (hunks: readonly IOnyxReviewHunk[]): IOnyxStagedFile => ({
		proposal: { path: PATH, kind: 'modify', base: 'a\nb\n', proposed: 'a2\nb2\n', stale: false },
		hunks,
		conflicts: [],
		generation: 1,
		baseVersion: { versionId: 1, contentHash: 'h' },
		risk: undefined,
		runId: undefined,
		edits: [],
	});

	function renderView(reducedMotion: boolean, disposables: DisposableStore, hunks: readonly IOnyxReviewHunk[] = [hunk('g1.h1', 0), hunk('g1.h2', 4)], certificateFor: (path: string, hunkId: string) => IOnyxEditCertificate | undefined = () => undefined) {
		const files: ISettableObservable<readonly IOnyxStagedFile[]> = observableValue('files', [stagedFile(hunks)]);
		const accepted: string[] = [];
		const rejected: string[] = [];
		const opened: string[] = [];
		const instantiationService = workbenchInstantiationService(undefined, disposables);
		instantiationService.stub(IAccessibilityService, new OnyxMotionAccessibilityService(reducedMotion));
		instantiationService.stub(IOnyxChangeSetService, {
			files,
			decisions: observableValue('decisions', { accepted: 0, rejected: 0 }),
			certificateFor,
			openDiff: async (path: string) => { opened.push(path); },
			refresh: async () => { },
			acceptHunk: async (path: string, hunkId: string): Promise<OnyxAcceptOutcome> => {
				accepted.push(hunkId);
				const remaining = files.get()[0].hunks.filter(candidate => candidate.id !== hunkId);
				files.set(remaining.length ? [stagedFile(remaining)] : [], undefined);
				return { applied: true };
			},
			rejectHunk: (path: string, hunkId: string) => {
				rejected.push(hunkId);
				const remaining = files.get()[0].hunks.filter(candidate => candidate.id !== hunkId);
				files.set(remaining.length ? [stagedFile(remaining)] : [], undefined);
			},
		});
		instantiationService.stub(IOnyxTerminalService, { approvalHistory: () => [] });
		instantiationService.stub(IOnyxVerificationService, { results: observableValue<readonly IOnyxVerificationResult[]>('results', []) });
		instantiationService.stub(IViewDescriptorService, disposables.add(instantiationService.createInstance(ViewDescriptorService)));
		const view = disposables.add(instantiationService.createInstance(OnyxChangesViewPane, { id: OnyxChangesViewPane.ID, title: 'Onyx Changes', expanded: true }));
		view.render();
		const root = view.element;
		root.querySelector<HTMLElement>('.onyx-change-file-header')!.click();
		const shown = () => ({
			hunks: [...root.querySelectorAll<HTMLElement>('.onyx-change-hunk')].map(element => `${element.querySelector('.onyx-change-line.added')?.textContent}${element.classList.contains('inked') ? ' (inked)' : ''}${element.classList.contains('faded') ? ' (faded)' : ''}${element === element.ownerDocument.activeElement ? ' (focused)' : ''}`),
			settling: root.querySelector('.onyx-changes')!.classList.contains('onyx-settling'),
			accepted: [...accepted],
			rejected: [...rejected],
		});
		const acceptFirst = () => root.querySelector<HTMLButtonElement>('.onyx-change-hunk button.codicon-check')!.click();
		return { view, shown, acceptFirst, opened };
	}

	test('with motion allowed, an accepted hunk is accepted on the click, its rule closes into ink while the view takes no clicks, holds and fades, and the view re-renders after the moment', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const disposables = store.add(new DisposableStore());
		const { shown, acceptFirst } = renderView(false, disposables);
		acceptFirst();
		const closing = shown();
		await timeout(ONYX_INK_CLOSE_MS + 1);
		const holding = shown();
		await timeout(ONYX_INK_MS);
		assert.deepStrictEqual({ closing, holding, after: shown() }, {
			closing: { hunks: ['+ new g1.h1 (inked)', '+ new g1.h2'], settling: true, accepted: ['g1.h1'], rejected: [] },
			holding: { hunks: ['+ new g1.h1 (inked)', '+ new g1.h2'], settling: false, accepted: ['g1.h1'], rejected: [] },
			after: { hunks: ['+ new g1.h2'], settling: false, accepted: ['g1.h1'], rejected: [] },
		});
	}));

	test('with reduced motion, an accepted hunk leaves the view at once and nothing waits', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const disposables = store.add(new DisposableStore());
		const { shown, acceptFirst } = renderView(true, disposables);
		acceptFirst();
		assert.deepStrictEqual(shown(), { hunks: ['+ new g1.h2'], settling: false, accepted: ['g1.h1'], rejected: [] });
	}));

	test('⏎ on a hunk opens its diff, ⌘⏎ does not (it is the accept key), and the hunk\'s name counts its lines', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const disposables = store.add(new DisposableStore());
		const { view, opened } = renderView(true, disposables);
		const first = view.element.querySelector<HTMLElement>('.onyx-change-hunk')!;
		first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true }));
		first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
		const afterModified = [...opened];
		first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		assert.deepStrictEqual({ afterModified, afterPlain: opened, label: first.getAttribute('aria-label') }, {
			afterModified: [],
			afterPlain: [PATH],
			label: 'Proposed change at line 1 of src/math.ts: 1 line removed, 1 added. Waiting for your decision.',
		});
	}));

	test('the keyboard moves between hunks and decides the one it is on, then moves to the next', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const disposables = store.add(new DisposableStore());
		const { view, shown } = renderView(true, disposables);
		document.body.appendChild(view.element);
		disposables.add({ dispose: () => view.element.remove() });
		view.focusHunk(1);
		view.focusHunk(1);
		const onSecond = shown();
		view.focusHunk(1);
		await view.decideFocusedHunk(false);
		assert.deepStrictEqual({ onSecond, after: shown() }, {
			onSecond: { hunks: ['+ new g1.h1', '+ new g1.h2 (focused)'], settling: false, accepted: [], rejected: [] },
			after: { hunks: ['+ new g1.h2 (focused)'], settling: false, accepted: [], rejected: ['g1.h1'] },
		});
	}));
	test('a note every hunk shares is said once for the file in secondary text; a hunk carries its own only where it differs, and each hunk is described by the note that covers it', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const disposables = store.add(new DisposableStore());
		const certificate = (grounding: OnyxGrounding): IOnyxEditCertificate => ({
			v: 1, path: PATH, protocol: 'search-replace', turn: 2, call: 'edit_1', block: 0,
			base: { contentHash: 'h', versionId: 1 }, anchor: { digest: 'd', lines: 1, matchCount: 1 }, grounding, provenance: null,
		});
		const { view } = renderView(true, disposables, [hunk('g1.h1', 0), hunk('g1.h2', 4), hunk('g1.h3', 8), hunk('g1.h4', 12)], (path, hunkId) => certificate(hunkId === 'g1.h3' ? 'grounded' : 'ungrounded'));
		const root = view.element;
		const textOf = (id: string | null) => id ? root.querySelector(`#${id}`)?.textContent : undefined;
		assert.deepStrictEqual({
			file: [...root.querySelectorAll('.onyx-change-file-certificate')].map(element => `${element.textContent}${element.classList.contains('read-closely') ? ' (ember)' : ''}`),
			hunks: [...root.querySelectorAll<HTMLElement>('.onyx-change-hunk')].map(element => ({
				own: element.querySelector('.onyx-change-hunk-certificate')?.textContent,
				describedBy: textOf(element.getAttribute('aria-describedby')),
			})),
		}, {
			file: ['Placed by exact match. The model was not shown these lines this turn, so read them closely.'],
			hunks: [
				{ own: undefined, describedBy: 'Placed by exact match. The model was not shown these lines this turn, so read them closely.' },
				{ own: undefined, describedBy: 'Placed by exact match. The model was not shown these lines this turn, so read them closely.' },
				{ own: 'Placed by exact match. The model was shown these lines this turn.', describedBy: 'Placed by exact match. The model was shown these lines this turn.' },
				{ own: undefined, describedBy: 'Placed by exact match. The model was not shown these lines this turn, so read them closely.' },
			],
		});
	}));
	test('a file note is said only when every hunk has a note, and on a tie it is the first', () => {
		const seen = { text: 'seen', readClosely: false };
		const notSeen = { text: 'not seen', readClosely: true };
		assert.deepStrictEqual({
			oneMissing: placeCertificateNotes([notSeen, undefined, notSeen]),
			tie: placeCertificateNotes([seen, notSeen]),
			none: placeCertificateNotes([]),
		}, {
			oneMissing: { file: undefined, hunks: [notSeen, undefined, notSeen] },
			tie: { file: seen, hunks: [undefined, notSeen] },
			none: { file: undefined, hunks: [] },
		});
	});
	test('Go to What Is Waiting for You gives Changes the room: it is expanded and every other view folds to its header', () => {
		const expanded = new Map([['activity', true], [OnyxChangesViewPane.ID, false], ['budget', true], ['compute', false], ['inspector', true]]);
		const views = [...expanded.keys()].map(id => ({
			id,
			setExpanded: (value: boolean) => {
				const changed = expanded.get(id) !== value;
				expanded.set(id, value);
				return changed;
			},
		}));
		const collapsed = giveViewTheRoom(views, OnyxChangesViewPane.ID);
		assert.deepStrictEqual({ collapsed, expanded: [...expanded].filter(([, value]) => value).map(([id]) => id) }, {
			collapsed: ['activity', 'budget', 'inspector'],
			expanded: [OnyxChangesViewPane.ID],
		});
	});
});
