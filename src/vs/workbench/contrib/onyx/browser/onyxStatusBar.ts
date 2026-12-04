/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../../base/common/lifecycle.js';
import { autorun } from '../../../../base/common/observable.js';
import { localize } from '../../../../nls.js';
import { IProductService } from '../../../../platform/product/common/productService.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { themeColorFromId } from '../../../../base/common/themables.js';
import { IStatusbarEntry, IStatusbarEntryAccessor, IStatusbarService, StatusbarAlignment } from '../../../services/statusbar/browser/statusbar.js';
import { IOnyxControlPlaneService } from './controlPlane/onyxControlPlaneService.js';
import { IOnyxModelService } from './model/onyxLanguageModelProvider.js';
import { IOnyxChangeSetService } from './changes/onyxChangeSetService.js';
import { onyxAccentForeground } from './onyxColors.js';
import { IOnyxTerminalService } from './terminal/onyxTerminalTool.js';
import { IOnyxDatasheetService } from './models/onyxDatasheetService.js';

/** The id of upstream's chat status item (`chatStatusEntry.ts`). */
const UPSTREAM_CHAT_STATUS_ENTRY_ID = 'chat.statusBarEntry';
/** Set once Rockling has hidden that item for this profile. */
const COPILOT_STATUS_HIDDEN_KEY = 'onyx.status.copilotEntryHidden';

/**
 * Always-visible presence in the status bar: how many local models are
 * available, and live generation throughput while a request is in flight.
 * Clicking opens the control plane. A second item appears only while edits
 * wait for the user's decision; it is the one status item drawn in the
 * decision accent (docs/brand/IDENTITY.md: gold means "you decide").
 */
export class OnyxStatusBarContribution extends Disposable {

	static readonly ID = 'workbench.contrib.onyxStatusBar';

	private readonly _entry: IStatusbarEntryAccessor;
	private _reviewEntry: IStatusbarEntryAccessor | undefined;
	private _waitingEntry: IStatusbarEntryAccessor | undefined;

	constructor(
		@IStatusbarService statusbarService: IStatusbarService,
		@IOnyxControlPlaneService private readonly _controlPlaneService: IOnyxControlPlaneService,
		@IOnyxModelService private readonly _modelService: IOnyxModelService,
		@IOnyxChangeSetService changeSetService: IOnyxChangeSetService,
		@IProductService private readonly _productService: IProductService,
		@IOnyxTerminalService terminalService: IOnyxTerminalService,
		@IOnyxDatasheetService private readonly _datasheetService: IOnyxDatasheetService,
		@IStorageService storageService: IStorageService,
	) {
		super();
		// Upstream's chat status item is the Copilot icon and a Copilot quota dashboard; this product has no
		// Copilot. It is hidden once a profile, through the status bar's own visibility, so a user who shows it
		// again from the status bar's menu keeps it shown.
		if (!storageService.getBoolean(COPILOT_STATUS_HIDDEN_KEY, StorageScope.PROFILE, false)) {
			statusbarService.updateEntryVisibility(UPSTREAM_CHAT_STATUS_ENTRY_ID, false);
			storageService.store(COPILOT_STATUS_HIDDEN_KEY, true, StorageScope.PROFILE, StorageTarget.USER);
		}
		this._entry = this._register(statusbarService.addEntry(this._props(), 'onyx.status', StatusbarAlignment.RIGHT, 100));
		this._register(autorun(reader => {
			this._controlPlaneService.compute.read(reader);
			this._entry.update(this._props());
		}));
		this._register(this._modelService.onDidChangeModels(() => this._entry.update(this._props())));
		this._register(this._datasheetService.onDidChange(() => this._entry.update(this._props())));
		this._register(autorun(reader => {
			const files = changeSetService.files.read(reader).length;
			if (files === 0) {
				this._reviewEntry?.dispose();
				this._reviewEntry = undefined;
				return;
			}
			const props = this._reviewProps(files);
			if (this._reviewEntry) {
				this._reviewEntry.update(props);
			} else {
				this._reviewEntry = statusbarService.addEntry(props, 'onyx.status.review', StatusbarAlignment.RIGHT, 101);
			}
		}));
		this._register(autorun(reader => {
			const waiting = terminalService.waitingForApproval.read(reader);
			if (waiting === 0) {
				this._waitingEntry?.dispose();
				this._waitingEntry = undefined;
				return;
			}
			const props = this._waitingProps(waiting);
			if (this._waitingEntry) {
				this._waitingEntry.update(props);
			} else {
				this._waitingEntry = statusbarService.addEntry(props, 'onyx.status.waiting', StatusbarAlignment.RIGHT, 102);
			}
		}));
		this._register({
			dispose: () => {
				this._reviewEntry?.dispose();
				this._waitingEntry?.dispose();
			}
		});
	}

	private _reviewProps(files: number): IStatusbarEntry {
		const text = files === 1
			? localize('onyx.status.review.one', "1 file to review")
			: localize('onyx.status.review', "{0} files to review", files);
		const tooltip = localize('onyx.status.review.tooltip', "Proposed edits are waiting for your decision. Nothing is applied until you accept it. Click to open {0} Changes.", this._productService.nameShort);
		return {
			name: localize('onyx.status.review.name', "Proposed Changes to Review"),
			text: `$(diff) ${text}`,
			ariaLabel: text,
			tooltip,
			color: themeColorFromId(onyxAccentForeground),
			command: 'onyx.focusWaiting',
		};
	}

	private _waitingProps(waiting: number): IStatusbarEntry {
		const text = waiting === 1
			? localize('onyx.status.waiting.one', "1 command waiting for you")
			: localize('onyx.status.waiting', "{0} commands waiting for you", waiting);
		return {
			name: localize('onyx.status.waiting.name', "Commands Waiting for Approval"),
			text: `$(terminal) ${text}`,
			ariaLabel: text,
			tooltip: localize('onyx.status.waiting.tooltip', "The model proposed a command. It runs only if you choose Run Once."),
			color: themeColorFromId(onyxAccentForeground),
			command: 'onyx.focusWaiting',
		};
	}

	private _props(): IStatusbarEntry {
		const compute = this._controlPlaneService.compute.get();
		const models = this._modelService.getKnownModels();
		const modelCount = models.length;
		const measured = models.filter(model => this._datasheetService.current(model.key, model.discovered) !== undefined).length;
		// No icon and nothing that moves while idle: the status bar is calm. The accent is for decisions only.
		const text = compute.inFlight
			? (compute.tokensPerSecond !== undefined ? localize('onyx.status.tokensPerSecond', "{0} tok/s", Math.round(compute.tokensPerSecond)) : localize('onyx.status.generating', "generating…"))
			: `${this._productService.nameShort}${modelCount === 0 ? '' : ` · ${describeMeasured(measured, modelCount)}`}`;
		const tooltip = modelCount === 0
			? localize('onyx.status.noModels', "{0} — no local models found. Start Ollama, LM Studio, llama.cpp or vLLM.", this._productService.nameShort)
			: localize('onyx.status.models', "{0} — {1} local models ready, {2}. Click to open the control plane.", this._productService.nameShort, modelCount, describeMeasured(measured, modelCount));
		return {
			name: localize('onyx.status.name', "Local Models"),
			text,
			ariaLabel: tooltip,
			tooltip,
			command: 'onyx.openControlPlane',
		};
	}
}

/**
 * Whether the local models have a datasheet (SURFACES.md item 7): "measured" or "not measured" for one model,
 * how many of them for several. Neutral words, no accent: a missing datasheet is not a decision.
 */
export function describeMeasured(measured: number, models: number): string {
	if (models === 1) {
		return measured === 1 ? localize('onyx.status.measured', "measured") : localize('onyx.status.notMeasured', "not measured");
	}
	return measured === 0
		? localize('onyx.status.noneMeasured', "not measured")
		: localize('onyx.status.someMeasured', "{0} of {1} measured", measured, models);
}
