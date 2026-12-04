/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Prints the WCAG 2.2 contrast table for colour themes as Markdown. With no arguments it measures the product's four
// Rockling themes; otherwise each argument is a theme file, and the table is headed by each theme's own name.
// Usage, from the repository root:
//   node docs/brand/tools/contrast.mts > docs/brand/CONTRAST.md
// Colours with alpha are blended over the background they sit on before measuring.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Rgb = [number, number, number];

interface Pair {
	readonly foreground: string;
	readonly background: string;
	readonly minimum: number;
	readonly role: string;
}

const text = 4.5;
const nonText = 3;

const pairs: Pair[] = [
	{ foreground: 'editor.foreground', background: 'editor.background', minimum: text, role: 'Editor text' },
	{ foreground: 'foreground', background: 'sideBar.background', minimum: text, role: 'Workbench text' },
	{ foreground: 'sideBar.foreground', background: 'sideBar.background', minimum: text, role: 'Side bar text' },
	{ foreground: 'descriptionForeground', background: 'sideBar.background', minimum: text, role: 'Secondary text on side bar' },
	{ foreground: 'descriptionForeground', background: 'editor.background', minimum: text, role: 'Secondary text on editor' },
	{ foreground: 'descriptionForeground', background: 'editorWidget.background', minimum: text, role: 'Secondary text in widgets' },
	{ foreground: 'sideBarSectionHeader.foreground', background: 'sideBarSectionHeader.background', minimum: text, role: 'Section headers' },
	{ foreground: 'titleBar.activeForeground', background: 'titleBar.activeBackground', minimum: text, role: 'Title bar' },
	{ foreground: 'titleBar.inactiveForeground', background: 'titleBar.inactiveBackground', minimum: text, role: 'Title bar, window inactive' },
	{ foreground: 'tab.activeForeground', background: 'tab.activeBackground', minimum: text, role: 'Active tab' },
	{ foreground: 'tab.inactiveForeground', background: 'tab.inactiveBackground', minimum: text, role: 'Inactive tab' },
	{ foreground: 'breadcrumb.foreground', background: 'breadcrumb.background', minimum: text, role: 'Breadcrumbs' },
	{ foreground: 'statusBar.foreground', background: 'statusBar.background', minimum: text, role: 'Status bar' },
	{ foreground: 'statusBarItem.errorForeground', background: 'statusBar.background', minimum: text, role: 'Status bar error item' },
	{ foreground: 'statusBarItem.warningForeground', background: 'statusBar.background', minimum: text, role: 'Status bar warning item' },
	{ foreground: 'panelTitle.activeForeground', background: 'panel.background', minimum: text, role: 'Panel title, active' },
	{ foreground: 'panelTitle.inactiveForeground', background: 'panel.background', minimum: text, role: 'Panel title, inactive' },
	{ foreground: 'activityBar.foreground', background: 'activityBar.background', minimum: nonText, role: 'Activity bar icon, active' },
	{ foreground: 'activityBar.inactiveForeground', background: 'activityBar.background', minimum: nonText, role: 'Activity bar icon, inactive' },
	{ foreground: 'button.foreground', background: 'button.background', minimum: text, role: 'Primary button (a decision)' },
	{ foreground: 'button.foreground', background: 'button.hoverBackground', minimum: text, role: 'Primary button, hover' },
	{ foreground: 'button.secondaryForeground', background: 'button.secondaryBackground', minimum: text, role: 'Secondary button' },
	{ foreground: 'badge.foreground', background: 'badge.background', minimum: text, role: 'Badge' },
	{ foreground: 'input.foreground', background: 'input.background', minimum: text, role: 'Input text' },
	{ foreground: 'input.placeholderForeground', background: 'input.background', minimum: text, role: 'Input placeholder' },
	{ foreground: 'list.activeSelectionForeground', background: 'list.activeSelectionBackground', minimum: text, role: 'Selected list row' },
	{ foreground: 'list.highlightForeground', background: 'sideBar.background', minimum: text, role: 'List match highlight' },
	{ foreground: 'menu.foreground', background: 'menu.background', minimum: text, role: 'Menus' },
	{ foreground: 'quickInput.foreground', background: 'quickInput.background', minimum: text, role: 'Quick input' },
	{ foreground: 'notifications.foreground', background: 'notifications.background', minimum: text, role: 'Notifications' },
	{ foreground: 'textLink.foreground', background: 'editor.background', minimum: text, role: 'Links on editor' },
	{ foreground: 'textLink.foreground', background: 'sideBar.background', minimum: text, role: 'Links on side bar' },
	{ foreground: 'errorForeground', background: 'sideBar.background', minimum: text, role: 'Error text' },
	{ foreground: 'onyx.accent', background: 'sideBar.background', minimum: nonText, role: 'Proposed: decision accent as a mark (rule, outline)' },
	{ foreground: 'chat.editedFileForeground', background: 'sideBar.background', minimum: text, role: 'Proposed: decision accent as text' },
	{ foreground: 'onyx.accentForeground', background: 'sideBar.background', minimum: text, role: 'Decision accent as text (status items)' },
	{ foreground: 'onyx.accentForeground', background: 'statusBar.background', minimum: text, role: 'Decision accent as text on the status bar' },
	{ foreground: 'onyx.accentForeground', background: 'editor.background', minimum: text, role: 'Decision accent as text on editor' },
	{ foreground: 'onyx.ok', background: 'sideBar.background', minimum: text, role: 'Accepted / verified text' },
	{ foreground: 'onyx.warn', background: 'sideBar.background', minimum: text, role: 'Read closely / warning text' },
	{ foreground: 'onyx.error', background: 'sideBar.background', minimum: text, role: 'Refused / failed text' },
	{ foreground: 'onyx.ok', background: 'editor.background', minimum: text, role: 'Accepted text on editor' },
	{ foreground: 'onyx.error', background: 'editor.background', minimum: text, role: 'Refused text on editor' },
	{ foreground: 'gitDecoration.addedResourceForeground', background: 'sideBar.background', minimum: text, role: 'Added file name' },
	{ foreground: 'gitDecoration.modifiedResourceForeground', background: 'sideBar.background', minimum: text, role: 'Modified file name' },
	{ foreground: 'gitDecoration.deletedResourceForeground', background: 'sideBar.background', minimum: text, role: 'Deleted file name' },
	{ foreground: 'editorGhostText.foreground', background: 'editor.background', minimum: nonText, role: 'Ghost text (a proposal)' },
	{ foreground: 'editorLineNumber.activeForeground', background: 'editor.background', minimum: text, role: 'Active line number' },
	{ foreground: 'editorLineNumber.foreground', background: 'editor.background', minimum: 0, role: 'Other line numbers (decorative, no minimum)' },
	{ foreground: 'focusBorder', background: 'sideBar.background', minimum: nonText, role: 'Focus ring' },
	{ foreground: 'focusBorder', background: 'editor.background', minimum: nonText, role: 'Focus ring on editor' },
	{ foreground: 'terminal.foreground', background: 'terminal.background', minimum: text, role: 'Terminal text' },
	// The surfaces' role pairs (AI-surfaces spec b.14). A background written `a+b` is `b` blended over `a`.
	{ foreground: 'editor.foreground', background: 'editor.background+onyx.accentSoft', minimum: text, role: 'Code on a proposed line (proposal wash)' },
	{ foreground: 'editor.foreground', background: 'editor.background+diffEditor.removedTextBackground', minimum: text, role: 'Code on a replaced line' },
	{ foreground: 'editor.foreground', background: 'editor.background+diffEditor.insertedLineBackground', minimum: text, role: 'Code on an inserted line (git diff)' },
	{ foreground: 'editor.foreground', background: 'editor.background+onyx.proposalInsertedBackground', minimum: text, role: 'Code on a proposed added line (proposal diff)' },
	{ foreground: 'onyx.ink', background: 'panel.background', minimum: nonText, role: 'Accepted: ink rule on panel' },
	{ foreground: 'onyx.ok', background: 'editor.background', minimum: nonText, role: 'Verified: ok mark on editor' },
	{ foreground: 'button.foreground', background: 'button.hoverBackground', minimum: text, role: 'Primary button, hover' },
	{ foreground: 'onyx.accent', background: 'editor.background', minimum: nonText, role: 'Proposed: dashed rule on editor' },
	{ foreground: 'onyx.accent', background: 'panel.background', minimum: nonText, role: 'Proposed: dashed rule on panel' },
	{ foreground: 'onyx.ink', background: 'editor.background', minimum: nonText, role: 'Accepted: ink rule on editor' },
	{ foreground: 'onyx.ink', background: 'sideBar.background', minimum: nonText, role: 'Accepted: ink rule on side bar' },
	{ foreground: 'onyx.ok', background: 'panel.background', minimum: nonText, role: 'Verified: ok mark on panel' },
	{ foreground: 'descriptionForeground', background: 'panel.background', minimum: nonText, role: 'Not checked: dotted ring on panel' },
	{ foreground: 'onyx.accentForeground', background: 'panel.background', minimum: text, role: 'Decision accent as text on panel' },
	{ foreground: 'onyx.decisionButton.foreground', background: 'onyx.decisionButton.background', minimum: text, role: 'Decision button (gold)' },
	{ foreground: 'onyx.decisionButton.foreground', background: 'onyx.decisionButton.hoverBackground', minimum: text, role: 'Decision button, hover' },
	// High contrast only (skipped when the theme has no contrastBorder): the borders every surface carries.
	{ foreground: 'contrastBorder', background: 'editor.background', minimum: nonText, role: 'High contrast: surface border' },
	{ foreground: 'contrastActiveBorder', background: 'editor.background', minimum: nonText, role: 'High contrast: active and focus border' },
];

const ansi = ['Black', 'Red', 'Green', 'Yellow', 'Blue', 'Magenta', 'Cyan', 'White'];

function parse(hex: string): { rgb: Rgb; alpha: number } {
	const h = hex.replace('#', '');
	const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
	return { rgb: [n(0), n(2), n(4)], alpha: h.length === 8 ? n(6) / 255 : 1 };
}

function blend(foreground: string, background: Rgb): Rgb {
	const { rgb, alpha } = parse(foreground);
	return [0, 1, 2].map(i => Math.round(rgb[i] * alpha + background[i] * (1 - alpha))) as Rgb;
}

function luminance(rgb: Rgb): number {
	const c = rgb.map(v => {
		const s = v / 255;
		return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function ratio(a: Rgb, b: Rgb): number {
	const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
}

function hex(rgb: Rgb): string {
	return '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function load(path: string) {
	return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
}

const args = process.argv.slice(2);
const themes = args.length
	? args.map(path => {
		const theme = JSON.parse(readFileSync(resolve(path), 'utf8'));
		return { label: theme.name as string, theme };
	})
	: [
		{ label: 'Rockling Dark', theme: load('../../../extensions/theme-touchstone/themes/rockling-dark-color-theme.json') },
		{ label: 'Rockling Light', theme: load('../../../extensions/theme-touchstone/themes/rockling-light-color-theme.json') },
		{ label: 'Rockling Dark High Contrast', theme: load('../../../extensions/theme-onyx/themes/rockling-hcDark-color-theme.json') },
		{ label: 'Rockling Light High Contrast', theme: load('../../../extensions/theme-onyx/themes/rockling-hcLight-color-theme.json') },
	];

const out: string[] = [];
let failures = 0;
out.push('# Contrast table', '', `Generated by \`node docs/brand/tools/contrast.mts${args.length ? ' ' + args.join(' ') : ''}\``+'. WCAG 2.2 contrast ratio; colours with alpha are blended over their background first. Minimum 4.5 for text, 3.0 for non-text marks (icons, rules, focus rings, ghost text). A dash in the minimum column means the pair is decorative and has no requirement.', '');
for (const { label, theme } of themes) {
	const colors: Record<string, string> = theme.colors;
	out.push(`## ${label}`, '', '| Role | Foreground | Background | Ratio | Minimum | Result |', '| --- | --- | --- | --- | --- | --- |');
	const row = (role: string, fgKey: string, fgValue: string, bgKey: string, bgValue: string, minimum: number) => {
		const bg = parse(bgValue).rgb;
		const fg = blend(fgValue, bg);
		const r = ratio(fg, bg);
		const pass = r >= minimum;
		if (!pass) {
			failures++;
		}
		out.push(`| ${role} | \`${fgKey}\` ${hex(fg)} | \`${bgKey}\` ${hex(bg)} | ${r.toFixed(2)} | ${minimum ? minimum.toFixed(1) : '-'} | ${pass ? 'pass' : 'FAIL'} |`);
	};
	for (const p of pairs) {
		// A pair whose keys the theme does not set (high-contrast borders, Rockling-only colours) is skipped.
		const layers = p.background.split('+');
		if (!colors[p.foreground] || layers.some(layer => !colors[layer])) {
			continue;
		}
		row(p.role, p.foreground, colors[p.foreground], p.background, layers.map(layer => colors[layer]).reduce((under, over) => hex(blend(over, parse(under).rgb))), p.minimum);
	}
	for (const name of ansi) {
		for (const bright of ['', 'Bright']) {
			const key = `terminal.ansi${bright}${name}`;
			// Black and bright black are background-adjacent by design in every terminal palette.
			const minimum = name === 'Black' ? 0 : text;
			row(`Terminal ${bright ? 'bright ' : ''}${name.toLowerCase()}`, key, colors[key], 'terminal.background', colors['terminal.background'], minimum);
		}
	}
	const tokens: { name: string; settings: { foreground?: string } }[] = theme.tokenColors;
	for (const t of tokens) {
		if (t.settings.foreground) {
			row(`Syntax: ${t.name}`, 'tokenColors', t.settings.foreground, 'editor.background', colors['editor.background'], text);
		}
	}
	out.push('');
}
out.push(failures ? `${failures} pair(s) below the minimum.` : 'Every pair meets its minimum.', '');
process.stdout.write(out.join('\n'));
process.exitCode = failures ? 1 : 0;
