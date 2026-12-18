/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Draws a review sheet of the Onyx mark: the app icon at 16, 32, 64, 128, 512 and 1024 px on a light and a dark
// ground, the small sizes also enlarged with their pixels kept square, the one-colour glyph, and the icon at Dock size
// beside plain placeholder tiles. With two folders it draws them side by side, before and after.
// Usage, from the repository root:
//   node docs/brand/tools/mark-sheet.mts <out.png> <mark folder> [<second mark folder>]
// A mark folder holds icon.svg, icon-16.svg, icon-32.svg and glyph.svg, as docs/brand/identity/mark/ does.
// Renderer: headless Chromium through the repository's own `playwright` dependency, from the vectors at each size.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const [out, ...folders] = process.argv.slice(2);
if (!out || folders.length === 0 || folders.length > 2) {
	console.error('usage: node docs/brand/tools/mark-sheet.mts <out.png> <mark folder> [<second mark folder>]');
	process.exit(2);
}

const grounds = [
	{ id: 'light', background: '#ECE8E2', text: '#1E2427', glyph: '#1E2427' },
	{ id: 'dark', background: '#141210', text: '#EEE8DC', glyph: '#EEE8DC' },
];
const sizes = [16, 32, 64, 128, 512, 1024];

/** The icon source that ships at a size: the optical drawings below 48 px (40 uses the 32 drawing), the master above. */
function source(folder: string, size: number): string {
	const name = size <= 16 ? 'icon-16.svg' : size < 48 ? 'icon-32.svg' : 'icon.svg';
	return `data:image/svg+xml;base64,${readFileSync(resolve(folder, name)).toString('base64')}`;
}

function glyph(folder: string, colour: string): string {
	const svg = readFileSync(resolve(folder, 'glyph.svg'), 'utf8').replace(/currentColor/g, colour);
	return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

/** Plain placeholder tiles for the Dock row, in the colours of ordinary app icons, so the mark is seen among neighbours. */
const neighbours = ['#3B82F6', '#F5F5F4', '#22C55E', '#F97316', '#6B7280'];

function column(folder: string, label: string): string {
	const rows = grounds.map(g => {
		const icons = sizes.map(size => {
			const shown = Math.min(size, 256);
			return `<figure><img src="${source(folder, size)}" width="${size}" height="${size}" style="width:${shown}px;height:${shown}px"><figcaption>${size}${size > 256 ? ' (shown at 256)' : ''}</figcaption></figure>`;
		}).join('');
		const enlarged = [16, 32].map(size => `<figure><img class="px" src="${source(folder, size)}" width="${size}" height="${size}" style="width:${size * 6}px;height:${size * 6}px"><figcaption>${size}, enlarged 6x</figcaption></figure>`).join('');
		const glyphs = [16, 32, 64].map(size => `<figure><img class="px" src="${glyph(folder, g.glyph)}" width="${size}" height="${size}" style="width:${size}px;height:${size}px"><figcaption>glyph ${size}</figcaption></figure>`).join('');
		const tile = (colour: string) => `<span class="tile" style="background:${colour}"></span>`;
		const dock = `<div class="dock ${g.id}">${neighbours.slice(0, 3).map(tile).join('')}<img src="${source(folder, 128)}" width="128" height="128" style="width:64px;height:64px">${neighbours.slice(3).map(tile).join('')}</div>`;
		const dockSmall = `<div class="dock small ${g.id}">${neighbours.slice(0, 3).map(tile).join('')}<img src="${source(folder, 32)}" width="32" height="32">${neighbours.slice(3).map(tile).join('')}</div>`;
		return `<section style="background:${g.background};color:${g.text}"><div class="row">${icons}</div><div class="row">${enlarged}${glyphs}</div><div class="row">${dock}${dockSmall}</div></section>`;
	}).join('');
	return `<div class="col"><h1>${label}</h1>${rows}</div>`;
}

const labels = folders.length === 2 ? ['Before', 'After'] : ['The mark'];
const html = `<!doctype html><html><head><style>
body { margin: 0; font: 13px -apple-system, system-ui, sans-serif; background: #FFFFFF; display: flex; }
.col { flex: 1; }
h1 { font-size: 18px; font-weight: 600; margin: 16px 24px; color: #1E2427; }
section { padding: 20px 24px; }
.row { display: flex; align-items: flex-end; gap: 28px; margin-bottom: 18px; flex-wrap: nowrap; }
figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; }
figcaption { font-size: 11px; opacity: 0.7; white-space: nowrap; }
img.px { image-rendering: pixelated; }
.dock { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 22px; }
.dock.light { background: rgba(255,255,255,0.55); box-shadow: 0 0 0 1px rgba(0,0,0,0.08); }
.dock.dark { background: rgba(60,58,56,0.6); box-shadow: 0 0 0 1px rgba(255,255,255,0.1); }
.dock .tile { width: 52px; height: 52px; margin: 6px; border-radius: 12px; display: inline-block; box-shadow: 0 2px 4px rgba(0,0,0,0.25); }
.dock.small { gap: 6px; padding: 4px 8px; border-radius: 10px; }
.dock.small .tile { width: 26px; height: 26px; margin: 3px; border-radius: 6px; }
</style></head><body>${folders.map((folder, index) => column(folder, labels[index])).join('')}</body></html>`;

const browser = await chromium.launch(process.env.BRAND_CHROMIUM ? { executablePath: process.env.BRAND_CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 1600 * folders.length, height: 800 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`wrote ${out}`);
