/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { CancellationTokenSource } from '../../../../../base/common/cancellation.js';
import { HierarchicalKind } from '../../../../../base/common/hierarchicalKind.js';
import { Schemas } from '../../../../../base/common/network.js';
import { dispose, IReference } from '../../../../../base/common/lifecycle.js';
import { URI } from '../../../../../base/common/uri.js';
import { generateUuid } from '../../../../../base/common/uuid.js';
import { Progress } from '../../../../../platform/progress/common/progress.js';
import { ICodeEditor, isCodeEditor } from '../../../../../editor/browser/editorBrowser.js';
import { Position } from '../../../../../editor/common/core/position.js';
import { Range } from '../../../../../editor/common/core/range.js';
import { Selection } from '../../../../../editor/common/core/selection.js';
import { EndOfLinePreference, ITextModel } from '../../../../../editor/common/model.js';
import { CodeActionProvider, CodeActionTriggerType, IWorkspaceFileEdit, IWorkspaceTextEdit, WorkspaceEdit } from '../../../../../editor/common/languages.js';
import { ILanguageFeaturesService } from '../../../../../editor/common/services/languageFeatures.js';
import { IResolvedTextEditorModel, ITextModelService } from '../../../../../editor/common/services/resolverService.js';
import { getCodeActions } from '../../../../../editor/contrib/codeAction/browser/codeAction.js';
import { CodeActionKind } from '../../../../../editor/contrib/codeAction/common/types.js';
import { rename } from '../../../../../editor/contrib/rename/browser/rename.js';
import { localize, localize2 } from '../../../../../nls.js';
import { Action2, registerAction2 } from '../../../../../platform/actions/common/actions.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IInstantiationService, ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { INotificationService, Severity } from '../../../../../platform/notification/common/notification.js';
import { IQuickInputService } from '../../../../../platform/quickinput/common/quickInput.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { applyTextEdits, buildNameSuggestionPrompt, IOnyxTextEdit, parseNameSuggestions, planWorkspaceEdits, renamePlaceholder } from '../../common/onyxRefactor.js';
import { qualifyWorkspacePath } from '../../common/onyxWorkspacePaths.js';
import { runOneShot } from '../agent/onyxOneShot.js';
import { IOnyxChangeSetService } from '../changes/onyxChangeSetService.js';
import { IOnyxControlPlaneService } from '../controlPlane/onyxControlPlaneService.js';
import { IOnyxModelService } from '../model/onyxLanguageModelProvider.js';

const SNIPPET_LINES = 24;
const NAME_SUGGESTION_CAP = 3;
/** Placeholders TS extraction inserts; renamed in the staged text before review. */
const EXTRACTION_PLACEHOLDERS = ['newFunction', 'newMethod', 'newLocal'];

/** One file's share of a language service's edit: where it goes in the change set, its text model, and the edits to it. */
export interface IOnyxRefactorFileEdits {
	readonly path: string;
	readonly model: ITextModel;
	readonly edits: readonly IOnyxTextEdit[];
}

/** What staging a refactoring came to. */
export type OnyxRefactorStaging =
	| { readonly kind: 'aborted'; readonly error: string }
	| { readonly kind: 'done'; readonly staged: readonly string[]; readonly notStaged: readonly { readonly path: string; readonly reason: string }[] };

/**
 * Stages a refactoring's edits, one whole-file proposal a file. Nothing is
 * staged when the edits of any file cannot be applied to it. A file counts
 * as staged only when the change set kept a proposal for it; every other
 * one is listed with the change set's reason.
 *
 * The change set compares a proposal with the file's lines joined by `\n`,
 * so the proposal is built in that form too, whatever the file's own line
 * endings: otherwise every line of a CRLF file would differ.
 */
export async function stageRefactorEdits(files: readonly IOnyxRefactorFileEdits[], renameExtractionTo: string | undefined, changeSet: Pick<IOnyxChangeSetService, 'stageProposal'>): Promise<OnyxRefactorStaging> {
	const proposals: { readonly path: string; readonly proposed: string }[] = [];
	for (const file of files) {
		const content = file.model.getValue(EndOfLinePreference.LF);
		const applied = applyTextEdits(content, file.edits.map(edit => ({ ...edit, text: edit.text.replace(/\r\n/g, '\n') })));
		if (applied.kind === 'error') {
			return { kind: 'aborted', error: applied.error };
		}
		let proposed = applied.content;
		if (renameExtractionTo) {
			for (const placeholder of EXTRACTION_PLACEHOLDERS) {
				proposed = renamePlaceholder(proposed, placeholder, renameExtractionTo);
			}
		}
		proposals.push({ path: file.path, proposed });
	}
	const staged: string[] = [];
	const notStaged: { path: string; reason: string }[] = [];
	for (const { path, proposed } of proposals) {
		const outcome = await changeSet.stageProposal(path, proposed);
		if (outcome.ok && outcome.retained) {
			staged.push(path);
		} else {
			notStaged.push({ path, reason: outcome.ok ? outcome.summary : outcome.error });
		}
	}
	return { kind: 'done', staged, notStaged };
}

/**
 * The multi-file refactor engine. The language services do every mechanical
 * edit — rename sites, extraction — because they are correct across files;
 * the local model only proposes names. Every resulting edit is STAGED into
 * Onyx Changes for per-file, per-hunk review. What is accepted is verified
 * the way every acceptance is (C2): the diagnostics of each accepted file,
 * compared problem by problem with those from just before, on the timeline.
 */
export class OnyxRefactorEngine {

	constructor(
		@ILanguageFeaturesService private readonly _languageFeaturesService: ILanguageFeaturesService,
		@ITextModelService private readonly _textModelService: ITextModelService,
		@IOnyxModelService private readonly _modelService: IOnyxModelService,
		@IOnyxChangeSetService private readonly _changeSetService: IOnyxChangeSetService,
		@IOnyxControlPlaneService private readonly _controlPlaneService: IOnyxControlPlaneService,
		@IWorkspaceContextService private readonly _workspaceService: IWorkspaceContextService,
		@IEditorService private readonly _editorService: IEditorService,
		@IQuickInputService private readonly _quickInputService: IQuickInputService,
		@INotificationService private readonly _notificationService: INotificationService,
		@IFileService private readonly _fileService: IFileService,
	) { }

	async renameSymbol(): Promise<void> {
		const context = this._activeEditorContext();
		if (!context) {
			return;
		}
		const { model, position } = context;
		const word = model.getWordAtPosition(position);
		if (!word) {
			this._notificationService.notify({ severity: Severity.Info, message: localize('onyx.refactor.noSymbol', "Put the cursor on the symbol to rename.") });
			return;
		}
		if (this._languageFeaturesService.renameProvider.all(model).length === 0) {
			this._notificationService.notify({ severity: Severity.Info, message: localize('onyx.refactor.noRename', "No rename support for this language — the language service does the mechanical work here.") });
			return;
		}

		const newName = await this._pickName('rename', word.word, model, position.lineNumber);
		if (!newName) {
			return;
		}

		const cancellation = new CancellationTokenSource();
		try {
			const edit = await rename(this._languageFeaturesService.renameProvider, model, position, newName);
			if (edit.rejectReason) {
				this._notificationService.notify({ severity: Severity.Warning, message: localize('onyx.refactor.renameRejected', "The language service rejected the rename: {0}", edit.rejectReason) });
				return;
			}
			await this._stageWorkspaceEdit(edit, localize('onyx.refactor.renameTitle', "Rename {0} → {1}", word.word, newName), undefined);
		} finally {
			cancellation.dispose();
		}
	}

	async extractFunction(): Promise<void> {
		const context = this._activeEditorContext();
		if (!context || !context.selection || context.selection.isEmpty()) {
			this._notificationService.notify({ severity: Severity.Info, message: localize('onyx.refactor.noSelection', "Select the code to extract first.") });
			return;
		}
		await this._applyCodeActionRefactor(context.model, context.selection, CodeActionKind.RefactorExtract.value, 'extract', localize('onyx.refactor.extractTitle', "Extract function"));
	}

	async moveSymbol(): Promise<void> {
		const context = this._activeEditorContext();
		if (!context) {
			return;
		}
		const selection = context.selection && !context.selection.isEmpty()
			? context.selection
			: this._wordSelection(context.model, context.position);
		if (!selection) {
			this._notificationService.notify({ severity: Severity.Info, message: localize('onyx.refactor.noSymbol', "Put the cursor on the symbol to rename.") });
			return;
		}
		await this._applyCodeActionRefactor(context.model, selection, CodeActionKind.RefactorMove.value, undefined, localize('onyx.refactor.moveTitle', "Move symbol"));
	}

	private async _applyCodeActionRefactor(model: ITextModel, selection: Selection, kind: string, nameWith: 'extract' | undefined, title: string): Promise<void> {
		const cancellation = new CancellationTokenSource();
		try {
			const actions = await getCodeActions(
				this._languageFeaturesService.codeActionProvider,
				model,
				selection,
				{ type: CodeActionTriggerType.Invoke, triggerAction: undefined!, filter: { include: new HierarchicalKind(kind) } },
				Progress.None as Progress<CodeActionProvider>,
				cancellation.token,
			);
			try {
				const usable = actions.validActions.filter(item => !item.action.disabled);
				if (usable.length === 0) {
					this._notificationService.notify({ severity: Severity.Info, message: localize('onyx.refactor.noActions', "The language service offers no \"{0}\" refactoring here.", kind) });
					return;
				}
				const picked = usable.length === 1 ? usable[0] : await this._quickInputService.pick(usable.map(item => ({ label: item.action.title, item })), { placeHolder: localize('onyx.refactor.pickAction', "Which refactoring?") }).then(chosen => chosen?.item);
				if (!picked) {
					return;
				}
				await picked.resolve(cancellation.token);
				const edit = picked.action.edit;
				if (!edit || edit.edits.length === 0) {
					this._notificationService.notify({ severity: Severity.Warning, message: localize('onyx.refactor.noEdit', "The language service returned no edit for \"{0}\".", picked.action.title) });
					return;
				}
				let chosenName: string | undefined;
				if (nameWith === 'extract') {
					chosenName = await this._pickName('extract', 'newFunction', model, selection.startLineNumber);
					if (!chosenName) {
						return;
					}
				}
				await this._stageWorkspaceEdit(edit, title, chosenName);
			} finally {
				actions.dispose();
			}
		} finally {
			cancellation.dispose();
		}
	}

	/** Names come from the model (or the user); edits never do. */
	private async _pickName(kind: 'rename' | 'extract', currentName: string, model: ITextModel, aroundLine: number): Promise<string | undefined> {
		const startLine = Math.max(1, aroundLine - SNIPPET_LINES / 2);
		const snippet = model.getValueInRange(new Range(startLine, 1, Math.min(model.getLineCount(), startLine + SNIPPET_LINES), 1));

		const cancellation = new CancellationTokenSource();
		const handle = this._controlPlaneService.beginRun({
			sessionResource: URI.from({ scheme: 'onyx-refactor', path: `/${generateUuid()}` }),
			requestId: generateUuid(),
			title: kind === 'rename'
				? localize('onyx.refactor.nameRun', "Name suggestions for {0}", currentName)
				: localize('onyx.refactor.extractRun', "Name for extracted function"),
			task: 'quick-edit',
			modelKey: 'auto',
			token: cancellation.token,
		});
		let suggestions: { name: string; reason: string }[] = [];
		try {
			const reply = await runOneShot(
				this._modelService,
				'You suggest identifier names. Follow the reply format exactly.',
				buildNameSuggestionPrompt(kind, currentName, model.getLanguageId(), snippet),
				cancellation.token,
				{ run: handle, controlPlane: this._controlPlaneService },
			);
			suggestions = parseNameSuggestions(reply, currentName, NAME_SUGGESTION_CAP);
			handle.complete('completed');
		} catch {
			handle.complete('failed');
			// No model (or it failed): naming falls back to the user, honestly.
		} finally {
			cancellation.dispose();
		}

		const custom = { label: localize('onyx.refactor.customName', "Type a name…"), description: '' };
		const picked = await this._quickInputService.pick([
			...suggestions.map(suggestion => ({ label: suggestion.name, description: suggestion.reason })),
			custom,
		], { placeHolder: suggestions.length ? localize('onyx.refactor.pickName', "Pick a name (suggested by the local model)") : localize('onyx.refactor.pickNameNoModel', "No model suggestions available — type a name") });
		if (!picked) {
			return undefined;
		}
		if (picked === custom || picked.label === custom.label) {
			const typed = await this._quickInputService.input({ prompt: localize('onyx.refactor.typeName', "New name"), value: currentName });
			return typed?.trim() || undefined;
		}
		return picked.label;
	}

	/** Converts a language-service WorkspaceEdit into staged, reviewable proposals. */
	private async _stageWorkspaceEdit(edit: WorkspaceEdit, title: string, renameExtractionTo: string | undefined): Promise<void> {
		const folders = this._workspaceService.getWorkspace().folders.map(f => ({ name: f.name, index: f.index }));
		const plan = planWorkspaceEdits(edit.edits);
		const warned = new Set<string>();
		for (const { kind } of plan.unsupported) {
			if (warned.has(kind)) {
				continue;
			}
			warned.add(kind);
			const message = kind === 'rename'
				? localize('onyx.refactor.unsupportedRename', "This refactoring renames a file, and the rename is not applied. Its text edits and new files are staged in Onyx Changes, and may refer to the new name — review them before accepting.")
				: kind === 'delete'
					? localize('onyx.refactor.unsupportedDelete', "This refactoring deletes a file, and the deletion is not applied. Its text edits and new files are staged in Onyx Changes for review.")
					: localize('onyx.refactor.unsupportedEdit', "This refactoring includes a file create/rename/delete, which the review surface does not stage yet — run it via the editor's own refactor command instead.");
			this._notificationService.notify({ severity: Severity.Warning, message });
		}
		const byResource = new Map<string, { uri: URI; edits: IOnyxTextEdit[] }>();
		for (const entry of plan.text) {
			const textEdit = entry as IWorkspaceTextEdit;
			const key = textEdit.resource.toString();
			const group = byResource.get(key) ?? { uri: textEdit.resource, edits: [] };
			group.edits.push({
				startLineNumber: textEdit.textEdit.range.startLineNumber,
				startColumn: textEdit.textEdit.range.startColumn,
				endLineNumber: textEdit.textEdit.range.endLineNumber,
				endColumn: textEdit.textEdit.range.endColumn,
				text: textEdit.textEdit.text,
			});
			byResource.set(key, group);
		}

		// A new file is staged as one proposal holding its whole content: what the edit creates it with, and
		// the text edits the same refactoring makes to it. A file that is already there is not replaced
		// unless the edit says to overwrite it; the edits to it are then staged like any other file's.
		const creates: { path: string; content: string }[] = [];
		for (const entry of plan.creates) {
			const fileEdit = entry as IWorkspaceFileEdit;
			const uri = fileEdit.newResource;
			const folder = uri ? this._workspaceService.getWorkspaceFolder(uri) : undefined;
			if (!uri || !folder || uri.scheme !== Schemas.file) {
				continue;
			}
			if (!fileEdit.options?.overwrite && await this._fileService.exists(uri)) {
				continue;
			}
			const key = uri.toString();
			const initial = fileEdit.options?.contents ? (await fileEdit.options.contents).toString() : '';
			const applied = applyTextEdits(initial, byResource.get(key)?.edits ?? []);
			byResource.delete(key);
			if (applied.kind === 'error') {
				this._notificationService.notify({ severity: Severity.Error, message: localize('onyx.refactor.badEdit', "Refactoring aborted: {0}. No file was changed.", applied.error) });
				return;
			}
			creates.push({ path: qualifyWorkspacePath(folders, folder.index, uri.path.slice(folder.uri.path.length + 1)), content: applied.content });
		}

		const files: IOnyxRefactorFileEdits[] = [];
		const references: IReference<IResolvedTextEditorModel>[] = [];
		let staging: OnyxRefactorStaging = { kind: 'done', staged: [], notStaged: [] };
		try {
			for (const group of byResource.values()) {
				const folder = this._workspaceService.getWorkspaceFolder(group.uri);
				if (!folder || group.uri.scheme !== Schemas.file) {
					continue;
				}
				const reference = await this._textModelService.createModelReference(group.uri);
				references.push(reference);
				const relative = group.uri.path.slice(folder.uri.path.length + 1);
				files.push({ path: qualifyWorkspacePath(folders, folder.index, relative), model: reference.object.textEditorModel, edits: group.edits });
			}
			if (files.length > 0) {
				staging = await stageRefactorEdits(files, renameExtractionTo, this._changeSetService);
			}
		} finally {
			dispose(references);
		}
		if (staging.kind === 'aborted') {
			this._notificationService.notify({ severity: Severity.Error, message: localize('onyx.refactor.badEdit', "Refactoring aborted: {0}. No file was changed.", staging.error) });
			return;
		}
		const stagedPaths = [...staging.staged];
		const notStaged = [...staging.notStaged];
		for (const { path, content } of creates) {
			const outcome = await this._changeSetService.stageProposal(path, content);
			if (outcome.ok && outcome.retained) {
				stagedPaths.push(path);
			} else {
				notStaged.push({ path, reason: outcome.ok ? outcome.summary : outcome.error });
			}
		}
		for (const { path, reason } of notStaged) {
			this._notificationService.notify({ severity: Severity.Warning, message: localize('onyx.refactor.notStaged', "{0}: {1} was not staged. {2}", title, path, reason) });
		}
		if (stagedPaths.length === 0) {
			if (notStaged.length === 0 && plan.unsupported.length === 0) {
				this._notificationService.notify({ severity: Severity.Info, message: localize('onyx.refactor.nothingStaged', "The refactoring produced no stageable change.") });
			}
			return;
		}

		this._notificationService.notify({
			severity: Severity.Info,
			message: stagedPaths.length === 1
				? localize('onyx.refactor.staged.one', "{0}: 1 file staged in Onyx Changes — review and accept there.", title)
				: localize('onyx.refactor.staged', "{0}: {1} files staged in Onyx Changes — review and accept there.", title, stagedPaths.length),
		});
	}

	private _activeEditorContext(): { editor: ICodeEditor; model: ITextModel; position: Position; selection: Selection | undefined } | undefined {
		const control = this._editorService.activeTextEditorControl;
		const editor = control && isCodeEditor(control) ? control : undefined;
		const model = editor?.getModel() ?? null;
		const position = editor?.getPosition() ?? undefined;
		if (!editor || !model || !position) {
			this._notificationService.notify({ severity: Severity.Info, message: localize('onyx.refactor.noEditor', "Open a file and put the cursor on the code to refactor.") });
			return undefined;
		}
		return { editor, model, position, selection: editor.getSelection() ?? undefined };
	}

	private _wordSelection(model: ITextModel, position: Position): Selection | undefined {
		const word = model.getWordAtPosition(position);
		return word ? new Selection(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn) : undefined;
	}
}

registerAction2(class OnyxRenameAction extends Action2 {
	constructor() {
		super({ id: 'onyx.refactor.rename', title: localize2('onyx.refactor.rename', "Onyx: Rename Symbol"), f1: true });
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		await accessor.get(IInstantiationService).createInstance(OnyxRefactorEngine).renameSymbol();
	}
});

registerAction2(class OnyxExtractAction extends Action2 {
	constructor() {
		super({ id: 'onyx.refactor.extract', title: localize2('onyx.refactor.extract', "Onyx: Extract Function"), f1: true });
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		await accessor.get(IInstantiationService).createInstance(OnyxRefactorEngine).extractFunction();
	}
});

registerAction2(class OnyxMoveAction extends Action2 {
	constructor() {
		super({ id: 'onyx.refactor.move', title: localize2('onyx.refactor.move', "Onyx: Move Symbol"), f1: true });
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		await accessor.get(IInstantiationService).createInstance(OnyxRefactorEngine).moveSymbol();
	}
});
