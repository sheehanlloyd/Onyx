/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Renders the identity review sheets, docs/brand/sheet-identity-{dark,light}.png: the icon at 16, 32, 128 and 512 px
// (and the 16 px render enlarged), the glyph, the wordmark and lockup, the palette with contrast ratios (the theme and
// its high-contrast sibling), and a proposed hunk beside the same hunk accepted.
// Every colour comes from docs/brand/tokens/identity.json. Run from the repository root, after
// `node docs/brand/tools/render-identity.mts`:
//   node docs/brand/tools/identity-sheet.mts

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const brand = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(join(brand, 'tokens/identity.json'), 'utf8'));

type Palette = Record<string, string> & { syn: Record<string, string> };
type Rgb = [number, number, number];

function rgb(hex: string): Rgb {
	const h = hex.replace('#', '');
	return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

/** WCAG 2.2 contrast ratio of two opaque colours. */
function ratio(a: string, b: string): number {
	const lum = (c: Rgb) => {
		const [r, g, bl] = c.map(v => {
			const s = v / 255;
			return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
	};
	const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
}

function svgUri(path: string): string {
	return `data:image/svg+xml;base64,${readFileSync(join(brand, path)).toString('base64')}`;
}

function pngUri(path: string): string {
	return `data:image/png;base64,${readFileSync(join(brand, path)).toString('base64')}`;
}

function inline(path: string, height: number): string {
	return readFileSync(join(brand, path), 'utf8').replace(/<svg([^>]*?) width="[^"]*" height="[^"]*"/, `<svg$1 height="${height}"`);
}

/** One swatch: the colour, its role and hex, and its contrast against the ground it is used on. */
function swatch(p: Palette, role: string, key: string, against: string, minimum: number, label = `on ${against}`): string {
	const value = p[key];
	const r = ratio(value, p[against]);
	const pass = r >= minimum;
	return `<div class="sw"><div class="chip" style="background:${value}"></div><div class="meta"><b>${role}</b><span>${value}</span>`
		+ `<span class="${minimum ? (pass ? 'ok' : 'bad') : ''}">${r.toFixed(2)}:1 ${label}${minimum ? `, min ${minimum}` : ''}</span></div></div>`;
}

function palette(p: Palette, title: string, highContrast: boolean): string {
	const surfaces = [['Recessed (chrome)', 'recessed'], ['Base (the code)', 'base'], ['Raised', 'raised'], ['Hover', 'hover'], ['Active', 'active']]
		.map(([role, key]) => swatch(p, role, key, 'fg', 4.5, 'text on it')).join('');
	// Hairlines are decorative in the standard themes; in high contrast the line is the surface border and needs 3:1.
	const lines = [['Hairline', 'line'], ['Strong line', 'lineStrong']]
		.map(([role, key]) => swatch(p, role, key, 'base', highContrast ? 3 : 0, 'on base')).join('');
	const neutrals = surfaces + lines;
	const text = [['Text muted', 'fgMuted'], ['Text secondary', 'fgSecondary'], ['Text', 'fg'], ['Text strong', 'fgStrong']]
		.map(([role, key]) => swatch(p, role, key, 'recessed', 4.5)).join('')
		+ swatch(p, 'Ink (accepted)', 'ink', 'base', 3)
		+ swatch(p, 'Primary button (ink)', 'inkFill', 'inkOnFill', 4.5, 'with its label');
	const accents = [
		swatch(p, 'Decision button (gold)', 'gold', 'goldFg', 4.5, 'with its label'),
		swatch(p, 'Gold mark (rules)', 'goldMark', 'recessed', 3),
		swatch(p, 'Gold text', 'goldText', 'recessed', 4.5),
		swatch(p, 'Steel (information)', 'steelText', 'recessed', 4.5),
		swatch(p, 'Ok (verified only)', 'ok', 'recessed', 4.5),
		swatch(p, 'Warn (ember)', 'warn', 'recessed', 4.5),
		swatch(p, 'Error', 'err', 'recessed', 4.5),
	].join('');
	return `<h3>${title}</h3><div class="row">${neutrals}</div><div class="row">${text}</div><div class="row">${accents}</div>`;
}

/** A proposed hunk and the same hunk accepted, drawn with the theme's own colours. */
function hunks(p: Palette): string {
	const s = p.syn;
	const code = (lines: string[]) => lines.map(l => `<div class="ln">${l}</div>`).join('');
	const before = [
		`<span style="color:${s.keyword}">export function</span> <span style="color:${s.func}">greet</span>(<span style="color:${s.param};font-style:italic">name</span>: <span style="color:${s.type}">string</span>) {`,
	];
	const proposed = [
		`&nbsp;&nbsp;<span style="color:${s.keyword}">const</span> <span style="color:${s.variable}">trimmed</span> = <span style="color:${s.param};font-style:italic">name</span>.<span style="color:${s.func}">trim</span>();`,
		`&nbsp;&nbsp;<span style="color:${s.keyword}">return</span> <span style="color:${s.string}">\`Hello, \${trimmed}\`</span>;`,
	];
	const after = ['}'];
	const editor = (state: 'proposed' | 'accepted') => `<div class="ed" style="background:${p.base};color:${p.fg};border-color:${p.line}">
		<div class="tab" style="background:${p.recessed};color:${p.fgMuted};border-color:${p.line}"><span style="color:${p.fgStrong}">greet.ts</span>${state === 'proposed' ? `<span class="pill" style="color:${p.goldText};border-color:${p.goldMark}">1 proposal waiting for you</span>` : `<span class="pill solid" style="color:${p.fgSecondary};border-color:${p.lineStrong}"><span class="mark" style="background:${p.ink}"></span> accepted</span>`}</div>
		<div class="code">${code(before)}
		<div class="hunk ${state}" style="${state === 'proposed' ? `border-left-color:${p.goldMark};background:${p.gold}1F` : `border-left-color:${p.ink}`}">${code(proposed)}</div>
		${code(after)}</div>
		${state === 'proposed'
		? `<div class="act"><span class="btn" style="background:${p.gold};color:${p.goldFg}">Accept</span><span class="btn" style="background:${p.hover};color:${p.fg}">Reject</span><span class="hint" style="color:${p.fgMuted}">Proposed by the local model · not yet in the file</span></div>`
		: `<div class="act"><span class="mark" style="background:${p.ink}"></span><span class="hint" style="color:${p.fgMuted}">In the file · you accepted it · not yet checked</span></div>`}
	</div>`;
	// The signature motion, as five frames: the dashes close into ink (160 ms), the ink holds (320 ms), then fades (240 ms)
	// and the lines are ordinary code. Ink, not green: accepting checks nothing.
	const motion = tokens.motion.signature;
	const closeEnd = motion.close.duration_ms, holdEnd = closeEnd + motion.hold_ms, fadeEnd = holdEnd + motion.fade.duration_ms;
	const frames = [
		{ at: 0, colour: p.goldMark, dash: '8 6', opacity: 1 },
		{ at: closeEnd / 2, colour: p.goldMark, dash: '11 3', opacity: 1 },
		{ at: closeEnd, colour: p.ink, dash: '', opacity: 1 },
		{ at: holdEnd, colour: p.ink, dash: '', opacity: 1 },
		{ at: fadeEnd, colour: p.ink, dash: '', opacity: 0 },
	].map(f => `<div class="frame"><svg width="12" height="96"><line x1="6" y1="2" x2="6" y2="94" stroke="${f.colour}" stroke-opacity="${f.opacity}" stroke-width="3" stroke-linecap="butt"${f.dash ? ` stroke-dasharray="${f.dash}"` : ''}/></svg><span style="color:${p.fgMuted}">${f.at} ms</span></div>`).join('');
	return `<div class="hunks">${editor('proposed')}${editor('accepted')}<div class="motion"><b>Ink closes</b><div class="frames">${frames}</div><span style="color:${p.fgMuted}">On acceptance the gold dashes close into one solid ink line, hold, then fade: the lines are ordinary code. Ink, not green: accepting checks nothing, and green is kept for results that were verified. With reduced motion the rule is simply removed.</span><span style="color:${p.ok}"><span class="mark" style="background:${p.ok}"></span> verified · no new problems</span></div></div>`;
}

function sheet(mode: 'dark' | 'light'): string {
	const p: Palette = tokens.themes[mode];
	const hc: Palette = tokens.themes[mode === 'dark' ? 'hcDark' : 'hcLight'];
	const icons = [16, 20, 24, 32, 128, 512].map(size => `<figure><img src="${size <= 32 ? pngUri(`identity/mark/png/icon-${size}.png`) : svgUri('identity/mark/icon.svg')}" width="${size}" height="${size}"><figcaption>${size}</figcaption></figure>`).join('');
	const zoom = [16, 32].map(size => `<figure><img class="px" src="${pngUri(`identity/mark/png/icon-${size}.png`)}" width="128" height="128"><figcaption>${size} px, ${128 / size}×</figcaption></figure>`).join('');
	const names: Record<string, string> = { a: 'a, the tile is the stone (chosen)', b: 'b, black stone on ivory', c: 'c, black stone on charcoal' };
	const directions = ['a', 'b', 'c'].map(d => `<figure class="direction${d === tokens.brand.direction ? ' chosen' : ''}"><div class="icons">${[16, 32].map(size => `<img src="${pngUri(`identity/explorations/png/onyx-${d}-${size}.png`)}" width="${size}" height="${size}">`).join('')}<img src="${pngUri(`identity/explorations/png/onyx-${d}-128.png`)}" width="96" height="96"></div><figcaption>${names[d]}</figcaption></figure>`).join('');
	const glyphs = `<figure><div class="glyphs" style="color:${p.fgStrong}">${[16, 32, 64].map(size => inline('identity/mark/glyph.svg', size)).join('')}</div><figcaption>glyph, one colour, 16 · 32 · 64 (from the 16 grid)</figcaption></figure>`;
	return `<!doctype html><html><head><meta charset="utf-8"><style>
		body { margin: 0; padding: 40px 48px; width: 1344px; background: ${p.recessed}; color: ${p.fg}; font: 13px -apple-system, BlinkMacSystemFont, system-ui, sans-serif; }
		header { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid ${p.line}; padding-bottom: 20px; margin-bottom: 28px; color: ${p.fgStrong}; }
		header .note { color: ${p.fgMuted}; text-align: right; line-height: 1.5; }
		h2 { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: ${p.fgMuted}; font-weight: 600; margin: 32px 0 14px; }
		h3 { font-size: 12px; font-weight: 600; color: ${p.fgSecondary}; margin: 18px 0 8px; }
		.icons { display: flex; align-items: flex-end; gap: 28px; }
		figure { margin: 0; text-align: center; }
		figcaption { margin-top: 8px; font-size: 11px; color: ${p.fgMuted}; font-variant-numeric: tabular-nums; }
		.px { image-rendering: pixelated; }
		.directions { gap: 48px; } .direction .icons { gap: 14px; } .direction figcaption { margin-top: 8px; } .direction.chosen figcaption { color: ${p.fgStrong}; font-weight: 600; }
		.glyphs { display: flex; align-items: flex-end; gap: 16px; height: 64px; }
		.words { display: flex; align-items: center; gap: 64px; color: ${p.fgStrong}; }
		.row { display: grid; grid-template-columns: repeat(7, 1fr); gap: 10px; margin-bottom: 10px; }
		.sw { display: flex; gap: 8px; align-items: center; background: ${p.base}; border: 1px solid ${p.line}; border-radius: 6px; padding: 6px; }
		.chip { width: 36px; height: 36px; border-radius: 4px; border: 1px solid ${p.lineStrong}; flex: none; }
		.meta { display: flex; flex-direction: column; font-size: 11px; line-height: 1.35; font-variant-numeric: tabular-nums; }
		.meta span { color: ${p.fgMuted}; }
		.meta .ok { color: ${p.ok}; } .meta .bad { color: ${p.err}; }
		.hunks { display: grid; grid-template-columns: 1fr 1fr 300px; gap: 20px; align-items: start; }
		.ed { border: 1px solid; border-radius: 8px; overflow: hidden; }
		.tab { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; border-bottom: 1px solid; font-size: 12px; }
		.pill { border: 1px dashed; border-radius: 9999px; padding: 1px 8px; font-size: 11px; display: inline-flex; align-items: center; gap: 5px; }
		.pill.solid { border-style: solid; }
		.code { font: 12.5px/1.7 'SF Mono', Menlo, monospace; padding: 10px 0; }
		.ln { padding: 0 16px; white-space: pre; }
		.hunk { border-left: 2px dashed; margin-left: 6px; }
		.hunk .ln { padding-left: 8px; }
		.hunk.accepted { border-left-style: solid; }
		.act { display: flex; gap: 8px; align-items: center; padding: 10px 12px; border-top: 1px solid ${p.line}; }
		.btn { border-radius: 4px; padding: 4px 12px; font-weight: 600; font-size: 12px; }
		.hint { font-size: 11px; }
		.mark { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
		.motion { background: ${p.base}; border: 1px solid ${p.line}; border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 10px; font-size: 11px; line-height: 1.45; }
		.motion b { color: ${p.fgStrong}; font-size: 12px; }
		.frames { display: flex; gap: 16px; justify-content: center; }
		.frame { display: flex; flex-direction: column; align-items: center; gap: 6px; font-variant-numeric: tabular-nums; }
	</style></head><body>
		<header>${inline('identity/wordmarks/onyx-lockup.svg', 56).replace('<svg', `<svg style="color:${p.fgStrong}"`)}<div class="note">Onyx identity, review sheet · ${tokens.labels[mode]}<br>${tokens.tagline}<br>${tokens.descriptor}</div></header>
		<h2>Three directions, at 16, 32 and 96 px</h2><div class="icons directions">${directions}</div>
		<h2>App icon, the chosen direction</h2><div class="icons">${icons}${zoom}${glyphs}</div>
		<h2>Wordmark and lockup</h2><div class="words">${inline('identity/wordmarks/onyx-wordmark.svg', 64)}${inline('identity/wordmarks/onyx-lockup.svg', 64)}<img src="${svgUri('identity/wordmarks/onyx-monogram.svg')}" width="64" height="64"></div>
		<h2>Palette, with WCAG contrast</h2>${palette(p, tokens.labels[mode], false)}${palette(hc, tokens.labels[mode === 'dark' ? 'hcDark' : 'hcLight'], true)}
		<h2>Pencil, then ink: a proposed hunk, and the same hunk accepted</h2>${hunks(p)}
	</body></html>`;
}

/** BRAND_CHROMIUM, then the build this playwright pins, then the newest headless shell in the playwright cache. */
function findChromium(): string | undefined {
	if (process.env.BRAND_CHROMIUM) {
		return process.env.BRAND_CHROMIUM;
	}
	if (existsSync(chromium.executablePath())) {
		return undefined;
	}
	const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), 'Library', 'Caches', 'ms-playwright');
	const prefix = 'chromium_headless_shell-';
	const builds = existsSync(cache) ? readdirSync(cache).filter(d => d.startsWith(prefix)).sort((a, b) => Number(b.slice(prefix.length)) - Number(a.slice(prefix.length))) : [];
	for (const build of builds) {
		const path = join(cache, build, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
		if (existsSync(path)) {
			return path;
		}
	}
	return undefined;
}

const browser = await chromium.launch({ executablePath: findChromium() });
try {
	for (const mode of ['dark', 'light'] as const) {
		const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
		await page.setContent(sheet(mode));
		await page.screenshot({ path: join(brand, `sheet-identity-${mode}.png`), fullPage: true });
		await page.close();
		console.log(`sheet-identity-${mode}.png`);
	}
} finally {
	await browser.close();
}
