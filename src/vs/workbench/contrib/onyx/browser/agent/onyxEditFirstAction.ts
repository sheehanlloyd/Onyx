/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable, DisposableMap, DisposableStore, toDisposable } from '../../../../../base/common/lifecycle.js';
import { autorun } from '../../../../../base/common/observable.js';
import { URI } from '../../../../../base/common/uri.js';
import { localize2 } from '../../../../../nls.js';
import { Action2, MenuId, registerAction2 } from '../../../../../platform/actions/common/actions.js';
import { RawContextKey } from '../../../../../platform/contextkey/common/contextkey.js';
import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { registerWorkbenchContribution2, IWorkbenchContribution, WorkbenchPhase } from '../../../../common/contributions.js';
import { IChatExecuteActionContext } from '../../../chat/browser/actions/chatExecuteActions.js';
import { IChatWidget, IChatWidgetService } from '../../../chat/browser/chat.js';
import { runtimeEnforcesSchema } from '../../common/onyxDatasheet.js';
import { editFirstRequestMetadata, editFirstUnavailable, ONYX_TRY_EDIT_FIRST_COMMAND_ID } from '../../common/onyxEditFirst.js';
import { ONYX_VENDOR } from '../../common/onyxTypes.js';
import { IOnyxModelService } from '../model/onyxLanguageModelProvider.js';

/** Whether the chat input holds a request edit-first is offered for: a change asked for, on the measured 7B, on a runtime that enforces a schema. */
const ONYX_EDIT_FIRST_OFFERED = new RawContextKey<boolean>('onyxEditFirstOffered', false);

/**
 * "Try Edit-First for This Request" (`onyxEditFirst.ts`). From the chat
 * input's send menu it sends what is typed; from the button after a run that
 * proposed nothing it sends that run's request again. Either way the one
 * request carries the ask in its metadata, and nothing else changes: no
 * setting, no state. The agent loop checks again, at run time, whether it
 * can be used, and the run's timeline and trace say what happened.
 */
class TryEditFirstAction extends Action2 {
	constructor() {
		super({
			id: ONYX_TRY_EDIT_FIRST_COMMAND_ID,
			title: localize2('onyx.editFirst.action', "Try Edit-First for This Request"),
			f1: false,
			precondition: ONYX_EDIT_FIRST_OFFERED,
			menu: {
				id: MenuId.ChatExecuteSecondary,
				group: 'navigation',
				order: 50,
				when: ONYX_EDIT_FIRST_OFFERED,
			},
		});
	}

	override async run(accessor: ServicesAccessor, ...args: unknown[]): Promise<void> {
		const widgetService = accessor.get(IChatWidgetService);
		const [first, second] = args;
		if (URI.isUri(first) && typeof second === 'string') {
			// The button after a run: that run's request, as it was asked, and the input left as it is.
			await widgetService.getWidgetBySessionResource(first)?.acceptInput(second, { metadata: editFirstRequestMetadata(), preserveInput: true, storeToHistory: false });
			return;
		}
		const widget = (first as IChatExecuteActionContext | undefined)?.widget ?? widgetService.lastFocusedWidget;
		await widget?.acceptInput(undefined, { metadata: editFirstRequestMetadata() });
	}
}

registerAction2(TryEditFirstAction);

/** Keeps each chat input's `onyxEditFirstOffered` current as its text and its selected model change. */
export class OnyxEditFirstOfferContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.onyxEditFirstOffer';

	private readonly _widgets = this._register(new DisposableMap<IChatWidget>());

	constructor(
		@IChatWidgetService chatWidgetService: IChatWidgetService,
		@IOnyxModelService private readonly _modelService: IOnyxModelService,
	) {
		super();
		for (const widget of chatWidgetService.getAllWidgets()) {
			this._track(widget);
		}
		this._register(chatWidgetService.onDidAddWidget(widget => this._track(widget)));
		this._register(chatWidgetService.onDidRemoveWidget(widget => this._widgets.deleteAndDispose(widget)));
	}

	private _track(widget: IChatWidget): void {
		if (this._widgets.has(widget)) {
			return;
		}
		const store = new DisposableStore();
		const offered = ONYX_EDIT_FIRST_OFFERED.bindTo(widget.scopedContextKeyService);
		const update = () => offered.set(this._offered(widget));
		store.add(widget.inputEditor.onDidChangeModelContent(update));
		store.add(this._modelService.onDidChangeModels(update));
		store.add(autorun(reader => {
			widget.input.selectedLanguageModel.read(reader);
			update();
		}));
		store.add(toDisposable(() => offered.reset()));
		this._widgets.set(widget, store);
	}

	private _offered(widget: IChatWidget): boolean {
		const identifier = widget.input.selectedLanguageModel.get()?.identifier;
		const known = identifier?.startsWith(`${ONYX_VENDOR}:`) ? this._modelService.getKnownModel(identifier.slice(ONYX_VENDOR.length + 1)) : undefined;
		if (!known) {
			return false;
		}
		return editFirstUnavailable({
			request: widget.getInput(),
			model: known.discovered,
			runtimeEnforcesSchema: runtimeEnforcesSchema(known.profile, known.discovered.supportsJsonSchema),
		}) === undefined;
	}
}

registerWorkbenchContribution2(OnyxEditFirstOfferContribution.ID, OnyxEditFirstOfferContribution, WorkbenchPhase.AfterRestored);
