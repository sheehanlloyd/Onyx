/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { IDimension } from '../../../../../base/browser/dom.js';
import { IViewSize } from '../../../../../base/browser/ui/grid/grid.js';
import { Emitter } from '../../../../../base/common/event.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IPartVisibilityChangeEvent, Parts } from '../../../../services/layout/browser/layoutService.js';
import { TestLayoutService } from '../../../../test/browser/workbenchTestServices.js';
import { OnyxNarrowWindowContribution, secondarySideBarCanReturn, secondarySideBarYield } from '../../browser/onyxNarrowWindow.js';

/** A window as wide as the test says: fixed chrome (activity bar and side bar), the secondary side bar, and the editor in what is left. */
class FakeWindowLayout extends TestLayoutService {

	private readonly layoutEmitter: Emitter<IDimension>;
	private readonly visibilityEmitter: Emitter<IPartVisibilityChangeEvent>;
	override onDidLayoutMainContainer;
	override readonly onDidChangePartVisibility;

	sideBarVisible = true;

	constructor(store: DisposableStore, windowWidth: number, public sideBarWidth: number, private readonly chromeWidth = 258) {
		super();
		this.layoutEmitter = store.add(new Emitter<IDimension>());
		this.visibilityEmitter = store.add(new Emitter<IPartVisibilityChangeEvent>());
		this.onDidLayoutMainContainer = this.layoutEmitter.event;
		this.onDidChangePartVisibility = this.visibilityEmitter.event;
		this.mainContainerDimension = { width: windowWidth, height: 700 };
	}

	override isVisible(part: Parts): boolean {
		return part === Parts.AUXILIARYBAR_PART ? this.sideBarVisible : true;
	}

	override getSize(part: Parts): IViewSize {
		if (part === Parts.AUXILIARYBAR_PART) {
			return { width: this.sideBarWidth, height: 700 };
		}
		return { width: this.mainContainerDimension.width - this.chromeWidth - (this.sideBarVisible ? this.sideBarWidth : 0), height: 700 };
	}

	override setSize(part: Parts, size: IViewSize): void {
		if (part === Parts.AUXILIARYBAR_PART) {
			this.sideBarWidth = size.width;
		}
	}

	override async setPartHidden(hidden: boolean, part: Parts): Promise<void> {
		if (part === Parts.AUXILIARYBAR_PART) {
			this.sideBarVisible = !hidden;
			this.visibilityEmitter.fire({ partId: part, visible: !hidden });
			this.layoutEmitter.fire(this.mainContainerDimension); // as the workbench does once the grid has laid out
		}
	}

	resizeWindow(width: number): void {
		this.mainContainerDimension = { width, height: 700 };
		this.layoutEmitter.fire(this.mainContainerDimension);
	}

	/** What the window shows now. */
	state(): string {
		return `editor ${this.getSize(Parts.EDITOR_PART).width}, secondary side bar ${this.sideBarVisible ? this.sideBarWidth : 'hidden'}`;
	}
}

suite('OnyxNarrowWindow', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	test('below the floor the secondary side bar narrows to its minimum, then hides; it comes back only with room to spare', () => {
		assert.deepStrictEqual({
			roomy: secondarySideBarYield(600, 300, 170),
			short: secondarySideBarYield(440, 300, 170),
			tooShort: secondarySideBarYield(300, 300, 170),
			returnsWithRoom: secondarySideBarCanReturn(800, 300),
			staysAwayWithout: secondarySideBarCanReturn(700, 300),
		}, {
			roomy: { kind: 'keep' },
			short: { kind: 'shrink', width: 260 },
			tooShort: { kind: 'hide' },
			returnsWithRoom: true,
			staysAwayWithout: false,
		});
	});

	test('a narrowing window gives the editor priority, and widening gives the side bar back its width', () => {
		const layout = new FakeWindowLayout(store.add(new DisposableStore()), 1440, 300);
		store.add(new OnyxNarrowWindowContribution(layout));
		const states = [layout.state()];
		for (const width of [1100, 1000, 1050, 1000, 900, 1000, 1100]) {
			layout.resizeWindow(width);
			states.push(`${width}: ${layout.state()}`);
		}
		assert.deepStrictEqual(states, [
			'editor 882, secondary side bar 300',
			'1100: editor 542, secondary side bar 300',
			'1000: editor 480, secondary side bar 262',
			'1050: editor 492, secondary side bar 300',
			'1000: editor 480, secondary side bar 262',
			'900: editor 642, secondary side bar hidden',
			'1000: editor 742, secondary side bar hidden',
			'1100: editor 542, secondary side bar 300',
		]);
	});

	test('a side bar the user resized after it gave up room keeps the user\'s width', () => {
		const layout = new FakeWindowLayout(store.add(new DisposableStore()), 1000, 300);
		store.add(new OnyxNarrowWindowContribution(layout));
		const states = [layout.state()];
		layout.setSize(Parts.AUXILIARYBAR_PART, { width: 200, height: 700 });
		layout.resizeWindow(1200);
		states.push(layout.state());
		assert.deepStrictEqual(states, [
			'editor 480, secondary side bar 262',
			'editor 742, secondary side bar 200',
		]);
	});

	test('a window restored narrow starts with the editor first, and a side bar the user opens there stays open', () => {
		const layout = new FakeWindowLayout(store.add(new DisposableStore()), 900, 300);
		store.add(new OnyxNarrowWindowContribution(layout));
		const states = [layout.state()];
		layout.setPartHidden(false, Parts.AUXILIARYBAR_PART);
		states.push(layout.state());
		layout.resizeWindow(900);
		states.push(layout.state());
		assert.deepStrictEqual(states, [
			'editor 642, secondary side bar hidden',
			'editor 342, secondary side bar 300',
			'editor 342, secondary side bar 300',
		]);
	});

	test('a side bar someone else shows again still gets its width back as the window widens, and one the user hides stays hidden', () => {
		const shownAgain = new FakeWindowLayout(store.add(new DisposableStore()), 1440, 300, 200);
		store.add(new OnyxNarrowWindowContribution(shownAgain));
		const states = [`1440: ${shownAgain.state()}`];
		for (const width of [900, 800]) {
			shownAgain.resizeWindow(width);
			states.push(`${width}: ${shownAgain.state()}`);
		}
		shownAgain.setPartHidden(false, Parts.AUXILIARYBAR_PART); // the layout restoring it, or the user's toggle
		states.push(`shown: ${shownAgain.state()}`);
		for (const width of [900, 1440]) {
			shownAgain.resizeWindow(width);
			states.push(`${width}: ${shownAgain.state()}`);
		}

		const hiddenByUser = new FakeWindowLayout(store.add(new DisposableStore()), 1440, 300, 200);
		store.add(new OnyxNarrowWindowContribution(hiddenByUser));
		hiddenByUser.resizeWindow(900);
		hiddenByUser.setPartHidden(true, Parts.AUXILIARYBAR_PART);
		hiddenByUser.resizeWindow(1440);
		states.push(`user hid, 1440: ${hiddenByUser.state()}`);

		const resizedByUser = new FakeWindowLayout(store.add(new DisposableStore()), 1440, 300, 200);
		store.add(new OnyxNarrowWindowContribution(resizedByUser));
		resizedByUser.resizeWindow(800);
		resizedByUser.setPartHidden(false, Parts.AUXILIARYBAR_PART);
		resizedByUser.setSize(Parts.AUXILIARYBAR_PART, { width: 180, height: 700 });
		resizedByUser.resizeWindow(1440);
		states.push(`user resized, 1440: ${resizedByUser.state()}`);

		assert.deepStrictEqual(states, [
			'1440: editor 940, secondary side bar 300',
			'900: editor 480, secondary side bar 220',
			'800: editor 600, secondary side bar hidden',
			'shown: editor 380, secondary side bar 220',
			'900: editor 480, secondary side bar 220',
			'1440: editor 940, secondary side bar 300',
			'user hid, 1440: editor 1240, secondary side bar hidden',
			'user resized, 1440: editor 1060, secondary side bar 180',
		]);
	});
});
