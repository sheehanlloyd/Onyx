/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { CancellationTokenSource } from '../../../../../base/common/cancellation.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { generateUuid } from '../../../../../base/common/uuid.js';
import { localize } from '../../../../../nls.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { INotificationService, Severity } from '../../../../../platform/notification/common/notification.js';
import { IOnyxDiscoveredModel, IOnyxEndpoint, IOnyxRuntimeService } from '../../../../../platform/onyxRuntime/common/onyxRuntime.js';
import { IProgressService, ProgressLocation } from '../../../../../platform/progress/common/progress.js';
import { IQuickInputService, IQuickPickItem, IQuickPickSeparator } from '../../../../../platform/quickinput/common/quickInput.js';
import { getOnyxConfiguredBaseUrls } from '../../common/onyxConfiguration.js';
import { formatSize, fitModel, IOnyxCatalogModel, ONYX_MODEL_CATALOG, recommendForMachine, toGigabytes } from '../../common/onyxModelCatalog.js';
import { IOnyxSpeculativeService } from '../compute/onyxSpeculativeService.js';
import { IOnyxModelService } from '../model/onyxLanguageModelProvider.js';
import { formatTally, IOnyxDatasheet } from '../../common/onyxDatasheet.js';
import { IOnyxModelProfile } from '../../common/onyxTypes.js';
import { IOnyxDatasheetService } from './onyxDatasheetService.js';

interface IModelPickItem extends IQuickPickItem {
	readonly catalogModel?: IOnyxCatalogModel;
}

/**
 * The model library: what is installed, what is worth installing on *this*
 * machine, and one click to get it. Model choice on a laptop is a memory
 * decision, so the machine's unified memory drives every recommendation
 * instead of a generic "recommended" badge.
 */
export class OnyxModelLibrary {

	constructor(
		@IOnyxRuntimeService private readonly _runtimeService: IOnyxRuntimeService,
		@IOnyxModelService private readonly _modelService: IOnyxModelService,
		@IQuickInputService private readonly _quickInputService: IQuickInputService,
		@IProgressService private readonly _progressService: IProgressService,
		@INotificationService private readonly _notificationService: INotificationService,
		@IOnyxSpeculativeService private readonly _speculativeService: IOnyxSpeculativeService,
		@IOnyxDatasheetService private readonly _datasheetService: IOnyxDatasheetService,
		@IConfigurationService private readonly _configurationService: IConfigurationService,
	) { }

	async show(): Promise<void> {
		const [machine, endpoints] = await Promise.all([
			this._runtimeService.getMachineProfile(),
			// The configured endpoints too: discovery watches what it was last asked for.
			this._runtimeService.discoverRuntimes(getOnyxConfiguredBaseUrls(this._configurationService)),
		]);
		const memoryGb = toGigabytes(machine.totalMemoryBytes);
		const tier = recommendForMachine(memoryGb);
		const known = this._modelService.getKnownModels();
		const discovered = known.map(model => model.discovered);
		// For each installed model: whether its profile comes from a measurement on this machine or from defaults (L5).
		const measurement = new Map(known.map(model => [model.discovered.id, measurementLabel(this._datasheetService.stored(model.key, model.discovered), model.profile)]));

		const picks = buildPicks(discovered, memoryGb, tier.recommended, id => measurement.get(id));
		picks.push({ type: 'separator', label: localize('onyx.models.speculative', "Speculative Decoding") });
		picks.push({
			id: 'onyx.pairDraft',
			label: localize('onyx.models.pairDraft', "Pair a Draft Model…"),
			description: localize('onyx.models.pairDraftDetail', "A small model drafts, the big one verifies — measured on this Mac before it is trusted"),
		});
		const selected = await this._quickInputService.pick<IModelPickItem>(picks, {
			title: localize('onyx.models.title', "Onyx model library"),
			placeHolder: localize('onyx.models.placeholder', "{0} unified memory · {1} — {2}", `${memoryGb} GB`, tier.label, tier.guidance),
			matchOnDescription: true,
			matchOnDetail: true,
		});

		if (selected?.id === 'onyx.pairDraft') {
			await this._speculativeService.pairAndMeasure();
			return;
		}
		if (!selected?.catalogModel || discovered.some(model => model.id === selected.catalogModel!.id)) {
			return;
		}
		await this._install(selected.catalogModel, endpoints);
	}

	private async _install(model: IOnyxCatalogModel, endpoints: readonly IOnyxEndpoint[]): Promise<void> {
		const ollama = endpoints.find(endpoint => endpoint.kind === 'ollama');
		if (!ollama) {
			// Every other runtime installs models its own way, so the honest
			// answer is the command, not a button that would silently do nothing.
			this._notificationService.notify({
				severity: Severity.Info,
				message: localize('onyx.models.noOllama', "Onyx can install models automatically only through Ollama. For other runtimes, load `{0}` the way that runtime expects.", model.id),
			});
			return;
		}

		const operationId = generateUuid();
		await this._progressService.withProgress({
			location: ProgressLocation.Notification,
			title: localize('onyx.models.pulling', "Downloading {0}", model.label),
			cancellable: true,
		}, async progress => {
			const store = new DisposableStore();
			const cancellation = new CancellationTokenSource();
			store.add(cancellation);
			try {
				let lastPercent = 0;
				store.add(this._runtimeService.onDidPullProgress(event => {
					if (event.operationId !== operationId || event.done) {
						return;
					}
					const percent = event.totalBytes ? Math.floor((event.completedBytes ?? 0) / event.totalBytes * 100) : undefined;
					progress.report({
						message: percent !== undefined ? `${event.status} · ${percent}%` : event.status,
						increment: percent !== undefined ? percent - lastPercent : undefined,
					});
					if (percent !== undefined) {
						lastPercent = percent;
					}
				}));
				await this._runtimeService.pullModel(operationId, ollama.baseUrl, model.id);
			} finally {
				store.dispose();
			}
		}, () => this._runtimeService.cancel(operationId));

		await this._modelService.refresh();
		const nowInstalled = this._modelService.getKnownModels().some(known => known.discovered.id === model.id);
		this._notificationService.notify({
			severity: nowInstalled ? Severity.Info : Severity.Warning,
			message: nowInstalled
				? localize('onyx.models.installed', "{0} is ready. Onyx will route to it when it is the best fit.", model.label)
				: localize('onyx.models.installFailed', "{0} did not finish downloading. Check that Ollama is still running.", model.label),
		});
	}
}

/**
 * One phrase on where an installed model's profile comes from (L5): measured
 * on this machine, with what was measured; measured once and no longer used,
 * with why; or never measured, so the profile is defaults.
 */
export function measurementLabel(stored: { readonly datasheet: IOnyxDatasheet; readonly stale: string | undefined } | undefined, profile: IOnyxModelProfile): string {
	if (!stored) {
		return localize('onyx.models.notMeasured', "Not measured: profile uses defaults");
	}
	const date = stored.datasheet.measuredAt.slice(0, 10);
	if (stored.stale) {
		return localize('onyx.models.measurementStale', "Measured {0}, not used: {1}. Profile uses defaults", date, stored.stale);
	}
	const measured = [
		profile.provenance?.toolCallQuality === 'measured' ? localize('onyx.models.measured.toolCalls', "tool calls {0}", formatTally(stored.datasheet.nativeToolCalls)) : undefined,
		profile.provenance?.schemaEnforcement === 'measured' ? (profile.runtimeEnforcesSchema ? localize('onyx.models.measured.schema', "schema enforced") : localize('onyx.models.measured.noSchema', "schema not enforced")) : undefined,
		profile.provenance?.contextLength === 'measured' ? localize('onyx.models.measured.context', "context {0} tokens", profile.contextLength) : undefined,
	].filter(Boolean);
	return measured.length
		? localize('onyx.models.measured', "Measured {0}: {1}; the rest of the profile is defaults", date, measured.join(', '))
		: localize('onyx.models.measuredNothingUsed', "Measured {0}: nothing with enough trials to use; profile uses defaults", date);
}

/**
 * Groups the catalog into what is already here, what this machine should run
 * next, and what it cannot run — so the list answers "what should I do?"
 * rather than listing every model with equal weight. Installed models that are
 * not in the curated catalog still appear: what is actually on the machine is
 * the one section that must never be incomplete.
 */
export function buildPicks(discovered: readonly IOnyxDiscoveredModel[], memoryGb: number, recommended: readonly string[], measurement: (modelId: string) => string | undefined = () => undefined): (IModelPickItem | IQuickPickSeparator)[] {
	const picks: (IModelPickItem | IQuickPickSeparator)[] = [];
	const installed = new Set(discovered.map(model => model.id));
	const installedModels = ONYX_MODEL_CATALOG.filter(model => installed.has(model.id));
	const uncatalogued = discovered.filter(model => !ONYX_MODEL_CATALOG.some(entry => entry.id === model.id));
	const others = ONYX_MODEL_CATALOG.filter(model => !installed.has(model.id));
	const isRecommended = (model: IOnyxCatalogModel) => recommended.includes(model.id);

	if (installedModels.length || uncatalogued.length) {
		picks.push({ type: 'separator', label: localize('onyx.models.installedGroup', "Installed") });
		// What is known about how an installed model behaves, measured or not, follows its own description.
		const withMeasurement = (pick: IModelPickItem, modelId: string): IModelPickItem => {
			const label = measurement(modelId);
			return label ? { ...pick, detail: pick.detail ? `${pick.detail} · ${label}` : label } : pick;
		};
		for (const model of installedModels) {
			picks.push(withMeasurement(toPick(model, memoryGb, true, isRecommended(model)), model.id));
		}
		for (const model of uncatalogued) {
			picks.push(withMeasurement(toDiscoveredPick(model), model.id));
		}
	}

	const suggested = others.filter(isRecommended);
	if (suggested.length) {
		picks.push({ type: 'separator', label: localize('onyx.models.recommendedGroup', "Recommended for {0} GB", memoryGb) });
		for (const model of suggested) {
			picks.push(toPick(model, memoryGb, false, true));
		}
	}

	const rest = others.filter(model => !isRecommended(model));
	if (rest.length) {
		picks.push({ type: 'separator', label: localize('onyx.models.otherGroup', "Also available") });
		for (const model of rest) {
			picks.push(toPick(model, memoryGb, false, false));
		}
	}

	return picks;
}

function toPick(model: IOnyxCatalogModel, memoryGb: number, isInstalled: boolean, isRecommended: boolean): IModelPickItem {
	const fit = fitModel(model, memoryGb);
	const badges = [
		roleLabel(model.role),
		formatSize(model.downloadGb),
		model.quantization,
		fit === 'tooLarge' ? localize('onyx.models.tooLarge', "needs more memory") : undefined,
		fit === 'tight' ? localize('onyx.models.tight', "tight fit") : undefined,
	].filter(Boolean).join(' · ');

	return {
		label: isInstalled ? `$(check) ${model.label}` : (isRecommended ? `$(star-full) ${model.label}` : model.label),
		description: badges,
		detail: isInstalled ? localize('onyx.models.alreadyInstalled', "Installed — {0}", model.note) : model.note,
		catalogModel: model,
	};
}

/** An installed model outside the curated catalog, described from discovery metadata alone. */
function toDiscoveredPick(model: IOnyxDiscoveredModel): IModelPickItem {
	const badges = [
		model.parameterB !== undefined ? localize('onyx.models.params', "{0}B parameters", model.parameterB) : undefined,
		model.quantization,
		model.contextLength !== undefined ? localize('onyx.models.context', "{0}K context", Math.round(model.contextLength / 1024)) : undefined,
	].filter(Boolean).join(' · ');
	return {
		label: `$(check) ${model.id}`,
		description: badges,
		detail: localize('onyx.models.discoveredDetail', "Installed on {0}", model.baseUrl),
	};
}

function roleLabel(role: IOnyxCatalogModel['role']): string {
	switch (role) {
		case 'autocomplete': return localize('onyx.models.role.autocomplete', "autocomplete");
		case 'agent': return localize('onyx.models.role.agent', "agent");
		case 'chat': return localize('onyx.models.role.chat', "chat");
	}
}
