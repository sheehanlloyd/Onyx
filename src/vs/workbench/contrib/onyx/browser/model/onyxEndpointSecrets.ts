/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Emitter, Event } from '../../../../../base/common/event.js';
import { Disposable } from '../../../../../base/common/lifecycle.js';
import { localize } from '../../../../../nls.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { createDecorator } from '../../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../../platform/log/common/log.js';
import { INotificationService, Severity } from '../../../../../platform/notification/common/notification.js';
import { ISecretStorageService } from '../../../../../platform/secrets/common/secrets.js';
import { getOnyxEndpointSettings, IOnyxEndpointSetting, normalizeEndpointBaseUrl, OnyxSettingId } from '../../common/onyxConfiguration.js';

export const IOnyxEndpointSecretService = createDecorator<IOnyxEndpointSecretService>('onyxEndpointSecretService');

/**
 * Where an endpoint's API key lives (B11): the system's secret storage,
 * under the endpoint's base URL, and not `settings.json`. A key that an
 * earlier version let the user write into `onyx.endpoints` is moved here the
 * first time it is seen, and removed from the setting. When that move
 * fails (a read-only settings file, an unavailable secret storage), the key
 * stays in the setting in plain text and keeps working, and the user is
 * told so once a session, with a way to the file (IA-16).
 *
 * Nothing here is touched unless an endpoint is configured: a user with only
 * auto-discovered local runtimes never causes a read of the secret storage.
 */
export interface IOnyxEndpointSecretService {
	readonly _serviceBrand: undefined;
	readonly onDidChange: Event<void>;
	setApiKey(baseUrl: string, apiKey: string | undefined): Promise<void>;
	/**
	 * The key of every configured endpoint that has one, by normalized base
	 * URL. Moves keys still written in the setting into secret storage first;
	 * a key that could not be moved is still returned, so the endpoint works.
	 */
	configuredApiKeys(): Promise<ReadonlyMap<string, string>>;
}

const SECRET_KEY_PREFIX = 'onyx.endpoint.apiKey:';

export class OnyxEndpointSecretService extends Disposable implements IOnyxEndpointSecretService {

	declare readonly _serviceBrand: undefined;

	private readonly _onDidChange = this._register(new Emitter<void>());
	readonly onDidChange = this._onDidChange.event;

	/** Whether the user was already told this session that a key could not be moved out of the settings. */
	private _toldMigrationFailed = false;

	constructor(
		@ISecretStorageService private readonly _secretStorageService: ISecretStorageService,
		@IConfigurationService private readonly _configurationService: IConfigurationService,
		@ILogService private readonly _logService: ILogService,
		@INotificationService private readonly _notificationService: INotificationService,
		@ICommandService private readonly _commandService: ICommandService,
	) {
		super();
		this._register(this._secretStorageService.onDidChangeSecret(key => {
			if (key.startsWith(SECRET_KEY_PREFIX)) {
				this._onDidChange.fire();
			}
		}));
	}

	async setApiKey(baseUrl: string, apiKey: string | undefined): Promise<void> {
		const key = SECRET_KEY_PREFIX + normalizeEndpointBaseUrl(baseUrl);
		if (apiKey) {
			await this._secretStorageService.set(key, apiKey);
		} else {
			await this._secretStorageService.delete(key);
		}
		this._onDidChange.fire();
	}

	async configuredApiKeys(): Promise<ReadonlyMap<string, string>> {
		const endpoints = getOnyxEndpointSettings(this._configurationService);
		const keys = new Map<string, string>();
		if (endpoints.length === 0) {
			return keys;
		}
		const legacy = endpoints.filter(endpoint => typeof endpoint.apiKey === 'string' && endpoint.apiKey.length > 0);
		for (const endpoint of legacy) {
			// Still usable if the move below fails: an endpoint must not stop working because a file is read-only.
			keys.set(normalizeEndpointBaseUrl(endpoint.baseUrl), endpoint.apiKey!);
		}
		if (legacy.length > 0) {
			await this._moveOutOfSettings(endpoints, legacy);
		}
		for (const endpoint of endpoints) {
			const baseUrl = normalizeEndpointBaseUrl(endpoint.baseUrl);
			try {
				const stored = await this._secretStorageService.get(SECRET_KEY_PREFIX + baseUrl);
				if (stored) {
					keys.set(baseUrl, stored);
				}
			} catch (error) {
				this._logService.warn('[onyx] could not read an endpoint key from the secret storage', error instanceof Error ? error.message : String(error));
			}
		}
		return keys;
	}

	/** Stores each key that is written in `onyx.endpoints`, then rewrites the setting without them. */
	private async _moveOutOfSettings(endpoints: readonly IOnyxEndpointSetting[], legacy: readonly IOnyxEndpointSetting[]): Promise<void> {
		try {
			for (const endpoint of legacy) {
				await this._secretStorageService.set(SECRET_KEY_PREFIX + normalizeEndpointBaseUrl(endpoint.baseUrl), endpoint.apiKey!);
			}
			const withoutKeys = endpoints.map(endpoint => {
				const { apiKey: _moved, ...rest } = endpoint;
				return rest;
			});
			// `onyx.endpoints` is a machine-scoped setting: it lives in the user's local settings.
			await this._configurationService.updateValue(OnyxSettingId.Endpoints, withoutKeys, ConfigurationTarget.USER_LOCAL);
			this._logService.info(`[onyx] moved ${legacy.length} endpoint API key(s) from settings into the secret storage`);
		} catch (error) {
			// The reason is shown to the user; it must not carry a key that was being moved.
			let reason = error instanceof Error ? error.message : String(error);
			for (const endpoint of legacy) {
				reason = reason.split(endpoint.apiKey!).join('…');
			}
			this._logService.warn('[onyx] could not move endpoint API keys out of settings; they stay there and are still used', reason);
			this._tellMigrationFailed(legacy.length, reason);
		}
	}

	/** A key left in plain text is the user's to know about, not only the log's. Once a session. */
	private _tellMigrationFailed(count: number, reason: string): void {
		if (this._toldMigrationFailed) {
			return;
		}
		this._toldMigrationFailed = true;
		this._notificationService.prompt(
			Severity.Warning,
			count === 1
				? localize('onyx.endpointSecrets.migrationFailedOne', "Lodvane could not move 1 endpoint API key out of your settings into the system's secret storage ({0}). The key is still written in plain text in \"onyx.endpoints\", and Lodvane still uses it. Remove \"apiKey\" from that setting and run \"Lodvane: Set Endpoint API Key\" to store it securely.", reason)
				: localize('onyx.endpointSecrets.migrationFailedMany', "Lodvane could not move {0} endpoint API keys out of your settings into the system's secret storage ({1}). The keys are still written in plain text in \"onyx.endpoints\", and Lodvane still uses them. Remove \"apiKey\" from that setting and run \"Lodvane: Set Endpoint API Key\" to store them securely.", count, reason),
			[{
				label: localize('onyx.endpointSecrets.openSettings', "Open User Settings (JSON)"),
				run: () => this._commandService.executeCommand('workbench.action.openSettingsJson'),
			}],
		);
	}
}
