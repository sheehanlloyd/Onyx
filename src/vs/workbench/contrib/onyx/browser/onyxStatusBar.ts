/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../../base/common/lifecycle.js';
import { autorun } from '../../../../base/common/observable.js';
import { localize } from '../../../../nls.js';
import { IProductService } from '../../../../platform/product/common/productService.js';
import { themeColorFromId } from '../../../../base/common/themables.js';
import { IStatusbarEntry, IStatusbarEntryAccessor, IStatusbarService, StatusbarAlignment } from '../../../services/statusbar/browser/statusbar.js';
import { IOnyxControlPlaneService } from './controlPlane/onyxControlPlaneService.js';
import { IOnyxModelService } from './model/onyxLanguageModelProvider.js';
import { IOnyxChangeSetService } from './changes/onyxChangeSetService.js';
import { onyxAccentForeground } from './onyxColors.js';
import { OnyxChangesViewPane } from './changes/onyxChangesView.js';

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

	constructor(
		@IStatusbarService statusbarService: IStatusbarService,
		@IOnyxControlPlaneService private readonly _controlPlaneService: IOnyxControlPlaneService,
		@IOnyxModelService private readonly _modelService: IOnyxModelService,
		@IOnyxChangeSetService changeSetService: IOnyxChangeSetService,
		@IProductService private readonly _productService: IProductService,
	) {
		super();
		this._entry = this._register(statusbarService.addEntry(this._props(), 'onyx.status', StatusbarAlignment.RIGHT, 100));
		this._register(autorun(reader => {
			this._controlPlaneService.compute.read(reader);
			this._entry.update(this._props());
		}));
		this._register(this._modelService.onDidChangeModels(() => this._entry.update(this._props())));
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
		this._register({ dispose: () => this._reviewEntry?.dispose() });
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
			command: `${OnyxChangesViewPane.ID}.focus`,
		};
	}

	private _props(): IStatusbarEntry {
		const compute = this._controlPlaneService.compute.get();
		const modelCount = this._modelService.getKnownModels().length;
		const text = compute.inFlight
			? `$(pulse) ${compute.tokensPerSecond !== undefined ? `${Math.round(compute.tokensPerSecond)} tok/s` : localize('onyx.status.generating', "generating…")}`
			: `$(pulse) ${this._productService.nameShort}`;
		const tooltip = modelCount === 0
			? localize('onyx.status.noModels', "{0} — no local models found. Start Ollama, LM Studio, llama.cpp or vLLM.", this._productService.nameShort)
			: localize('onyx.status.models', "{0} — {1} local models ready. Click to open the control plane.", this._productService.nameShort, modelCount);
		return {
			name: localize('onyx.status.name', "Local Models"),
			text,
			ariaLabel: tooltip,
			tooltip,
			command: 'onyx.openControlPlane',
		};
	}
}
