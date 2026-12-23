/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { chatWelcomeSuggestions, firstNamedSymbol, onyxDefaultPermissions, onyxInputPlaceholder } from '../../browser/agent/onyxChatAgent.js';
import assert from 'assert';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import '../../../../../platform/agentHost/common/agentHostEnablementService.js';
import { Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../../platform/configuration/common/configurationRegistry.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { Registry } from '../../../../../platform/registry/common/platform.js';
import { testWorkspace } from '../../../../../platform/workspace/test/common/testWorkspace.js';
import { TestStorageService } from '../../../../test/common/workbenchTestServices.js';
import { localChatSessionType, SessionType } from '../../../chat/common/chatSessionsService.js';
import { ChatConfiguration, getDefaultNewChatSessionTypeAndReasonFromServices, isNewChatSessionTypeUsable } from '../../../chat/common/constants.js';
import '../../common/onyxConfiguration.js';
import { AgentHostEnablementService } from '../../../../../platform/agentHost/browser/agentHostEnablementService.js';
import { MockContextKeyService } from '../../../../../platform/keybinding/test/common/mockKeybindingService.js';
import { NullManagedSettingsService } from '../../../../../platform/policy/common/copilotManagedSettings.js';
import { OnyxAgentHostEnablementService } from '../../browser/onyxAgentHost.js';

suite('OnyxChatDefaults', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	/** No extension contributes a session type: the packaged product ships none. */
	const noContributedSessionTypes = { getChatSessionContribution: () => undefined, getAllChatSessionContributions: () => [] };

	function resolveNewChat(settings: Record<string, boolean | undefined>) {
		const disposables = store.add(new DisposableStore());
		const storageService = disposables.add(new TestStorageService());
		return getDefaultNewChatSessionTypeAndReasonFromServices(new TestConfigurationService(settings), noContributedSessionTypes, storageService, testWorkspace(), true /* the Agent Host is available */);
	}

	// Upstream turned both harness settings on between the August 2026 base and
	// 1.147.0. With them on, every new chat is an Agent Host Copilot session:
	// the first message opens a GitHub sign-in dialog and Onyx's own agent,
	// the default of the local harness, is never asked. The shipped defaults
	// are read from the registry, so this fails the moment a merge renames a
	// setting or drops the override in onyxConfiguration.ts.
	test('a new chat goes to the local harness, where the Onyx agent is the default', () => {
		const properties = Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).getConfigurationProperties();
		const harnessSettings = [ChatConfiguration.DefaultToCopilotHarness, ChatConfiguration.EditorPreferCopilotHarness, ChatConfiguration.EditorLocalAgentEnabled];
		const shipped = Object.fromEntries(harnessSettings.map(setting => [setting, properties[setting]?.default as boolean | undefined]));

		assert.deepStrictEqual({
			shipped,
			withShippedDefaults: resolveNewChat(shipped),
			// What the override prevents: upstream's own defaults for the two settings.
			withUpstreamDefaults: resolveNewChat({ ...shipped, [ChatConfiguration.DefaultToCopilotHarness]: true, [ChatConfiguration.EditorPreferCopilotHarness]: true }),
		}, {
			shipped: {
				[ChatConfiguration.DefaultToCopilotHarness]: false,
				[ChatConfiguration.EditorPreferCopilotHarness]: false,
				[ChatConfiguration.EditorLocalAgentEnabled]: true,
			},
			withShippedDefaults: { sessionType: localChatSessionType, selectionReason: 'computedDefault' },
			withUpstreamDefaults: { sessionType: SessionType.AgentHostCopilot, selectionReason: 'computedDefault' },
		});
	});

	// B3: upstream's Agent Host (the Copilot SDK harness) is excluded. The switch upstream built for a workbench
	// without an Agent Host runtime is what Onyx registers; with it off, no agent-host session type can start a
	// chat, even if a user turns upstream's two harness defaults back on.
	test('the Agent Host is off in Onyx: the switch reads disabled whatever the settings say, and no agent-host session type is usable', () => {
		const disposables = store.add(new DisposableStore());
		const storageService = disposables.add(new TestStorageService());
		const configuration = new TestConfigurationService({ 'chat.disableAIFeatures': false, [ChatConfiguration.DefaultToCopilotHarness]: true, [ChatConfiguration.EditorPreferCopilotHarness]: true, [ChatConfiguration.EditorLocalAgentEnabled]: true });
		const upstream = disposables.add(new AgentHostEnablementService(true, configuration, new MockContextKeyService(), new NullManagedSettingsService()));
		const onyx = disposables.add(new OnyxAgentHostEnablementService(configuration, new MockContextKeyService(), new NullManagedSettingsService()));
		const usable = (sessionType: string, agentHostEnabled: boolean) => isNewChatSessionTypeUsable(sessionType, configuration, noContributedSessionTypes, testWorkspace(), agentHostEnabled);
		assert.deepStrictEqual({
			upstreamOnDesktop: upstream.enabled.get(),
			onyx: onyx.enabled.get(),
			copilotSessionWithUpstreamSwitch: usable(SessionType.AgentHostCopilot, upstream.enabled.get()),
			copilotSessionInOnyx: usable(SessionType.AgentHostCopilot, onyx.enabled.get()),
			localSessionInOnyx: usable(localChatSessionType, onyx.enabled.get()),
			newChatInOnyxWithUpstreamHarnessDefaults: getDefaultNewChatSessionTypeAndReasonFromServices(configuration, noContributedSessionTypes, storageService, testWorkspace(), onyx.enabled.get()).sessionType,
		}, {
			upstreamOnDesktop: true,
			onyx: false,
			copilotSessionWithUpstreamSwitch: true,
			copilotSessionInOnyx: false,
			localSessionInOnyx: true,
			newChatInOnyxWithUpstreamHarnessDefaults: localChatSessionType,
		});
	});

	// built-in extensions that contact a host nobody chose are off until the user turns them on.
	test('JSON schema download and the npm registry lookups are off by default', () => {
		const overrides = Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).getConfigurationDefaultsOverrides();
		const shipped = (key: string) => overrides.get(key)?.value;
		assert.deepStrictEqual({
			schemaDownload: shipped('json.schemaDownload.enable'),
			npmOnlinePackageInfo: shipped('npm.fetchOnlinePackageInfo'),
		}, { schemaDownload: false, npmOnlinePackageInfo: false });
	});

	// Dictation is upstream's: on first use it fetches a speech model, and in builds stamped with a runtime the runtime too,
	// from hosts the user did not choose. It ships off; the setting stays, so a user can turn it on.
	test('dictation is off by default: a shipped default the user can change, not a removed or restricted setting', () => {
		const overrides = Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).getConfigurationDefaultsOverrides();
		assert.deepStrictEqual({ shipped: overrides.get('dictation.enabled')?.value }, { shipped: false });
	});

	test('the chat chrome draws no VS Code logo and offers no Agents window, GitHub sign-in on the Welcome page or Copilot CLI in the terminal', () => {
		const overrides = Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).getConfigurationDefaultsOverrides();
		const shipped = (key: string) => overrides.get(key)?.value;
		assert.deepStrictEqual({
			progress: shipped('chat.persistentProgress'),
			agentsWindowBanner: shipped('chat.agentsWindowBanner.enabled'),
			welcomeSignIn: shipped('chat.welcomePage.signIn.enabled'),
			terminalInitialHint: shipped('terminal.integrated.initialHint'),
		}, { progress: 'drawMonochromeNoIcon', agentsWindowBanner: false, welcomeSignIn: false, terminalInitialHint: false });
	});
	test('the empty chat names the open file and what it declares in its suggestions, and falls back to the open file when nothing is open', () => {
		assert.deepStrictEqual({
			symbols: [firstNamedSymbol('export function addNumbers(a, b) {}'), firstNamedSymbol('class Ledger:\n  pass'), firstNamedSymbol('def total(items):'), firstNamedSymbol('const x = 1;')],
			withSymbol: chatWelcomeSuggestions({ fileName: 'math.ts', symbol: 'addNumbers' }),
			withoutSymbol: chatWelcomeSuggestions({ fileName: 'notes.md' }),
			nothingOpen: chatWelcomeSuggestions({}),
		}, {
			symbols: ['addNumbers', 'Ledger', 'total', undefined],
			withSymbol: ['Explain math.ts', 'Find a likely bug in addNumbers', 'Write tests for addNumbers'],
			withoutSymbol: ['Explain notes.md', 'Find a likely bug in notes.md', 'Write tests for notes.md'],
			nothingOpen: ['Explain the open file', 'Find a likely bug in the open file', 'Write tests for the open file'],
		});
	});
	test('the chat input speaks for Onyx: its placeholder is not upstream\'s, and the permissions chip says what the default is', () => {
		assert.deepStrictEqual({ placeholder: onyxInputPlaceholder(), permissions: onyxDefaultPermissions() }, {
			placeholder: 'Ask, or describe a change to propose',
			permissions: {
				label: 'Every command asks; edits are proposals',
				shortLabel: 'Every command asks',
				detail: 'Edits wait in Onyx Changes until you accept them',
				description: 'The default: every command the agent proposes asks before it runs, and its edits wait in Onyx Changes until you accept them.',
			},
		});
	});
});
