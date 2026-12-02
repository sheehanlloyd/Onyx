/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The research results at a glance, as SVG, drawn from `docs/research/data/glance.json` (the field names
 * are in `docs/research/data/README.md`). `make-report.mts` builds the data and calls `renderGlance` for
 * each theme; `make-report.mts --check` fails when a committed figure is not what the data draws.
 *
 * Panel 1: one row per hypothesis, each on its own scale: the registered threshold for support (a gold
 * tick: the line the verdict is decided against), the measured value with its 95% interval (steel), and
 * the verdict. A row with nothing measured is drawn as a floor: a dotted ring at the bottom of a hatched
 * band, never as a point at zero.
 *
 * Panel 2: the protocol effect (Amendment 5, and any campaign scored by tests that has written
 * `test-scored.json`): per model and protocol, the share of runs with a staged edit, and the share that
 * solved the task. A share of zero solved is drawn as a floor.
 *
 * Colours are the identity's (docs/brand/IDENTITY.md): graphite neutrals, steel for information, ok and
 * error for verdicts, and gold only on the registered threshold. Every state has a shape before a colour:
 * solid disc (supported), solid disc with a bar through it (refuted), dotted ring (inconclusive).
 */

export type Unit = 'percent' | 'points' | 'ratio' | 'score' | 'auroc' | 'count';
export type Verdict = 'supported' | 'refuted' | 'inconclusive' | 'inconclusive at the floor' | 'not supported as registered';

export interface IGlanceValue { readonly label?: string; readonly value: number; readonly low: number | null; readonly high: number | null; readonly id: string }
export interface IGlanceHypothesis {
	readonly id: string;
	readonly measure: string;
	readonly unit: Unit;
	readonly axis: readonly [number, number];
	readonly threshold: { readonly kind: 'atLeast' | 'atMost'; readonly on: 'value' | 'low'; readonly value: number; readonly id: string } | null;
	readonly measured: readonly IGlanceValue[];
	readonly floor: { readonly kind: 'floor' | 'no pairs'; readonly says: string; readonly id: string } | null;
	readonly verdict: Verdict;
	readonly source: string;
}
export interface IGlanceShare { readonly count: number; readonly of: number; readonly value: number; readonly low: number; readonly high: number }
export interface IGlanceProtocol {
	readonly campaign: string;
	readonly model: string;
	readonly protocol: string;
	readonly scoredBy: 'line overlap' | 'tests';
	readonly staged: IGlanceShare;
	readonly succeeded: IGlanceShare;
}
export interface IGlance {
	readonly generatedBy: string;
	readonly what: string;
	readonly hypotheses: readonly IGlanceHypothesis[];
	readonly protocol: readonly IGlanceProtocol[];
	/** What the second panel says while no campaign has been scored by tests. */
	readonly pendingTestScored: string | null;
}

interface IPalette { readonly background: string; readonly text: string; readonly secondary: string; readonly muted: string; readonly hairline: string; readonly strong: string; readonly band: string; readonly gold: string; readonly steel: string; readonly steelSoft: string; readonly ok: string; readonly error: string }

/** docs/brand/IDENTITY.md: graphite base, steel, gold mark, verdant and garnet. */
const PALETTES: Readonly<Record<'light' | 'dark', IPalette>> = {
	light: { background: '#FBFBFC', text: '#1D2026', secondary: '#444A55', muted: '#5F6673', hairline: '#DDE0E5', strong: '#C6CAD2', band: '#E9EBEF', gold: '#A86F0C', steel: '#2F64B0', steelSoft: 'rgba(47, 100, 176, 0.16)', ok: '#1E7F52', error: '#C22F3F' },
	dark: { background: '#15171B', text: '#DDE1E6', secondary: '#AEB4BE', muted: '#8C939F', hairline: '#262A31', strong: '#363B44', band: '#22262D', gold: '#E3A93B', steel: '#7AA7E0', steelSoft: 'rgba(122, 167, 224, 0.20)', ok: '#5DC08E', error: '#EF6F78' },
};

/* eslint-disable local/code-no-unexternalized-strings -- SVG font stacks, not UI text */
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace";
/* eslint-enable local/code-no-unexternalized-strings */

const WIDTH = 780;
const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fixed = (value: number): string => String(Math.round(value * 10) / 10);

/** A value as the row's unit shows it. */
export function formatValue(value: number, unit: Unit): string {
	switch (unit) {
		case 'percent': return `${value.toFixed(1)}%`;
		case 'points': return `${value.toFixed(1)} pts`;
		case 'ratio': return value.toFixed(2);
		case 'score': return value.toFixed(3);
		case 'auroc': return value.toFixed(3);
		case 'count': return String(value);
	}
}

function text(x: number, y: number, body: string, options: { size?: number; fill: string; weight?: number; anchor?: 'start' | 'middle' | 'end'; mono?: boolean; decoration?: string }): string {
	return `<text x="${fixed(x)}" y="${fixed(y)}" font-family="${options.mono ? MONO : FONT}" font-size="${options.size ?? 12}"${options.weight ? ` font-weight="${options.weight}"` : ''}${options.anchor && options.anchor !== 'start' ? ` text-anchor="${options.anchor}"` : ''}${options.decoration ? ` text-decoration="${options.decoration}"` : ''} fill="${options.fill}">${escape(body)}</text>`;
}

/** The verdict's mark: a shape first, then a colour. */
function verdictMark(x: number, y: number, verdict: Verdict, palette: IPalette): string {
	if (verdict === 'supported') {
		return `<circle cx="${x}" cy="${y}" r="5" fill="${palette.ok}"/>`;
	}
	if (verdict === 'refuted' || verdict === 'not supported as registered') {
		return `<circle cx="${x}" cy="${y}" r="5" fill="${palette.error}"/><line x1="${x - 4}" y1="${y}" x2="${x + 4}" y2="${y}" stroke="${palette.background}" stroke-width="2"/>`;
	}
	return `<circle cx="${x}" cy="${y}" r="4.5" fill="none" stroke="${palette.muted}" stroke-width="1.5" stroke-dasharray="1.5 2"/>`;
}

function verdictColour(verdict: Verdict, palette: IPalette): string {
	return verdict === 'supported' ? palette.ok : verdict === 'refuted' || verdict === 'not supported as registered' ? palette.error : palette.muted;
}

/** A hatched band at the bottom of a scale: nothing to place on it. */
function floorBand(id: string, x: number, y: number, width: number, palette: IPalette): string {
	return `<rect x="${x}" y="${y - 6}" width="${width}" height="12" rx="2" fill="url(#${id})"/><circle cx="${x + 6}" cy="${y}" r="4" fill="${palette.background}" stroke="${palette.muted}" stroke-width="1.5" stroke-dasharray="1.5 2"/>`;
}

/** The figure for one theme. */
export function renderGlance(glance: IGlance, theme: 'light' | 'dark'): string {
	const palette = PALETTES[theme];
	const out: string[] = [];
	const hatch = `hatch-${theme}`;

	// Columns of the first panel.
	const idX = 16;
	const measureX = 58;
	const axisX = 276;
	const axisWidth = 190;
	const valueX = axisX + axisWidth + 14;
	const verdictX = 588;
	const rowHeight = 34;

	let y = 28;
	out.push(text(idX, y, 'Ten registered hypotheses: threshold, measurement, verdict', { size: 15, weight: 600, fill: palette.text }));
	y += 18;
	out.push(text(idX, y, 'Each row on its own scale. Gold tick: the registered threshold for support. Steel: the measured value and its 95% interval.', { size: 11, fill: palette.muted }));
	y += 14;
	out.push(text(idX, y, 'Hatched: a floor, where nothing succeeded and the value decides nothing.', { size: 11, fill: palette.muted }));
	y += 16;
	out.push(`<line x1="${idX}" y1="${y}" x2="${WIDTH - 16}" y2="${y}" stroke="${palette.hairline}" stroke-width="1"/>`);
	y += 6;

	for (const row of glance.hypotheses) {
		const middle = y + rowHeight / 2;
		const scale = (value: number) => axisX + (Math.min(Math.max(value, row.axis[0]), row.axis[1]) - row.axis[0]) / (row.axis[1] - row.axis[0]) * axisWidth;
		out.push(text(idX, middle + 4, row.id, { size: 12, weight: 600, fill: palette.text, mono: true }));
		out.push(text(measureX, middle + 4, row.measure, { size: 12, fill: palette.secondary }));
		if (row.floor) {
			// A floor has no scale: the band, and what was counted instead.
			out.push(floorBand(hatch, axisX, middle, 34, palette));
			out.push(text(axisX + 44, middle + 4, `${row.floor.kind === 'floor' ? 'floor' : 'no pairs'}: ${row.floor.says}`, { size: 11, fill: palette.muted }));
		} else {
			// The scale: a hairline with its two ends labelled below it.
			out.push(`<line x1="${axisX}" y1="${middle}" x2="${axisX + axisWidth}" y2="${middle}" stroke="${palette.strong}" stroke-width="1"/>`);
			out.push(text(axisX, middle + 16, formatValue(row.axis[0], row.unit), { size: 9, fill: palette.muted, anchor: 'start', mono: true }));
			out.push(text(axisX + axisWidth, middle + 16, formatValue(row.axis[1], row.unit), { size: 9, fill: palette.muted, anchor: 'end', mono: true }));
			if (row.threshold) {
				const x = scale(row.threshold.value);
				out.push(`<line x1="${fixed(x)}" y1="${middle - 8}" x2="${fixed(x)}" y2="${middle + 6}" stroke="${palette.gold}" stroke-width="2"/>`);
			}
			const lane = row.measured.length > 1 ? 5 : 0;
			row.measured.forEach((measured, index) => {
				const offset = row.measured.length > 1 ? (index === 0 ? -lane : lane) : 0;
				if (measured.low !== null && measured.high !== null) {
					out.push(`<line x1="${fixed(scale(measured.low))}" y1="${middle + offset}" x2="${fixed(scale(measured.high))}" y2="${middle + offset}" stroke="${palette.steel}" stroke-width="2" stroke-linecap="round" opacity="0.55"/>`);
				}
				out.push(`<circle cx="${fixed(scale(measured.value))}" cy="${middle + offset}" r="4" fill="${palette.steel}"/>`);
			});
			const shown = row.measured.map(measured => formatValue(measured.value, row.unit)).join(', ');
			out.push(text(valueX, middle + 4, shown, { size: 11, fill: palette.text, mono: true }));
		}
		out.push(verdictMark(verdictX, middle, row.verdict, palette));
		out.push(text(verdictX + 10, middle + 4, row.verdict, { size: 10.5, fill: verdictColour(row.verdict, palette), weight: 600 }));
		y += rowHeight;
		out.push(`<line x1="${idX}" y1="${y}" x2="${WIDTH - 16}" y2="${y}" stroke="${palette.hairline}" stroke-width="1"/>`);
	}

	// The second panel.
	y += 34;
	out.push(text(idX, y, 'The one measured effect: protocol changes whether a small model stages an edit', { size: 15, weight: 600, fill: palette.text }));
	y += 18;
	out.push(text(idX, y, 'Share of runs with a staged edit, and share that solved the task, with 95% Wilson intervals. One configuration a row.', { size: 11, fill: palette.muted }));
	y += 16;
	const labelX = idX;
	const stagedX = 276;
	const solvedX = 540;
	const shareWidth = 170;
	out.push(text(stagedX, y, 'runs with a staged edit', { size: 11, fill: palette.muted }));
	out.push(text(solvedX, y, 'runs that solved the task', { size: 11, fill: palette.muted }));
	y += 6;
	out.push(`<line x1="${idX}" y1="${y}" x2="${WIDTH - 16}" y2="${y}" stroke="${palette.hairline}" stroke-width="1"/>`);
	const shareRow = 30;
	const drawShare = (x: number, middle: number, share: IGlanceShare, floorIfZero: boolean) => {
		const scale = (value: number) => x + value * shareWidth;
		out.push(`<line x1="${x}" y1="${middle}" x2="${x + shareWidth}" y2="${middle}" stroke="${palette.strong}" stroke-width="1"/>`);
		if (floorIfZero && share.count === 0) {
			out.push(floorBand(hatch, x, middle, shareWidth * 0.18, palette));
		} else {
			out.push(`<line x1="${fixed(scale(share.low))}" y1="${middle}" x2="${fixed(scale(share.high))}" y2="${middle}" stroke="${palette.steel}" stroke-width="2" stroke-linecap="round" opacity="0.55"/>`);
			out.push(`<circle cx="${fixed(scale(share.value))}" cy="${middle}" r="4" fill="${palette.steel}"/>`);
		}
		out.push(text(x + shareWidth + 8, middle + 4, `${share.count}/${share.of}`, { size: 11, fill: share.count === 0 && floorIfZero ? palette.muted : palette.text, mono: true }));
	};
	let lastGroup = '';
	for (const row of glance.protocol) {
		const group = `${row.campaign} · ${row.model}`;
		if (group !== lastGroup) {
			y += 18;
			out.push(text(labelX, y, `${row.model}`, { size: 12, weight: 600, fill: palette.text, mono: true }));
			out.push(text(labelX + 8 + row.model.length * 7.3, y, `${row.campaign}, success by ${row.scoredBy}`, { size: 10, fill: palette.muted }));
			lastGroup = group;
		}
		const middle = y + shareRow / 2;
		out.push(text(labelX + 12, middle + 4, row.protocol, { size: 12, fill: palette.secondary }));
		drawShare(stagedX, middle, row.staged, false);
		drawShare(solvedX, middle, row.succeeded, true);
		y += shareRow;
	}
	if (glance.pendingTestScored) {
		y += 12;
		// Dashed: proposed and not yet measured.
		out.push(`<rect x="${idX}" y="${y}" width="${WIDTH - 32}" height="30" rx="4" fill="none" stroke="${palette.strong}" stroke-width="1" stroke-dasharray="4 3"/>`);
		out.push(text(idX + 12, y + 19, glance.pendingTestScored, { size: 11, fill: palette.muted }));
		y += 30;
	}
	y += 20;

	const defs = `<defs><pattern id="${hatch}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${palette.band}"/><line x1="0" y1="0" x2="0" y2="6" stroke="${palette.strong}" stroke-width="2"/></pattern></defs>`;
	const title = 'Research results at a glance';
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${y}" viewBox="0 0 ${WIDTH} ${y}" role="img" aria-label="${title}">\n<title>${title}</title>\n${defs}\n<rect width="${WIDTH}" height="${y}" rx="8" fill="${palette.background}"/>\n${out.join('\n')}\n</svg>\n`;
}
