/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { mainWindow } from '../../../../base/browser/window.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IWorkbenchLayoutService, Parts } from '../../../services/layout/browser/layoutService.js';

/**
 * The narrowest the editor area gets before the secondary side bar gives up
 * room: about 60 columns of code in the default font.
 */
export const ONYX_MINIMUM_EDITOR_WIDTH = 480;

/** The secondary side bar's own minimum width (`minimumWidth` in auxiliaryBarPart.ts), which the layout service does not expose. */
const SECONDARY_SIDE_BAR_MINIMUM_WIDTH = 170;

/** What the secondary side bar does when the window narrows. */
export type SecondarySideBarYield =
	| { readonly kind: 'keep' }
	| { readonly kind: 'shrink'; readonly width: number }
	| { readonly kind: 'hide' };

/**
 * Upstream's grid gives the editor high layout priority, so when the window
 * narrows the editor absorbs the loss and the side bars keep their widths.
 * Onyx reverses that below a floor: the secondary side bar narrows first, down
 * to its own minimum, and if the editor is still short of the floor the side bar
 * is hidden. Pure, for tests.
 */
export function secondarySideBarYield(editorWidth: number, sideBarWidth: number, sideBarMinimumWidth: number, minimumEditorWidth = ONYX_MINIMUM_EDITOR_WIDTH): SecondarySideBarYield {
	const shortfall = minimumEditorWidth - editorWidth;
	if (shortfall <= 0) {
		return { kind: 'keep' };
	}
	if (sideBarWidth - shortfall >= sideBarMinimumWidth) {
		return { kind: 'shrink', width: sideBarWidth - shortfall };
	}
	return { kind: 'hide' };
}

/**
 * Whether a secondary side bar that was hidden for room can come back at
 * `width` without taking the editor below the floor. Pure, for tests.
 */
export function secondarySideBarCanReturn(editorWidth: number, width: number, minimumEditorWidth = ONYX_MINIMUM_EDITOR_WIDTH): boolean {
	return editorWidth - width >= minimumEditorWidth;
}

/**
 * Gives the editor priority in a narrow window (shell review, item 4). It acts
 * once at startup and then only when the window itself narrows or widens, never
 * on a layout the user started: opening the secondary side bar in a narrow
 * window keeps it open. As the window widens again, the side bar gets back the
 * width it gave up, and one it hid returns once there is room for its old width.
 * If something else shows the side bar again (the user's toggle, or the layout
 * restoring it), it still grows back as the window widens; a side bar hidden by
 * anything else is never shown again; and a width the user sets by hand wins.
 */
export class OnyxNarrowWindowContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.onyxNarrowWindow';

	private lastWindowWidth: number;
	/** The side bar's width before it first gave up room; undefined when it has nothing to get back. */
	private widthBeforeYield: number | undefined;
	/** Whether this hid the side bar for room, and so may show it again. */
	private hiddenForRoom = false;
	/** The width this last gave the side bar, or found after someone else showed it, to tell a later resize by the user. */
	private widthSet: number | undefined;
	/** Someone else showed or hid the side bar; take its width at the next layout, once the grid has laid it out. */
	private widthPending = false;
	private applying = false;

	constructor(
		@IWorkbenchLayoutService private readonly layoutService: IWorkbenchLayoutService,
	) {
		super();
		this.lastWindowWidth = layoutService.mainContainerDimension.width;
		this._register(layoutService.onDidChangePartVisibility(event => {
			if (event.partId === Parts.AUXILIARYBAR_PART && !this.applying) {
				// Someone else showed or hid it. Never show again what they hid, but keep
				// the width to give back if it is shown. The visibility event comes before
				// the grid lays out, so the width is read at the layout that follows.
				this.hiddenForRoom = false;
				this.widthSet = undefined;
				this.widthPending = true;
			}
		}));
		this._register(layoutService.onDidLayoutMainContainer(dimension => this.onWindowLayout(dimension.width)));
		// A window restored narrow never narrows: check once as if it just had.
		this.onWindowLayout(this.lastWindowWidth, true);
	}

	private onWindowLayout(windowWidth: number, atStartup = false): void {
		const narrowed = atStartup || windowWidth < this.lastWindowWidth;
		const widened = windowWidth > this.lastWindowWidth;
		this.lastWindowWidth = windowWidth;
		if (this.widthPending) {
			this.widthPending = false;
			this.widthSet = this.layoutService.isVisible(Parts.AUXILIARYBAR_PART) ? this.layoutService.getSize(Parts.AUXILIARYBAR_PART).width : undefined;
		}
		if ((!narrowed && !widened) || this.layoutService.isAuxiliaryBarMaximized() || !this.layoutService.isVisible(Parts.EDITOR_PART, mainWindow)) {
			return;
		}

		const editorWidth = this.layoutService.getSize(Parts.EDITOR_PART).width;
		const sideBarVisible = this.layoutService.isVisible(Parts.AUXILIARYBAR_PART);
		const sideBar = this.layoutService.getSize(Parts.AUXILIARYBAR_PART);

		if (sideBarVisible && this.widthSet !== undefined && sideBar.width !== this.widthSet) {
			this.widthBeforeYield = undefined; // the user resized it since
		}
		this.widthSet = undefined;

		if (narrowed && sideBarVisible) {
			const action = secondarySideBarYield(editorWidth, sideBar.width, SECONDARY_SIDE_BAR_MINIMUM_WIDTH);
			if (action.kind !== 'keep') {
				this.widthBeforeYield ??= sideBar.width;
			}
			if (action.kind === 'shrink') {
				this.setWidth(action.width, sideBar.height);
			} else if (action.kind === 'hide') {
				this.apply(() => this.layoutService.setPartHidden(true, Parts.AUXILIARYBAR_PART));
				this.hiddenForRoom = true;
			}
		} else if (widened && this.widthBeforeYield !== undefined) {
			const width = this.widthBeforeYield;
			if (!sideBarVisible) {
				if (this.hiddenForRoom && secondarySideBarCanReturn(editorWidth, width)) {
					this.widthBeforeYield = undefined;
					this.hiddenForRoom = false;
					this.apply(() => this.layoutService.setPartHidden(false, Parts.AUXILIARYBAR_PART));
					this.setWidth(width, this.layoutService.getSize(Parts.AUXILIARYBAR_PART).height);
				}
			} else {
				const grown = Math.min(width, sideBar.width + Math.max(0, editorWidth - ONYX_MINIMUM_EDITOR_WIDTH));
				if (grown === width) {
					this.widthBeforeYield = undefined;
				}
				if (grown !== sideBar.width) {
					this.setWidth(grown, sideBar.height);
				}
			}
		}
	}

	private setWidth(width: number, height: number): void {
		this.apply(() => this.layoutService.setSize(Parts.AUXILIARYBAR_PART, { width, height }));
		this.widthSet = width;
	}

	private apply(change: () => void): void {
		this.applying = true;
		try {
			change();
		} finally {
			this.applying = false;
		}
	}
}

registerWorkbenchContribution2(OnyxNarrowWindowContribution.ID, OnyxNarrowWindowContribution, WorkbenchPhase.AfterRestored);
