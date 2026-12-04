/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { timeout } from '../../../../../base/common/async.js';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { inkThen, ONYX_INK_CLOSE_MS, ONYX_INK_HOLD_MS, ONYX_INK_MS } from '../../browser/onyxInk.js';

/** The acceptance moment (IDENTITY.md, Motion): close, hold, fade, then the item leaves. */
suite('OnyxInk', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	function setup() {
		const container = document.createElement('div');
		const hunk = document.createElement('div');
		hunk.className = 'onyx-pencil';
		container.appendChild(hunk);
		const log: string[] = [];
		const state = () => ({ hunk: hunk.className, container: container.className, log: [...log] });
		return { container, hunk, log, state };
	}

	test('closes and holds, fades, then lets the item leave', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const { container, hunk, log, state } = setup();
		store.add(inkThen([hunk], container, false, () => log.push('then')));
		const closing = state();
		await timeout(ONYX_INK_CLOSE_MS + 1);
		const holding = state();
		await timeout(ONYX_INK_HOLD_MS);
		const fading = state();
		await timeout(ONYX_INK_MS);
		assert.deepStrictEqual({ closing, holding, fading, done: state() }, {
			closing: { hunk: 'onyx-pencil inked', container: 'onyx-settling', log: [] },
			holding: { hunk: 'onyx-pencil inked', container: '', log: [] },
			fading: { hunk: 'onyx-pencil inked faded', container: '', log: [] },
			done: { hunk: 'onyx-pencil inked faded', container: '', log: ['then'] },
		});
	}));

	test('with reduced motion, or nothing on show, the item leaves at once', () => {
		const { container, hunk, log, state } = setup();
		store.add(inkThen([hunk], container, true, () => log.push('reduced')));
		store.add(inkThen([], container, false, () => log.push('empty')));
		assert.deepStrictEqual(state(), { hunk: 'onyx-pencil', container: '', log: ['reduced', 'empty'] });
	});

	test('disposing cancels what has not run, and the surface takes clicks again', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const { container, hunk, log, state } = setup();
		inkThen([hunk], container, false, () => log.push('then')).dispose();
		await timeout(ONYX_INK_MS + 1);
		assert.deepStrictEqual(state(), { hunk: 'onyx-pencil inked', container: '', log: [] });
	}));
});
