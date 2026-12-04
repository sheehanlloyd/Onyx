/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Renders every PNG of the signature identity from its SVG or HTML source.
// Usage, from the repository root:  node docs/brand/tools/render-identity.mts [filter]
// Renderer: headless Chromium through the repository's own `playwright` dependency.
// Each SVG is rendered from the vector at the target size, never scaled down from a bitmap.

import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const brand = join(dirname(fileURLToPath(import.meta.url)), '..');

interface Job {
	/** Source file, relative to docs/brand. */
	readonly source: string;
	/** Output PNG, relative to docs/brand. */
	readonly out: string;
	readonly width: number;
	readonly height: number;
	/** CSS colour behind a transparent SVG; omitted keeps the PNG transparent. */
	readonly background?: string;
	/** Value of currentColor for one-colour SVGs. */
	readonly color?: string;
	/** Device scale for HTML mockups. */
	readonly scale?: number;
}

const jobs: Job[] = [];
for (const size of [64, 128, 256, 512, 1024]) {
	jobs.push({ source: 'mark/streak.svg', out: `mark/png/streak-${size}.png`, width: size, height: size });
}
for (const size of [16, 32]) {
	jobs.push({ source: 'mark/streak-small.svg', out: `mark/png/streak-${size}.png`, width: size, height: size });
}
// Platform sizes that are not powers of two come from the vector too.
for (const size of [20, 24, 40, 48]) {
	jobs.push({ source: size < 48 ? 'mark/streak-small.svg' : 'mark/streak.svg', out: `mark/png/streak-${size}.png`, width: size, height: size });
}
for (const size of [70, 150, 192]) {
	jobs.push({ source: 'mark/streak-full.svg', out: `mark/png/streak-full-${size}.png`, width: size, height: size });
}
jobs.push({ source: 'mark/streak-full.svg', out: 'mark/png/streak-full-1024.png', width: 1024, height: 1024 });
for (const size of [16, 32, 64]) {
	jobs.push({ source: 'mark/glyph.svg', out: `mark/png/glyph-${size}-light.png`, width: size, height: size, color: '#1D2026', background: '#F3F4F6' });
	jobs.push({ source: 'mark/glyph.svg', out: `mark/png/glyph-${size}-dark.png`, width: size, height: size, color: '#F2F4F7', background: '#111316' });
}
for (const name of ['lodvane', 'lydstone']) {
	for (const theme of [{ id: 'light', color: '#1D2026', background: '#FBFBFC' }, { id: 'dark', color: '#F2F4F7', background: '#15171B' }]) {
		jobs.push({ source: `wordmarks/${name}-wordmark.svg`, out: `wordmarks/png/${name}-wordmark-${theme.id}.png`, width: 1200, height: 360, color: theme.color, background: theme.background });
		jobs.push({ source: `wordmarks/${name}-lockup.svg`, out: `wordmarks/png/${name}-lockup-${theme.id}.png`, width: 1440, height: 360, color: theme.color, background: theme.background });
	}
	for (const size of [32, 128, 512]) {
		jobs.push({ source: `wordmarks/${name}-monogram.svg`, out: `wordmarks/png/${name}-monogram-${size}.png`, width: size, height: size });
	}
}
// The identity: the same sizes as the Streak, from docs/brand/identity. 16, 20, 24 and 32 px are optical sizes, each drawn
// for its own pixel grid; 40 px is the 32 px drawing; 48 px and up are the master.
for (const size of [48, 64, 128, 256, 512, 1024]) {
	jobs.push({ source: 'identity/mark/icon.svg', out: `identity/mark/png/icon-${size}.png`, width: size, height: size });
}
for (const size of [16, 20, 24, 32]) {
	jobs.push({ source: `identity/mark/icon-${size}.svg`, out: `identity/mark/png/icon-${size}.png`, width: size, height: size });
}
jobs.push({ source: 'identity/mark/icon-32.svg', out: 'identity/mark/png/icon-40.png', width: 40, height: 40 });
for (const size of [70, 150, 192, 1024]) {
	jobs.push({ source: 'identity/mark/icon-full.svg', out: `identity/mark/png/icon-full-${size}.png`, width: size, height: size });
}
for (const size of [16, 32, 64]) {
	jobs.push({ source: 'identity/mark/glyph.svg', out: `identity/mark/png/glyph-${size}-light.png`, width: size, height: size, color: '#1E2427', background: '#F3F0EB' });
	jobs.push({ source: 'identity/mark/glyph.svg', out: `identity/mark/png/glyph-${size}-dark.png`, width: size, height: size, color: '#F6F2EC', background: '#0F1518' });
}
for (const theme of [{ id: 'light', color: '#1E2427', background: '#FBF9F6' }, { id: 'dark', color: '#F6F2EC', background: '#131A1D' }]) {
	for (const kind of ['wordmark', 'lockup']) {
		// The width is the SVG's own, so a change to the letters needs no edit here.
		const width = Number(/viewBox="0 0 (?<width>\d+) 300"/.exec(readFileSync(join(brand, `identity/wordmarks/onyx-${kind}.svg`), 'utf8'))?.groups?.width);
		jobs.push({ source: `identity/wordmarks/onyx-${kind}.svg`, out: `identity/wordmarks/png/onyx-${kind}-${theme.id}.png`, width, height: 300, color: theme.color, background: theme.background });
	}
}
for (const size of [32, 128, 512]) {
	jobs.push({ source: 'identity/wordmarks/onyx-monogram.svg', out: `identity/wordmarks/png/onyx-monogram-${size}.png`, width: size, height: size });
}
for (const name of ['1-banded-stone', '2-streak-on-stone', '3-horizon-line']) {
	jobs.push({ source: `identity/explorations/${name}.svg`, out: `identity/explorations/png/${name}-256.png`, width: 256, height: 256 });
}
// The three directions explored for Onyx: 16 and 32 px from their pixel drawings, 128 and 512 px from the master.
for (const direction of ['a', 'b', 'c']) {
	for (const size of [16, 32]) {
		jobs.push({ source: `identity/explorations/onyx-${direction}-${size}.svg`, out: `identity/explorations/png/onyx-${direction}-${size}.png`, width: size, height: size });
	}
	for (const size of [128, 512]) {
		jobs.push({ source: `identity/explorations/onyx-${direction}.svg`, out: `identity/explorations/png/onyx-${direction}-${size}.png`, width: size, height: size });
	}
}
jobs.push({ source: 'identity/social-card.svg', out: 'identity/social-card.png', width: 1280, height: 640 });
for (const file of existsSync(join(brand, 'mockups')) ? readdirSync(join(brand, 'mockups')) : []) {
	const match = /^(?<name>.+)\.html$/.exec(file);
	if (match?.groups) {
		for (const theme of ['dark', 'light']) {
			jobs.push({ source: `mockups/${file}?theme=${theme}`, out: `mockups/png/${match.groups.name}-${theme}.png`, width: 1280, height: 800, scale: 1 });
		}
	}
}

/**
 * Finds a Chromium build to launch: BRAND_CHROMIUM, then the build this playwright version pins,
 * then the newest headless shell or Chromium already in the playwright cache.
 */
function findChromium(): string | undefined {
	if (process.env.BRAND_CHROMIUM) {
		return process.env.BRAND_CHROMIUM;
	}
	if (existsSync(chromium.executablePath())) {
		return undefined;
	}
	const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), 'Library', 'Caches', 'ms-playwright');
	const candidates: [string, string][] = [
		['chromium_headless_shell-', join('chrome-headless-shell-mac-arm64', 'chrome-headless-shell')],
		['chromium_headless_shell-', join('chrome-headless-shell-mac-x64', 'chrome-headless-shell')],
		['chromium-', join('chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing')],
	];
	if (!existsSync(cache)) {
		return undefined;
	}
	for (const [prefix, executable] of candidates) {
		const builds = readdirSync(cache).filter(d => d.startsWith(prefix)).sort((a, b) => Number(b.slice(prefix.length)) - Number(a.slice(prefix.length)));
		for (const build of builds) {
			const path = join(cache, build, executable);
			if (existsSync(path)) {
				return path;
			}
		}
	}
	return undefined;
}

const filter = process.argv[2];
const browser = await chromium.launch({ executablePath: findChromium() });
try {
	for (const job of jobs) {
		if (filter && !job.out.includes(filter)) {
			continue;
		}
		const out = join(brand, job.out);
		mkdirSync(dirname(out), { recursive: true });
		const page = await browser.newPage({ viewport: { width: job.width, height: job.height }, deviceScaleFactor: job.scale ?? 1 });
		if (job.source.endsWith('.svg')) {
			const svg = readFileSync(join(brand, job.source), 'utf8').replace(/<svg([^>]*?) width="[^"]*" height="[^"]*"/, '<svg$1 width="100%" height="100%"');
			await page.setContent(`<!doctype html><html><body style="margin:0;background:${job.background ?? 'transparent'};color:${job.color ?? '#000'}"><div style="width:${job.width}px;height:${job.height}px;display:flex">${svg}</div></body></html>`);
			await page.screenshot({ path: out, omitBackground: !job.background });
		} else {
			const [file, query] = job.source.split('?');
			await page.goto(pathToFileURL(join(brand, file)).href + (query ? `?${query}` : ''));
			await page.evaluate(() => document.fonts.ready);
			await page.screenshot({ path: out, fullPage: false });
		}
		await page.close();
		console.log(`${job.out}  ${job.width}x${job.height}`);
	}
} finally {
	await browser.close();
}
