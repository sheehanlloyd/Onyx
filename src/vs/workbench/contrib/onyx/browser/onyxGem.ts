/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { $ } from '../../../../base/browser/dom.js';

/**
 * The product mark, the Onyx glyph: the onyx tile with its band cut through it,
 * two dashes (a proposal) then the stroke (what a person accepted), each a row
 * higher. One path with fill-rule evenodd on a 16-unit grid, no ids, in
 * `currentColor`, so it takes whatever colour the caller's container sets and can
 * be drawn any number of times on a page. Used sparingly: the onboarding hero, the
 * chat welcome and the empty states. The path is docs/brand/identity/mark/glyph.svg.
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
		d: 'M4.5 1 H11.5 A3.5 3.5 0 0 1 15 4.5 V11.5 A3.5 3.5 0 0 1 11.5 15 H4.5 A3.5 3.5 0 0 1 1 11.5 V4.5 A3.5 3.5 0 0 1 4.5 1 Z M2 9 h2 v2 h-2 Z M5 8 h2 v2 h-2 Z M8 7 h7 v2 h-7 Z',
	}));

	return svg;
}
