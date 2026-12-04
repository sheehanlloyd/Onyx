/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { $ } from '../../../../base/browser/dom.js';

/**
 * The product mark, the Rockling glyph: a stone at rest with its lateral line cut
 * through it, one dash (a proposal) then the stroke (what a person accepted), a
 * row higher. One path with fill-rule evenodd on a 16-unit grid, no ids, in
 * `currentColor`, so it takes whatever colour the caller's container sets and can
 * be drawn any number of times on a page. Used sparingly: the onboarding hero, the
 * chat welcome and the empty states. The path is docs/brand/rockling/mark/glyph.svg.
 */
export function renderOnyxGem(size: number): SVGElement {
	const svg = $.SVG<SVGSVGElement>('svg', {
		width: String(size),
		height: String(size),
		viewBox: '0 0 16 16',
		fill: 'currentColor',
		'aria-hidden': 'true',
		class: 'onyx-gem',
	});

	svg.appendChild($.SVG('path', {
		'fill-rule': 'evenodd',
		d: 'M1.59 12.75 C0.72 12.65 0.39 11.93 0.53 10.92 C0.72 9.14 1.88 6.97 4.04 6.01 C5.92 5.19 8.09 5.05 10.01 5.43 C12.80 6.01 14.82 7.60 15.40 9.91 C15.74 11.45 15.21 12.55 14.15 12.75 C10.01 13.08 5.68 13.08 1.59 12.75 Z M3 10 h3 v2 h-3 Z M7 9 h7 v2 h-7 Z',
	}));

	return svg;
}
