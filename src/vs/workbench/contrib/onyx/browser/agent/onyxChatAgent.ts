/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Codicon } from '../../../../../base/common/codicons.js';
import { MarkdownString } from '../../../../../base/common/htmlContent.js';
import { Disposable } from '../../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../../base/common/network.js';
import { localize } from '../../../../../nls.js';
import { ExtensionIdentifier } from '../../../../../platform/extensions/common/extensions.js';
import { IInstantiationService } from '../../../../../platform/instantiation/common/instantiation.js';
import { ChatAgentLocation, ChatModeKind } from '../../../chat/common/constants.js';
import { IChatAgentData, IChatAgentMetadata, IChatAgentService } from '../../../chat/common/participants/chatAgents.js';
import { OnyxAgentLoop } from './onyxAgentLoop.js';

export const ONYX_AGENT_ID = 'onyx';

/**
 * Registers the Onyx chat agent — the default local agent that serves chat
 * requests through the Onyx model service and agent loop. Registered from
 * core as a dynamic agent; when a default agent from an extension is active
 * (e.g. Copilot), the chat stack prefers that one, so Onyx cleanly serves the
 * fully-local setup without fighting other providers.
 */
export class OnyxChatAgentContribution extends Disposable {

	static readonly ID = 'workbench.contrib.onyxChatAgent';

	constructor(
		@IChatAgentService chatAgentService: IChatAgentService,
		@IInstantiationService instantiationService: IInstantiationService,
	) {
		super();

		const agentData: IChatAgentData = {
			id: ONYX_AGENT_ID,
			name: ONYX_AGENT_ID,
			fullName: localize('onyx.agent.fullName', "Lodvane"),
			description: localize('onyx.agent.description', "Local AI agent — all inference runs on this machine"),
			extensionId: new ExtensionIdentifier('vscode.onyx'),
			extensionVersion: undefined,
			extensionPublisherId: 'vscode',
			extensionDisplayName: localize('onyx.agent.extensionDisplayName', "Lodvane"),
			isDefault: true,
			isDynamic: true,
			isCore: true,
			metadata: { themeIcon: Codicon.sparkle, welcome: onyxChatWelcome() },
			slashCommands: [],
			locations: [ChatAgentLocation.Chat],
			modes: [ChatModeKind.Agent, ChatModeKind.Ask, ChatModeKind.Edit],
			disambiguation: [],
		};

		this._register(chatAgentService.registerDynamicAgent(agentData, {
			invoke: (request, progress, history, token) => {
				const loop = instantiationService.createInstance(OnyxAgentLoop);
				return loop.run(request, progress, history, token);
			},
		}));
	}
}

const OPEN_CHAT_COMMAND = 'workbench.action.chat.open';

/**
 * The empty chat (SURFACES.md, "Empty chat"): the glyph, what the panel is for, and that everything that comes
 * back is a proposal. Three suggestions about the open file fill the input without sending it.
 */
function onyxChatWelcome(): NonNullable<IChatAgentMetadata['welcome']> {
	const suggestion = (label: string) => `- [${label}](command:${OPEN_CHAT_COMMAND}?${encodeURIComponent(JSON.stringify({ query: label, isPartialQuery: true }))})`;
	return {
		title: localize('onyx.chat.empty.title', "Ask the model on this machine"),
		message: new MarkdownString(localize('onyx.chat.empty.body', "Answers, edits and commands come back as proposals, drawn dashed. Nothing changes or runs until you accept it.")),
		icon: FileAccess.asBrowserUri('vs/workbench/contrib/onyx/browser/media/streak-glyph.svg'),
		tips: new MarkdownString([
			suggestion(localize('onyx.chat.empty.explain', "Explain the open file")),
			suggestion(localize('onyx.chat.empty.bug', "Find a likely bug in the open file")),
			suggestion(localize('onyx.chat.empty.tests', "Write tests for the open file")),
		].join('\n'), { isTrusted: { enabledCommands: [OPEN_CHAT_COMMAND] } }),
	};
}
