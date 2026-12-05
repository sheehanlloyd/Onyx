/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Codicon } from '../../../../../base/common/codicons.js';
import { escapeMarkdownSyntaxTokens, MarkdownString } from '../../../../../base/common/htmlContent.js';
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
			fullName: localize('onyx.agent.fullName', "Onyx"),
			description: localize('onyx.agent.description', "Local AI agent — by default, inference runs on this machine"),
			extensionId: new ExtensionIdentifier('vscode.onyx'),
			extensionVersion: undefined,
			extensionPublisherId: 'vscode',
			extensionDisplayName: localize('onyx.agent.extensionDisplayName', "Onyx"),
			isDefault: true,
			isDynamic: true,
			isCore: true,
			// The Onyx glyph, in the text colour: `codicon-vscode` is drawn as the glyph (onyxControlPlane.css). Never a sparkle.
			metadata: { themeIcon: Codicon.vscode, welcome: onyxChatWelcome(), inputPlaceholder: onyxInputPlaceholder(), defaultPermissions: onyxDefaultPermissions() },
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

/** The empty chat input's placeholder in Agent mode, in the product's voice: ask, or ask for a change, which comes back as a proposal. */
export function onyxInputPlaceholder(): string {
	return localize('onyx.chat.placeholder', "Ask, or describe a change to propose");
}

/**
 * How the permission picker names its Default level in Onyx: what that default is. Only the words change; what
 * the level does is upstream's, and Onyx's own approvals and staging apply under it as before.
 */
export function onyxDefaultPermissions(): NonNullable<IChatAgentMetadata['defaultPermissions']> {
	return {
		label: localize('onyx.permissions.default', "Every command asks; edits are proposals"),
		shortLabel: localize('onyx.permissions.default.short', "Every command asks"),
		detail: localize('onyx.permissions.default.detail', "Edits wait in Onyx Changes until you accept them"),
		description: localize('onyx.permissions.default.description', "The default: every command the agent proposes asks before it runs, and its edits wait in Onyx Changes until you accept them."),
	};
}

const OPEN_CHAT_COMMAND = 'workbench.action.chat.open';

/** What the empty chat knows about the editor and the models, to make its suggestions and its model line. */
export interface IOnyxChatWelcomeContext {
	/** The open file's name, when a file is open. */
	readonly fileName?: string;
	/** The first function or class the open file declares, when one was found. */
	readonly symbol?: string;
	/** The model line: one model's name and whether it is measured, or how many models and how many measured. */
	readonly model?: string;
}

/** The first function, method or class a source text declares, read with a pattern: good enough to name a suggestion. */
export function firstNamedSymbol(text: string): string | undefined {
	return /\b(?:function\*?|def|class|func|fn|interface)\s+(?<name>[A-Za-z_$][\w$]*)/.exec(text.slice(0, 20_000))?.groups?.name;
}

/** The three suggestions of the empty chat: about the open file and what it declares when there is one, general otherwise. */
export function chatWelcomeSuggestions(context: IOnyxChatWelcomeContext): string[] {
	if (!context.fileName) {
		return [
			localize('onyx.chat.empty.explain', "Explain the open file"),
			localize('onyx.chat.empty.bug', "Find a likely bug in the open file"),
			localize('onyx.chat.empty.tests', "Write tests for the open file"),
		];
	}
	return [
		localize('onyx.chat.empty.explainFile', "Explain {0}", context.fileName),
		context.symbol
			? localize('onyx.chat.empty.bugSymbol', "Find a likely bug in {0}", context.symbol)
			: localize('onyx.chat.empty.bugFile', "Find a likely bug in {0}", context.fileName),
		localize('onyx.chat.empty.testsFor', "Write tests for {0}", context.symbol ?? context.fileName),
	];
}

/**
 * The empty chat (SURFACES.md, "Empty chat"): the glyph, what the panel is for, that everything that comes back is a
 * proposal, the model in neutral words, and three suggestions about the open file that fill the input without sending it.
 */
export function onyxChatWelcome(context: IOnyxChatWelcomeContext = {}): NonNullable<IChatAgentMetadata['welcome']> {
	const suggestion = (label: string) => `- [${escapeMarkdownSyntaxTokens(label)}](command:${OPEN_CHAT_COMMAND}?${encodeURIComponent(JSON.stringify({ query: label, isPartialQuery: true }))})`;
	const body = localize('onyx.chat.empty.body', "Answers, edits and commands come back as proposals, drawn dashed. Nothing changes or runs until you accept it.");
	return {
		title: localize('onyx.chat.empty.title', "Ask the model on this machine"),
		message: new MarkdownString(context.model ? `${escapeMarkdownSyntaxTokens(body)}\n\n$(server-environment) ${escapeMarkdownSyntaxTokens(context.model)}` : escapeMarkdownSyntaxTokens(body), { supportThemeIcons: true }),
		icon: FileAccess.asBrowserUri('vs/workbench/contrib/onyx/browser/media/onyx-glyph.svg'),
		tips: new MarkdownString(chatWelcomeSuggestions(context).map(suggestion).join('\n'), { isTrusted: { enabledCommands: [OPEN_CHAT_COMMAND] } }),
	};
}
