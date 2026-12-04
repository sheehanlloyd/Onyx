/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import '../media/onyxControlPlane.css';
import '../media/onyxChanges.css';
import '../media/onyxInk.css';
import '../onyxColors.js';
import { Codicon } from '../../../../../base/common/codicons.js';
import { KeyCode, KeyMod } from '../../../../../base/common/keyCodes.js';
import { localize, localize2 } from '../../../../../nls.js';
import { registerIcon } from '../../../../../platform/theme/common/iconRegistry.js';
import { Registry } from '../../../../../platform/registry/common/platform.js';
import { SyncDescriptor } from '../../../../../platform/instantiation/common/descriptors.js';
import { ViewPaneContainer } from '../../../../browser/parts/views/viewPaneContainer.js';
import { Extensions as ViewExtensions, IViewContainersRegistry, IViewDescriptorService, IViewsRegistry, ViewContainer, ViewContainerLocation } from '../../../../common/views.js';
import { giveViewTheRoom, OnyxChangesViewPane } from '../changes/onyxChangesView.js';
import { IOnyxChangeSetService, stagedByRun } from '../changes/onyxChangeSetService.js';
import { IOnyxTerminalService } from '../terminal/onyxTerminalTool.js';
import { whatIsWaiting } from '../../common/onyxWaiting.js';
import { Action2, registerAction2 } from '../../../../../platform/actions/common/actions.js';
import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IViewsService } from '../../../../services/views/common/viewsService.js';
import * as aria from '../../../../../base/browser/ui/aria/aria.js';
import { IOnyxControlPlaneService } from './onyxControlPlaneService.js';
import { OnyxRunControl, runToControl } from '../../common/onyxRunControl.js';
import { IQuickInputService } from '../../../../../platform/quickinput/common/quickInput.js';
import { Disposable } from '../../../../../base/common/lifecycle.js';
import { IContextKeyService, RawContextKey } from '../../../../../platform/contextkey/common/contextkey.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../../common/contributions.js';
import { OnyxActivityViewPane } from './onyxActivityView.js';
import { OnyxComputeViewPane } from './onyxComputeView.js';
import { OnyxContextBudgetViewPane } from './onyxContextBudgetView.js';
import { OnyxInspectorViewPane } from './onyxInspectorView.js';

export const ONYX_CONTROL_PLANE_CONTAINER_ID = 'workbench.panel.onyxControlPlane';

const onyxViewIcon = registerIcon('onyx-control-plane-icon', Codicon.pulse, localize('onyxViewIcon', "Icon of the Onyx control plane view."));

const container: ViewContainer = Registry.as<IViewContainersRegistry>(ViewExtensions.ViewContainersRegistry).registerViewContainer({
	id: ONYX_CONTROL_PLANE_CONTAINER_ID,
	title: localize2('onyx.controlPlane.title', "Onyx Control Plane"),
	icon: onyxViewIcon,
	ctorDescriptor: new SyncDescriptor(ViewPaneContainer, [ONYX_CONTROL_PLANE_CONTAINER_ID, { mergeViewWithContainerWhenSingleView: false }]),
	storageId: ONYX_CONTROL_PLANE_CONTAINER_ID,
	hideIfEmpty: false,
	order: 2,
}, ViewContainerLocation.AuxiliaryBar, { doNotRegisterOpenCommand: false });

Registry.as<IViewsRegistry>(ViewExtensions.ViewsRegistry).registerViews([
	{
		id: OnyxActivityViewPane.ID,
		name: localize2('onyx.activity.name', "Agent Activity"),
		containerIcon: onyxViewIcon,
		ctorDescriptor: new SyncDescriptor(OnyxActivityViewPane),
		canToggleVisibility: true,
		canMoveView: true,
		order: 1,
		weight: 60,
		openCommandActionDescriptor: {
			id: 'onyx.openControlPlane',
			title: localize2('onyx.openControlPlane', "Open Onyx Control Plane"),
			keybindings: { primary: KeyMod.CtrlCmd | KeyMod.WinCtrl | KeyCode.KeyO },
			order: 2,
		},
	},
	{
		id: OnyxChangesViewPane.ID,
		name: localize2('onyx.changes.name', "Onyx Changes"),
		containerIcon: onyxViewIcon,
		ctorDescriptor: new SyncDescriptor(OnyxChangesViewPane),
		canToggleVisibility: true,
		canMoveView: true,
		order: 2,
		weight: 30,
	},
	{
		id: OnyxContextBudgetViewPane.ID,
		name: localize2('onyx.budget.name', "Context Budget"),
		containerIcon: onyxViewIcon,
		ctorDescriptor: new SyncDescriptor(OnyxContextBudgetViewPane),
		canToggleVisibility: true,
		canMoveView: true,
		order: 3,
		weight: 20,
	},
	{
		id: OnyxComputeViewPane.ID,
		name: localize2('onyx.compute.name', "Compute"),
		containerIcon: onyxViewIcon,
		ctorDescriptor: new SyncDescriptor(OnyxComputeViewPane),
		canToggleVisibility: true,
		canMoveView: true,
		order: 4,
		weight: 20,
	},
	{
		id: OnyxInspectorViewPane.ID,
		name: localize2('onyx.inspector.name', "Inspector"),
		containerIcon: onyxViewIcon,
		ctorDescriptor: new SyncDescriptor(OnyxInspectorViewPane),
		canToggleVisibility: true,
		canMoveView: true,
		collapsed: true,
		order: 5,
		weight: 30,
	},
], container);

/** True once the user has accepted a proposed change in this window, from the Changes view or inline edit. */
export const OnyxHasAcceptedProposalContext = new RawContextKey<boolean>('onyxHasAcceptedProposal', false, localize('onyxHasAcceptedProposal', "Whether the user has accepted a proposed change in this window."));

/** Sets {@link OnyxHasAcceptedProposalContext} on the first accepted hunk; every accept goes through the change set service. */
class OnyxAcceptedProposalContribution extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.onyxAcceptedProposal';

	constructor(
		@IOnyxChangeSetService changeSetService: IOnyxChangeSetService,
		@IContextKeyService contextKeyService: IContextKeyService,
	) {
		super();
		const hasAccepted = OnyxHasAcceptedProposalContext.bindTo(contextKeyService);
		const listener = this._register(changeSetService.onDidApply(() => {
			hasAccepted.set(true);
			listener.dispose();
		}));
	}
}

registerWorkbenchContribution2(OnyxAcceptedProposalContribution.ID, OnyxAcceptedProposalContribution, WorkbenchPhase.AfterRestored);

/**
 * Takes the user to what is waiting for their decision (improvement c.2): an open approval is a dialog that already
 * has focus, so it is announced; otherwise the first staged hunk in Onyx Changes. When nothing waits, it says so.
 */
registerAction2(class FocusOnyxWaitingAction extends Action2 {
	constructor() {
		super({
			id: 'onyx.focusWaiting',
			title: localize2('onyx.focusWaiting', "Onyx: Go to What Is Waiting for You"),
			f1: true,
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const changeSetService = accessor.get(IOnyxChangeSetService);
		const terminalService = accessor.get(IOnyxTerminalService);
		const viewsService = accessor.get(IViewsService);
		const viewDescriptorService = accessor.get(IViewDescriptorService);
		const waiting = whatIsWaiting({
			approvalRuns: terminalService.waitingRuns.get(),
			stagedByRun: stagedByRun(changeSetService.files.get()),
			runs: [],
		});
		if (waiting.approvals > 0) {
			aria.alert(waiting.approvals === 1
				? localize('onyx.focusWaiting.approval.one', "A command is waiting for your approval in the open dialog.")
				: localize('onyx.focusWaiting.approval', "{0} commands are waiting for your approval; the first is in the open dialog.", waiting.approvals));
			return;
		}
		if (waiting.hunks > 0) {
			const view = await viewsService.openView<OnyxChangesViewPane>(OnyxChangesViewPane.ID, true);
			// The hunk is on show without scrolling: Changes is expanded and the other views of wherever it is
			// (the control plane, unless the user moved it) fold to their headers.
			const location = viewDescriptorService.getViewContainerByViewId(OnyxChangesViewPane.ID);
			const container = location ? viewsService.getActiveViewPaneContainerWithId(location.id) : null;
			if (container) {
				giveViewTheRoom(container.views, OnyxChangesViewPane.ID);
			}
			view?.focusHunk(1);
			return;
		}
		aria.status(localize('onyx.focusWaiting.nothing', "Nothing is waiting for you."));
	}
});

/**
 * Run control from the keyboard and the Command Palette, not only from the run header's buttons: each acts on
 * the selected run when it can, otherwise on the most recent run that can, and says so when no run can.
 */
function registerRunControl(control: OnyxRunControl, title: ReturnType<typeof localize2>): void {
	registerAction2(class extends Action2 {
		constructor() {
			super({ id: `onyx.run.${control}`, title, f1: true });
		}
		async run(accessor: ServicesAccessor): Promise<void> {
			const controlPlaneService = accessor.get(IOnyxControlPlaneService);
			const quickInputService = accessor.get(IQuickInputService);
			const runs = controlPlaneService.runs.get().map(run => ({ runId: run.runId, status: run.status.get() }));
			const runId = runToControl(control, runs, controlPlaneService.selectedRun.get()?.runId);
			if (!runId) {
				aria.status(localize('onyx.run.control.none', "No agent run can take that now."));
				return;
			}
			switch (control) {
				case 'pause': controlPlaneService.pause(runId); break;
				case 'resume': controlPlaneService.resume(runId); break;
				case 'stop': controlPlaneService.stop(runId); break;
				case 'redirect': {
					const instruction = await quickInputService.input({
						prompt: localize('onyx.activity.redirectPrompt', "Tell the agent what to do differently. It is applied before its next step."),
						placeHolder: localize('onyx.activity.redirectPlaceholder', "e.g. Stop editing tests, focus on the parser first"),
					});
					if (instruction) {
						controlPlaneService.redirect(runId, instruction);
					}
					break;
				}
			}
		}
	});
}

registerRunControl('pause', localize2('onyx.run.pause', "Onyx: Pause Agent Run"));
registerRunControl('resume', localize2('onyx.run.resume', "Onyx: Resume Agent Run"));
registerRunControl('stop', localize2('onyx.run.stop', "Onyx: Stop Agent Run"));
registerRunControl('redirect', localize2('onyx.run.redirect', "Onyx: Redirect Agent Run"));
