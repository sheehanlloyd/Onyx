/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { readFileSync } from 'fs';
import { parse } from '../../../../../base/common/json.js';
import { FileAccess } from '../../../../../base/common/network.js';
import { join } from '../../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { COLOR_THEME_DARK_INITIAL_COLORS, COLOR_THEME_LIGHT_INITIAL_COLORS } from '../../../../services/themes/common/workbenchThemeService.js';

/**
 * The shell spec's theme rules (docs/brand/specs/shell.md, b2, b6 and c),
 * checked as relations between keys of the four shipped themes, never as hex
 * values: the identity session can change any value without touching this.
 */
suite('OnyxThemeRoles', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	const repoRoot = join(FileAccess.asFileUri('').fsPath, '..');
	const read = (path: string) => readFileSync(join(repoRoot, path), 'utf8');

	const themeFiles = {
		dark: 'extensions/theme-touchstone/themes/onyx-dark-color-theme.json',
		light: 'extensions/theme-touchstone/themes/onyx-light-color-theme.json',
		hcDark: 'extensions/theme-onyx/themes/onyx-hcDark-color-theme.json',
		hcLight: 'extensions/theme-onyx/themes/onyx-hcLight-color-theme.json',
	};
	type ThemeName = keyof typeof themeFiles;
	const themeNames = Object.keys(themeFiles) as ThemeName[];
	const colors = (name: ThemeName): Record<string, string> => parse(read(themeFiles[name])).colors;

	/** `#RRGGBB` of a colour, without its alpha: a wash of gold is still gold. */
	const rgb = (value: string) => value.slice(0, 7).toUpperCase();

	function hue(value: string): number {
		const [r, g, b] = [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255);
		const max = Math.max(r, g, b);
		const delta = max - Math.min(r, g, b);
		if (delta === 0) {
			return 0;
		}
		const h = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
		return (h * 60 + 360) % 360;
	}

	function hueDistance(a: string, b: string): number {
		const distance = Math.abs(hue(a) - hue(b));
		return Math.min(distance, 360 - distance);
	}

	/** The only keys whose colour may be the decision gold (b6). The proposal diff wash is the AI-surfaces spec's. */
	const goldAllowList = new Set([
		'onyx.accent', 'onyx.accentForeground', 'onyx.accentSoft',
		'onyx.decisionButton.background', 'onyx.decisionButton.hoverBackground', 'onyx.decisionButton.foreground',
		'onyx.proposalInsertedBackground',
		'editorGhostText.foreground', 'editorGhostText.border',
		'inlineEdit.modifiedBackground', 'inlineEdit.modifiedChangedTextBackground', 'inlineEdit.gutterIndicator.primaryBackground', 'inlineEdit.gutterIndicator.primaryBorder',
		'chat.editedFileForeground',
		'terminal.ansiYellow', 'terminal.ansiBrightYellow',
	]);

	test('gold is only on the keys that mean "you decide", and nothing else shares a role with it', () => {
		const result: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const name of themeNames) {
			const c = colors(name);
			const gold = new Set(['onyx.accent', 'onyx.accentForeground', 'onyx.decisionButton.background', 'onyx.decisionButton.hoverBackground'].filter(key => c[key]).map(key => rgb(c[key])));
			const transparent = (key: string) => /^#[0-9a-f]{6}00$/i.test(c[key] ?? '');
			result[name] = {
				goldOutsideTheAllowList: Object.keys(c).filter(key => gold.has(rgb(c[key])) && !goldAllowList.has(key)),
				focusIsNotTheAccent: rgb(c.focusBorder) !== rgb(c['onyx.accent']),
				primaryButtonIsNotGold: !gold.has(rgb(c['button.background'])),
				primaryButtonIsNotTheDecisionButton: rgb(c['button.background']) !== rgb(c['onyx.decisionButton.background']),
				warnIsNotTheAccent: rgb(c['onyx.warn']) !== rgb(c['onyx.accent']),
				// b6: in high contrast, where tone cannot carry the difference, warn is an ember at least 20° of hue from the gold.
				warnHueIsAtLeast20DegreesFromTheAccent: name === 'hcDark' || name === 'hcLight' ? hueDistance(c['onyx.warn'], c['onyx.accent']) >= 20 : true,
				noGlow: c['onyx.glow'] === undefined,
				// Dark and Light mark the active tab by surface and text alone; high contrast keeps its outline.
				noActiveTabTopBorder: name === 'dark' || name === 'light' ? transparent('tab.activeBorderTop') : true,
			};
			expected[name] = {
				goldOutsideTheAllowList: [],
				focusIsNotTheAccent: true,
				primaryButtonIsNotGold: true,
				primaryButtonIsNotTheDecisionButton: true,
				warnIsNotTheAccent: true,
				warnHueIsAtLeast20DegreesFromTheAccent: true,
				noGlow: true,
				noActiveTabTopBorder: true,
			};
		}
		assert.deepStrictEqual(result, expected);
	});

	/** WCAG relative luminance of `#RRGGBB`. */
	function luminance(value: string): number {
		const [r, g, b] = [1, 3, 5].map(i => {
			const channel = parseInt(value.slice(i, i + 2), 16) / 255;
			return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	}

	function contrast(a: string, b: string): number {
		const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
		return (light + 0.05) / (dark + 0.05);
	}

	test('a chip is the badge\'s own pair, and its text reads on it (4.5:1) in every theme, high contrast included', () => {
		const css = read('src/vs/workbench/contrib/onyx/browser/media/onyxControlPlane.css').replace(/\/\*[\s\S]*?\*\//g, '');
		const chip = /(?:^|\n)\.onyx-chip \{(?<body>[^}]*)\}/.exec(css)?.groups?.body ?? '';
		const result: Record<string, unknown> = {
			chipIsTheBadgePair: chip.includes('color: var(--vscode-badge-foreground)') && chip.includes('background: var(--vscode-badge-background)'),
		};
		for (const name of themeNames) {
			const c = colors(name);
			result[name] = contrast(rgb(c['badge.foreground']), rgb(c['badge.background'])) >= 4.5;
		}
		assert.deepStrictEqual(result, { chipIsTheBadgePair: true, dark: true, light: true, hcDark: true, hcLight: true });
	});

	test('the first frame paints the Onyx Dark and Light values, not upstream\'s', () => {
		const drift = (initial: Record<string, string>, name: ThemeName) => {
			const c = colors(name);
			return Object.keys(initial).filter(key => initial[key].toUpperCase() !== c[key]?.toUpperCase());
		};
		assert.deepStrictEqual({
			dark: drift(COLOR_THEME_DARK_INITIAL_COLORS, 'dark'),
			light: drift(COLOR_THEME_LIGHT_INITIAL_COLORS, 'light'),
		}, { dark: [], light: [] });
	});

	test('shell motion runs only under .monaco-enable-motion, and the onboarding overlay has no blur, no upstream blue and no fixed height', () => {
		const unguarded = (path: string) => {
			const css = read(path).replace(/\/\*[\s\S]*?\*\//g, '');
			const offenders: string[] = [];
			for (const match of css.matchAll(/(?<selector>[^{}]+)\{(?<body>[^{}]*)\}/g)) {
				const { selector, body } = match.groups!;
				const moves = /(^|;|\s)(animation|transition)\s*:(?!\s*none\b)/.test(body);
				if (moves && !selector.includes('.monaco-enable-motion') && !selector.trim().startsWith('from') && !/^\s*\d/.test(selector)) {
					offenders.push(selector.trim());
				}
			}
			return offenders;
		};
		const variationA = read('src/vs/workbench/contrib/welcomeOnboarding/browser/media/variationA.css');
		const card = /(?:^|\n)\.onboarding-a-card \{(?<body>[^}]*)\}/.exec(variationA)?.groups?.body ?? '';
		assert.deepStrictEqual({
			onboarding: unguarded('src/vs/workbench/contrib/onyx/browser/media/onyxOnboarding.css'),
			architecture: unguarded('src/vs/workbench/contrib/onyx/browser/media/onyxArchitecture.css'),
			overlayBlur: /backdrop-filter/.test(variationA),
			overlayUpstreamBlue: /#007acc/i.test(variationA),
			overlayFollowsReduceMotion: variationA.includes('.monaco-reduce-motion .onboarding-a-overlay'),
			// The first-run card is as tall as its step, so a short step leaves no void above the footer.
			cardSizesToContent: !/(^|[\s;])height\s*:/.test(card) && /max-height\s*:/.test(card),
		}, {
			onboarding: [],
			architecture: [],
			overlayBlur: false,
			overlayUpstreamBlue: false,
			overlayFollowsReduceMotion: true,
			cardSizesToContent: true,
		});
	});
});
