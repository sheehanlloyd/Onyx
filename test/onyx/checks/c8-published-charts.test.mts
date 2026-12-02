/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * C8: every published chart has its raw report in the repository. Each
 * `docs/images/chart-*.svg` starts with the comment `make-charts.mts` writes,
 * the report it names is committed under `docs/benchmarks/<date>/` at the
 * commit the comment gives, that report carries its provenance block and its
 * attempts, the README shows no chart that is not one of these, and it links
 * a raw report.
 *
 * Each chart is also drawn again from the reports and the manifest its comment names, in that order, and has
 * to be what is committed byte for byte: a plotted value that differs from its report fails, not only a
 * provenance comment that does. The results-at-a-glance figure (`docs/images/research-glance-*.svg`) has to be
 * what `research-figure.mts` draws from the committed `docs/research/data/glance.json`, and the README has to
 * show it in both themes.
 *
 *   node --test test/onyx/checks/c8-published-charts.test.mts
 */

import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { type IGlance, renderGlance } from '../research-figure.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const imagesDir = path.join(repoRoot, 'docs', 'images');
const benchmarksDir = path.join(repoRoot, 'docs', 'benchmarks');

interface IReport { provenance?: { commit?: string; machine?: object; runtimes?: unknown[]; models?: unknown[]; parameters?: object }; attempts?: unknown[]; skipped?: unknown[] }

test('C8: every chart names a committed report with its provenance, and the README shows only such charts and links a raw report', () => {
	// Every report in every dated folder: a folder may hold more than one (a full run, and a part measured again alone).
	const reports = fs.readdirSync(benchmarksDir, { withFileTypes: true })
		.filter(entry => entry.isDirectory())
		.flatMap(entry => fs.readdirSync(path.join(benchmarksDir, entry.name)).filter(name => name.endsWith('.json') && name !== 'manifest.json')
			.map(name => ({ date: entry.name, report: JSON.parse(fs.readFileSync(path.join(benchmarksDir, entry.name, name), 'utf8')) as IReport })))
		.filter(entry => entry.report.provenance !== undefined);
	const charts = fs.readdirSync(imagesDir).filter(name => /^chart-.*\.svg$/.test(name)).sort();
	const problems: string[] = [];
	for (const chart of charts) {
		const firstLine = fs.readFileSync(path.join(imagesDir, chart), 'utf8').split('\n')[0];
		const stamp = /^<!-- provenance: manifest (?<manifest>\S+); models .*; reports (?<reports>.+) -->$/.exec(firstLine);
		if (!stamp?.groups) {
			problems.push(`${chart}: no provenance comment`);
			continue;
		}
		for (const named of stamp.groups.reports.split(', ')) {
			const commit = named.split('@')[1] ?? '';
			const found = reports.find(candidate => commit.length === 11 && candidate.report.provenance?.commit?.startsWith(commit));
			if (!found) {
				problems.push(`${chart}: its report ${named} is not under docs/benchmarks`);
				continue;
			}
			const { provenance, attempts, skipped } = found.report;
			if (!provenance?.machine || !Array.isArray(provenance.runtimes) || !Array.isArray(provenance.models) || !provenance.parameters || !Array.isArray(attempts) || !Array.isArray(skipped)) {
				problems.push(`${chart}: docs/benchmarks/${found.date}/report.json lacks part of its provenance`);
			}
			if (!fs.existsSync(path.join(benchmarksDir, found.date, 'manifest.json'))) {
				problems.push(`${chart}: docs/benchmarks/${found.date}/ has no manifest.json`);
			}
		}
	}
	const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
	const shown = [...readme.matchAll(/docs\/images\/(?<chart>chart-[a-z]+\.svg)/g)].map(match => match.groups!.chart);
	assert.deepStrictEqual({
		problems,
		chartsDrawn: charts.length > 0,
		shownButNotDrawn: shown.filter(chart => !charts.includes(chart)),
		readmeLinksARawReport: /docs\/benchmarks\/\d{4}-\d{2}-\d{2}\/report\.json/.test(readme),
	}, { problems: [], chartsDrawn: true, shownButNotDrawn: [], readmeLinksARawReport: true });
});

interface IStamp { readonly manifest: string; readonly reports: readonly string[] }

/** The manifest name and the reports, in order, that a chart's first line names. */
function stampOf(chart: string): IStamp | undefined {
	const firstLine = fs.readFileSync(path.join(imagesDir, chart), 'utf8').split('\n')[0];
	const stamp = /^<!-- provenance: manifest (?<manifest>\S+); models .*; reports (?<reports>.+) -->$/.exec(firstLine);
	return stamp?.groups ? { manifest: stamp.groups.manifest, reports: stamp.groups.reports.split(', ') } : undefined;
}

/** A report file under docs/benchmarks named `<file>@<commit>`, as a stamp names it. */
function reportFile(named: string): string | undefined {
	const [file, commit = ''] = named.split('@');
	for (const date of fs.readdirSync(benchmarksDir)) {
		const candidate = path.join(benchmarksDir, date, file);
		if (fs.existsSync(candidate) && (JSON.parse(fs.readFileSync(candidate, 'utf8')) as IReport).provenance?.commit?.startsWith(commit) && commit.length === 11) {
			return candidate;
		}
	}
	return undefined;
}

function manifestFile(name: string): string | undefined {
	return fs.readdirSync(benchmarksDir).map(date => path.join(benchmarksDir, date, 'manifest.json')).find(file => fs.existsSync(file) && (JSON.parse(fs.readFileSync(file, 'utf8')) as { name?: string }).name === name);
}

/**
 * Every chart drawn again from what its stamp names, and the charts whose committed file differs from the
 * drawing. `change` may rewrite a report before drawing, to show that a changed value is caught.
 */
function staleCharts(change?: (file: string, report: { results: { name: string; value: number }[] }) => void): string[] {
	const charts = fs.readdirSync(imagesDir).filter(name => /^chart-.*\.svg$/.test(name)).sort();
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-c8-'));
	try {
		const stale: string[] = [];
		// Charts drawn together share a stamp; draw each stamp once.
		const byStamp = new Map<string, string[]>();
		for (const chart of charts) {
			const stamp = stampOf(chart);
			const key = stamp ? JSON.stringify(stamp) : '';
			byStamp.set(key, [...(byStamp.get(key) ?? []), chart]);
		}
		for (const [groupIndex, [key, group]] of [...byStamp].entries()) {
			if (!key) {
				stale.push(...group);
				continue;
			}
			const stamp = JSON.parse(key) as IStamp;
			const manifest = manifestFile(stamp.manifest);
			const reports = stamp.reports.map(reportFile);
			if (!manifest || reports.some(file => !file)) {
				stale.push(...group);
				continue;
			}
			const out = path.join(directory, `group-${groupIndex}`, 'charts');
			fs.mkdirSync(out, { recursive: true });
			// A copy of each report in a folder of its own, keeping its name: the stamp the drawing writes names the file.
			const copies = reports.map((file, index) => {
				const copy = path.join(directory, `group-${groupIndex}`, `report-${index}`, path.basename(file!));
				fs.mkdirSync(path.dirname(copy), { recursive: true });
				const report = JSON.parse(fs.readFileSync(file!, 'utf8'));
				change?.(path.basename(file!), report);
				fs.writeFileSync(copy, JSON.stringify(report));
				return copy;
			});
			const drawn = spawnSync(process.execPath, [path.join(repoRoot, 'test', 'onyx', 'make-charts.mts'), '--manifest', manifest, '--out-dir', out, ...copies], { cwd: repoRoot, encoding: 'utf8' });
			if (drawn.status !== 0) {
				stale.push(...group);
				continue;
			}
			for (const chart of group) {
				const again = path.join(out, chart);
				if (!fs.existsSync(again) || fs.readFileSync(again, 'utf8') !== fs.readFileSync(path.join(imagesDir, chart), 'utf8')) {
					stale.push(chart);
				}
			}
		}
		return stale;
	} finally {
		fs.rmSync(directory, { recursive: true, force: true });
	}
}

test('C8: every chart is what its named reports draw, byte for byte, and a changed plotted value fails', () => {
	const changed = staleCharts((file, report) => {
		const row = report.results.find(result => result.name === 'BM25 hit@5');
		if (file === 'report.json' && row) {
			row.value = row.value === 50 ? 60 : 50;
		}
	});
	assert.deepStrictEqual({ stale: staleCharts(), staleAfterAChangedValue: changed }, { stale: [], staleAfterAChangedValue: ['chart-retrieval.svg'] });
});

const glancePath = path.join(repoRoot, 'docs', 'research', 'data', 'glance.json');
const glanceFigures = { light: path.join(imagesDir, 'research-glance-light.svg'), dark: path.join(imagesDir, 'research-glance-dark.svg') } as const;

test('C8: the results-at-a-glance figure is what glance.json draws in both themes, a changed value fails, and the README shows it', () => {
	const glance = JSON.parse(fs.readFileSync(glancePath, 'utf8')) as IGlance;
	const stale = (data: IGlance) => (['light', 'dark'] as const).filter(theme => !fs.existsSync(glanceFigures[theme]) || renderGlance(data, theme) !== fs.readFileSync(glanceFigures[theme], 'utf8'));
	const changed: IGlance = { ...glance, protocol: glance.protocol.map((row, index) => index === 0 ? { ...row, staged: { ...row.staged, count: row.staged.count + 1, value: (row.staged.count + 1) / row.staged.of } } : row) };
	const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
	assert.deepStrictEqual({
		stale: stale(glance),
		staleAfterAChangedValue: stale(changed),
		readmeShowsBothThemes: /<source media="\(prefers-color-scheme: dark\)" srcset="docs\/images\/research-glance-dark\.svg">/.test(readme) && /<img[^>]+src="docs\/images\/research-glance-light\.svg"/.test(readme),
	}, { stale: [], staleAfterAChangedValue: ['light', 'dark'], readmeShowsBothThemes: true });
});
