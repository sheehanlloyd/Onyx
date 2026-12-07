/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { Event } from '../../../../../base/common/event.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { TestSecretStorageService } from '../../../../../platform/secrets/test/common/testSecretStorageService.js';
import { NullCommandService } from '../../../../../platform/commands/test/common/nullCommandService.js';
import { INotificationHandle, IPromptChoice, NotificationMessage, Severity } from '../../../../../platform/notification/common/notification.js';
import { TestNotificationService } from '../../../../../platform/notification/test/common/testNotificationService.js';
import { IOnyxDiscoveredModel, IOnyxEndpoint, IOnyxRuntimeService } from '../../../../../platform/onyxRuntime/common/onyxRuntime.js';
import { IWorkbenchEnvironmentService } from '../../../../services/environment/common/environmentService.js';
import { TestEnvironmentService, workbenchInstantiationService } from '../../../../test/browser/workbenchTestServices.js';
import { OnyxDiagnosticsExport } from '../../browser/diagnostics/onyxDiagnosticsExport.js';
import { IOnyxEndpointSecretService, OnyxEndpointSecretService } from '../../browser/model/onyxEndpointSecrets.js';
import { IOnyxKnownModel, IOnyxModelService } from '../../browser/model/onyxLanguageModelProvider.js';
import { IOnyxOutcomeService } from '../../browser/outcomes/onyxOutcomeService.js';
import { IOnyxProfileService } from '../../browser/profiles/onyxProfileService.js';
import { describeBundle, OnyxDiagnosticsRedactor } from '../../common/onyxDiagnostics.js';
import { createStoredZip } from '../../common/onyxZip.js';
import { IOnyxModelProfile, IOnyxRequestRecord, IOnyxRunEvent, IOnyxRunSummary } from '../../common/onyxTypes.js';

/**
 * R-20 (B11): a journal, settings and logs seeded with a different sentinel
 * in every channel that can carry content, exported through the real
 * `OnyxDiagnosticsExport`. The default bundle contains none of them. With
 * the opt-in, content comes back and credentials still do not.
 *
 * Each sentinel is named after the channel it was planted in, so a failure
 * names the leak.
 */
const CONTENT = {
	title: 'SENTINEL-RUN-TITLE-a1',
	promptText: 'SENTINEL-PROMPT-TEXT-b2',
	toolParameter: 'SENTINEL-TOOL-PARAMETER-c3',
	toolResult: 'SENTINEL-TOOL-RESULT-d4',
	activityLabel: 'SENTINEL-ACTIVITY-LABEL-e5',
	activityReason: 'SENTINEL-ACTIVITY-REASON-f6',
	commandOutput: 'SENTINEL-COMMAND-OUTPUT-g7',
	steer: 'SENTINEL-STEER-MESSAGE-h8',
	command: 'SENTINEL-APPROVED-COMMAND-i9',
	workingDirectory: 'SENTINEL-HOME-DIRECTORY-j0',
	responseText: 'SENTINEL-MODEL-RESPONSE-k1',
	acceptedPath: 'SENTINEL-ACCEPTED-PATH-l2',
	location: 'SENTINEL-LOCATION-PATH-m3',
	logMessage: 'SENTINEL-LOG-MESSAGE-n4',
} as const;

/** What no bundle may contain, whatever the user opts into. */
const NEVER = {
	apiKeyInSettings: 'SENTINEL-APIKEY-IN-SETTINGS-o5',
	apiKeyOnModel: 'SENTINEL-APIKEY-ON-MODEL-p6',
	urlPassword: 'SENTINEL-URL-PASSWORD-q7',
	bearerInLog: 'SENTINEL-BEARER-IN-LOG-r8',
	unknownEventKind: 'SENTINEL-UNKNOWN-EVENT-KIND-s9',
	tornLine: 'SENTINEL-TORN-LINE-t0',
	unknownSetting: 'SENTINEL-UNKNOWN-SETTING-u1',
	freeTextSetting: 'SENTINEL-FREE-TEXT-SETTING-v2',
	profileOverrideText: 'SENTINEL-PROFILE-TEXT-w3',
} as const;

const CREDENTIALED_URL = `http://operator:${NEVER.urlPassword}@10.0.0.5:8000/v1`;

/**
 * more shapes a credential takes in a log or a message, each with its
 * own sentinel. None may leave in either export mode.
 */
const NEVER_FORMS = {
	clientSecretQuery: 'SENTINEL-CLIENT-SECRET-A1',
	sasSignatureQuery: 'SENTINEL-SAS-SIG-B2',
	amzSignatureQuery: 'SENTINEL-AMZ-SIGNATURE-C3',
	xApiKeyHeader: 'SENTINEL-X-API-KEY-D4',
	authorizationTokenHeader: 'SENTINEL-AUTH-TOKEN-E5',
	jsonApiKeyHeader: 'SENTINEL-JSON-API-KEY-F6',
	cookieHeader: 'SENTINEL-COOKIE-G7',
	splitBearer: 'SENTINEL-SPLIT-BEARER-H8',
	labelHeader: 'SENTINEL-LABEL-HEADER-I9',
	shortKey: 'q7z',
} as const;

const FORMS_LOG = [
	`2026-11-20 10:00:05.000 [info] POST https://login.example.com/token?grant_type=client_credentials&client_secret=${NEVER_FORMS.clientSecretQuery}&scope=all`,
	`2026-11-20 10:00:06.000 [info] GET https://acct.blob.core.windows.net/c/b.txt?sv=2022-11-02&sig=${NEVER_FORMS.sasSignatureQuery}`,
	`2026-11-20 10:00:07.000 [info] GET https://bucket.s3.amazonaws.com/o?X-Amz-Credential=abc&X-Amz-Signature=${NEVER_FORMS.amzSignatureQuery}`,
	`2026-11-20 10:00:08.000 [info] headers x-api-key: ${NEVER_FORMS.xApiKeyHeader}`,
	`2026-11-20 10:00:09.000 [info] authorization: token ${NEVER_FORMS.authorizationTokenHeader}`,
	`2026-11-20 10:00:10.000 [info] {"headers":{"api-key":"${NEVER_FORMS.jsonApiKeyHeader}","accept":"json"}}`,
	`2026-11-20 10:00:11.000 [info] Cookie: session=${NEVER_FORMS.cookieHeader}; theme=dark`,
	`2026-11-20 10:00:12.000 [info] sent key ${NEVER_FORMS.shortKey} to the server`,
].join('\n');

const MIB = 1024 * 1024;

/**
 * A 2 MiB log whose last MiB starts right after `Bearer `: a cut there that
 * is not moved to a line boundary leaves the token without the word that
 * marks it as one.
 */
function splitBearerLog(): string {
	const tail = `${NEVER_FORMS.splitBearer} trailing words\n`;
	const filler = '2026-11-20 10:00:14.000 [info] filler line\n';
	let rest = filler.repeat(Math.floor((MIB - tail.length) / filler.length) - 1);
	rest += `2026-11-20 10:00:15.000 [info] ${'z'.repeat(MIB - tail.length - rest.length - 32)}\n`;
	const head = `2026-11-20 10:00:12.500 [info] ${'h'.repeat(MIB - 40)}\n2026-11-20 10:00:13.000 [error] Authorization: Bearer `;
	return head + tail + rest;
}

const SUMMARY: IOnyxRunSummary = { runId: 'run-1-0', startedAt: 1_700_000_000_000, title: CONTENT.title, task: 'chat', modelKey: '10.0.0.5:8000/coder', status: 'completed', turnCount: 1, toolCallCount: 1 };

function event(kind: string, data: unknown): IOnyxRunEvent {
	return { t: 5, kind: kind as IOnyxRunEvent['kind'], data };
}

const EVENTS: readonly unknown[] = [
	event('trace', { kind: 'trace', v: 2, runId: 'run-1-0', startedAt: 1, harness: { configurationHash: 'abc123', configuration: { promptStyle: 'full', maxTools: 8 } }, model: { identifier: 'onyx:10.0.0.5:8000/coder', digest: null }, runtime: { name: 'vllm', version: null, baseUrl: CREDENTIALED_URL }, sampling: { temperature: 0.2, seed: null, maxTokens: null, responseFormat: false }, tools: [{ name: 'terminal', schemaHash: 'ffff0000' }], context: { budgetedTokens: 16384, source: 'server', requestedTokens: null, reportedTokens: 16384, verifiedTokens: null, mechanism: null } }),
	event('promptSnapshot', {
		turn: 1, model: 'onyx:10.0.0.5:8000/coder', tools: ['terminal'], messages: [
			{ role: 1, content: [{ type: 'text', value: `please ${CONTENT.promptText}` }] },
			{ role: 2, content: [{ type: 'tool_use', name: 'terminal', parameters: { command: CONTENT.toolParameter } }] },
			{ role: 1, content: [{ type: 'tool_result', toolCallId: 'call-1', value: CONTENT.toolResult }] },
		],
	}),
	event('turn', { at: 1, kind: 'turn', label: 'Model turn 1' }),
	event('toolCall', { at: 2, kind: 'toolCall', label: CONTENT.activityLabel, reason: CONTENT.activityReason, location: { path: CONTENT.location, line: 3 } }),
	event('note', { at: 3, kind: 'note', label: 'Output', reason: CONTENT.commandOutput }),
	event('note', { at: 4, kind: 'steer', label: 'Steered', reason: CONTENT.steer }),
	event('approval', { kind: 'approval', command: CONTENT.command, cwd: `/home/${CONTENT.workingDirectory}/project`, timeoutMs: 60_000, decision: 'allow-once', source: 'dialog' }),
	event('traceTurn', { kind: 'traceTurn', v: 2, turn: 1, requestDigest: '0badf00d', responseText: CONTENT.responseText, streamEnd: 'stop', toolCalls: [{ name: 'terminal', argumentsDigest: '11112222', resultDigest: '33334444', ok: true }], seed: { requested: null, honoured: 'unknown' } }),
	event('acceptance', { kind: 'acceptance', path: `src/${CONTENT.acceptedPath}.ts`, hunk: 0 }),
	event('outcome', { status: 'completed' }),
	// Things a journal can hold that the export has never heard of.
	event('somethingNew', { text: NEVER.unknownEventKind }),
	NEVER.tornLine,
	null,
	42,
];

const DISCOVERED: IOnyxDiscoveredModel = { id: 'coder', baseUrl: CREDENTIALED_URL, runtime: 'vllm', family: 'coder', parameterB: 7, contextLength: 16384, supportsTools: true, supportsJsonSchema: false };
const PROFILE: IOnyxModelProfile = { toolCallQuality: 0.9, contextLength: 16384, maxTools: 8, temperature: 0.2, promptStyle: 'full', family: 'coder', parameterB: 7, supportsVision: false };

const LOG = [
	`2026-11-20 10:00:00.000 [info] [onyx] request to ${CREDENTIALED_URL} with ${CONTENT.logMessage}`,
	`2026-11-20 10:00:01.000 [error] 401 Authorization: Bearer ${NEVER.bearerInLog}`,
	`    at continuation line with ${CONTENT.logMessage}`,
	// A key that reached a log by some other road: its value is removed wherever it turns up.
	`2026-11-20 10:00:02.000 [warning] retrying with key ${NEVER.apiKeyOnModel}`,
].join('\n');

function count(haystack: string, needles: Record<string, string>): string[] {
	return Object.entries(needles).filter(([, needle]) => haystack.includes(needle)).map(([name]) => name).sort();
}

/** The logs folder: an in-memory disk that counts the bytes it hands out. */
class CountingLogProvider extends InMemoryFileSystemProvider {
	bytesRead = 0;
	override async readFile(resource: URI): Promise<Uint8Array> {
		const content = await super.readFile(resource);
		this.bytesRead += content.byteLength;
		return content;
	}
	override async read(fd: number, pos: number, data: Uint8Array, offset: number, length: number): Promise<number> {
		const read = await super.read(fd, pos, data, offset, length);
		this.bytesRead += read;
		return read;
	}
}

/** A notification service that records what it asked the user. */
class RecordingNotificationService extends TestNotificationService {
	readonly prompts: { readonly severity: Severity; readonly message: string; readonly choices: readonly string[] }[] = [];
	readonly choices: IPromptChoice[] = [];
	override prompt(severity: Severity, message: NotificationMessage, choices: IPromptChoice[]): INotificationHandle {
		this.prompts.push({ severity, message: String(message), choices: choices.map(choice => choice.label) });
		this.choices.push(...choices);
		return super.prompt(severity, message, choices);
	}
}

/** A configuration service whose writes land, are recorded, and can be made to fail. */
class RecordingConfigurationService extends TestConfigurationService {
	readonly writes: { readonly key: string; readonly value: unknown }[] = [];
	readOnly = false;
	override async updateValue(key: string, value: unknown): Promise<void> {
		if (this.readOnly) {
			throw new Error('the settings file is read-only');
		}
		this.writes.push({ key, value });
		await this.setUserConfiguration('onyx', { endpoints: value });
	}
}

/** A secret storage that counts how often it is read. */
class CountingSecretStorageService extends TestSecretStorageService {
	reads = 0;
	override async get(key: string): Promise<string | undefined> {
		this.reads++;
		return super.get(key);
	}
}

suite('OnyxDiagnosticsExport', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	interface IExtra {
		/** More log files, by path under the logs folder. */
		readonly logs?: Readonly<Record<string, string>>;
		/** More journal events. */
		readonly events?: readonly unknown[];
		/** More configured keys. */
		readonly secrets?: readonly string[];
	}

	async function exportBundle(includeContent: boolean, extra: IExtra = {}): Promise<{ readonly text: string; readonly zipText: string; readonly paths: string[]; readonly files: ReadonlyMap<string, string>; readonly logBytesRead: number; readonly discoveredWith: readonly (readonly string[])[] }> {
		const disposables = store.add(new DisposableStore());
		const fileService = disposables.add(new FileService(new NullLogService()));
		const logs = disposables.add(new CountingLogProvider());
		disposables.add(fileService.registerProvider(TestEnvironmentService.logsHome.scheme, logs));
		await fileService.writeFile(joinPath(TestEnvironmentService.logsHome, 'window1', 'renderer.log'), VSBuffer.fromString(LOG));
		for (const [path, content] of Object.entries(extra.logs ?? {})) {
			await fileService.writeFile(joinPath(TestEnvironmentService.logsHome, path), VSBuffer.fromString(content));
		}
		logs.bytesRead = 0;

		const instantiationService = workbenchInstantiationService({ fileService: () => fileService }, disposables);
		const configuration = instantiationService.get(IConfigurationService) as TestConfigurationService;
		await configuration.setUserConfiguration('onyx', {
			endpoints: [{ baseUrl: CREDENTIALED_URL, apiKey: NEVER.apiKeyInSettings, models: ['coder'], contextWindow: 16384 }],
			routing: { mode: 'manual' },
			discovery: { enabled: false },
			verification: { task: NEVER.freeTextSetting },
			autocomplete: { enabled: true, model: NEVER.freeTextSetting },
			futureSetting: { note: NEVER.unknownSetting },
		});
		instantiationService.stub(IWorkbenchEnvironmentService, TestEnvironmentService);

		const record: IOnyxRequestRecord = { ...SUMMARY, events: [...EVENTS, ...(extra.events ?? [])] as readonly IOnyxRunEvent[] };
		instantiationService.stub(IOnyxOutcomeService, { _serviceBrand: undefined, onDidChangeRuns: Event.None, listRuns: async () => [SUMMARY], readRun: async () => record } as Partial<IOnyxOutcomeService> as IOnyxOutcomeService);
		const exported: ReturnType<IOnyxProfileService['exportAll']> = {
			stats: {},
			overrides: { '10.0.0.5:8000/coder': { promptStyle: 'compact', maxTools: 6, family: NEVER.profileOverrideText + ' with spaces and a /path' } },
		};
		instantiationService.stub(IOnyxProfileService, { _serviceBrand: undefined, exportAll: () => exported } as Partial<IOnyxProfileService> as IOnyxProfileService);
		const known: IOnyxKnownModel = { key: '10.0.0.5:8000/coder', discovered: DISCOVERED, profile: PROFILE, apiKey: NEVER.apiKeyOnModel, location: { transport: 'lan', execution: 'local' } };
		instantiationService.stub(IOnyxModelService, { _serviceBrand: undefined, getKnownModels: () => [known] } as Partial<IOnyxModelService> as IOnyxModelService);
		const endpoint: IOnyxEndpoint = { baseUrl: CREDENTIALED_URL, kind: 'vllm', displayName: 'vLLM', models: [DISCOVERED] };
		const discoveredWith: (readonly string[])[] = [];
		instantiationService.stub(IOnyxRuntimeService, {
			_serviceBrand: undefined,
			getMachineProfile: async () => ({ totalMemoryBytes: 34_359_738_368, freeMemoryBytes: 1_000_000, cpuModel: 'Apple M3 Max', cpuCount: 14, arch: 'arm64', platform: 'darwin' }),
			discoverRuntimes: async (extraBaseUrls: readonly string[]) => {
				discoveredWith.push(extraBaseUrls);
				return [endpoint];
			},
		} as Partial<IOnyxRuntimeService> as IOnyxRuntimeService);

		// The keys as the secret storage holds them. The export asks for them only to know what to remove.
		instantiationService.stub(IOnyxEndpointSecretService, {
			_serviceBrand: undefined, onDidChange: Event.None, setApiKey: async () => { },
			configuredApiKeys: async () => new Map([['http://10.0.0.5:8000/v1', NEVER.apiKeyOnModel], ['http://10.0.0.6:8000/v1', NEVER.apiKeyInSettings], ...(extra.secrets ?? []).map((secret, index): [string, string] => [`http://10.0.1.${index}:8000/v1`, secret])]),
		});

		const entries = await instantiationService.createInstance(OnyxDiagnosticsExport).collect(includeContent);
		const decoder = new TextDecoder();
		return {
			text: entries.map(entry => `${entry.path}\n${decoder.decode(entry.data)}`).join('\n'),
			// A stored zip is not compressed: what is in an entry is in the file, byte for byte.
			zipText: decoder.decode(createStoredZip(entries)),
			paths: entries.map(entry => entry.path).sort(),
			files: new Map(entries.map(entry => [entry.path, decoder.decode(entry.data)])),
			logBytesRead: logs.bytesRead,
			discoveredWith,
		};
	}

	test('R-20: the default bundle contains none of the seeded content and none of the credentials; opting in brings the content back and still no credential', async () => {
		const byDefault = await exportBundle(false);
		const optedIn = await exportBundle(true);
		assert.deepStrictEqual({
			default: {
				content: count(byDefault.text, CONTENT),
				credentialsAndUnknowns: count(byDefault.text, NEVER),
				inTheZipBytes: [...count(byDefault.zipText, CONTENT), ...count(byDefault.zipText, NEVER)],
				apiKeyField: /"apiKey"/.test(byDefault.text),
				paths: byDefault.paths,
			},
			optedIn: {
				content: count(optedIn.text, CONTENT),
				credentialsAndUnknowns: count(optedIn.text, NEVER),
				apiKeyField: /"apiKey"/.test(optedIn.text),
			},
		}, {
			default: {
				content: [],
				credentialsAndUnknowns: [],
				inTheZipBytes: [],
				apiKeyField: false,
				paths: ['README.txt', 'journal/index.json', 'journal/runs/run-1-0.jsonl', 'logs/window1/renderer.log', 'machine.json', 'models.json', 'profiles.json', 'runtimes.json', 'settings.json'],
			},
			optedIn: {
				content: Object.keys(CONTENT).sort(),
				credentialsAndUnknowns: [],
				apiKeyField: false,
			},
		});
	});

	test('no export mode carries a credential in a query, a header form, a configured key however short, a log file name, or a log cut mid-line; logs are read only as far as the bundle keeps them', async () => {
		const extra: IExtra = {
			logs: {
				'window2/forms.log': FORMS_LOG,
				[`window3/${NEVER.apiKeyOnModel}.log`]: '2026-11-20 10:00:16.000 [info] a log whose name is a key\n',
				'window4/big.log': splitBearerLog(),
			},
			events: [event('note', { at: 9, kind: 'note', label: `retrying with x-api-key: ${NEVER_FORMS.labelHeader}` })],
			secrets: [NEVER_FORMS.shortKey],
		};
		const byDefault = await exportBundle(false, extra);
		const optedIn = await exportBundle(true, extra);
		const bigLog = optedIn.files.get('logs/window4/big.log') ?? '';
		assert.deepStrictEqual({
			default: { never: [...count(byDefault.text, NEVER), ...count(byDefault.text, NEVER_FORMS)], keyNamedLogPath: byDefault.paths.filter(path => path.startsWith('logs/window3/')) },
			optedIn: { never: [...count(optedIn.text, NEVER), ...count(optedIn.text, NEVER_FORMS)], keyNamedLogPath: optedIn.paths.filter(path => path.startsWith('logs/window3/')) },
			formsLog: optedIn.files.get('logs/window2/forms.log')?.split('\n'),
			bigLogStartsAtALine: bigLog.split('\n')[0],
			bigLogBytes: bigLog.length <= MIB,
			logBytesReadBounded: optedIn.logBytesRead <= LOG.length + FORMS_LOG.length + 100 + MIB,
		}, {
			default: { never: [], keyNamedLogPath: ['logs/window3/[secret removed].log'] },
			optedIn: { never: [], keyNamedLogPath: ['logs/window3/[secret removed].log'] },
			formsLog: [
				'2026-11-20 10:00:05.000 [info] POST https://login.example.com/token?grant_type=client_credentials&client_secret=[redacted]&scope=all',
				'2026-11-20 10:00:06.000 [info] GET https://acct.blob.core.windows.net/c/b.txt?sv=2022-11-02&sig=[redacted]',
				'2026-11-20 10:00:07.000 [info] GET https://bucket.s3.amazonaws.com/o?X-Amz-Credential=[redacted]&X-Amz-Signature=[redacted]',
				'2026-11-20 10:00:08.000 [info] headers x-api-key: [redacted]',
				'2026-11-20 10:00:09.000 [info] authorization: [redacted]',
				'2026-11-20 10:00:10.000 [info] {"headers":{"api-key":"[redacted]","accept":"json"}}',
				'2026-11-20 10:00:11.000 [info] Cookie: [redacted]',
				'2026-11-20 10:00:12.000 [info] sent key [secret removed] to the server',
			],
			bigLogStartsAtALine: '2026-11-20 10:00:14.000 [info] filler line',
			bigLogBytes: true,
			logBytesReadBounded: true,
		});
	});

	test('an API key written in onyx.endpoints is moved into the secret storage and out of the setting; it keeps working when the setting cannot be rewritten; with no endpoint the secret storage is never read', async () => {
		const configuration = new RecordingConfigurationService();
		await configuration.setUserConfiguration('onyx', { endpoints: [{ baseUrl: 'localhost:8000', apiKey: 'key-from-settings', models: ['coder'] }, { baseUrl: 'http://10.0.0.6:9000/v1' }] });
		const secrets = new CountingSecretStorageService();
		await secrets.set('onyx.endpoint.apiKey:http://10.0.0.6:9000/v1', 'key-already-stored');
		const service = store.add(new OnyxEndpointSecretService(secrets, configuration, new NullLogService(), new RecordingNotificationService(), NullCommandService));

		const first = [...await service.configuredApiKeys()];
		const settingAfterFirst = configuration.getValue('onyx.endpoints');
		const second = [...await service.configuredApiKeys()];
		await service.setApiKey('localhost:8000', undefined);
		const afterRemoval = [...await service.configuredApiKeys()];

		const readOnly = new RecordingConfigurationService();
		readOnly.readOnly = true;
		await readOnly.setUserConfiguration('onyx', { endpoints: [{ baseUrl: 'localhost:8000', apiKey: 'key-from-settings' }] });
		// The move fails: the key keeps working, and the user is told, once, with a way to the file.
		const notifications = new RecordingNotificationService();
		const commands: string[] = [];
		const stuckService = store.add(new OnyxEndpointSecretService(new TestSecretStorageService(), readOnly, new NullLogService(), notifications, { ...NullCommandService, executeCommand: async (id: string) => { commands.push(id); return undefined; } }));
		const stuck = [...await stuckService.configuredApiKeys()];
		await stuckService.configuredApiKeys();
		notifications.choices[0]?.run();
		const told = { prompts: notifications.prompts, commands };

		const untouched = new CountingSecretStorageService();
		const none = [...await store.add(new OnyxEndpointSecretService(untouched, new RecordingConfigurationService(), new NullLogService(), new RecordingNotificationService(), NullCommandService)).configuredApiKeys()];

		assert.deepStrictEqual({ first, settingAfterFirst, writes: configuration.writes.length, stored: (await secrets.keys()).sort(), second, afterRemoval, stuck, told, none, readsWithNoEndpoint: untouched.reads }, {
			first: [['http://localhost:8000/v1', 'key-from-settings'], ['http://10.0.0.6:9000/v1', 'key-already-stored']],
			settingAfterFirst: [{ baseUrl: 'localhost:8000', models: ['coder'] }, { baseUrl: 'http://10.0.0.6:9000/v1' }],
			writes: 1,
			stored: ['onyx.endpoint.apiKey:http://10.0.0.6:9000/v1'],
			second: [['http://localhost:8000/v1', 'key-from-settings'], ['http://10.0.0.6:9000/v1', 'key-already-stored']],
			afterRemoval: [['http://10.0.0.6:9000/v1', 'key-already-stored']],
			stuck: [['http://localhost:8000/v1', 'key-from-settings']],
			told: {
				prompts: [{
					severity: Severity.Warning,
					message: 'Onyx could not move 1 endpoint API key out of your settings into the system\'s secret storage (the settings file is read-only). The key is still written in plain text in "onyx.endpoints", and Onyx still uses it. Remove "apiKey" from that setting and run "Onyx: Set Endpoint API Key" to store it securely.',
					choices: ['Open User Settings (JSON)'],
				}],
				commands: ['workbench.action.openSettingsJson'],
			},
			none: [],
			readsWithNoEndpoint: 0,
		});
	});

	test('the runtimes it records are discovered with the configured endpoints, so the export does not make one vanish from discovery', async () => {
		const bundle = await exportBundle(false);
		assert.deepStrictEqual(bundle.discoveredWith, [[CREDENTIALED_URL]]);
	});

	test('the default bundle still says what happened: kinds, counts, sizes, timings and identifiers survive', async () => {
		const bundle = await exportBundle(false);
		const journal = (bundle.files.get('journal/runs/run-1-0.jsonl') ?? '').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as { kind: string; data: Record<string, unknown> });
		const byKind = (kind: string) => journal.filter(entry => entry.kind === kind).map(entry => entry.data);
		assert.deepStrictEqual({
			kinds: journal.map(entry => entry.kind),
			approval: byKind('approval'),
			traceRuntime: (byKind('trace')[0] as { runtime: unknown }).runtime,
			snapshotMessages: (byKind('promptSnapshot')[0] as { messages: unknown }).messages,
			traceTurn: byKind('traceTurn')[0],
			log: (bundle.files.get('logs/window1/renderer.log') ?? '').split('\n'),
		}, {
			kinds: ['trace', 'promptSnapshot', 'turn', 'toolCall', 'note', 'note', 'approval', 'traceTurn', 'acceptance', 'outcome'],
			approval: [{ kind: 'approval', command: '[redacted 28 chars]', cwd: '[redacted 40 chars]', timeoutMs: 60_000, decision: 'allow-once', source: 'dialog' }],
			traceRuntime: { name: 'vllm', version: null, baseUrl: 'http://10.0.0.5:8000/v1' },
			snapshotMessages: [
				{ role: 1, content: [{ type: 'text', chars: 30 }] },
				{ role: 2, content: [{ type: 'tool_use', name: 'terminal', chars: 40 }] },
				{ role: 1, content: [{ type: 'tool_result', chars: 23 }] },
			],
			traceTurn: { kind: 'traceTurn', v: 2, turn: 1, requestDigest: '0badf00d', responseText: '[redacted 26 chars]', streamEnd: 'stop', toolCalls: [{ name: 'terminal', argumentsDigest: '11112222', resultDigest: '33334444', ok: true }], seed: { requested: null, honoured: 'unknown' } },
			log: [
				'2026-11-20 10:00:00.000 [info] [redacted 104 chars]',
				'2026-11-20 10:00:01.000 [error] [redacted 51 chars]',
				'[redacted 53 chars]',
				'2026-11-20 10:00:02.000 [warning] [redacted 45 chars]',
			],
		});
	});
});

suite('OnyxDiagnosticsRedactor', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('operator mutation: secrets of four characters are removed anywhere and shorter ones as tokens, every time; journals count what they leave out; records, switches and settings keep only names, numbers and booleans; the bundle README says what was left out', () => {
		const secrets = ['abcd', 'xy'];
		const kept = new OnyxDiagnosticsRedactor({ includeContent: true, secrets });
		const lengths = new OnyxDiagnosticsRedactor({ includeContent: false, secrets });
		const event = (kind: string, data: object) => lengths.event({ t: 1, kind, data });
		const actual = {
			scrubbed: kept.scrub('xabcdx, xy and xy again, xyz'),
			deep: kept.content(['abcd', { k: ['xy'] }]),
			identifiers: [lengths.identifier(true), lengths.identifier(2), lengths.identifier(null), lengths.identifier('a name')],
			journalOmitted: lengths.journal([{ t: 1, kind: 'outcome', data: { status: 'done' } }, 'not an event', { t: 2, kind: 'unknown', data: {} }]).omitted,
			acceptance: [event('acceptance', { path: 'a.ts', hunk: 2 }), event('acceptance', { path: 'a.ts', hunk: 'not a name' })],
			certificate: event('editCertificate', { certificate: { v: 1, path: 'a.ts', protocol: 'anchor' }, seal: 's1', generation: 3, hunks: ['h1'] }),
			certificateOutcome: event('editCertificateOutcome', { path: 'a.ts', generation: 3, appliedContentHash: 'c1', verification: 'held' }),
			switches: (event('trace', { harness: { configuration: { mode: 'fast', on: true, turns: 4, unset: null, nested: { a: 1 }, 'bad key': 1 } } })?.data as { harness: { configuration: unknown } }).harness.configuration,
			record: lengths.record({ id: 'm1', 'not a key': 1, nested: { kind: 'k', size: 2 }, list: [1, 'dropped', { family: 'f' }], note: 'free text' }),
			settings: lengths.settings({
				endpoints: [{ baseUrl: 'http://user:pw@localhost:1234/v1?key=x', apiKey: 'k', models: ['m1', 'not a name'], contextWindow: 4096 }, { baseUrl: 'http://localhost:2', apiKey: '' }],
				enabled: true,
				routing: { mode: 'auto', note: 'free text' },
				energy: { policy: 'unknown' },
				speculative: { pairs: { 'model a': 'model b' } },
				list: [1],
				'bad key': 1,
			}),
			readme: [describeBundle({ includeContent: false, journalLinesOmitted: 2 }).split('\n'), describeBundle({ includeContent: true, journalLinesOmitted: 0 }).split('\n')],
		};
		assert.deepStrictEqual(actual, {
			scrubbed: 'x[secret removed]x, [secret removed] and [secret removed] again, xyz',
			deep: ['[secret removed]', { k: ['[secret removed]'] }],
			identifiers: [true, 2, null, '[redacted 6 chars]'],
			journalOmitted: 2,
			acceptance: [{ t: 1, kind: 'acceptance', data: { kind: 'acceptance', path: '[redacted 4 chars]', hunk: 2 } }, { t: 1, kind: 'acceptance', data: { kind: 'acceptance', path: '[redacted 4 chars]', hunk: '[redacted 10 chars]' } }],
			certificate: { t: 1, kind: 'editCertificate', data: { kind: 'editCertificate', certificate: { v: 1, path: '[redacted 4 chars]', protocol: 'anchor', turn: undefined, call: undefined, block: undefined, base: { contentHash: undefined, versionId: undefined }, anchor: null, grounding: undefined, provenance: null }, seal: 's1', generation: 3, hunks: ['h1'] } },
			certificateOutcome: { t: 1, kind: 'editCertificateOutcome', data: { kind: 'editCertificateOutcome', path: '[redacted 4 chars]', generation: 3, appliedContentHash: 'c1', verification: 'held' } },
			switches: { mode: 'fast', on: true, turns: 4, unset: null },
			record: { id: 'm1', nested: { kind: 'k', size: 2 }, list: [1, { family: 'f' }] },
			settings: { settings: { 'onyx.endpoints': [{ baseUrl: 'http://localhost:1234/v1', apiKeyInSettings: true, models: ['m1'], contextWindow: 4096 }, { baseUrl: 'http://localhost:2/', apiKeyInSettings: false, models: undefined, contextWindow: undefined }], 'onyx.enabled': true, 'onyx.routing.mode': 'auto' }, setButNotExported: ['onyx.[key]', 'onyx.energy.policy', 'onyx.list', 'onyx.routing.note', 'onyx.speculative.pairs'] },
			readme: [['Onyx diagnostics bundle', '', 'Content: not included. Prompt text, tool parameters and results, command text and output, file paths, run titles and log messages are replaced by their lengths.', 'Never included, in either mode: endpoint API keys, the credentials and query of any URL field, bearer tokens, credential query parameters and headers in any text, settings whose value is free text, and journal lines that are not events this version knows. Credentials are recognised by pattern; one in a shape the patterns do not know, inside content you opted in to, is not.', 'Logs are the most recent part of each file, cut at a line boundary.', 'Journal lines left out because they could not be read as events: 2.', '', 'Kept as they are: numbers, booleans, timestamps, digests, and names (tool names, model ids, runtime names, statuses).', 'This bundle was written to a file the user chose. Onyx uploaded nothing.', ''], ['Onyx diagnostics bundle', '', 'Content: INCLUDED. The person who exported this bundle chose to include prompt text, tool parameters and results, command text and output, file paths and log messages.', 'Never included, in either mode: endpoint API keys, the credentials and query of any URL field, bearer tokens, credential query parameters and headers in any text, settings whose value is free text, and journal lines that are not events this version knows. Credentials are recognised by pattern; one in a shape the patterns do not know, inside content you opted in to, is not.', 'Logs are the most recent part of each file, cut at a line boundary.', 'Journal lines left out because they could not be read as events: 0.', '', 'Kept as they are: numbers, booleans, timestamps, digests, and names (tool names, model ids, runtime names, statuses).', 'This bundle was written to a file the user chose. Onyx uploaded nothing.', '']],
		});
	});
});
