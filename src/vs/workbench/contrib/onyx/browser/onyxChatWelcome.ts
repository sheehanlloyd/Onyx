/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { MarkdownString } from '../../../../base/common/htmlContent.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { ContextKeyExpr, IContextKeyService, RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { IWorkbenchContribution } from '../../../common/contributions.js';
import { chatViewsWelcomeRegistry } from '../../chat/browser/viewsWelcome/chatViewsWelcome.js';
import { IOnyxModelService } from './model/onyxLanguageModelProvider.js';
import { basename } from '../../../../base/common/resources.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { IChatAgentService } from '../../chat/common/participants/chatAgents.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { getCodeEditor } from '../../../../editor/browser/editorBrowser.js';
import { firstNamedSymbol, IOnyxChatWelcomeContext, ONYX_AGENT_ID, onyxChatWelcome } from './agent/onyxChatAgent.js';
import { IOnyxDatasheetService } from './models/onyxDatasheetService.js';
import { describeMeasured } from './onyxStatusBar.js';

/** True once at least one local model has been discovered on this machine. */
export const OnyxHasLocalRuntimeContext = new RawContextKey<boolean>('onyxHasLocalRuntime', false, localize('onyxHasLocalRuntime', "Whether Rockling has found at least one local inference runtime."));

/** Command that reruns discovery and lists what it found. */
const SHOW_RUNTIMES_COMMAND = 'onyx.showLocalRuntimes';

/**
 * Chat's resting state when there is nothing to talk to. A raw connection
 * error explains a symptom; this explains the product — Onyx needs a model on
 * *this* machine, and here is the one command that puts one there.
 */
export class OnyxChatWelcomeContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.onyxChatWelcome';

	constructor(
		@IContextKeyService contextKeyService: IContextKeyService,
		@IOnyxModelService onyxModelService: IOnyxModelService,
		@IChatAgentService chatAgentService: IChatAgentService,
		@IEditorService editorService: IEditorService,
		@IOnyxDatasheetService datasheetService: IOnyxDatasheetService,
	) {
		super();

		// The empty chat follows the open file and the models (SURFACES.md, "Empty chat"): its suggestions name the
		// file and what it declares, and its model line says whether the model is measured. Updated only when what it
		// would say changes, so the agent's own change event does not bring it back here.
		let shown = '';
		const welcomeContext = (): IOnyxChatWelcomeContext => {
			const editor = getCodeEditor(editorService.activeTextEditorControl);
			const model = editor?.getModel();
			const models = onyxModelService.getKnownModels();
			const measured = models.filter(known => datasheetService.current(known.key, known.discovered) !== undefined).length;
			return {
				fileName: model ? basename(model.uri) : undefined,
				symbol: model ? firstNamedSymbol(model.getValue()) : undefined,
				model: models.length === 0 ? undefined : models.length === 1
					? `${models[0].discovered.id} · ${describeMeasured(measured, 1)}`
					: localize('onyx.chat.empty.models', "{0} local models · {1}", models.length, describeMeasured(measured, models.length)),
			};
		};
		const update = this._register(new RunOnceScheduler(() => {
			if (!chatAgentService.getAgent(ONYX_AGENT_ID)) {
				return;
			}
			const context = welcomeContext();
			const key = JSON.stringify(context);
			if (key !== shown) {
				try {
					chatAgentService.updateAgent(ONYX_AGENT_ID, { welcome: onyxChatWelcome(context) });
					shown = key;
				} catch {
					// Registered but not activated yet: the next agent change schedules this again.
				}
			}
		}, 300));
		this._register(editorService.onDidActiveEditorChange(() => update.schedule()));
		this._register(onyxModelService.onDidChangeModels(() => update.schedule()));
		this._register(datasheetService.onDidChange(() => update.schedule()));
		this._register(chatAgentService.onDidChangeAgents(() => update.schedule()));
		update.schedule();

		const hasRuntime = OnyxHasLocalRuntimeContext.bindTo(contextKeyService);
		const sync = () => hasRuntime.set(onyxModelService.getKnownModels().length > 0);
		sync();
		this._register(onyxModelService.onDidChangeModels(sync));

		chatViewsWelcomeRegistry.register({
			title: localize('onyx.chatWelcome.title', "No local model yet"),
			content: new MarkdownString([
				localize('onyx.chatWelcome.body', "Rockling uses models served by a runtime on this machine. Install a runtime, pull a coding model, and it shows up here on its own. Rockling reports what the runtime says about where a model runs; it does not use one the runtime reports as cloud-backed unless you say so."),
				'',
				'```',
				'brew install ollama',
				'ollama pull qwen2.5-coder:7b',
				'```',
				'',
				`[${localize('onyx.chatWelcome.check', "Check for local runtimes")}](command:${SHOW_RUNTIMES_COMMAND})`,
				'',
				localize('onyx.chatWelcome.alternatives', "LM Studio, llama.cpp and vLLM work too — Rockling probes their ports as well."),
			].join('\n'), { isTrusted: { enabledCommands: [SHOW_RUNTIMES_COMMAND] } }),
			when: ContextKeyExpr.equals(OnyxHasLocalRuntimeContext.key, false),
		});
	}
}
