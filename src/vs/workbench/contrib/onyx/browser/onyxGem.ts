/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { $ } from '../../../../base/browser/dom.js';

/**
 * The product mark, the Streak glyph: one dash (a proposal) then a solid stroke
 * (what a person accepted), rising at 36 degrees. Drawn on a 16-unit grid in
 * `currentColor`, so it takes whatever colour the caller's container sets.
 * Used sparingly: the onboarding hero, the chat welcome and the empty states.
 * The geometry matches docs/brand/mark/glyph.svg.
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

	const streak = $.SVG('g', { transform: 'rotate(-36 8 8)' });
	streak.appendChild($.SVG('rect', { x: '0.3', y: '5.9', width: '3.2', height: '4.2', rx: '0.8' }));
	streak.appendChild($.SVG('rect', { x: '6.1', y: '5.9', width: '9.6', height: '4.2', rx: '0.8' }));
	svg.appendChild(streak);

	return svg;
}
