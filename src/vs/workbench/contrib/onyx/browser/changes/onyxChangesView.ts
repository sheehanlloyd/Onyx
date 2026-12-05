/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as DOM from '../../../../../base/browser/dom.js';
import * as aria from '../../../../../base/browser/ui/aria/aria.js';
import { Codicon } from '../../../../../base/common/codicons.js';
import { KeyCode, KeyMod } from '../../../../../base/common/keyCodes.js';
import { DisposableStore, MutableDisposable } from '../../../../../base/common/lifecycle.js';
import { autorun } from '../../../../../base/common/observable.js';
import { localize, localize2 } from '../../../../../nls.js';
import { IAccessibilityService } from '../../../../../platform/accessibility/common/accessibility.js';
import { Action2, MenuId, registerAction2 } from '../../../../../platform/actions/common/actions.js';
import { ContextKeyExpr, IContextKeyService } from '../../../../../platform/contextkey/common/contextkey.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IContextMenuService } from '../../../../../platform/contextview/browser/contextView.js';
import { IHoverService } from '../../../../../platform/hover/browser/hover.js';
import { IInstantiationService, ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../../platform/keybinding/common/keybinding.js';
import { KeybindingWeight } from '../../../../../platform/keybinding/common/keybindingsRegistry.js';
import { IOpenerService } from '../../../../../platform/opener/common/opener.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { ViewPane } from '../../../../browser/parts/views/viewPane.js';
import { IViewletViewOptions } from '../../../../browser/parts/views/viewsViewlet.js';
import { IView, IViewDescriptorService } from '../../../../common/views.js';
import { IViewsService } from '../../../../services/views/common/viewsService.js';
import { IOnyxStagedFile, IOnyxChangeSetService } from './onyxChangeSetService.js';
import { IOnyxVerificationService } from '../verification/onyxVerificationService.js';
import { hunkConfidencePercent, IOnyxHunkConfidenceDecision } from '../../common/onyxCalibration.js';
import { IOnyxEditCertificate, summarizeCertificate } from '../../common/onyxEditCertificate.js';
import { describeVerification } from '../../common/onyxVerification.js';
import { summarizeChangeSet } from '../../common/onyxChangeSet.js';
import { renderOnyxGem } from '../onyxGem.js';
import { inkThen } from '../onyxInk.js';
import { IOnyxTerminalService } from '../terminal/onyxTerminalTool.js';
import { describeDecisions, tallyDecisions } from '../../common/onyxDecisionRecord.js';

const $ = DOM.$;

/** When this window's session began: the decision record counts approvals from here on. */
const SESSION_START = Date.now();

/** Ids for the notes hunks are described by; unique in the window, whichever view drew them. */
let nextNoteId = 0;

/**
 * "Onyx Changes": the review surface for everything the agent wants to edit.
 * Each file shows its staged diff as hunks with per-hunk and per-file accept
 * and reject; nothing reaches a buffer until accepted here. The view stays
 * calm while the agent keeps editing — proposals update in place, and the
 * user's position in the review is never yanked away.
 */
export class OnyxChangesViewPane extends ViewPane {

	static readonly ID = 'workbench.view.onyx.changes';

	private _content: HTMLElement | undefined;
	private _firstHeader: HTMLElement | undefined;
	private readonly _expandedFiles = new Set<string>();
	private readonly _renderDisposables = this._register(new DisposableStore());
	private _lastAnnouncedCount = 0;
	/** While set, accepted hunks are on show as the ink closes, holds and fades, and the re-render waits (IDENTITY.md, Motion). */
	private readonly _settling = this._register(new MutableDisposable());
	private _renderWaiting = false;
	/** The staged hunks on show, in order, as rendered: the keyboard path and Accept All use these, never a query. */
	private _renderedHunks: { readonly element: HTMLElement; readonly path: string; readonly id: string }[] = [];

	constructor(
		options: IViewletViewOptions,
		@IKeybindingService keybindingService: IKeybindingService,
		@IContextMenuService contextMenuService: IContextMenuService,
		@IConfigurationService configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IViewDescriptorService viewDescriptorService: IViewDescriptorService,
		@IInstantiationService instantiationService: IInstantiationService,
		@IOpenerService openerService: IOpenerService,
		@IThemeService themeService: IThemeService,
		@IHoverService hoverService: IHoverService,
		@IOnyxChangeSetService private readonly _changeSetService: IOnyxChangeSetService,
		@IOnyxVerificationService private readonly _verificationService: IOnyxVerificationService,
		@IAccessibilityService private readonly _accessibilityService: IAccessibilityService,
		@IOnyxTerminalService private readonly _terminalService: IOnyxTerminalService,
	) {
		super(options, keybindingService, contextMenuService, configurationService, contextKeyService, viewDescriptorService, instantiationService, openerService, themeService, hoverService);
	}

	protected override renderBody(container: HTMLElement): void {
		super.renderBody(container);
		this._content = DOM.append(container, $('.onyx-view.onyx-changes'));
		this._register(autorun(reader => {
			const files = this._changeSetService.files.read(reader);
			// What is known about each file's verification changes what the view says, too (C2).
			this._verificationService.results.read(reader);
			// And so does what the user has decided this session (improvement c.1).
			this._changeSetService.decisions.read(reader);
			this._render(files);
		}));
		// Coming back to the view is the moment staleness matters: re-check every
		// proposal against its live buffer so the diffs shown are the truth.
		this._register(this.onDidChangeBodyVisibility(visible => {
			if (visible) {
				this._changeSetService.refresh();
			}
		}));
	}

	override focus(): void {
		super.focus();
		this._firstHeader?.focus();
	}

	private _render(files: readonly IOnyxStagedFile[]): void {
		const content = this._content;
		if (!content) {
			return;
		}
		if (this._settling.value) {
			this._renderWaiting = true;
			return;
		}
		// The keyboard keeps its place: the hunk it was on is focused again after the re-render, if it is still there.
		const focusedHunk = this._focusedHunk()?.id;
		this._renderDisposables.clear();
		DOM.clearNode(content);
		this._renderedHunks = [];
		this._firstHeader = undefined;

		// A polite announcement when the staged set grows, so a screen-reader
		// user hears that the agent proposed something without watching a view.
		if (files.length !== this._lastAnnouncedCount) {
			if (files.length > this._lastAnnouncedCount) {
				aria.status(files.length === 1
					? localize('onyx.changes.announce.one', "Onyx staged edits to 1 file, pending your review.")
					: localize('onyx.changes.announce', "Onyx staged edits to {0} files, pending your review.", files.length));
			}
			this._lastAnnouncedCount = files.length;
		}

		// Where verification stands for each file: nothing verified while only staged, and what was found after an
		// acceptance. Shown whether or not anything is still staged: the last hunk accepted is when it matters.
		const results = this._verificationService.results.get();
		if (results.length > 0) {
			const verification = DOM.append(content, $('.onyx-changes-verification'));
			verification.setAttribute('role', 'status');
			for (const result of results) {
				const line = DOM.append(verification, $(`.onyx-changes-verification-line.${result.state.replace(' ', '-')}`));
				line.textContent = describeVerification(result);
			}
		}

		// The decision record (improvement c.1): a rejection leaves a record as an acceptance does.
		const openHunks = files.reduce((count, file) => count + file.hunks.length, 0);
		const record = describeDecisions(tallyDecisions(this._changeSetService.decisions.get(), openHunks, this._terminalService.approvalHistory(), SESSION_START));
		if (record) {
			DOM.append(content, $('.onyx-changes-record')).textContent = record;
		}

		if (files.length === 0) {
			const empty = DOM.append(content, $('.onyx-empty'));
			DOM.append(DOM.append(empty, $('.onyx-empty-mark')), renderOnyxGem(40));
			DOM.append(empty, $('.onyx-empty-headline')).textContent = localize('onyx.changes.empty.headline', "No proposed changes");
			DOM.append(empty, $('.onyx-empty-body')).textContent = localize('onyx.changes.empty.body', "When the agent proposes edits, each file lands here as a reviewable diff. Nothing touches your code until you accept it.");
			return;
		}

		const summary = summarizeChangeSet(files.map(file => file.proposal));
		const header = DOM.append(content, $('.onyx-changes-summary'));
		header.textContent = summary.fileCount === 1
			? localize('onyx.changes.summary.one', "1 file · +{0} −{1}", summary.addedLines, summary.removedLines)
			: localize('onyx.changes.summary', "{0} files · +{1} −{2}", summary.fileCount, summary.addedLines, summary.removedLines);
		const headerActions = DOM.append(header, $('.onyx-run-actions'));
		this._textButton(headerActions, localize('onyx.changes.acceptAll', "Accept All"), localize('onyx.changes.acceptAllTitle', "Apply every staged edit"), true, async () => {
			this._showAccepted(this._renderedHunks.map(hunk => hunk.element));
			const applied = await this._changeSetService.acceptAll();
			aria.status(applied === 1
				? localize('onyx.changes.acceptedAll.one', "Applied edits to 1 file.")
				: localize('onyx.changes.acceptedAll', "Applied edits to {0} files.", applied));
		});
		this._textButton(headerActions, localize('onyx.changes.rejectAll', "Reject All"), localize('onyx.changes.rejectAllTitle', "Discard every staged edit — files stay untouched"), false, () => {
			this._changeSetService.rejectAll();
			aria.status(localize('onyx.changes.rejectedAll', "All staged edits discarded. No file was changed."));
		});

		for (const file of files) {
			this._renderFile(content, file);
		}
		if (focusedHunk) {
			this._openHunks().find(hunk => hunk.id === focusedHunk)?.element.focus();
		}
	}

	private _renderFile(parent: HTMLElement, file: IOnyxStagedFile): void {
		const element = DOM.append(parent, $('.onyx-change-file'));
		const header = DOM.append(element, $('.onyx-change-file-header'));
		this._firstHeader ??= header;
		header.tabIndex = 0;
		header.setAttribute('role', 'button');
		const expanded = this._expandedFiles.has(file.proposal.path);
		header.setAttribute('aria-expanded', String(expanded));

		const name = DOM.append(header, $('.onyx-change-file-path'));
		name.textContent = file.proposal.path;
		name.title = file.proposal.path;
		if (file.proposal.kind === 'create') {
			DOM.append(header, $('.onyx-chip')).textContent = localize('onyx.changes.new', "New file");
		}
		const counts = summarizeChangeSet([file.proposal]);
		const stat = DOM.append(header, $('.onyx-change-file-stat'));
		stat.textContent = `+${counts.addedLines} −${counts.removedLines}`;
		if (file.risk) {
			const risk = DOM.append(header, $(`.onyx-chip.onyx-risk-${file.risk.level}`));
			risk.textContent = file.risk.level === 'elevated'
				? localize('onyx.changes.risk.elevated', "Elevated risk")
				: file.risk.level === 'moderate'
					? localize('onyx.changes.risk.moderate', "Moderate risk")
					: localize('onyx.changes.risk.low', "Low risk");
			risk.title = file.risk.reason;
		}

		const actions = DOM.append(header, $('.onyx-run-actions'));
		// The hunks on show, filled below when the file is expanded: the file's accept closes each of them (spec item 5).
		const hunkElements: HTMLElement[] = [];
		this._iconButton(actions, 'go-to-file', localize('onyx.changes.open', "Open the file"), () => this._changeSetService.openDiff(file.proposal.path));
		this._iconButton(actions, 'check', localize('onyx.changes.acceptFile', "Accept all edits in this file"), () => {
			this._showAccepted(hunkElements);
			this._changeSetService.acceptFile(file.proposal.path);
		});
		this._iconButton(actions, 'close', localize('onyx.changes.rejectFile', "Reject all edits in this file"), () => this._changeSetService.rejectFile(file.proposal.path));

		const toggle = () => {
			if (this._expandedFiles.has(file.proposal.path)) {
				this._expandedFiles.delete(file.proposal.path);
			} else {
				this._expandedFiles.add(file.proposal.path);
			}
			this._render(this._changeSetService.files.get());
		};
		header.addEventListener('click', toggle);
		header.addEventListener('keydown', event => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				toggle();
			}
		});

		if (!expanded) {
			return;
		}
		const body = DOM.append(element, $('.onyx-change-file-body'));
		const notes = placeCertificateNotes(file.hunks.map(hunk => {
			const certificate = this._changeSetService.certificateFor(file.proposal.path, hunk.id);
			return certificate ? describeCertificate(certificate) : undefined;
		}));
		// The note most hunks share, said once for the file in secondary text; the routine note is not a warning.
		let fileNote: HTMLElement | undefined;
		if (notes.file) {
			fileNote = DOM.append(body, $('.onyx-change-file-certificate'));
			fileNote.id = `onyx-change-note-${nextNoteId++}`;
			fileNote.textContent = notes.file.text;
		}
		for (const [index, hunk] of file.hunks.entries()) {
			const hunkElement = DOM.append(body, $('.onyx-change-hunk.onyx-pencil'));
			hunkElement.tabIndex = -1;
			this._renderedHunks.push({ element: hunkElement, path: file.proposal.path, id: hunk.id });
			hunkElement.setAttribute('role', 'group');
			hunkElement.addEventListener('keydown', event => {
				// Plain Enter only: ⌘⏎ and ⌘⌫ are the accept and reject keybindings, and opening the diff here as well
				// moved the focus into the diff editor, so the next key never reached the list.
				if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && event.target === hunkElement) {
					event.preventDefault();
					this._changeSetService.openDiff(file.proposal.path);
				}
			});
			const removedLines = hunk.originalLines.length === 1 ? localize('onyx.changes.hunkRemovedOne', "1 line removed") : localize('onyx.changes.hunkRemoved', "{0} lines removed", hunk.originalLines.length);
			const addedLines = hunk.newLines.length === 1 ? localize('onyx.changes.hunkAddedOne', "1 added") : localize('onyx.changes.hunkAdded', "{0} added", hunk.newLines.length);
			hunkElement.setAttribute('aria-label', localize('onyx.changes.hunkLabel', "Proposed change at line {0} of {1}: {2}, {3}. Waiting for your decision.", hunk.originalStart + 1, file.proposal.path, removedLines, addedLines));
			hunkElements.push(hunkElement);
			const hunkHeader = DOM.append(hunkElement, $('.onyx-change-hunk-header'));
			DOM.append(hunkHeader, $('span.onyx-change-hunk-line')).textContent = localize('onyx.changes.hunkAt', "Line {0}", hunk.originalStart + 1);
			const hunkActions = DOM.append(hunkHeader, $('.onyx-run-actions'));
			this._iconButton(hunkActions, 'check', localize('onyx.changes.acceptHunk', "Accept this hunk"), () => {
				this._showAccepted([hunkElement]);
				this._changeSetService.acceptHunk(file.proposal.path, hunk.id);
			});
			this._iconButton(hunkActions, 'close', localize('onyx.changes.rejectHunk', "Reject this hunk"), () => this._changeSetService.rejectHunk(file.proposal.path, hunk.id));
			// What was checked for this hunk (L6), only where it differs from the file's note; otherwise the hunk is
			// described by the file's note. Ember only for a hunk that wants closer reading than its neighbours.
			const note = notes.hunks[index];
			if (note) {
				const certificateLine = DOM.append(hunkElement, $('.onyx-change-hunk-certificate'));
				certificateLine.id = `onyx-change-note-${nextNoteId++}`;
				certificateLine.classList.toggle('read-closely', note.readClosely);
				certificateLine.textContent = note.text;
				hunkElement.setAttribute('aria-describedby', certificateLine.id);
			} else if (fileNote) {
				hunkElement.setAttribute('aria-describedby', fileNote.id);
			}
			const lines = DOM.append(hunkElement, $('.onyx-change-hunk-lines'));
			for (const removed of hunk.originalLines) {
				DOM.append(lines, $('.onyx-change-line.removed')).textContent = `− ${removed}`;
			}
			for (const added of hunk.newLines) {
				DOM.append(lines, $('.onyx-change-line.added')).textContent = `+ ${added}`;
			}
		}
		// Hunks that no longer correspond to the file: both texts on show, nothing to accept (B7).
		for (const conflict of file.conflicts) {
			const conflictElement = DOM.append(body, $('.onyx-change-hunk.onyx-change-conflict'));
			const conflictHeader = DOM.append(conflictElement, $('.onyx-change-hunk-header'));
			DOM.append(conflictHeader, $('span.onyx-change-hunk-line')).textContent = conflict.reason === 'ambiguous'
				? localize('onyx.changes.conflictAmbiguous', "Conflict: these lines are now in the file at more than one place (was line {0}). Not applied.", conflict.wasAtLine)
				: localize('onyx.changes.conflictMissing', "Conflict: the file changed here and these lines are no longer in it (was line {0}). Not applied.", conflict.wasAtLine);
			const conflictActions = DOM.append(conflictHeader, $('.onyx-run-actions'));
			this._iconButton(conflictActions, 'close', localize('onyx.changes.dismissConflict', "Dismiss this conflict"), () => this._changeSetService.rejectHunk(file.proposal.path, conflict.id));
			const lines = DOM.append(conflictElement, $('.onyx-change-hunk-lines'));
			for (const removed of conflict.originalLines) {
				DOM.append(lines, $('.onyx-change-line.removed')).textContent = `− ${removed}`;
			}
			for (const added of conflict.newLines) {
				DOM.append(lines, $('.onyx-change-line.added')).textContent = `+ ${added}`;
			}
		}
	}

	/**
	 * The acceptance moment, the identity's signature motion (`onyxInk.ts`): the accepted hunks' dashed gold
	 * rule closes into ink, holds and fades, and then the view re-renders and they leave. The accept itself
	 * happens on the click, as before; only the re-render waits. The view takes no clicks while the rule
	 * closes, and an inked hunk takes none at all. With reduced motion nothing waits. A second accept while
	 * one is on show starts the moment again for the new hunks; the earlier ones stay inked until the one re-render.
	 */
	private _showAccepted(hunks: Iterable<HTMLElement>): void {
		const shown = [...hunks].filter(hunk => !hunk.classList.contains('inked'));
		// A collapsed file has no hunk on show to close, so there is no moment to wait for.
		if (this._accessibilityService.isMotionReduced() || !this._content || shown.length === 0) {
			return;
		}
		this._settling.value = inkThen(shown, this._content, false, () => {
			this._settling.clear();
			if (this._renderWaiting) {
				this._renderWaiting = false;
				this._render(this._changeSetService.files.get());
			}
		});
	}

	/** The hunks on show and still undecided, in order, for the keyboard path through the view. */
	private _openHunks(): { readonly element: HTMLElement; readonly path: string; readonly id: string }[] {
		return this._renderedHunks.filter(hunk => !hunk.element.classList.contains('inked'));
	}

	/** The hunk the keyboard is on: the focused one, or the one holding focus. */
	private _focusedHunk(): { readonly element: HTMLElement; readonly path: string; readonly id: string } | undefined {
		const active = DOM.getActiveElement();
		return active ? this._openHunks().find(hunk => hunk.element.contains(active)) : undefined;
	}

	/**
	 * Moves the keyboard to the next or previous staged hunk, expanding every file first so each hunk can
	 * be reached, and says where it landed. Returns false when there is no hunk to move to.
	 */
	focusHunk(direction: 1 | -1): boolean {
		const files = this._changeSetService.files.get();
		if (files.some(file => !this._expandedFiles.has(file.proposal.path))) {
			for (const file of files) {
				this._expandedFiles.add(file.proposal.path);
			}
			this._render(files);
		}
		const hunks = this._openHunks();
		if (hunks.length === 0) {
			return false;
		}
		const current = this._focusedHunk();
		const index = current ? hunks.indexOf(current) : -1;
		const next = hunks[index === -1 ? (direction === 1 ? 0 : hunks.length - 1) : (index + direction + hunks.length) % hunks.length];
		next.element.focus();
		return true;
	}

	/** Accepts or rejects the hunk the keyboard is on, then moves to the next one. */
	async decideFocusedHunk(accept: boolean): Promise<void> {
		const hunk = this._focusedHunk();
		if (!hunk) {
			return;
		}
		const hunks = this._openHunks();
		hunks[hunks.indexOf(hunk) + 1]?.element.focus();
		if (accept) {
			this._showAccepted([hunk.element]);
			await this._changeSetService.acceptHunk(hunk.path, hunk.id);
			aria.status(localize('onyx.changes.acceptedHunk', "Accepted the change at {0}.", hunk.path));
		} else {
			this._changeSetService.rejectHunk(hunk.path, hunk.id);
			aria.status(localize('onyx.changes.rejectedHunk', "Rejected the change at {0}. The file was not changed.", hunk.path));
		}
	}

	/** Opens the diff of the file the keyboard is on. */
	openFocusedHunk(): void {
		const path = this._focusedHunk()?.path;
		if (path) {
			this._changeSetService.openDiff(path);
		}
	}

	private _iconButton(parent: HTMLElement, codicon: string, title: string, onClick: () => void): void {
		const button = DOM.append(parent, $(`button.onyx-icon-button.codicon.codicon-${codicon}`)) as HTMLButtonElement;
		button.title = title;
		button.setAttribute('aria-label', title);
		button.addEventListener('click', event => {
			event.stopPropagation();
			onClick();
		});
	}

	private _textButton(parent: HTMLElement, label: string, title: string, primary: boolean, onClick: () => void): void {
		// The one primary here settles proposals, so it is a decision button: the gold fill, nowhere else (IDENTITY.md).
		const button = DOM.append(parent, $(primary ? 'button.onyx-text-button.onyx-decision' : 'button.onyx-text-button')) as HTMLButtonElement;
		button.textContent = label;
		button.title = title;
		button.addEventListener('click', event => {
			event.stopPropagation();
			onClick();
		});
	}
}

registerAction2(class AcceptAllOnyxChangesAction extends Action2 {
	constructor() {
		super({
			id: 'onyx.changes.acceptAll',
			title: localize2('onyx.changes.acceptAllAction', "Onyx: Accept All Proposed Changes"),
			icon: Codicon.checkAll,
			f1: true,
			menu: { id: MenuId.ViewTitle, when: ContextKeyExpr.equals('view', OnyxChangesViewPane.ID), group: 'navigation', order: 1 },
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		await accessor.get(IOnyxChangeSetService).acceptAll();
	}
});

registerAction2(class RejectAllOnyxChangesAction extends Action2 {
	constructor() {
		super({
			id: 'onyx.changes.rejectAll',
			title: localize2('onyx.changes.rejectAllAction', "Onyx: Reject All Proposed Changes"),
			icon: Codicon.clearAll,
			f1: true,
			menu: { id: MenuId.ViewTitle, when: ContextKeyExpr.equals('view', OnyxChangesViewPane.ID), group: 'navigation', order: 2 },
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		accessor.get(IOnyxChangeSetService).rejectAll();
	}
});

/**
 * The confidence line under a hunk (L16). There is one only when the
 * calibration study supported an estimator and found it calibrated
 * (`ONYX_HUNK_CONFIDENCE`); otherwise this returns nothing, whatever the
 * estimate, and nothing is rendered.
 */
export function describeHunkConfidence(decision: IOnyxHunkConfidenceDecision, estimate: number | undefined): string | undefined {
	const percent = hunkConfidencePercent(decision, estimate);
	return percent === undefined ? undefined : localize('onyx.changes.confidence', "Estimated {0}% likely to match what was asked · an estimate, not a check", percent);
}

/** A note of what was checked when a hunk was staged (L6). */
export interface IOnyxCertificateNote {
	readonly text: string;
	readonly readClosely: boolean;
}

/**
 * The line a reviewer reads for a hunk, or for a file when its hunks share
 * it (L6): what the harness checked when the edit was staged, in plain
 * words. It never says the edit is right, because nothing here checked that.
 */
export function describeCertificate(certificate: IOnyxEditCertificate): IOnyxCertificateNote {
	switch (summarizeCertificate(certificate)) {
		case 'anchored-seen': return { text: localize('onyx.changes.certificate.seen', "Placed by exact match. The model was shown these lines this turn."), readClosely: false };
		case 'anchored-not-seen': return { text: localize('onyx.changes.certificate.notSeen', "Placed by exact match. The model was not shown these lines this turn, so read them closely."), readClosely: true };
		case 'anchored-unknown': return { text: localize('onyx.changes.certificate.unknown', "Placed by exact match. What the model was shown is not on record."), readClosely: false };
		case 'new-file': return { text: localize('onyx.changes.certificate.newFile', "New file. Nothing existing was replaced."), readClosely: false };
		case 'inline': return { text: localize('onyx.changes.certificate.inline', "From the lines you selected."), readClosely: false };
		case 'whole-file': return { text: localize('onyx.changes.certificate.wholeFile', "Whole-file proposal. There was no quoted text to place."), readClosely: false };
	}
}

/**
 * Where each note is said. When every hunk of a file has a note, the one most
 * of them share (the first such, on a tie) is said once for the file, and a
 * hunk carries its own note only where it differs. When a hunk has no note,
 * a file note would seem to cover it, so each hunk keeps its own.
 */
export function placeCertificateNotes(notes: readonly (IOnyxCertificateNote | undefined)[]): { readonly file: IOnyxCertificateNote | undefined; readonly hunks: readonly (IOnyxCertificateNote | undefined)[] } {
	const every = notes.filter((note): note is IOnyxCertificateNote => note !== undefined);
	if (every.length === 0 || every.length < notes.length) {
		return { file: undefined, hunks: notes };
	}
	const counts = new Map<string, number>();
	for (const note of every) {
		counts.set(note.text, (counts.get(note.text) ?? 0) + 1);
	}
	const file = every.reduce((best, note) => (counts.get(note.text) ?? 0) > (counts.get(best.text) ?? 0) ? note : best);
	return { file, hunks: every.map(note => note.text === file.text ? undefined : note) };
}

/**
 * Gives one view of a container the room (Go to What Is Waiting for You): it is expanded and every other
 * view collapses to its header, so what waits in it is on show without scrolling. Returns the views that
 * were collapsed.
 */
export function giveViewTheRoom(views: readonly Pick<IView, 'id' | 'setExpanded'>[], viewId: string): string[] {
	const collapsed: string[] = [];
	for (const view of views) {
		if (view.id === viewId) {
			view.setExpanded(true);
		} else if (view.setExpanded(false)) {
			collapsed.push(view.id);
		}
	}
	return collapsed;
}

/** The keyboard path through the Changes view: move between hunks, and accept or reject the one the keyboard is on. */
const changesFocused = ContextKeyExpr.equals('focusedView', OnyxChangesViewPane.ID);

function changesView(accessor: ServicesAccessor): OnyxChangesViewPane | undefined {
	return accessor.get(IViewsService).getActiveViewWithId<OnyxChangesViewPane>(OnyxChangesViewPane.ID) ?? undefined;
}

registerAction2(class NextOnyxHunkAction extends Action2 {
	constructor() {
		super({
			id: 'onyx.changes.nextHunk',
			title: localize2('onyx.changes.nextHunkAction', "Onyx: Go to Next Proposed Change"),
			f1: false,
			keybinding: { weight: KeybindingWeight.WorkbenchContrib, when: changesFocused, primary: KeyCode.DownArrow },
		});
	}
	run(accessor: ServicesAccessor): void {
		changesView(accessor)?.focusHunk(1);
	}
});

registerAction2(class PreviousOnyxHunkAction extends Action2 {
	constructor() {
		super({
			id: 'onyx.changes.previousHunk',
			title: localize2('onyx.changes.previousHunkAction', "Onyx: Go to Previous Proposed Change"),
			f1: false,
			keybinding: { weight: KeybindingWeight.WorkbenchContrib, when: changesFocused, primary: KeyCode.UpArrow },
		});
	}
	run(accessor: ServicesAccessor): void {
		changesView(accessor)?.focusHunk(-1);
	}
});

registerAction2(class AcceptFocusedOnyxHunkAction extends Action2 {
	constructor() {
		super({
			id: 'onyx.changes.acceptFocused',
			title: localize2('onyx.changes.acceptFocusedAction', "Onyx: Accept the Focused Change"),
			f1: false,
			keybinding: { weight: KeybindingWeight.WorkbenchContrib, when: changesFocused, primary: KeyMod.CtrlCmd | KeyCode.Enter },
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		await changesView(accessor)?.decideFocusedHunk(true);
	}
});

registerAction2(class RejectFocusedOnyxHunkAction extends Action2 {
	constructor() {
		super({
			id: 'onyx.changes.rejectFocused',
			title: localize2('onyx.changes.rejectFocusedAction', "Onyx: Reject the Focused Change"),
			f1: false,
			keybinding: { weight: KeybindingWeight.WorkbenchContrib, when: changesFocused, primary: KeyMod.CtrlCmd | KeyCode.Backspace },
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		await changesView(accessor)?.decideFocusedHunk(false);
	}
});

registerAction2(class OpenFocusedOnyxHunkAction extends Action2 {
	constructor() {
		super({
			id: 'onyx.changes.openFocused',
			title: localize2('onyx.changes.openFocusedAction', "Onyx: Open the Focused Change"),
			f1: false,
		});
	}
	run(accessor: ServicesAccessor): void {
		changesView(accessor)?.openFocusedHunk();
	}
});
