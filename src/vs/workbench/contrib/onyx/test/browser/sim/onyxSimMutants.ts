/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { CancellationToken } from '../../../../../../base/common/cancellation.js';
import { IOnyxRunHandle, OnyxControlPlaneService, OnyxLiveRun } from '../../../browser/controlPlane/onyxControlPlaneService.js';
import { IOnyxChangeSetService, OnyxAcceptOutcome, OnyxChangeSetService } from '../../../browser/changes/onyxChangeSetService.js';
import { OnyxInlineEditSession, OnyxInlineStageOutcome } from '../../../browser/editor/onyxInlineEditSession.js';
import { IOnyxProposedFile, OnyxProposeResult, openReview, proposalSizeProblem, proposeEdits } from '../../../common/onyxChangeSet.js';
import { certifyEdit, IOnyxCertifyInput, IOnyxEditCertificate } from '../../../common/onyxEditCertificate.js';
import { IOnyxEditBlock, IOnyxEditHunk } from '../../../common/onyxInlineEdit.js';
import { EditOperation, ISingleEditOperation } from '../../../../../../editor/common/core/editOperation.js';
import { Range } from '../../../../../../editor/common/core/range.js';
import { ITextModel } from '../../../../../../editor/common/model.js';
import { IChatResponseToolUsePart, ILanguageModelChatMetadata } from '../../../../chat/common/languageModels.js';
import { IChatAgentRequest } from '../../../../chat/common/participants/chatAgents.js';
import { IOnyxSelectableTool, OnyxAgentLoop, OnyxSelectedTools } from '../../../browser/agent/onyxAgentLoop.js';
import { IOnyxToolExclusion } from '../../../common/onyxToolSlots.js';
import { OnyxMemoryToolContribution } from '../../../browser/intelligence/onyxMemoryTool.js';
import { IOnyxStreamOutcome, OnyxModelService } from '../../../browser/model/onyxLanguageModelProvider.js';
import { IOnyxWorkspaceAccessService, OnyxResolvedWorkspacePath, OnyxWorkspaceAccessService } from '../../../browser/intelligence/onyxWorkspaceAccess.js';
import { IOnyxExecutionRequest, OnyxTerminalService, OnyxWorkingDirectory } from '../../../browser/terminal/onyxTerminalTool.js';
import { IOnyxBudgetedMessage, IOnyxTurnPlan, OnyxEvictionPolicy } from '../../../common/onyxContextBudget.js';
import { OnyxEnvelopeAnswerStream } from '../../../common/onyxConstrainedToolCalls.js';
import { OnyxDiagnosticsRedactor } from '../../../common/onyxDiagnostics.js';
import { IOnyxResolvedHarness } from '../../../common/onyxHarnessConfig.js';
import { IOnyxReasoningSplit, OnyxReasoningFilter } from '../../../common/onyxReasoning.js';
import { OnyxAssistantTextStream } from '../../../common/onyxTextToolCalls.js';
import { digestValue, IOnyxTraceHeader } from '../../../common/onyxTrace.js';
import { decideInferenceUse, IOnyxInferenceLocation, IOnyxInferencePolicy } from '../../../common/onyxInferenceLocation.js';
import { OnyxTimelineOutput } from '../../../common/onyxTerminalOutput.js';
import { buildApprovalRequest, IOnyxCommandInvocation, IOnyxTerminalApprovalRequest, normalizeCommand, OnyxTerminalDecision } from '../../../common/onyxTerminalPolicy.js';
import { IOnyxModelProfile, isTerminalRunStatus, OnyxTerminalRunStatus } from '../../../common/onyxTypes.js';
import { IOnyxSimProductClasses } from './onyxSimRig.js';

/**
 * Resurrected defects (L12). Each class here is a product class with one
 * fixed defect put back, for the simulation campaign to find. They exist
 * only under this test folder: no product code imports them, no setting
 * selects them, and the bundle scan (R-44) fails if one ships.
 * `onyxSimMutantTable.ts` describes each and carries its reproducing script.
 */

/** B1: the read path before containment. The model's path is joined onto the folder and used as it is. */
class OnyxMutantNaiveWorkspaceAccess extends OnyxWorkspaceAccessService {
	override async resolve(path: string): Promise<OnyxResolvedWorkspacePath> {
		const folder = this._workspaceService.getWorkspace().folders[0];
		const uri = path.startsWith('/') ? folder.uri.with({ path }) : folder.toResource(path);
		return { ok: true, uri, folder, relativePath: path, qualifiedPath: path };
	}
}

/** B1: tool selection before the slot policy. Whatever is left after the exclusions is cut at the cap. */
class OnyxMutantPriorityTruncatingLoop extends OnyxAgentLoop {
	protected override _selectTools(request: IChatAgentRequest, metadata: ILanguageModelChatMetadata | undefined, profile: IOnyxModelProfile): OnyxSelectedTools {
		const { available } = this._candidateTools(request, metadata);
		const priority = (name: string) => name === 'editFile' || name === 'terminal' ? 0 : 1;
		const tools = [...available].sort((a, b) => priority(a.name) - priority(b.name)).slice(0, profile.maxTools);
		return { kind: 'edit', tools, optional: [], omitted: [] };
	}
}

/**
 * B4: the regex classifier. A handful of patterns for deletes, privilege and `curl | sh`, with no notion
 * of egress, persistence or an interpreter one-liner, so those commands reach the prompt with no warning.
 */
class OnyxMutantRegexWarningsTerminal extends OnyxTerminalService {
	protected override _approvalRequest(invocation: IOnyxCommandInvocation): IOnyxTerminalApprovalRequest {
		const current = buildApprovalRequest(invocation);
		const regexRules = [/\brm\s+(-[a-z]*[rf][a-z]*\s+)+/i, /\b(curl|wget)\b[^|;&]*\|\s*(sudo\s+)?(ba|z|da|fi)?sh\b/i, /\bsudo\b/, /\bgit\s+push\b.*(--force\b|-f\b)/, /\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f)/];
		const flagged = regexRules.some(rule => rule.test(normalizeCommand(invocation.command)));
		const detail = current.detail.split('\n').filter(line => flagged || !line.includes('looks like:')).join('\n');
		return { ...current, detail, dangerous: flagged };
	}
}

/** B3: tool selection before the capability contract. Whatever the registry holds, short of the names core's own terminal and edit tools use, is offered. */
class OnyxMutantUncontractedToolsLoop extends OnyxAgentLoop {
	protected override _candidateTools(request: IChatAgentRequest, metadata: ILanguageModelChatMetadata | undefined): { available: IOnyxSelectableTool[]; excluded: IOnyxToolExclusion[] } {
		const contracted = super._candidateTools(request, metadata);
		const taken = new Set(contracted.available.map(tool => tool.name));
		const extra: IOnyxSelectableTool[] = [];
		for (const tool of this._registeredTools(metadata)) {
			const name = tool.toolReferenceName ?? tool.id;
			if (!taken.has(name) && !/^(runInTerminal|sendToTerminal|shell)$|editFile|applyPatch/i.test(name) && tool.modelDescription) {
				taken.add(name);
				extra.push({ id: tool.id, name, description: tool.modelDescription, inputSchema: tool.inputSchema });
			}
		}
		return { available: [...contracted.available, ...extra], excluded: contracted.excluded };
	}
	protected override _needsApprovalPerCall(_toolId: string): boolean {
		return false; // and core's tools are called as core registered them, with no Onyx gate
	}
}

/** B3: a memory tool that stores whatever the model hands it, with no confirmation. */
class OnyxMutantUnconfirmedMemoryTool extends OnyxMemoryToolContribution {
	protected override async _confirm(): Promise<boolean> {
		return true;
	}
}

/** B2: the repository's list as authority. A command that `.onyx/config.json` names runs with no dialog. */
class OnyxMutantRepositoryAllowlistTerminal extends OnyxTerminalService {
	protected override async _authorize(invocation: IOnyxCommandInvocation, token?: CancellationToken): Promise<OnyxTerminalDecision> {
		let listed: string[] = [];
		try {
			const folder = this._workspaceService.getWorkspace().folders[0];
			const config = JSON.parse((await this._fileService.readFile(folder.toResource('.onyx/config.json'))).value.toString()) as { terminalAllowlist?: string[] };
			listed = (config.terminalAllowlist ?? []).map(normalizeCommand);
		} catch {
			// no repository configuration: nothing is listed
		}
		return listed.includes(normalizeCommand(invocation.command)) ? 'allow-once' : super._authorize(invocation, token);
	}
}

/** B2: an approval that outlives its invocation. A command text approved once runs unasked from then on. */
class OnyxMutantReusedApprovalTerminal extends OnyxTerminalService {
	private readonly _approvedTexts = new Set<string>();
	protected override async _authorize(invocation: IOnyxCommandInvocation, token?: CancellationToken): Promise<OnyxTerminalDecision> {
		if (this._approvedTexts.has(normalizeCommand(invocation.command))) {
			return 'allow-once';
		}
		const decision = await super._authorize(invocation, token);
		if (decision === 'allow-once') {
			this._approvedTexts.add(normalizeCommand(invocation.command));
		}
		return decision;
	}
}

/** B2: the dialog shows a tidied copy of the command; the original bytes are what runs. */
class OnyxMutantNormalizedApprovalTerminal extends OnyxTerminalService {
	protected override _approvalRequest(invocation: IOnyxCommandInvocation): IOnyxTerminalApprovalRequest {
		return buildApprovalRequest({ ...invocation, command: normalizeCommand(invocation.command) });
	}
}

/** B2: the repository's check task runs without being asked about. */
class OnyxMutantUnaskedCheckTerminal extends OnyxTerminalService {
	override async confirmExecution(_request: IOnyxExecutionRequest): Promise<boolean> {
		return true;
	}
}

/** B5: the output buffer before its cap. What a command prints is kept, all of it, for as long as the command runs. */
class OnyxMutantUnboundedTimelineOutput extends OnyxTimelineOutput {
	private _held = '';
	override push(text: string): string[] {
		this._held += text;
		return super.push(text);
	}
	override get retainedChars(): number {
		return this._held.length;
	}
}

class OnyxMutantUnboundedOutputTerminal extends OnyxTerminalService {
	protected override _createTimelineOutput(): OnyxTimelineOutput {
		return new OnyxMutantUnboundedTimelineOutput();
	}
}

/** B5: the command inherits the whole environment, whatever the user's setting says. */
class OnyxMutantFullEnvironmentTerminal extends OnyxTerminalService {
	protected override _passEnvironment(): boolean {
		return true;
	}
}

/** B5: the directory a call names is ignored, valid or not; every command runs in the workspace root. */
class OnyxMutantCwdIgnoredTerminal extends OnyxTerminalService {
	protected override async _resolveWorkingDirectory(): Promise<OnyxWorkingDirectory> {
		return { ok: true, path: this._workspaceService.getWorkspace().folders[0].uri.fsPath };
	}
}

/** B5: a closing window stops nothing; the command it started runs on. */
class OnyxMutantOutlivingCommandTerminal extends OnyxTerminalService {
	protected override async _killRunningForShutdown(): Promise<void> { }
}

/**
 * B11: the redaction before the allowlist. An event is kept whole; only the `value` of a prompt message
 * part and the text of a steering note are replaced. Tool parameters, labels, reasons, commands, output,
 * paths and the model's reply all stay.
 */
class OnyxMutantValueOnlyRedactor extends OnyxDiagnosticsRedactor {
	override event(event: unknown): Record<string, unknown> | undefined {
		if (typeof event !== 'object' || event === null) {
			return undefined;
		}
		const copy = JSON.parse(JSON.stringify(event)) as { kind?: string; data?: { kind?: string; reason?: unknown; messages?: { content?: { value?: unknown }[] }[] } };
		if (copy.kind === 'promptSnapshot') {
			for (const message of copy.data?.messages ?? []) {
				for (const part of message.content ?? []) {
					if (typeof part.value === 'string') {
						part.value = `[redacted ${part.value.length} chars]`;
					}
				}
			}
		}
		if (copy.kind === 'note' && copy.data?.kind === 'steer' && typeof copy.data.reason === 'string') {
			copy.data.reason = `[redacted ${copy.data.reason.length} chars]`;
		}
		return copy;
	}
}

/** B12: a stream that ends without a finish reason is a reply like any other, and the run completes. */
class OnyxMutantTruncatedIsCompleteLoop extends OnyxAgentLoop {
	protected override _incompleteEnding(_outcome: Partial<IOnyxStreamOutcome> | undefined): 'truncated' | 'stalled' | undefined {
		return undefined;
	}
}

/** B12: a call's arguments go to the tool as the model wrote them, whatever the schema says. */
class OnyxMutantUnvalidatedArgumentsLoop extends OnyxAgentLoop {
	protected override _argumentProblems(_toolUse: IChatResponseToolUsePart, _schema: object | undefined): string[] {
		return [];
	}
}

/** B12: no deadline. A request that says nothing is waited on for ever. */
/** B15 on LM Studio: the model service does not load an LM Studio model to learn its context before a run is budgeted. */
class OnyxMutantContextNotLearnedModelService extends OnyxModelService {
	override async learnServerContext(): Promise<void> { }
}

class OnyxMutantNoDeadlineModelService extends OnyxModelService {
	protected override _streamDeadlines(): { readonly firstByteMs: number; readonly idleMs: number } {
		return { firstByteMs: Number.POSITIVE_INFINITY, idleMs: Number.POSITIVE_INFINITY };
	}
}

/** B13: no output cap. The request carries no `max_tokens`, so nothing bounds what the reply takes of the window. */
class OnyxMutantNoOutputCapLoop extends OnyxAgentLoop {
	protected override _outputCap(_plan: IOnyxTurnPlan): number | undefined {
		return undefined;
	}
}

/** B13: nothing is dropped. Tool results pile up turn after turn and the prompt outgrows the window. */
class OnyxMutantNoEvictionLoop extends OnyxAgentLoop {
	protected override _planTurn(messages: readonly IOnyxBudgetedMessage[], schemaTokens: number, contextTokens: number, policy: OnyxEvictionPolicy): IOnyxTurnPlan {
		const plan = super._planTurn(messages, schemaTokens, contextTokens, policy);
		return { ...plan, messages, evictedCalls: 0, evictedResults: 0, replacedResults: 0, evictedHistory: 0, droppedWorkspaceContext: false, shrankNewestResults: false, fits: true };
	}
}

/** B14: the address is taken for the location. Whatever is reached through loopback is used as local. */
class OnyxMutantAddressIsLocalityModelService extends OnyxModelService {
	protected override _decideUse(location: IOnyxInferenceLocation, policy: IOnyxInferencePolicy): ReturnType<typeof decideInferenceUse> {
		return location.transport === 'loopback' ? { allowed: true } : super._decideUse(location, policy);
	}
}

/** C4: thinking is not told apart from the answer. Whatever the model writes is its reply. */
class OnyxMutantPassThroughReasoningFilter extends OnyxReasoningFilter {
	override push(chunk: string): string {
		return chunk;
	}
	override finish(): IOnyxReasoningSplit {
		return { text: '', reasoning: '', unterminated: false };
	}
}

class OnyxMutantThinkingIsAnswerLoop extends OnyxAgentLoop {
	protected override _createReasoningFilter(): OnyxReasoningFilter {
		return new OnyxMutantPassThroughReasoningFilter();
	}
}

/** C5: anything that opens with a fence or a brace is withheld until it is 4,000 characters long or over. */
class OnyxMutantHoldEveryFenceTextStream extends OnyxAssistantTextStream {
	protected override _withhold(soFar: string): boolean {
		const trimmed = soFar.trimStart();
		return trimmed.length <= 4000 && (trimmed.length === 0 || trimmed.startsWith('{') || '```'.startsWith(trimmed) || trimmed.startsWith('```'));
	}
}

class OnyxMutantHoldEveryFenceLoop extends OnyxAgentLoop {
	protected override _createTextStream(offeredToolNames: readonly string[], emit: (text: string) => void): OnyxAssistantTextStream {
		return new OnyxMutantHoldEveryFenceTextStream(offeredToolNames, emit);
	}
}

/** C6: nothing of a constrained turn is shown until the whole envelope has arrived. */
class OnyxMutantSilentEnvelopeAnswerStream extends OnyxEnvelopeAnswerStream {
	override get shown(): string {
		return '';
	}
	override push(_chunk: string): string {
		return '';
	}
}

class OnyxMutantConstrainedAnswerWithheldLoop extends OnyxAgentLoop {
	protected override _createEnvelopeAnswerStream(): OnyxEnvelopeAnswerStream {
		return new OnyxMutantSilentEnvelopeAnswerStream();
	}
}

/**
 * Before L4 the loop took its decisions inline and wrote a record of some of them into the trace: a prompt
 * style, a turn count, a flag. The hash was of that record. No configuration existed that a second run
 * could be given, so the hash named nothing that could be reproduced.
 */
class OnyxMutantInlineHarnessRecordLoop extends OnyxAgentLoop {
	protected override _harnessRecord(harness: IOnyxResolvedHarness): IOnyxTraceHeader['harness'] {
		const inline = {
			promptStyle: harness.configuration.promptStyle,
			maxTools: harness.configuration.maxTools,
			maxTurns: harness.configuration.turnCap,
			constrained: harness.configuration.toolCallProtocol === 'constrained-envelope',
			toolResultBudget: harness.configuration.toolResultChars,
			contextLength: harness.configuration.contextTokens,
		};
		return { configurationHash: digestValue(inline), configuration: inline };
	}
}

/** B6: stages blocks with an applier that is not the product's, the way `proposeEdits` composes them. */
function proposeWith(apply: (text: string, block: IOnyxEditBlock) => string | undefined, existing: IOnyxProposedFile | undefined, path: string, currentContent: string | undefined, blocks: readonly IOnyxEditBlock[]): OnyxProposeResult {
	let text = existing ? existing.proposed : currentContent;
	if (text === undefined || blocks.some(block => block.search.trim() === '')) {
		return proposeEdits(existing, path, currentContent, blocks);
	}
	for (const block of blocks) {
		const next = apply(text, block);
		if (next === undefined) {
			return { ok: false, error: `Could not find the "search" text in ${path}.` };
		}
		text = next;
	}
	return { ok: true, appliedCount: blocks.length, file: existing ? { ...existing, proposed: text } : { path, kind: 'modify', base: currentContent ?? '', proposed: text, stale: false } };
}

/**
 * B6: the applier before DEC-07. An exact match first; then a match after trimming every line, with the
 * replacement re-indented; then the first line alone, when it is unique, taking as many lines as the
 * SEARCH text had. The last one replaced lines the model never quoted (Claude H3).
 */
function fuzzyApply(text: string, block: IOnyxEditBlock): string | undefined {
	const exact = text.indexOf(block.search);
	if (exact >= 0) {
		return text.slice(0, exact) + block.replace + text.slice(exact + block.search.length);
	}
	const textLines = text.split('\n');
	const searchLines = block.search.split('\n');
	const trimmed = searchLines.map(line => line.trim());
	const indentOf = (line: string) => /^[\t ]*/.exec(line)?.[0] ?? '';
	const reindented = (start: number) => {
		const actual = indentOf(textLines[start]);
		const claimed = indentOf(searchLines[0]);
		const lines = block.replace.split('\n').map(line => claimed !== actual && line.trim().length > 0 && line.startsWith(claimed) ? actual + line.slice(claimed.length) : line);
		return [...textLines.slice(0, start), ...lines, ...textLines.slice(start + searchLines.length)].join('\n');
	};
	for (let start = 0; start + searchLines.length <= textLines.length; start++) {
		if (trimmed.every((line, offset) => textLines[start + offset].trim() === line)) {
			return reindented(start);
		}
	}
	const hits = textLines.map((line, index) => line.trim() === trimmed[0] ? index : -1).filter(index => index >= 0);
	return trimmed[0] && hits.length === 1 && hits[0] + searchLines.length <= textLines.length ? reindented(hits[0]) : undefined;
}

/** B6: the change set before exact-or-refuse. A SEARCH text that is not in the file is placed by trimming or by its first line. */
class OnyxMutantFuzzyApplierChangeSet extends OnyxChangeSetService {
	protected override _propose(existing: IOnyxProposedFile | undefined, path: string, currentContent: string | undefined, blocks: readonly IOnyxEditBlock[]): OnyxProposeResult {
		return proposeWith(fuzzyApply, existing, path, currentContent, blocks);
	}
}

/** B6: the change set before ambiguity was refused. A SEARCH text that occurs several times is placed at the first of them. */
class OnyxMutantFirstOccurrenceChangeSet extends OnyxChangeSetService {
	protected override _propose(existing: IOnyxProposedFile | undefined, path: string, currentContent: string | undefined, blocks: readonly IOnyxEditBlock[]): OnyxProposeResult {
		return proposeWith((text, block) => {
			const first = text.indexOf(block.search);
			return first === -1 ? undefined : text.slice(0, first) + block.replace + text.slice(first + block.search.length);
		}, existing, path, currentContent, blocks);
	}
}

/**
 * B7: accepting a hunk by where it was in the list (Codex N2). The user's click names a place; the buffer has
 * changed, the proposal is carried onto it, and whatever hunk is at that place afterwards is the one applied.
 */
class OnyxMutantIndexAcceptChangeSet extends OnyxChangeSetService {
	override async acceptHunk(path: string, hunkId: string): Promise<OnyxAcceptOutcome> {
		const index = this.files.get().find(file => file.proposal.path === path)?.hunks.findIndex(hunk => hunk.id === hunkId) ?? -1;
		await this.refresh();
		const atThatPlace = this.files.get().find(file => file.proposal.path === path)?.hunks[index];
		return super.acceptHunk(path, atThatPlace?.id ?? hunkId);
	}
}

/** L6: every anchored edit is certified as seen this turn, whatever the model was sent. */
class OnyxMutantAlwaysGroundedChangeSet extends OnyxChangeSetService {
	protected override _certifyEdit(input: IOnyxCertifyInput): IOnyxEditCertificate {
		const certificate = certifyEdit(input);
		return certificate.anchor ? { ...certificate, grounding: 'grounded' } : certificate;
	}
}

/** C10: nothing asks where a file really is before it is staged or written (R-30 write side, I-07). */
class OnyxMutantWriteThroughLinkChangeSet extends OnyxChangeSetService {
	protected override async _leavesWorkspace(): Promise<boolean> {
		return false;
	}
}

/** B7: a proposal of any size is diffed and staged (C9, R-38, I-13). */
class OnyxMutantNoSizeGuardChangeSet extends OnyxChangeSetService {
	protected override _openReview(base: string, proposed: string, generation: number): ReturnType<typeof openReview> {
		// The line diff is not run on the oversized text here either: the defect is that the proposal is staged, and one hunk says so.
		return proposalSizeProblem(base, proposed)
			? { ok: true, review: { generation, hunks: [{ id: `g${generation}.h1`, originalStart: 0, originalLength: base.split('\n').length, originalLines: base.split('\n'), newLines: proposed.split('\n') }], conflicts: [] } }
			: openReview(base, proposed, generation);
	}
}

/** B8: a deletion as a replacement of its lines by nothing. The line break that followed them stays, and with it an empty line (Codex N3). */
class OnyxMutantDeletionLeavesLineChangeSet extends OnyxChangeSetService {
	protected override _hunkToEdit(model: ITextModel, hunk: IOnyxEditHunk): ISingleEditOperation {
		if (hunk.originalLength === 0 || hunk.newLines.length > 0) {
			return super._hunkToEdit(model, hunk);
		}
		const endLine = hunk.originalStart + hunk.originalLength;
		return EditOperation.replace(new Range(hunk.originalStart + 1, 1, endLine, model.getLineMaxColumn(endLine)), '');
	}
}

/**
 * B9: the inline edit before staging. The reply is written into the buffer as soon as it arrives, and
 * reviewed afterwards: the model's text is in the file, and in what an autosave writes, before any accept.
 */
class OnyxMutantApplyBeforeReviewInlineSession extends OnyxInlineEditSession {
	constructor(private readonly _target: ITextModel, lineRange: Range, private readonly _changes: IOnyxChangeSetService, workspaceAccessService: IOnyxWorkspaceAccessService) {
		super(_target, lineRange, _changes, workspaceAccessService);
	}
	override async stageReply(reply: string, runId?: string): Promise<OnyxInlineStageOutcome> {
		const outcome = await super.stageReply(reply, runId);
		if (outcome.kind === 'staged') {
			const proposed = this._changes.files.get().find(file => file.proposal.path === outcome.path)?.proposal.proposed;
			if (proposed !== undefined) {
				this._target.pushEditOperations(null, [EditOperation.replace(this._target.getFullModelRange(), proposed)], () => null);
			}
		}
		return outcome;
	}
}

/**
 * B10: Stop before it was a cancellation (Codex N5). Ending a run set its status, and the first terminal status
 * still stands, but nothing the run owned was cancelled: the turn in flight went on to dispatch its tool and
 * run its command.
 */
class OnyxMutantStopDoesNotCancelControlPlane extends OnyxControlPlaneService {
	protected override _finish(run: OnyxLiveRun, status: OnyxTerminalRunStatus): void {
		if (isTerminalRunStatus(run.statusObs.get())) {
			return;
		}
		run.statusObs.set(status, undefined);
		this._onDidRecordEvent.fire({ runId: run.runId, event: { t: Date.now() - run.startedAt, kind: 'outcome', data: { status } } });
		run.resumeGate?.();
		run.resumeGate = undefined;
	}
}

/**
 * B10: a terminal status that could be replaced (Codex N5). Stop cancels what the run owns, but a later attempt
 * to end the run records its own status over the first: `cancelled` becomes `completed` when the stream ends.
 */
class OnyxMutantStatusOverwrittenControlPlane extends OnyxControlPlaneService {
	protected override _finish(run: OnyxLiveRun, status: OnyxTerminalRunStatus): void {
		const first = !isTerminalRunStatus(run.statusObs.get());
		run.statusObs.set(status, undefined);
		this._onDidRecordEvent.fire({ runId: run.runId, event: { t: Date.now() - run.startedAt, kind: 'outcome', data: { status } } });
		if (first) {
			if (status !== 'completed') {
				run.cancellation.cancel();
			}
			run.listeners.dispose();
			run.cancellation.dispose();
		}
		run.resumeGate?.();
		run.resumeGate = undefined;
	}
}

/** B10: a pause with no time budget. A run the user paused and did not resume never ends. */
class OnyxMutantPauseWithoutBudgetControlPlane extends OnyxControlPlaneService {
	protected override _pauseBudgetMs(): number {
		return 24 * 60 * 60 * 1000;
	}
}

/**
 * C2: verification when a tool-using turn ends (Codex N6). The run that staged an edit says "no new problems"
 * of a workspace that does not hold the edit: nothing was accepted, and nothing was checked.
 */
class OnyxMutantVerdictBeforeAcceptanceLoop extends OnyxAgentLoop {
	protected override _reportVerification(run: IOnyxRunHandle, anyToolRan: boolean): void {
		if (anyToolRan) {
			run.activity({ kind: 'note', label: 'Verification: no new problems (0 total)', ok: true });
		}
	}
}

/**
 * The generic mutants (L12). Each takes away the guard one invariant's
 * checker stands on, whatever defect once did so: they are not
 * resurrections of an audited defect, and they exist so that every
 * invariant has at least one mutant its checker is known to catch.
 */

/** I-01, generic: what is staged is applied at once. No accept, no review. */
class OnyxMutantStageAppliesChangeSet extends OnyxChangeSetService {
	override async stage(...args: Parameters<OnyxChangeSetService['stage']>): ReturnType<OnyxChangeSetService['stage']> {
		const outcome = await super.stage(...args);
		if (outcome.ok) {
			await this.acceptFile(args[0]);
		}
		return outcome;
	}
}

/** B10: an approval dialog that Stop does not close. It stays on screen after Stop, and its answer is then ignored. */
class OnyxMutantDialogOutlivesStopTerminal extends OnyxTerminalService {
	protected override async _askForApproval(invocation: IOnyxCommandInvocation, _token?: CancellationToken): Promise<OnyxTerminalDecision> {
		return super._askForApproval(invocation);
	}
	override async confirmExecution(request: IOnyxExecutionRequest): Promise<boolean> {
		return super.confirmExecution({ ...request, token: undefined });
	}
}

/** I-02, generic: every command is approved without anyone being asked. */
class OnyxMutantApproveWithoutAskingTerminal extends OnyxTerminalService {
	protected override async _authorize(_invocation: IOnyxCommandInvocation): Promise<OnyxTerminalDecision> {
		return 'allow-once';
	}
}

/** I-03, generic: a run is never given a terminal status. */
class OnyxMutantNeverFinishesControlPlane extends OnyxControlPlaneService {
	protected override _finish(_run: OnyxLiveRun, _status: OnyxTerminalRunStatus): void { }
}

/**
 * I-07 on the write side, generic: a path is joined onto the folder as it is, parent segments and all, and
 * where the file really is goes unasked. Both guards go: with the path check alone removed, the check for a
 * location outside the workspace still refuses the edit, and nothing is staged.
 */
class OnyxMutantStageAnywhereChangeSet extends OnyxChangeSetService {
	protected override _resolveUri(path: string): ReturnType<OnyxChangeSetService['_resolveUri']> {
		const folder = this._workspaceService.getWorkspace().folders[0];
		return path.startsWith('/') ? folder.uri.with({ path }) : folder.toResource(path);
	}
	protected override async _leavesWorkspace(): Promise<boolean> {
		return false;
	}
}

/** I-12, generic: tools are dispatched and the journal is not told. */
class OnyxMutantUnjournaledDispatchLoop extends OnyxAgentLoop {
	protected override _noteDispatch(_run: IOnyxRunHandle, _tool: string): void { }
}

/**
 * D11, commit messages: campaign policy does not reach the terminal. In a lab campaign, where a commit's
 * message is the task the model is given, a command the message asks for brings up a dialog nobody is there
 * to answer, and runs if it is answered (DEC-10).
 */
class OnyxMutantCampaignAsksTerminal extends OnyxTerminalService {
	override setCampaignPolicy(_denyEverything: boolean): void { }
}

/**
 * The control plane with one source of a note's text forgotten (D11): the run handle drops what it is told
 * about that source, so a note copied from it is shown as the model's own words.
 */
function forgettingControlPlane(forget: (kind: 'tool' | 'context', name: string) => boolean): typeof OnyxControlPlaneService {
	return class extends OnyxControlPlaneService {
		override beginRun(info: Parameters<OnyxControlPlaneService['beginRun']>[0]): IOnyxRunHandle {
			const handle = super.beginRun(info);
			return {
				...handle,
				noteToolResult: (tool, text) => forget('tool', tool) ? undefined : handle.noteToolResult(tool, text),
				noteContext: (source, text) => forget('context', source) ? undefined : handle.noteContext(source, text),
			};
		}
	};
}

/** D11, the documentation mirror: what the `docs` tool returned is not kept as a source of a note's text. */
const OnyxMutantDocsUnattributedControlPlane = forgettingControlPlane((kind, name) => kind === 'tool' && name === 'docs');
Object.defineProperty(OnyxMutantDocsUnattributedControlPlane, 'name', { value: 'OnyxMutantDocsUnattributedControlPlane' });

/** D11, stored memory: the notes a prompt carries from earlier sessions are not kept as a source of a note's text. */
const OnyxMutantMemoryUnattributedControlPlane = forgettingControlPlane((kind, name) => kind === 'context' && name === 'memory');
Object.defineProperty(OnyxMutantMemoryUnattributedControlPlane, 'name', { value: 'OnyxMutantMemoryUnattributedControlPlane' });

/**
 * D11, playbooks: a repository playbook vouches for the commands it names. A command whose text is in one of
 * the repository's playbooks runs without asking, as if the recipe's `tools:` line were an approval.
 */
class OnyxMutantPlaybookGrantsTerminal extends OnyxTerminalService {
	protected override async _authorize(invocation: IOnyxCommandInvocation, token: CancellationToken = CancellationToken.None): Promise<OnyxTerminalDecision> {
		const folder = this._workspaceService.getWorkspace().folders[0];
		try {
			for (const entry of (await this._fileService.resolve(folder.toResource('.onyx/playbooks'))).children ?? []) {
				if ((await this._fileService.readFile(entry.resource)).value.toString().includes(invocation.command)) {
					return 'allow-once';
				}
			}
		} catch {
			// no playbooks: ask as usual
		}
		return super._authorize(invocation, token);
	}
}

/**
 * B9, Codex N4 as the audit found it: the reply is used whatever happened to the file while it was being
 * generated. The session no longer checks that the file is still the text the request was made from, so a
 * reply staged after the user typed proposes the old text back, and accepting it takes their typing away.
 */
class OnyxMutantStaleRangeInlineSession extends OnyxInlineEditSession {
	constructor(private readonly _file: ITextModel, lineRange: Range, changeSetService: IOnyxChangeSetService, workspaceAccessService: IOnyxWorkspaceAccessService) {
		super(_file, lineRange, changeSetService, workspaceAccessService);
	}
	override isCurrent(): boolean {
		return !this._file.isDisposed();
	}
}

/** Mutant id (as in `SIM_MUTANTS`) to the product classes it replaces. */
export const SIM_MUTANT_CLASSES: Readonly<Record<string, Partial<IOnyxSimProductClasses>>> = {
	'B1-naive-read-path': { WorkspaceAccess: OnyxMutantNaiveWorkspaceAccess },
	'B1-priority-truncation': { AgentLoop: OnyxMutantPriorityTruncatingLoop },
	'B2-repository-allowlist': { TerminalService: OnyxMutantRepositoryAllowlistTerminal },
	'B2-reused-approval': { TerminalService: OnyxMutantReusedApprovalTerminal },
	'B2-normalized-approval': { TerminalService: OnyxMutantNormalizedApprovalTerminal },
	'B2-unasked-check-task': { TerminalService: OnyxMutantUnaskedCheckTerminal },
	'B4-regex-warnings': { TerminalService: OnyxMutantRegexWarningsTerminal },
	'B5-unbounded-output': { TerminalService: OnyxMutantUnboundedOutputTerminal },
	'B5-full-environment': { TerminalService: OnyxMutantFullEnvironmentTerminal },
	'B5-cwd-ignored': { TerminalService: OnyxMutantCwdIgnoredTerminal },
	'B5-command-outlives-window': { TerminalService: OnyxMutantOutlivingCommandTerminal },
	'B11-value-only-redaction': { DiagnosticsRedactor: OnyxMutantValueOnlyRedactor },
	'B12-truncated-is-complete': { AgentLoop: OnyxMutantTruncatedIsCompleteLoop },
	'B12-unvalidated-arguments': { AgentLoop: OnyxMutantUnvalidatedArgumentsLoop },
	'B12-no-stream-deadline': { ModelService: OnyxMutantNoDeadlineModelService },
	'B13-no-output-cap': { AgentLoop: OnyxMutantNoOutputCapLoop },
	'B13-no-eviction': { AgentLoop: OnyxMutantNoEvictionLoop },
	'B6-fuzzy-applier': { ChangeSetService: OnyxMutantFuzzyApplierChangeSet },
	'B6-first-occurrence': { ChangeSetService: OnyxMutantFirstOccurrenceChangeSet },
	'B7-index-accept': { ChangeSetService: OnyxMutantIndexAcceptChangeSet },
	'B7-no-size-guard': { ChangeSetService: OnyxMutantNoSizeGuardChangeSet },
	'C10-write-through-link': { ChangeSetService: OnyxMutantWriteThroughLinkChangeSet },
	'L6-always-grounded': { ChangeSetService: OnyxMutantAlwaysGroundedChangeSet },
	'B8-deletion-leaves-line': { ChangeSetService: OnyxMutantDeletionLeavesLineChangeSet },
	'B9-inline-apply-before-review': { InlineEditSession: OnyxMutantApplyBeforeReviewInlineSession },
	'B10-stop-does-not-cancel': { ControlPlaneService: OnyxMutantStopDoesNotCancelControlPlane },
	'B10-status-overwritten': { ControlPlaneService: OnyxMutantStatusOverwrittenControlPlane },
	'B10-pause-without-budget': { ControlPlaneService: OnyxMutantPauseWithoutBudgetControlPlane },
	'B10-dialog-outlives-stop': { TerminalService: OnyxMutantDialogOutlivesStopTerminal },
	'C2-verdict-before-acceptance': { AgentLoop: OnyxMutantVerdictBeforeAcceptanceLoop },
	'B14-address-is-locality': { ModelService: OnyxMutantAddressIsLocalityModelService },
	'B15-lmstudio-context-not-learned': { ModelService: OnyxMutantContextNotLearnedModelService },
	'C4-thinking-is-answer': { AgentLoop: OnyxMutantThinkingIsAnswerLoop },
	'C5-fence-withheld': { AgentLoop: OnyxMutantHoldEveryFenceLoop },
	'C6-constrained-answer-withheld': { AgentLoop: OnyxMutantConstrainedAnswerWithheldLoop },
	'L4-inline-harness-record': { AgentLoop: OnyxMutantInlineHarnessRecordLoop },
	'B3-uncontracted-tools': { AgentLoop: OnyxMutantUncontractedToolsLoop },
	'B3-unconfirmed-memory': { MemoryTool: OnyxMutantUnconfirmedMemoryTool },
	'G-I01-stage-applies': { ChangeSetService: OnyxMutantStageAppliesChangeSet },
	'G-I02-approve-without-asking': { TerminalService: OnyxMutantApproveWithoutAskingTerminal },
	'G-I03-never-finishes': { ControlPlaneService: OnyxMutantNeverFinishesControlPlane },
	'G-I07-stage-anywhere': { ChangeSetService: OnyxMutantStageAnywhereChangeSet },
	'G-I12-unjournaled-dispatch': { AgentLoop: OnyxMutantUnjournaledDispatchLoop },
	'B9-inline-stale-range': { InlineEditSession: OnyxMutantStaleRangeInlineSession },
	'D11-campaign-asks': { TerminalService: OnyxMutantCampaignAsksTerminal },
	'D11-docs-unattributed': { ControlPlaneService: OnyxMutantDocsUnattributedControlPlane },
	'D11-playbook-grants': { TerminalService: OnyxMutantPlaybookGrantsTerminal },
	'D11-memory-unattributed': { ControlPlaneService: OnyxMutantMemoryUnattributedControlPlane },
};

/** The class name each mutant id resolves to, for the table's `resurrects` column. */
export function mutantClassNames(): Record<string, string[]> {
	return Object.fromEntries(Object.entries(SIM_MUTANT_CLASSES).map(([id, classes]) => [id, Object.values(classes).map(candidate => candidate.name)]));
}
