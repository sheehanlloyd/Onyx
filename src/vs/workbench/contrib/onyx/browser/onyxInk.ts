/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { disposableTimeout } from '../../../../base/common/async.js';
import { DisposableStore, IDisposable } from '../../../../base/common/lifecycle.js';

/** The ink closes: the dashed rule becomes one solid ink line (IDENTITY.md, Motion; tokens/identity.json, motion.signature). */
export const ONYX_INK_CLOSE_MS = 160;
/** The ink holds: solid, the moment that says "you accepted it". */
export const ONYX_INK_HOLD_MS = 320;
/** The ink fades, and the lines are ordinary code. */
export const ONYX_INK_FADE_MS = 240;
/** The whole moment, after which the accepted item leaves. */
export const ONYX_INK_MS = ONYX_INK_CLOSE_MS + ONYX_INK_HOLD_MS + ONYX_INK_FADE_MS;

/**
 * The acceptance moment, the identity's one signature motion. Each element must carry the
 * `onyx-pencil` class (a dashed decision rule). They are marked `inked` at once, so their rule
 * closes into ink and they take no more clicks; `container` takes no clicks while the rule closes;
 * after the hold they are marked `faded`; after the fade `then` runs, which is where the caller
 * lets the accepted items leave. The accept itself must already have happened: only what is shown waits.
 *
 * With reduced motion, or nothing on show, `then` runs at once, nothing is marked, and nothing is
 * returned: there is no moment on show, so a caller that holds the result to know whether one is
 * (and defers drawing while it is) holds nothing. Otherwise disposing the result cancels whatever
 * has not run yet, `then` included.
 */
export function inkThen(elements: readonly HTMLElement[], container: HTMLElement, reducedMotion: boolean, then: () => void): IDisposable | undefined {
	if (reducedMotion || elements.length === 0) {
		then();
		return undefined;
	}
	const store = new DisposableStore();
	for (const element of elements) {
		element.classList.add('inked');
	}
	container.classList.add('onyx-settling');
	store.add({ dispose: () => container.classList.remove('onyx-settling') });
	store.add(disposableTimeout(() => container.classList.remove('onyx-settling'), ONYX_INK_CLOSE_MS));
	store.add(disposableTimeout(() => {
		for (const element of elements) {
			element.classList.add('faded');
		}
	}, ONYX_INK_CLOSE_MS + ONYX_INK_HOLD_MS));
	store.add(disposableTimeout(then, ONYX_INK_MS));
	return store;
}
