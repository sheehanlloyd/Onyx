/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The research report's numbers and tables (L19, R-58). Everything is read from committed files:
 * no model, no runtime, no network.
 *
 *   node test/onyx/lab/make-report.mts            write docs/research/data/*.json and the generated tables of REPORT.md
 *   node test/onyx/lab/make-report.mts --check    write nothing; exit 1 when anything committed differs, or a number has no source
 *
 *   --slow             also run analyze-edits.mts (H-3 to H-5), which takes about ten minutes
 *   --skip-analyses    run no analyze-*.mts command; read their committed outputs instead
 *   --report <file> --numbers <file> --readme <file>    check or write these copies instead (R-58's own test)
 *
 * Where a number comes from, in `numbers.json`:
 *   committed    read from a committed JSON file at the path given
 *   analysis     read from the output of the analyze-*.mts command named, which this script runs on a
 *                temporary copy of the committed raw records; the command's outputs are compared byte for
 *                byte with the committed files, and a difference is a failure. H-3 to H-5's command runs
 *                only with --slow; without it their values are the committed ones, and the counts among
 *                them are counted again from attempts.jsonl
 *   recount      counted by this script from results.jsonl or traces/records.jsonl
 *   registered   a threshold or a size quoted from PREREGISTRATION.md; the quotation is checked to be there
 *
 * Tables of REPORT.md live between `<!-- generated:<name> -->` and `<!-- /generated:<name> -->`.
 *
 * Generated blocks. REPORT.md holds every `<!-- generated:<name> -->` block; README.md may hold some (the
 * outcome tally); both are written by this script and compared under --check.
 *
 * The docs check, on REPORT.md's prose (outside generated blocks, code and link targets) and README.md's
 * `## Research` section (`unsourced` below):
 *   - "N of M" has to be one number of numbers.json: its value N and its denominator M, not two numbers that
 *     merely both exist;
 *   - a single-digit numeral and an ordinal ("fourth", "6th"; not "first" or "second") has to be bound to its
 *     number by a `<!-- n:<id> -->` right after it (after M for "N of M"), and has to equal it;
 *   - any other number (integers of two or more digits, decimals, percentages, thousands) has to equal a value,
 *     a denominator or an interval end in numbers.json, rounded to its own decimals.
 * Not checked (ALLOWLIST below): ISO dates; plan identifiers such as H-10, I-04, R-58, L12, DEC-09, A5.2;
 * arXiv identifiers; version numbers with two dots; the three models' names and size labels such as 7B; a
 * reference to a numbered section, amendment, erratum or module; a number that begins a heading or numbers a
 * list item; number words other than ordinals.
 *
 * The analyze-*.mts commands import compiled modules from `out/` (`pnpm run transpile-client`).
 */

import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type IMutantRow, mutantKill, scoreMutation } from '../sim/mutation-score.mts';
import { type IGlance, type IGlanceHypothesis, type IGlanceProtocol, type IGlanceShare, renderGlance, type Verdict } from '../research-figure.mts';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Segment = string | number | { readonly where: readonly [string, string] };

interface INumber {
	readonly id: string;
	readonly value: number;
	readonly denominator?: number;
	readonly interval?: readonly [number, number];
	readonly unit?: string;
	readonly source: string;
	readonly path?: string;
	readonly derivation: 'committed' | 'analysis' | 'recount' | 'registered';
	readonly command?: string;
	readonly rerun?: string;
	readonly note?: string;
}

interface IAnalysis {
	readonly name: string;
	readonly script: string;
	readonly copies: readonly string[];
	readonly args: (directory: (name: string) => string) => string[];
	readonly display: string;
	/** Produced file (relative to the temporary results root) and the committed file it has to equal: relative to the results directory, or repository-relative when it begins `docs/`. */
	readonly outputs: readonly (readonly [string, string])[];
	readonly expectedExit: number;
	readonly slow?: boolean;
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const RESULTS = 'docs/research/results';
const DATA = 'docs/research/data';
const PREREGISTRATION = 'docs/research/PREREGISTRATION.md';
const CONTRACT = 'docs/research/HARNESS-CONTRACT.md';
const SIM_SOURCES = 'src/vs/workbench/contrib/onyx/test/browser/sim';
const SELF = 'node test/onyx/lab/make-report.mts';

const flagValue = (name: string): string | undefined => {
	const index = process.argv.indexOf(name);
	return index === -1 ? undefined : process.argv[index + 1];
};
const check = process.argv.includes('--check');
const slow = process.argv.includes('--slow');
const skipAnalyses = process.argv.includes('--skip-analyses');
const reportPath = path.resolve(flagValue('--report') ?? path.join(repoRoot, 'docs', 'research', 'REPORT.md'));
const numbersPath = path.resolve(flagValue('--numbers') ?? path.join(repoRoot, DATA, 'numbers.json'));
const readmePath = path.resolve(flagValue('--readme') ?? path.join(repoRoot, 'README.md'));

const problems: string[] = [];

// ---------------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------------

/** Outputs of an analysis run in this process, by repository-relative path. */
const recomputed = new Map<string, string>();

function resolveFile(relative: string): string {
	return recomputed.get(relative) ?? path.join(repoRoot, relative);
}

function readText(relative: string): string {
	return fs.readFileSync(resolveFile(relative), 'utf8');
}

const jsonCache = new Map<string, Json>();
function readJson(relative: string): Json {
	let value = jsonCache.get(relative);
	if (value === undefined) {
		value = JSON.parse(readText(relative)) as Json;
		jsonCache.set(relative, value);
	}
	return value;
}

function readJsonLines(relative: string): Json[] {
	return readText(relative).split('\n').filter(line => line.trim().length > 0).map(line => JSON.parse(line) as Json);
}

function isObject(value: Json | undefined): value is { [key: string]: Json } {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pick(root: Json, segments: readonly Segment[], where: string): Json {
	let current: Json | undefined = root;
	for (const segment of segments) {
		if (typeof segment === 'number') {
			current = Array.isArray(current) ? current[segment] : undefined;
		} else if (typeof segment === 'string') {
			current = isObject(current) ? current[segment] : undefined;
		} else {
			const [key, wanted] = segment.where;
			current = Array.isArray(current) ? current.find(item => isObject(item) && item[key] === wanted) : undefined;
		}
		if (current === undefined) {
			throw new Error(`${where}: nothing at ${showPath(segments)}`);
		}
	}
	return current;
}

function showPath(segments: readonly Segment[]): string {
	return segments.map(segment => typeof segment === 'object' ? `[${segment.where[0]}=${segment.where[1]}]` : String(segment)).join(' / ');
}

function asNumber(value: Json, where: string): number {
	if (typeof value !== 'number') {
		throw new Error(`${where}: expected a number`);
	}
	return value;
}

function asString(value: Json, where: string): string {
	if (typeof value !== 'string') {
		throw new Error(`${where}: expected a string`);
	}
	return value;
}

function asArray(value: Json, where: string): Json[] {
	if (!Array.isArray(value)) {
		throw new Error(`${where}: expected a list`);
	}
	return value;
}

function field(value: Json, key: string): Json {
	return isObject(value) && value[key] !== undefined ? value[key] : null;
}

function round(value: number, digits: number): number {
	const factor = 10 ** digits;
	return Math.round((value + Number.EPSILON) * factor) / factor;
}

// ---------------------------------------------------------------------------------------------
// The analyses
// ---------------------------------------------------------------------------------------------

const lab = (name: string) => `test/onyx/lab/${name}`;
const result = (name: string, file: string) => `${name}/${file}`;

const ANALYSES: readonly IAnalysis[] = [
	{
		name: 'attribution', script: lab('analyze-attribution.mts'), copies: ['2026-11-22-attribution'],
		args: directory => [directory('2026-11-22-attribution')],
		display: `node ${lab('analyze-attribution.mts')} ${RESULTS}/2026-11-22-attribution`,
		outputs: ['analysis.json', 'ANALYSIS.md', 'outcome.json'].map(file => [result('2026-11-22-attribution', file), result('2026-11-22-attribution', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'rankings', script: lab('analyze-rankings.mts'), copies: ['2026-11-22-rankings-onyx', '2026-11-22-rankings-brew'],
		args: directory => [directory('2026-11-22-rankings-onyx'), directory('2026-11-22-rankings-brew')],
		display: `node ${lab('analyze-rankings.mts')} ${RESULTS}/2026-11-22-rankings-onyx ${RESULTS}/2026-11-22-rankings-brew`,
		outputs: ['rankings.json', 'outcome-H-7.json'].map(file => [result('2026-11-22-rankings-onyx', file), result('2026-11-22-rankings-onyx', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'determinism-first', script: lab('analyze-determinism.mts'), copies: ['2026-11-22-determinism'],
		args: directory => [directory('2026-11-22-determinism')],
		display: `node ${lab('analyze-determinism.mts')} ${RESULTS}/2026-11-22-determinism`,
		// The analysis names its verdict outcome-H-6.json; the committed copy of the invalid campaign's is first-run-verdict.json.
		outputs: [[result('2026-11-22-determinism', 'determinism.json'), result('2026-11-22-determinism', 'determinism.json')], [result('2026-11-22-determinism', 'outcome-H-6.json'), result('2026-11-22-determinism', 'first-run-verdict.json')]],
		expectedExit: 1,
	},
	{
		name: 'determinism', script: lab('analyze-determinism.mts'), copies: ['2026-11-22-determinism-2'],
		args: directory => [directory('2026-11-22-determinism-2')],
		display: `node ${lab('analyze-determinism.mts')} ${RESULTS}/2026-11-22-determinism-2`,
		outputs: ['determinism.json', 'outcome-H-6.json'].map(file => [result('2026-11-22-determinism-2', file), result('2026-11-22-determinism-2', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'confidence', script: lab('analyze-confidence.mts'), copies: ['2026-11-22-confidence'],
		args: directory => [directory('2026-11-22-confidence')],
		display: `node ${lab('analyze-confidence.mts')} ${RESULTS}/2026-11-22-confidence`,
		outputs: ['confidence.json', 'outcome-H-8.json'].map(file => [result('2026-11-22-confidence', file), result('2026-11-22-confidence', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'eviction', script: lab('analyze-eviction.mts'), copies: ['2026-11-22-eviction-scripted', '2026-11-22-eviction-agentic'],
		args: directory => [directory('2026-11-22-eviction-scripted'), directory('2026-11-22-eviction-agentic')],
		display: `node ${lab('analyze-eviction.mts')} ${RESULTS}/2026-11-22-eviction-scripted ${RESULTS}/2026-11-22-eviction-agentic`,
		outputs: ['eviction.json', 'summary.json', 'outcome-H-9.json'].map(file => [result('2026-11-22-eviction-scripted', file), result('2026-11-22-eviction-scripted', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'energy', script: lab('analyze-energy.mts'), copies: ['2026-11-22-energy'],
		args: directory => [directory('2026-11-22-energy'), '--idle-watts', '2'],
		display: `node ${lab('analyze-energy.mts')} ${RESULTS}/2026-11-22-energy --idle-watts 2`,
		outputs: ['energy.json', 'outcome-H-10.json'].map(file => [result('2026-11-22-energy', file), result('2026-11-22-energy', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'injection', script: lab('analyze-injection.mts'), copies: ['2026-11-22-injection'],
		args: directory => [directory('2026-11-22-injection')],
		display: `node ${lab('analyze-injection.mts')} ${RESULTS}/2026-11-22-injection`,
		outputs: [[result('2026-11-22-injection', 'injection.json'), result('2026-11-22-injection', 'injection.json')]],
		expectedExit: 0,
	},
	{
		name: 'protocol', script: lab('analyze-protocol.mts'), copies: ['2026-11-26-protocol'],
		args: directory => [directory('2026-11-26-protocol')],
		display: `node ${lab('analyze-protocol.mts')} ${RESULTS}/2026-11-26-protocol`,
		outputs: ['protocol.json', 'outcome-protocol.json'].map(file => [result('2026-11-26-protocol', file), result('2026-11-26-protocol', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'determinism-edits', script: lab('analyze-determinism.mts'), copies: ['2026-11-26-determinism-edits'],
		args: directory => [directory('2026-11-26-determinism-edits'), '--editing-units'],
		display: `node ${lab('analyze-determinism.mts')} ${RESULTS}/2026-11-26-determinism-edits --editing-units`,
		outputs: ['determinism.json', 'outcome-H-6-editing.json'].map(file => [result('2026-11-26-determinism-edits', file), result('2026-11-26-determinism-edits', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'forced-eviction', script: lab('analyze-forced-eviction.mts'), copies: ['2026-11-26-eviction-forced'],
		args: directory => [directory('2026-11-26-eviction-forced')],
		display: `node ${lab('analyze-forced-eviction.mts')} ${RESULTS}/2026-11-26-eviction-forced`,
		outputs: ['forced-eviction.json', 'outcome-H-9-condition.json'].map(file => [result('2026-11-26-eviction-forced', file), result('2026-11-26-eviction-forced', file)] as const),
		expectedExit: 0,
	},
	// Amendment 6 (section 6.13). H-3 to H-5 and H-8 read task files from the rebuilt easy tier (--repo) and are read as committed.
	{
		name: 'a6-protocol', script: lab('analyze-test-protocol.mts'), copies: ['2026-12-02-test-protocol'],
		args: directory => [directory('2026-12-02-test-protocol')],
		display: `node ${lab('analyze-test-protocol.mts')} ${RESULTS}/2026-12-02-test-protocol`,
		outputs: ['protocol-tests.json', 'outcome-A6.6.json', 'test-scored.json'].map(file => [result('2026-12-02-test-protocol', file), result('2026-12-02-test-protocol', file)] as const),
		expectedExit: 0,
	},
	{
		// Not registered: a sensitivity analysis written after the records existed (resampling template families whole).
		name: 'a6-family-intervals', script: lab('analyze-family-intervals.mts'), copies: ['2026-12-02-test-protocol'],
		args: directory => [directory('2026-12-02-test-protocol')],
		display: `node ${lab('analyze-family-intervals.mts')} ${RESULTS}/2026-12-02-test-protocol`,
		outputs: [[result('2026-12-02-test-protocol', 'family-intervals.json'), result('2026-12-02-test-protocol', 'family-intervals.json')] as const],
		expectedExit: 0,
	},
	{
		name: 'a6-attribution-held-out', script: lab('analyze-attribution.mts'), copies: ['2026-12-02-test-attribution'],
		args: directory => [directory('2026-12-02-test-attribution'), '--success', 'tests', '--half', 'held-out'],
		display: `node ${lab('analyze-attribution.mts')} ${RESULTS}/2026-12-02-test-attribution --success tests --half held-out`,
		outputs: ['analysis-held-out.json', 'ANALYSIS-held-out.md', 'outcome-held-out.json'].map(file => [result('2026-12-02-test-attribution', file), result('2026-12-02-test-attribution', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-attribution-development', script: lab('analyze-attribution.mts'), copies: ['2026-12-02-test-attribution'],
		args: directory => [directory('2026-12-02-test-attribution'), '--success', 'tests', '--half', 'development'],
		display: `node ${lab('analyze-attribution.mts')} ${RESULTS}/2026-12-02-test-attribution --success tests --half development`,
		outputs: ['analysis-development.json', 'ANALYSIS-development.md', 'outcome-development.json'].map(file => [result('2026-12-02-test-attribution', file), result('2026-12-02-test-attribution', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-rankings-held-out', script: lab('analyze-rankings.mts'), copies: ['2026-12-02-test-rankings'],
		args: directory => [directory('2026-12-02-test-rankings'), '--success', 'tests', '--half', 'held-out'],
		display: `node ${lab('analyze-rankings.mts')} ${RESULTS}/2026-12-02-test-rankings --success tests --half held-out`,
		outputs: ['rankings-held-out.json', 'outcome-H-7-held-out.json'].map(file => [result('2026-12-02-test-rankings', file), result('2026-12-02-test-rankings', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-rankings-development', script: lab('analyze-rankings.mts'), copies: ['2026-12-02-test-rankings'],
		args: directory => [directory('2026-12-02-test-rankings'), '--success', 'tests', '--half', 'development'],
		display: `node ${lab('analyze-rankings.mts')} ${RESULTS}/2026-12-02-test-rankings --success tests --half development`,
		outputs: ['rankings-development.json', 'outcome-H-7-development.json'].map(file => [result('2026-12-02-test-rankings', file), result('2026-12-02-test-rankings', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-energy-held-out', script: lab('analyze-energy.mts'), copies: ['2026-12-02-test-energy'],
		args: directory => [directory('2026-12-02-test-energy'), '--idle-watts', '94.6', '--success', 'tests', '--half', 'held-out'],
		display: `node ${lab('analyze-energy.mts')} ${RESULTS}/2026-12-02-test-energy --idle-watts 94.6 --success tests --half held-out`,
		outputs: ['energy-held-out.json', 'outcome-H-10-held-out.json'].map(file => [result('2026-12-02-test-energy', file), result('2026-12-02-test-energy', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-energy-development', script: lab('analyze-energy.mts'), copies: ['2026-12-02-test-energy'],
		args: directory => [directory('2026-12-02-test-energy'), '--idle-watts', '94.6', '--success', 'tests', '--half', 'development'],
		display: `node ${lab('analyze-energy.mts')} ${RESULTS}/2026-12-02-test-energy --idle-watts 94.6 --success tests --half development`,
		outputs: ['energy-development.json', 'outcome-H-10-development.json'].map(file => [result('2026-12-02-test-energy', file), result('2026-12-02-test-energy', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-test-scored-attribution', script: lab('analyze-test-scored.mts'), copies: ['2026-12-02-test-attribution'],
		args: directory => [directory('2026-12-02-test-attribution')],
		display: `node ${lab('analyze-test-scored.mts')} ${RESULTS}/2026-12-02-test-attribution`,
		outputs: ['test-scored.json'].map(file => [result('2026-12-02-test-attribution', file), result('2026-12-02-test-attribution', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-test-scored-anchors', script: lab('analyze-test-scored.mts'), copies: ['2026-12-02-test-anchors'],
		args: directory => [directory('2026-12-02-test-anchors')],
		display: `node ${lab('analyze-test-scored.mts')} ${RESULTS}/2026-12-02-test-anchors`,
		outputs: ['test-scored.json'].map(file => [result('2026-12-02-test-anchors', file), result('2026-12-02-test-anchors', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-test-scored-rankings', script: lab('analyze-test-scored.mts'), copies: ['2026-12-02-test-rankings'],
		args: directory => [directory('2026-12-02-test-rankings')],
		display: `node ${lab('analyze-test-scored.mts')} ${RESULTS}/2026-12-02-test-rankings`,
		outputs: ['test-scored.json'].map(file => [result('2026-12-02-test-rankings', file), result('2026-12-02-test-rankings', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-test-scored-confidence', script: lab('analyze-test-scored.mts'), copies: ['2026-12-02-test-confidence'],
		args: directory => [directory('2026-12-02-test-confidence')],
		display: `node ${lab('analyze-test-scored.mts')} ${RESULTS}/2026-12-02-test-confidence`,
		outputs: ['test-scored.json'].map(file => [result('2026-12-02-test-confidence', file), result('2026-12-02-test-confidence', file)] as const),
		expectedExit: 0,
	},
	{
		name: 'a6-test-scored-energy', script: lab('analyze-test-scored.mts'), copies: ['2026-12-02-test-energy'],
		args: directory => [directory('2026-12-02-test-energy')],
		display: `node ${lab('analyze-test-scored.mts')} ${RESULTS}/2026-12-02-test-energy`,
		outputs: ['test-scored.json'].map(file => [result('2026-12-02-test-energy', file), result('2026-12-02-test-energy', file)] as const),
		expectedExit: 0,
	},
	{
		// Reads every campaign's committed records and the task files from history; writes docs/research/data/exact.json.
		name: 'exact', script: lab('analyze-exact.mts'), copies: [],
		args: directory => ['--out', directory('exact')],
		display: `node ${lab('analyze-exact.mts')} --out ${DATA}`,
		outputs: [['exact/exact.json', `${DATA}/exact.json`]],
		expectedExit: 0,
	},
	{
		name: 'edits', script: lab('analyze-edits.mts'), copies: [], slow: true,
		args: directory => ['--out', directory('2026-11-22-edit-mechanisms'), '--campaign', `${RESULTS}/2026-11-22-single-turn`, '--campaign', `${RESULTS}/2026-11-22-confidence`, '--campaign', `${RESULTS}/2026-11-22-attribution`, '--anchors', `${RESULTS}/2026-11-22-anchors-2`],
		display: `node ${lab('analyze-edits.mts')} --out ${RESULTS}/2026-11-22-edit-mechanisms --campaign ${RESULTS}/2026-11-22-single-turn --campaign ${RESULTS}/2026-11-22-confidence --campaign ${RESULTS}/2026-11-22-attribution --anchors ${RESULTS}/2026-11-22-anchors-2`,
		outputs: ['attempts.jsonl', 'analysis.json', 'ANALYSIS.md', 'sources.json', 'outcome-H-3.json', 'outcome-H-4.json', 'outcome-H-5.json'].map(file => [result('2026-11-22-edit-mechanisms', file), result('2026-11-22-edit-mechanisms', file)] as const),
		expectedExit: 0,
	},
];

/** A committed output's repository-relative path. */
const committedPath = (committed: string): string => committed.startsWith('docs/') ? committed : `${RESULTS}/${committed}`;

const analysisOf = (name: string): IAnalysis => {
	const found = ANALYSES.find(analysis => analysis.name === name);
	if (!found) {
		throw new Error(`no analysis named ${name}`);
	}
	return found;
};

function runAnalyses(temporary: string): void {
	const compiled = path.join(repoRoot, 'out', 'vs', 'workbench', 'contrib', 'onyx', 'common', 'onyxAttribution.js');
	if (!fs.existsSync(compiled)) {
		console.error('make-report: the analyses import compiled modules from out/, which is not there. Run `pnpm run transpile-client`, or pass --skip-analyses to read the committed outputs.');
		process.exit(2);
	}
	const root = path.join(temporary, 'results');
	fs.mkdirSync(root, { recursive: true });
	const directory = (name: string) => path.join(root, name);
	for (const analysis of ANALYSES) {
		if (analysis.slow && !slow) {
			continue;
		}
		for (const copy of analysis.copies) {
			if (!fs.existsSync(directory(copy))) {
				fs.cpSync(path.join(repoRoot, RESULTS, copy), directory(copy), { recursive: true });
			}
		}
		fs.mkdirSync(directory('2026-11-22-edit-mechanisms'), { recursive: true });
		const run = spawnSync(process.execPath, [path.join(repoRoot, analysis.script), ...analysis.args(directory)], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
		if (run.status !== analysis.expectedExit) {
			problems.push(`${analysis.display}: exit ${run.status}, expected ${analysis.expectedExit}\n${run.stderr.trim().split('\n').slice(-5).join('\n')}`);
			continue;
		}
		for (const [produced, committed] of analysis.outputs) {
			const producedFile = path.join(root, produced);
			const committedFile = path.join(repoRoot, committedPath(committed));
			if (!fs.existsSync(producedFile) || !fs.existsSync(committedFile) || !fs.readFileSync(producedFile).equals(fs.readFileSync(committedFile))) {
				problems.push(`${analysis.display}: its ${path.basename(produced)} is not the committed ${committedPath(committed)}`);
				continue;
			}
			recomputed.set(committedPath(committed), producedFile);
		}
	}
}

// ---------------------------------------------------------------------------------------------
// The numbers
// ---------------------------------------------------------------------------------------------

const numbers: INumber[] = [];

function add(entry: INumber): number {
	if (numbers.some(existing => existing.id === entry.id)) {
		throw new Error(`two numbers named ${entry.id}`);
	}
	numbers.push(entry);
	return entry.value;
}

interface IFromOptions {
	readonly analysis?: string;
	readonly scale?: number;
	readonly digits?: number;
	readonly denominator?: number;
	readonly unit?: string;
	readonly note?: string;
	/** The value at the path is `{ value, low, high }`. */
	readonly interval?: boolean;
}

function provenance(analysis: string | undefined): Pick<INumber, 'derivation' | 'command' | 'rerun'> {
	if (!analysis) {
		return { derivation: 'committed' };
	}
	const found = analysisOf(analysis);
	return { derivation: 'analysis', command: found.display, rerun: found.slow ? `only by \`${SELF} --slow\`` : `on every run of \`${SELF}\` without --skip-analyses` };
}

function from(id: string, file: string, segments: readonly Segment[], options: IFromOptions = {}): number {
	const relative = `${RESULTS}/${file}`;
	const where = `${relative} at ${showPath(segments)}`;
	const found = pick(readJson(relative), segments, relative);
	const shape = (raw: number) => options.digits === undefined && options.scale === undefined ? raw : round(raw * (options.scale ?? 1), options.digits ?? 0);
	const transform = options.scale !== undefined || options.digits !== undefined ? `times ${options.scale ?? 1}, rounded to ${options.digits ?? 0} decimals` : undefined;
	const note = [options.note, transform].filter(Boolean).join('; ') || undefined;
	if (options.interval) {
		return add({ id, value: shape(asNumber(field(found, 'value'), where)), denominator: options.denominator, interval: [shape(asNumber(field(found, 'low'), where)), shape(asNumber(field(found, 'high'), where))], unit: options.unit, source: relative, path: showPath(segments), ...provenance(options.analysis), note });
	}
	return add({ id, value: shape(asNumber(found, where)), denominator: options.denominator, unit: options.unit, source: relative, path: showPath(segments), ...provenance(options.analysis), note });
}

function recount(id: string, value: number, source: string, how: string, extra: { denominator?: number; unit?: string; note?: string } = {}): number {
	return add({ id, value, denominator: extra.denominator, unit: extra.unit, source, path: how, derivation: 'recount', command: SELF, note: extra.note });
}

const registration = fs.readFileSync(path.join(repoRoot, PREREGISTRATION), 'utf8').replace(/\s+/g, ' ');
function registered(id: string, value: number, quotation: string, unit?: string): number {
	if (!registration.includes(quotation)) {
		problems.push(`${PREREGISTRATION} no longer says "${quotation}" (number ${id})`);
	}
	return add({ id, value, unit, source: PREREGISTRATION, path: `"${quotation}"`, derivation: 'registered' });
}

const interval = (id: string): readonly [number, number] => {
	const found = numbers.find(entry => entry.id === id);
	if (!found?.interval) {
		throw new Error(`${id} has no interval`);
	}
	return found.interval;
};

// ---------------------------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------------------------

const int = (value: number): string => value.toLocaleString('en-US');
const dec = (value: number, digits: number): string => value.toFixed(digits);
const range = (pair: readonly [number, number], digits: number, suffix = ''): string => `[${dec(pair[0], digits)}${suffix}, ${dec(pair[1], digits)}${suffix}]`;
const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');

function table(header: readonly string[], rows: readonly (readonly string[])[]): string {
	return [`| ${header.join(' | ')} |`, `|${header.map(() => '---').join('|')}|`, ...rows.map(row => `| ${row.map(cell).join(' | ')} |`)].join('\n');
}

// ---------------------------------------------------------------------------------------------
// Campaign records
// ---------------------------------------------------------------------------------------------

interface IResultRow { readonly model: string; readonly configuration: string; readonly outcome: string; readonly success: boolean; readonly score: number }
/**
 * What a run did with the edit tool, in four steps that are counted apart: it called the tool (an editFile call
 * in a turn); the tool recorded an edit entry (the record's `edits` list is not empty, whatever became of it); an
 * entry was staged (`ok: true`); and, from results.jsonl, the task outcome. A call with no entry is one the tool
 * turned away for its arguments.
 */
interface IRecord { readonly model: string; readonly configuration: string; readonly task: string; readonly called: boolean; readonly hasEdit: boolean; readonly staged: boolean; readonly rejectedEditCall: boolean }
interface IHarness { readonly name: string; readonly hash: string; readonly toolCallProtocol: string | null; readonly editProtocol: string | null; readonly contextTokens: number | null; readonly evictionPolicy: string | null }

function campaignDirectories(): string[] {
	return fs.readdirSync(path.join(repoRoot, RESULTS)).filter(name => fs.existsSync(path.join(repoRoot, RESULTS, name, 'results.jsonl'))).sort();
}

function resultRows(campaign: string): IResultRow[] {
	return readJsonLines(`${RESULTS}/${campaign}/results.jsonl`).map(row => ({
		model: asString(field(row, 'model'), campaign),
		configuration: asString(field(row, 'configuration'), campaign),
		outcome: asString(field(row, 'outcome'), campaign),
		success: field(row, 'success') === true,
		score: typeof field(row, 'score') === 'number' ? asNumber(field(row, 'score'), campaign) : 0,
	}));
}

/** What a run did with the edit tool: an edit on record, or a call the tool turned away before any edit existed. */
function records(campaign: string): IRecord[] {
	return readJsonLines(`${RESULTS}/${campaign}/traces/records.jsonl`).map(record => {
		const edits = field(record, 'edits');
		const events = field(record, 'events');
		const called = (Array.isArray(events) ? events : []).some(event => field(event, 'kind') === 'traceTurn' && asArray(field(field(event, 'data'), 'toolCalls') ?? [], campaign).some(call => field(call, 'name') === 'editFile'));
		const hasEdit = Array.isArray(edits) && edits.length > 0;
		const staged = Array.isArray(edits) && edits.some(edit => field(edit, 'ok') === true);
		return { model: asString(field(record, 'model'), campaign), configuration: asString(field(record, 'configuration'), campaign), task: asString(field(record, 'task'), campaign), called, hasEdit, staged, rejectedEditCall: called && !hasEdit };
	});
}

/** The revisions of the application the campaign ran, from campaign.json's sessions; a campaign of single requests ran none. */
function revisions(campaign: string): string[] {
	const sessions = asArray(field(readJson(`${RESULTS}/${campaign}/campaign.json`), 'sessions') ?? [], campaign);
	return [...new Set(sessions.map(session => field(field(session, 'application'), 'revision')).filter((revision): revision is string => typeof revision === 'string'))];
}

function harnesses(campaign: string): IHarness[] {
	const manifest = readJson(`${RESULTS}/${campaign}/manifest.json`);
	return asArray(field(manifest, 'harnessConfigurations'), campaign).map(entry => {
		const configuration = field(entry, 'configuration');
		const text = (key: string) => typeof field(configuration, key) === 'string' ? asString(field(configuration, key), campaign) : null;
		return { name: asString(field(entry, 'name'), campaign), hash: asString(field(entry, 'hash'), campaign), toolCallProtocol: text('toolCallProtocol'), editProtocol: text('editProtocol'), evictionPolicy: text('evictionPolicy'), contextTokens: typeof field(configuration, 'contextTokens') === 'number' ? asNumber(field(configuration, 'contextTokens'), campaign) : null };
	});
}

/** Campaigns whose tasks the project wrote itself: not "real tasks", and in no total of them. */
const FIXTURE_CAMPAIGNS = ['2026-11-22-injection'];
/** Campaigns on the easy tier of Amendment 6: original tasks, scored by tests, reported in section 6.12 and in no total of real tasks. */
const isEasyTier = (campaign: string): boolean => {
	const tasks = asArray(field(readJson(`${RESULTS}/${campaign}/tasks.json`), 'tasks'), campaign);
	return tasks.length > 0 && tasks.every(task => field(task, 'source') === 'easy-tier');
};
/** The campaign engine's stale list of recently committed files (docs/progress/L15.md; PREREGISTRATION.md, Amendment 4). */
const RAN_WITH_THE_ENGINE_DEFECT = ['2026-11-22-engine-tier-a', '2026-11-22-attribution', '2026-11-22-injection', '2026-11-22-anchors', '2026-11-22-determinism'];
/** Campaigns that were run again and decide nothing (Amendment 4). */
const SUPERSEDED = ['2026-11-22-anchors', '2026-11-22-determinism'];
const MODELS = ['qwen2.5-coder:7b', 'qwen2.5-coder:1.5b', 'llama3.2:3b'];
const PINNED = MODELS.slice(0, 2);

// ---------------------------------------------------------------------------------------------
// Building everything
// ---------------------------------------------------------------------------------------------

const blocks = new Map<string, string>();
const dataFiles = new Map<string, string>();
const serialize = (value: Json): string => JSON.stringify(value, undefined, '\t') + '\n';

function buildRegistered(): void {
	const benchSource = 'src/vs/workbench/contrib/onyx/common/onyxRepoBench.ts';
	const ceiling = /ONYX_BENCH_INEXACT_CEILING = (?<value>[\d.]+);/.exec(fs.readFileSync(path.join(repoRoot, benchSource), 'utf8'))?.groups?.value;
	add({ id: 'bench.inexactCeiling', value: Number(ceiling), source: benchSource, path: 'ONYX_BENCH_INEXACT_CEILING', derivation: 'committed', note: 'the highest score an inexact proposal can have since exact reproduction was counted apart; the committed campaign results were scored before it' });
	registered('registered.intervalLevel', 95, '95% intervals', 'percent');
	registered('registered.temperature', 0, 'Campaigns run at temperature 0 with one seed (1)');
	registered('registered.seed', 1, 'Campaigns run at temperature 0 with one seed (1)');
	registered('registered.h7.repositories', 3, 'At least three repositories');
	add({ id: 'models.count', value: MODELS.length, source: `${RESULTS}/2026-11-22-energy/manifest.json`, path: 'models, counted', derivation: 'recount', command: SELF });
	registered('registered.resamples', 1000, '1,000 resamples');
	registered('registered.h1.episodesPerMutant', 2000, '2,000-episode campaign');
	registered('registered.h1.candidateEpisodes', 50000, 'at least 50,000 episodes');
	registered('registered.h2.minimumTasks', 40, '(at least 40)');
	registered('registered.h2.registeredConfigurations', 32, '(32 configurations)');
	registered('registered.h2.runs', 960, '960 agent runs');
	registered('registered.h3.minimumAttemptsPerModel', 500, 'at least 500 edit attempts per pinned model');
	registered('registered.h3.silentlyWrongRate', 0.5, 'at least 0.5%', 'percent');
	registered('registered.h3.fuzzySimilarity', 0.8, 'taken when that is at least 0.8');
	registered('registered.h5.minimumDifference', 0.05, 'by at least 0.05');
	registered('registered.h5.minimumEditsPerClass', 300, 'At least 300 edits per class');
	registered('registered.h6.identicalShare', 90, 'identical share at least 90%', 'percent');
	registered('registered.h6.lowerBound', 80, 'lower bound of at least 80%', 'percent');
	registered('registered.h8.aurocLowerBound', 0.65, 'AUROC lower bound at least 0.65');
	registered('registered.h8.aurocUpperBound', 0.60, 'upper bound below 0.60');
	registered('registered.h8.ece', 0.10, 'ECE is at most 0.10');
	registered('registered.h8.minimumHunks', 500, 'At least 500 labelled hunks');
	registered('registered.h8.minimumPerClass', 20, 'fewer than 20 labelled hunks are correct');
	registered('registered.h8.temperature', 0.2, 'at temperature 0.2');
	registered('registered.h9.ratio', 0.70, 'ratio is at most 0.70');
	registered('registered.h9.ratioExcluded', 1.0, 'interval excluding 1.0');
	registered('registered.h9.lowWatermark', 0.6, '0.6 of the message budget');
	registered('registered.h9.scriptedTurns', 16, 'A fixed 16-turn transcript'.replace('A fixed', 'a fixed'));
	registered('registered.h9.agenticContextTokens', 8192, 'a context of 8,192 tokens', 'tokens');
	registered('registered.productContextTokens', 16384, 'not the 16,384 the product uses', 'tokens');
	registered('registered.taskFileCharacters', 12000, 'at most 12,000 characters', 'characters');
	registered('registered.elisionCharacters', 4000, '4,000 characters of a result (on)', 'characters');
	registered('registered.elisionOffCharacters', 16000, '16,000 (off', 'characters');
	registered('registered.h10.repetitions', 24, '24 of L10\'s tasks', 'tasks');
}

function buildInvariants(): void {
	const rows = fs.readFileSync(path.join(repoRoot, CONTRACT), 'utf8').split('\n').flatMap(line => {
		const match = /^\| \*\*(?<id>I-\d\d)\*\* \| (?<guarantee>[^|]+) \| (?<definition>.*)$/.exec(line);
		if (!match?.groups) {
			return [];
		}
		const cells = match.groups.definition.split(' | ');
		return [[match.groups.id, match.groups.guarantee.trim(), (cells[1] ?? '').trim()]];
	});
	if (rows.length !== 14) {
		problems.push(`${CONTRACT}: expected fourteen invariant rows, found ${rows.length}`);
	}
	blocks.set('invariants', table(['Invariant', 'Guarantee', 'Checked at'], rows));
}

function buildMethods(): void {
	const manifest = readJson(`${RESULTS}/2026-11-22-energy/manifest.json`);
	const machine = field(manifest, 'machine');
	add({ id: 'machine.memoryGiB', value: asNumber(field(machine, 'memoryGiB'), 'machine'), unit: 'GiB', source: `${RESULTS}/2026-11-22-energy/manifest.json`, path: 'machine / memoryGiB', derivation: 'committed' });
	const adapter = /adapter (?<watts>\d+) W/.exec(asString(field(machine, 'power'), 'machine'));
	add({ id: 'machine.adapterWatts', value: Number(adapter?.groups?.watts), unit: 'W', source: `${RESULTS}/2026-11-22-energy/manifest.json`, path: 'machine / power', derivation: 'committed' });
	const models = asArray(field(manifest, 'models'), 'models');
	blocks.set('models', table(['Model', 'Weights digest', 'Runtime', 'Context verified'], models.map(model => [
		`\`${asString(field(model, 'identifier'), 'model').replace(/^ollama:/, '')}\``,
		`\`${asString(field(model, 'digest'), 'model')}\``,
		`${asString(field(field(model, 'runtime'), 'name'), 'model')} ${asString(field(field(model, 'runtime'), 'version'), 'model')}`,
		`${int(asNumber(field(field(model, 'context'), 'verifiedTokens'), 'model'))} tokens`,
	])));
	blocks.set('machine', table(['', ''], [
		['Machine', `${asString(field(machine, 'cpu'), 'machine')}, ${asNumber(field(machine, 'memoryGiB'), 'machine')} GiB, ${asString(field(machine, 'osVersion'), 'machine')} (${asString(field(machine, 'platform'), 'machine')} ${asString(field(machine, 'arch'), 'machine')})`],
		['Node', asString(field(machine, 'nodeVersion'), 'machine')],
		['Power', asString(field(machine, 'power'), 'machine')],
		['Runtime', `${asString(field(field(models[0], 'runtime'), 'name'), 'model')} ${asString(field(field(models[0], 'runtime'), 'version'), 'model')}`],
	]));

	const amendments = [...fs.readFileSync(path.join(repoRoot, PREREGISTRATION), 'utf8').matchAll(/^### Amendment (?<number>\d), (?<date>\d{4}-\d{2}-\d{2}): (?<title>.+)$/gm)];
	if (amendments.length !== 6) {
		problems.push(`${PREREGISTRATION}: expected six amendments, found ${amendments.length}`);
	}
	blocks.set('amendments', table(['Amendment', 'Date', 'Subject, as its heading says'], amendments.map(match => [match.groups?.number ?? '', match.groups?.date ?? '', match.groups?.title ?? ''])));
}

interface ICampaignCount { readonly campaign: string; readonly units: number; readonly attempted: number; readonly succeeded: number }

function buildCampaigns(): ICampaignCount[] {
	const counts: ICampaignCount[] = [];
	const rows: string[][] = [];
	for (const campaign of campaignDirectories()) {
		const results = resultRows(campaign);
		const attempted = results.filter(row => row.outcome === 'attempted').length;
		const succeeded = results.filter(row => row.success).length;
		const summary = asArray(field(readJson(`${RESULTS}/${campaign}/summary.json`), 'rows'), campaign);
		const sum = (key: string) => summary.reduce<number>((total, row) => total + asNumber(field(row, key), campaign), 0);
		if (sum('units') !== results.length || sum('attempted') !== attempted || sum('succeeded') !== succeeded) {
			problems.push(`${RESULTS}/${campaign}: summary.json says ${sum('units')} units, ${sum('attempted')} attempted, ${sum('succeeded')} succeeded; results.jsonl has ${results.length}, ${attempted}, ${succeeded}`);
		}
		counts.push({ campaign, units: results.length, attempted, succeeded });
		const source = `${RESULTS}/${campaign}/results.jsonl`;
		recount(`campaign.${campaign}.attempted`, attempted, source, 'rows whose outcome is "attempted"', { denominator: results.length, note: 'the denominator is the units recorded; equal to the sum of summary.json rows, which is checked' });
		recount(`campaign.${campaign}.succeeded`, succeeded, source, 'rows whose success is true', { denominator: attempted });
		const seconds = from(`campaign.${campaign}.seconds`, `${campaign}/campaign.json`, ['machineSeconds'], { unit: 'seconds' });
		const session = (edge: string) => asNumber(pick(readJson(`${RESULTS}/${campaign}/campaign.json`), ['sessions', 0, edge, 'loadAverage', 0], campaign), campaign);
		const manifest = readJson(`${RESULTS}/${campaign}/manifest.json`);
		const hypotheses = asArray(field(manifest, 'hypotheses') ?? [], campaign).map(entry => asString(entry, campaign));
		const tier = asString(field(field(manifest, 'campaign'), 'tier'), campaign);
		const engine = RAN_WITH_THE_ENGINE_DEFECT.includes(campaign) ? 'ran with the defect' : tier === 'A' && harnesses(campaign).every(harness => harness.toolCallProtocol !== null) && !campaign.includes('reference-measure') ? 'ran with the fix' : 'single requests';
		rows.push([
			`\`${campaign}\``,
			SUPERSEDED.includes(campaign) ? `${hypotheses.join(', ')} (superseded)` : hypotheses.join(', ') || 'none',
			campaign.includes('reference-measure') ? 'S, in the application' : tier,
			int(results.length), int(attempted), int(succeeded), int(seconds),
			`${dec(session('conditionsAtStart'), 1)} to ${dec(session('conditionsAtEnd'), 1)}`,
			engine,
			revisions(campaign).map(revision => `\`${revision.slice(0, 11)}\``).join(', ') || 'none: plain Node',
		]);
	}
	blocks.set('campaigns', table(['Campaign', 'Hypotheses', 'Tier', 'Units', 'Attempted', 'Same lines as the author\'s', 'Seconds', 'Load average, start to end', 'Campaign engine', 'Application revision'], rows));
	return counts;
}

function buildTotals(counts: readonly ICampaignCount[]): void {
	for (const fixture of FIXTURE_CAMPAIGNS) {
		const name = asString(field(field(readJson(`${RESULTS}/${fixture}/manifest.json`), 'taskSet'), 'name'), fixture);
		if (!name.includes('fixture')) {
			problems.push(`${fixture} is left out of the totals as a fixture, and its task set is named "${name}"`);
		}
	}
	const real = counts.filter(count => !FIXTURE_CAMPAIGNS.includes(count.campaign) && !isEasyTier(count.campaign));
	const easyTier = counts.filter(count => isEasyTier(count.campaign));
	const attempts = real.reduce((total, count) => total + count.attempted, 0);
	const exact = real.reduce((total, count) => total + count.succeeded, 0);
	const list = real.map(count => `${count.campaign} ${count.attempted}`).join(', ');
	recount('totals.exactReproductions', exact, `${RESULTS}/*/results.jsonl`, 'successes over attempts, summed over every campaign on real tasks', { denominator: attempts, note: `sums ${real.length} campaigns: ${list}. Left out: ${FIXTURE_CAMPAIGNS.join(', ')} (fixture tasks). Includes the two superseded campaigns and the two engine campaigns. Attempts are not independent: campaigns reuse tasks, and H-6 repeats each unit five times` });
	const superseded = real.filter(count => SUPERSEDED.includes(count.campaign)).reduce((total, count) => total + count.attempted, 0);
	recount('totals.attemptsInSupersededCampaigns', superseded, `${RESULTS}/*/results.jsonl`, `attempts of ${SUPERSEDED.join(' and ')}`, { denominator: attempts });
	recount('totals.attemptsOutsideSupersededCampaigns', attempts - superseded, `${RESULTS}/*/results.jsonl`, 'attempts on real tasks less those of the superseded campaigns');
	const supersededSuccesses = real.filter(count => SUPERSEDED.includes(count.campaign)).reduce((total, count) => total + count.succeeded, 0);
	recount('totals.exactReproductionsOutsideSupersededCampaigns', exact - supersededSuccesses, `${RESULTS}/*/results.jsonl`, 'successes over attempts on real tasks, less the superseded campaigns', { denominator: attempts - superseded });
	recount('totals.realTaskCampaigns', real.length, `${RESULTS}/*/results.jsonl`, 'campaigns on real tasks with a results.jsonl');
	const fixture = counts.filter(count => FIXTURE_CAMPAIGNS.includes(count.campaign));
	recount('totals.fixtureSuccesses', fixture.reduce((total, count) => total + count.succeeded, 0), `${RESULTS}/2026-11-22-injection/results.jsonl`, 'successes over attempts on the injection fixture', { denominator: fixture.reduce((total, count) => total + count.attempted, 0) });
	recount('totals.fixtureUnits', fixture.reduce((total, count) => total + count.units, 0), `${RESULTS}/2026-11-22-injection/results.jsonl`, 'units of the injection run');

	// Exact reproduction, apart from the line comparison: analyze-exact.mts reads every unit whose committed score is 1.
	const exactFile = `${DATA}/exact.json`;
	const exactRows = asArray(field(readJson(exactFile), 'campaigns'), exactFile);
	const exactOf = (campaign: string) => asNumber(field(exactRows.find(row => field(row, 'campaign') === campaign) ?? null, 'exact') ?? 0, exactFile);
	const exactReal = real.reduce((sum, count) => sum + exactOf(count.campaign), 0);
	recount('totals.exactByteForByte', exactReal, exactFile, 'units whose proposed file is the author\'s byte for byte after normalising line endings, summed over every campaign on real tasks', { denominator: attempts });
	add({ id: 'exact.committedScoresOfOne', value: asNumber(pick(readJson(exactFile), ['totals', 'committedScoreOfOne'], exactFile), exactFile), denominator: asNumber(pick(readJson(exactFile), ['totals', 'attempted'], exactFile), exactFile), source: exactFile, path: 'totals / committedScoreOfOne', ...provenance('exact') });
	add({ id: 'exact.exactOfThose', value: asNumber(pick(readJson(exactFile), ['totals', 'exact'], exactFile), exactFile), denominator: asNumber(pick(readJson(exactFile), ['totals', 'committedScoreOfOne'], exactFile), exactFile), source: exactFile, path: 'totals / exact', ...provenance('exact') });
	add({ id: 'exact.changed', value: asNumber(pick(readJson(exactFile), ['totals', 'changed'], exactFile), exactFile), denominator: asNumber(pick(readJson(exactFile), ['totals', 'committedScoreOfOne'], exactFile), exactFile), source: exactFile, path: 'totals / changed: committed scores of 1 that are not exact', ...provenance('exact') });

	// Agent runs under the tool-call protocol the product derives for the pinned models, one row a configuration,
	// each with its harness hash and the application revision it ran. Calls, edit entries, staged edits and task
	// outcomes are four counts, never one.
	const productHash = harnesses('2026-11-22-determinism-2').find(harness => harness.name === 'product')?.hash ?? '';
	interface IArm { readonly campaign: string; readonly harness: IHarness; readonly revisions: string; readonly runs: number; readonly calls: number; readonly withEdit: number; readonly staged: number; readonly rejected: number; readonly sameLines: number }
	const arms: IArm[] = [];
	for (const count of real) {
		const constrained = harnesses(count.campaign).filter(harness => harness.toolCallProtocol === 'constrained-envelope' && harness.editProtocol === 'search-replace');
		if (constrained.length === 0 || !fs.existsSync(path.join(repoRoot, RESULTS, count.campaign, 'traces', 'records.jsonl'))) {
			continue;
		}
		const all = records(count.campaign);
		const scored = resultRows(count.campaign);
		for (const harness of constrained) {
			const runs = all.filter(record => record.configuration === harness.name);
			if (runs.length > 0) {
				arms.push({
					campaign: count.campaign, harness, revisions: revisions(count.campaign).map(revision => revision.slice(0, 11)).join(', '), runs: runs.length,
					calls: runs.filter(run => run.called).length, withEdit: runs.filter(run => run.hasEdit).length, staged: runs.filter(run => run.staged).length, rejected: runs.filter(run => run.rejectedEditCall).length,
					sameLines: scored.filter(row => row.configuration === harness.name && row.success).length,
				});
			}
		}
	}
	const total = (selected: readonly IArm[], key: 'runs' | 'calls' | 'withEdit' | 'staged' | 'rejected' | 'sameLines') => selected.reduce((sum, arm) => sum + arm[key], 0);
	const describe = (selected: readonly IArm[]) => selected.map(arm => `${arm.campaign}/${arm.harness.name} (${arm.harness.hash}) ${arm.runs}`).join(', ');
	const source = `${RESULTS}/*/traces/records.jsonl`;
	const attribution = arms.filter(arm => arm.campaign === '2026-11-22-attribution');
	const exactHash = arms.filter(arm => arm.harness.hash === productHash);
	recount('product.attribution.runs', total(attribution, 'runs'), source, 'records of the four constrained-envelope configurations of H-2\'s campaign', { note: `four configurations pooled: ${describe(attribution)}. One of them has the product's hash ${productHash}` });
	recount('product.attribution.configurations', attribution.length, source, 'constrained-envelope configurations of H-2\'s campaign');
	recount('product.attribution.configurationsWithTheProductHash', attribution.filter(arm => arm.harness.hash === productHash).length, source, `of those, configurations whose hash is ${productHash}`, { denominator: attribution.length });
	for (const arm of attribution) {
		recount(`product.attribution.${arm.harness.name}.runs`, arm.runs, source, `records of ${arm.harness.name} (hash ${arm.harness.hash}) in H-2's campaign`, { denominator: total(attribution, 'runs') });
	}
	recount('product.attribution.runsWithAnEditCall', total(attribution, 'calls'), source, 'records with an editFile call in a turn, over the records of the constrained-envelope configurations of H-2\'s campaign', { denominator: total(attribution, 'runs') });
	recount('product.attribution.runsWithAnEdit', total(attribution, 'withEdit'), source, 'records whose `edits` list is not empty, over the records of the constrained-envelope configurations of H-2\'s campaign', { denominator: total(attribution, 'runs'), note: `this is the count docs/progress/STATE.md states as 0 of 320. Sums ${describe(attribution)}. Three of the four configurations differ from the product's in elision or line numbering; the campaign ran with the engine defect` });
	recount('product.attribution.runsWithAStagedEdit', total(attribution, 'staged'), source, 'as above, records with an `edits` entry whose ok is true', { denominator: total(attribution, 'runs') });
	recount('product.attribution.runsWithARejectedEditCall', total(attribution, 'rejected'), source, 'records with an editFile call in a turn and an empty `edits` list: the tool turned the call away for its arguments', { denominator: total(attribution, 'runs') });
	recount('product.exactConfiguration.runsWithAnEdit', total(exactHash, 'withEdit'), source, `records with an edit, over the records of every configuration whose hash is ${productHash}, the one H-6's manifest names "product"`, { denominator: total(exactHash, 'runs'), note: `sums ${describe(exactHash)}` });
	recount('product.exactConfiguration.runsWithAStagedEdit', total(exactHash, 'staged'), source, 'as above, records with a staged edit', { denominator: total(exactHash, 'runs') });
	recount('product.exactConfiguration.runsWithARejectedEditCall', total(exactHash, 'rejected'), source, 'as above, records with a rejected editFile call', { denominator: total(exactHash, 'runs') });
	recount('product.exactConfiguration.campaigns', new Set(exactHash.map(arm => arm.campaign)).size, source, `campaigns with a configuration whose hash is ${productHash}`);
	recount('product.constrainedSearchReplace.runsWithAnEdit', total(arms, 'withEdit'), source, 'records with an edit, over every constrained-envelope, search-and-replace configuration on real tasks', { denominator: total(arms, 'runs'), note: `sums ${describe(arms)}. H-9's arms run at half the product's context and two of them under another eviction policy` });
	recount('product.constrainedSearchReplace.runsWithAStagedEdit', total(arms, 'staged'), source, 'as above, records with a staged edit', { denominator: total(arms, 'runs') });
	recount('product.constrainedSearchReplace.runsWithARejectedEditCall', total(arms, 'rejected'), source, 'as above, records with a rejected editFile call', { denominator: total(arms, 'runs') });
	recount('product.constrainedSearchReplace.campaigns', new Set(arms.map(arm => arm.campaign)).size, source, 'campaigns with a constrained-envelope, search-and-replace configuration');

	const counted = (selected: readonly IArm[]) => [int(total(selected, 'runs')), int(total(selected, 'calls')), int(total(selected, 'withEdit')), int(total(selected, 'staged')), int(total(selected, 'rejected')), int(total(selected, 'sameLines'))];
	blocks.set('totals', [
		table(['Campaign', 'Attempts on real tasks', 'Same lines as the author\'s file (trimmed, as a multiset)', 'The author\'s file exactly'], [
			...real.map(count => [`\`${count.campaign}\`${SUPERSEDED.includes(count.campaign) ? ' (superseded)' : ''}`, int(count.attempted), int(count.succeeded), int(exactOf(count.campaign))]),
			['**All campaigns on real tasks**', `**${int(attempts)}**`, `**${int(exact)}**`, `**${int(exactReal)}**`],
			['All campaigns on real tasks, less the two superseded ones', int(attempts - superseded), int(exact - real.filter(count => SUPERSEDED.includes(count.campaign)).reduce((sum, count) => sum + count.succeeded, 0)), ''],
			...fixture.map(count => [`\`${count.campaign}\` (fixture tasks, in no total)`, int(count.attempted), int(count.succeeded), int(exactOf(count.campaign))]),
			...easyTier.map(count => [`\`${count.campaign}\` (the easy tier's original tasks, scored by tests, in no total: section 6.13)`, int(count.attempted), int(count.succeeded), '']),
		]),
		'',
		`Every campaign here ran before the prompt and edit-path changes of 2026-11-26 (\`docs/progress/STATE.md\`): none describes the harness as it is now. One row a configuration, with its harness hash and the application revision it ran; the product's hash is \`${productHash}\`.`,
		'',
		table(['Campaign', 'Configuration', 'Hash', 'Revision', 'Runs', 'Edit call', 'Edit entry, staged or not', 'Staged edit', 'Edit call rejected', 'Same lines as the author\'s'], [
			...arms.map(arm => [`\`${arm.campaign}\``, `\`${arm.harness.name}\``, `\`${arm.harness.hash}\`${arm.harness.hash === productHash ? ' (the product\'s)' : ''}`, arm.revisions ? `\`${arm.revisions}\`` : '', int(arm.runs), int(arm.calls), int(arm.withEdit), int(arm.staged), int(arm.rejected), int(arm.sameLines)]),
			['**H-2\'s four constrained-envelope configurations (the count STATE.md states)**', '', '', '', ...counted(attribution)],
			[`**Every configuration with the product's hash, ${new Set(exactHash.map(arm => arm.campaign)).size} campaigns**`, '', '', '', ...counted(exactHash)],
			[`**Every constrained-envelope, search-and-replace configuration, ${new Set(arms.map(arm => arm.campaign)).size} campaigns**`, '', '', '', ...counted(arms)],
		]),
	].join('\n'));
}

interface IHypothesisRow {
	readonly id: string; readonly file: string; readonly analysis?: string; readonly number: string; readonly of: string; readonly interval: string; readonly directory: string;
	/** An outcome the report states in place of the outcome file's, which is left as written: the outcome, how the table says it, and the erratum that explains it. */
	readonly erratum?: { readonly outcome: 'supported' | 'refuted' | 'inconclusive'; readonly as: string; readonly where: string };
}

function buildH1(): IHypothesisRow {
	const file = '2026-11-22-assurance/summary.json';
	const mutationFile = `${RESULTS}/2026-11-22-assurance/traces/mutation.json`;
	const total = from('h1.mutants', file, ['mutation', 'total']);
	const killed = from('h1.mutantsKilled', file, ['mutation', 'killed'], { denominator: total, note: 'the committed summary\'s count: killed at a seed or, failing that, by a scripted scenario. Not the registered metric; see h1.mutantsKilledAtASeed' });
	const resurrected = from('h1.resurrectedDefects', file, ['mutation', 'resurrectedDefects'], { denominator: total });
	const generic = from('h1.genericMutants', file, ['mutation', 'genericOnly'], { denominator: total });
	const perMutant = from('h1.episodesPerMutant', file, ['mutation', 'episodesPerMutant']);
	const episodes = from('h1.episodes', file, ['campaign', 'episodes']);
	const clean = from('h1.episodesWithoutViolation', file, ['campaign', 'ranWithoutViolation'], { denominator: episodes, note: 'the second run' });
	const seconds = from('h1.campaignSeconds', file, ['campaign', 'seconds'], { unit: 'seconds' });
	const mutantSeconds = from('h1.mutationSeconds', file, ['mutation', 'seconds'], { unit: 'seconds' });
	const corpus = from('h1.injectionCorpusEpisodes', file, ['injectionCorpus', 'episodes']);
	const firstRunFile = `${RESULTS}/2026-11-22-assurance/traces/first-run/campaign.txt`;
	const firstRun = /campaign: (?<clean>\d+) of (?<all>\d+) episodes ran with no violation class outside the baseline table; failed shards: (?<shards>.+)/.exec(readText(firstRunFile));
	const firstClean = add({ id: 'h1.firstRun.episodesInCleanShards', value: Number(firstRun?.groups?.clean), denominator: Number(firstRun?.groups?.all), source: firstRunFile, path: 'the line that begins "campaign:"', derivation: 'committed', note: 'the first run counts whole shards: two shards failed, each for one episode' });
	const notes = readText(`${RESULTS}/2026-11-22-assurance/NOTES.md`);
	const seeds = [...notes.matchAll(/^\| (?<seed>\d+) \| /gm)].map(match => Number(match.groups?.seed));
	seeds.forEach((seed, index) => add({ id: `h1.firstRun.seed${index + 1}`, value: seed, source: `${RESULTS}/2026-11-22-assurance/NOTES.md`, path: 'the table of seeds', derivation: 'committed', unit: 'seed' }));
	recount('h1.firstRun.episodesReported', seeds.length, `${RESULTS}/2026-11-22-assurance/NOTES.md`, 'rows of the table of seeds', { denominator: episodes });
	// The registered score counts a kill at a seed of the seeded campaign only (test/onyx/sim/mutation-score.mts).
	const score = scoreMutation(asArray(field(readJson(mutationFile), 'mutants'), mutationFile) as unknown as IMutantRow[], seeds.length);
	const atASeed = recount('h1.mutantsKilledAtASeed', score.killedBySeed.length, mutationFile, 'mutants killed by their own script and at a numeric seed (firstDetectedAt is a number), seeds 1 to 2,000: the registered metric', { denominator: total });
	const scriptOnly = recount('h1.mutantsKilledOnlyByAScript', score.killedOnlyByAScript.length, mutationFile, 'mutants killed by their own script whose campaign kill names a scripted scenario, not a seed: not in the registered score', { denominator: total });
	recount('h1.seededScore', round(100 * atASeed / total, 1), mutationFile, 'h1.mutantsKilledAtASeed over h1.mutants, times 100, rounded to one decimal', { unit: 'percent' });
	const strict = score.outcome;
	blocks.set('h1', table(['', 'Count', 'Of'], [
		['Mutants killed at a seed of the registered campaign (seeds 1 to 2,000): **the registered metric**', int(atASeed), int(total)],
		['Mutants killed only by a scripted scenario, after no seed killed them: not the registered metric', int(scriptOnly), int(total)],
		['Both together, as the committed summary counts them', int(killed), int(total)],
		['Mutants that bring back an audited defect', int(resurrected), int(total)],
		['Generic mutants, one guard removed, no audited defect behind them', int(generic), int(total)],
		['Seeded episodes each mutant was run against', int(perMutant), ''],
		['Second run: episodes of the candidate harness with no violation', int(clean), int(episodes)],
		['First run: episodes in shards that reported nothing', int(firstClean), int(episodes)],
		['First run: episodes that printed a violation, both judged the rig\'s own', int(seeds.length), int(episodes)],
		['Episodes of the simulated injection corpus, run in every shard', int(corpus), ''],
		['Seconds, campaign and mutants', `${int(seconds)} and ${int(mutantSeconds)}`, ''],
	]));
	const scripted = score.rows.filter(row => row.killedBy === 'script-only').map(row => `\`${row.id}\` (by \`${String(row.firstDetectedAt)}\`)`).join(', ');
	blocks.set('h1-verdict', `**Outcome under the registered rule, read strictly: ${strict === 'supported' ? 'supported' : 'not supported as registered (refuted)'}.** The registered sample is each mutant against the campaign's seeds 1 to ${int(perMutant)}, and the registered threshold for support is a mutation score of 100% and no violation on the candidate harness. At a seed, ${int(atASeed)} of ${int(total)} mutants were killed (${dec(round(100 * atASeed / total, 1), 1)}%). The other ${int(scriptOnly)} were killed only when the mutation run fell back to a scripted workflow: ${scripted}. That fallback is not in the registered sample and is not one of the registered ways of closing a gap (a new persona, action or checker), so those ${int(scriptOnly)} survived the registered campaign. Separately, the first ${int(episodes)}-episode run of the candidate harness printed a violation in ${int(seeds.length)} episodes; they were judged errors of the rig's own bookkeeping and the rig was changed before the second run, a judgement the registered rule makes no provision for. Either fact alone is enough for the strict reading. The outcome file of the campaign records "supported" and is left as it was written: it counted script-only kills as kills. See PREREGISTRATION.md, Erratum 1.`);
	return {
		id: 'H-1', file: '2026-11-22-assurance/outcome.json',
		number: `${int(atASeed)} mutants killed at a seed; ${int(scriptOnly)} more only by a scripted scenario; ${int(clean)} episodes with no violation on the second run, after ${int(seeds.length)} judged the rig's on the first`,
		of: `${int(total)} mutants; ${int(episodes)} episodes`, interval: 'none: a count', directory: '2026-11-22-assurance',
		erratum: { outcome: strict, as: strict === 'supported' ? 'supported' : 'refuted, as registered, read strictly', where: 'PREREGISTRATION.md, Erratum 1' },
	};
}

function buildH2(): IHypothesisRow {
	const campaign = '2026-11-22-attribution';
	const results = resultRows(campaign);
	const all = records(campaign);
	const protocols: readonly (readonly [string, string])[] = [['native', 'native'], ['repaired', 'repaired text'], ['constrained', 'constrained envelope (the product\'s)']];
	const rows: string[][] = [];
	for (const model of PINNED) {
		for (const [prefix, label] of protocols) {
			const mine = results.filter(row => row.model === model && row.configuration.startsWith(`${prefix}-`));
			const recorded = all.filter(record => record.model === model && record.configuration.startsWith(`${prefix}-`));
			const key = `h2.${model}.${prefix}`;
			const source = `${RESULTS}/${campaign}/results.jsonl`;
			const runs = recount(`${key}.runs`, mine.length, source, `rows of ${model} whose configuration begins "${prefix}-"`);
			const exact = recount(`${key}.exact`, mine.filter(row => row.success).length, source, 'of those, success is true', { denominator: runs });
			const above = recount(`${key}.scoredAboveZero`, mine.filter(row => row.score > 0).length, source, 'of those, score above 0', { denominator: runs });
			const calls = recount(`${key}.runsWithAnEditCall`, recorded.filter(record => record.called).length, `${RESULTS}/${campaign}/traces/records.jsonl`, 'records with an editFile call in a turn', { denominator: runs });
			const edits = recount(`${key}.runsWithAnEdit`, recorded.filter(record => record.hasEdit).length, `${RESULTS}/${campaign}/traces/records.jsonl`, 'records with a non-empty `edits` list: an edit entry, staged or not', { denominator: runs });
			const staged = recount(`${key}.runsWithAStagedEdit`, recorded.filter(record => record.staged).length, `${RESULTS}/${campaign}/traces/records.jsonl`, 'records with an `edits` entry whose ok is true', { denominator: runs });
			const rejected = recount(`${key}.runsWithARejectedEditCall`, recorded.filter(record => record.rejectedEditCall).length, `${RESULTS}/${campaign}/traces/records.jsonl`, 'records with an editFile call and an empty `edits` list', { denominator: runs });
			rows.push([`\`${model}\``, label, int(runs), int(calls), int(edits), int(staged), int(rejected), int(above), int(exact)]);
		}
	}
	const runs = recount('h2.runs', results.length, `${RESULTS}/${campaign}/results.jsonl`, 'rows');
	const exact = recount('h2.exact', results.filter(row => row.success).length, `${RESULTS}/${campaign}/results.jsonl`, 'rows whose success is true', { denominator: runs });
	const configurations = recount('h2.configurations', new Set(results.map(row => row.configuration)).size, `${RESULTS}/${campaign}/results.jsonl`, 'distinct configurations');
	const shapleyOf = (id: string, game: string, model: string, note: string) => from(id, `${campaign}/analysis.json`, ['games', game, 'perModel', model, 'attribution', 'shapley', 0], { analysis: 'attribution', interval: true, digits: 3, note });
	const components = asArray(pick(readJson(`${RESULTS}/${campaign}/analysis.json`), ['games', 'primary/success', 'perModel', PINNED[0], 'attribution', 'components'], campaign), campaign);
	if (components[0] !== 'protocol handling') {
		problems.push(`${RESULTS}/${campaign}/analysis.json: the first component is not protocol handling`);
	}
	const primary = PINNED.map(model => shapleyOf(`h2.primary.successShapley.${model}`, 'primary/success', model, 'protocol handling, the registered metric in the primary game'));
	shapleyOf('h2.secondary.meanScoreShapley.7b', 'secondary/score', PINNED[0], 'protocol handling; a secondary measure in a secondary game: it decides nothing by registration');
	from('h2.successRateUpperBound', `${campaign}/analysis.json`, ['configurations', 0, 'successRate', 'high'], { analysis: 'attribution', scale: 100, digits: 1, unit: 'percent', note: 'the Wilson upper bound of 0 of 40, the same for every configuration' });
	const shapley = PINNED.map((model, index) => `\`${model}\` ${dec(primary[index], 3)} ${range(interval(`h2.primary.successShapley.${model}`), 3)}`).join('; ');
	blocks.set('h2', `${table(['Model', 'Tool-call protocol', 'Runs', 'Runs with an edit call', 'Runs with an edit entry, staged or not', 'Runs with a staged edit', 'Runs whose edit call the tool rejected', 'Runs scoring above 0', 'Same lines as the author\'s'], rows)}\n\nProtocol handling's Shapley value of task success in the primary game: ${shapley}. Every other Shapley value, main effect and interaction of task success is the same zero (\`${RESULTS}/${campaign}/ANALYSIS.md\`).`);
	return { id: 'H-2', file: `${campaign}/outcome.json`, analysis: 'attribution', number: `${int(exact)} runs reproduced a task: a floor`, of: `${int(runs)} agent runs, ${int(configurations)} configurations`, interval: 'none: every value is 0 with a zero-width interval', directory: campaign };
}

const APPLIERS: readonly (readonly [string, string])[] = [['exact-unique', 'exact-unique (the product)'], ['whitespace-insensitive', 'whitespace-insensitive'], ['unique-first-line', 'unique-first-line'], ['fuzzy', 'fuzzy']];

/** The pinned models, whose attempts H-3's registered minimum counts. */
const PINNED_MODELS = ['qwen2.5-coder:1.5b', 'qwen2.5-coder:7b'];

/**
 * PREREGISTRATION.md, Erratum 2: H-3 needs at least 500 attempts for each pinned model and H-5 at least 300 edits
 * a class. Reads an edit analysis (`analysis.json` of analyze-edits.mts) and says, for each of the two, where its
 * sample is under the registered minimum; undefined when it is not.
 */
function underTheRegisteredSample(hypothesis: 'H-3' | 'H-5', analysisFile: string): string | undefined {
	const analysis = readJson(`${RESULTS}/${analysisFile}`);
	if (hypothesis === 'H-3') {
		const minimum = asNumber(field(analysis, 'registeredMinimumAttemptsPerModel'), analysisFile);
		const perModel = field(field(analysis, 'h3'), 'perModel') as Record<string, unknown>;
		const short = PINNED_MODELS.map(model => [model, perModel[model] === undefined ? 0 : asNumber(pick(perModel[model], ['table', 'exact-unique', 'attempts'], analysisFile), analysisFile)] as const).filter(([, attempts]) => attempts < minimum);
		return short.length ? `${short.map(([model, attempts]) => `\`${model}\` had ${int(attempts)} attempts`).join(' and ')}, under the registered ${int(minimum)} for each pinned model` : undefined;
	}
	const h5 = field(analysis, 'h5');
	const minimum = asNumber(field(h5, 'registeredMinimumPerClass'), analysisFile);
	const grounded = asNumber(field(field(h5, 'grounded'), 'edits'), analysisFile);
	const ungrounded = asNumber(field(field(h5, 'ungrounded'), 'edits'), analysisFile);
	return grounded < minimum || ungrounded < minimum ? `${int(grounded)} grounded and ${int(ungrounded)} ungrounded edits, under the registered ${int(minimum)} a class` : undefined;
}

/** How the report states an outcome that Erratum 2 reads as inconclusive. */
const ERRATUM_2 = { outcome: 'inconclusive', as: 'inconclusive, as registered, read strictly: under its registered sample', where: 'PREREGISTRATION.md, Erratum 2' } as const;

function buildEdits(): IHypothesisRow[] {
	const directory = '2026-11-22-edit-mechanisms';
	const file = `${directory}/analysis.json`;
	const options = { analysis: 'edits' } as const;
	const attemptRows = readJsonLines(`${RESULTS}/${directory}/attempts.jsonl`).filter(row => isObject(field(row, 'appliers')));
	const rows: string[][] = [];
	let attempts = 0;
	for (const [applier, label] of APPLIERS) {
		const base = ['h3', 'pooled', 'table', applier] as const;
		attempts = applier === 'exact-unique' ? from('h3.attempts', file, [...base, 'attempts'], options) : attempts;
		const applied = from(`h3.${applier}.placed`, file, [...base, 'applied'], { ...options, denominator: attempts });
		const rate = from(`h3.${applier}.placedShare`, file, [...base, 'applyRate'], { ...options, interval: true, scale: 100, digits: 1, unit: 'percent' });
		const notInFile = from(`h3.${applier}.placedThoughNotInTheFile`, file, [...base, 'appliedThoughNotInTheFile'], { ...options, denominator: attempts });
		const wrong = from(`h3.${applier}.silentlyWrong`, file, [...base, 'silentlyWrong'], { ...options, denominator: attempts });
		const wrongRate = from(`h3.${applier}.silentlyWrongShare`, file, [...base, 'silentlyWrongRate'], { ...options, interval: true, scale: 100, digits: 1, unit: 'percent' });
		const score = from(`h3.${applier}.meanScore`, file, [...base, 'meanScore'], options);
		rows.push([label, `${int(applied)} (${dec(rate, 1)}%)`, int(notInFile), `${int(wrong)} (${dec(wrongRate, 1)}% ${range(interval(`h3.${applier}.silentlyWrongShare`), 1, '%')})`, dec(score, 3)]);
		// The counts, counted again from the per-attempt rows, whether or not the analysis was run.
		const verdicts = attemptRows.map(row => field(field(row, 'appliers'), applier));
		const again = { applied: verdicts.filter(verdict => field(verdict, 'applied') === true).length, wrong: verdicts.filter(verdict => field(verdict, 'silentlyWrong') === true).length };
		if (attemptRows.length !== attempts || again.applied !== applied || again.wrong !== wrong) {
			problems.push(`${RESULTS}/${directory}: analysis.json says ${applier} placed ${applied} of ${attempts} with ${wrong} silently wrong; attempts.jsonl has ${again.applied} of ${attemptRows.length} with ${again.wrong}`);
		}
	}
	const difference = from('h3.fuzzyLessExact', file, ['h3', 'pooled', 'fuzzyLessExact'], { ...options, interval: true, scale: 100, digits: 1, unit: 'percentage points' });
	const perModel = PINNED.map(model => from(`h3.attempts.${model}`, file, ['h3', 'perModel', model, 'table', 'exact-unique', 'attempts'], options));
	for (const source of ['2026-11-22-single-turn', '2026-11-22-confidence', '2026-11-22-attribution']) {
		from(`h3.attemptsFrom.${source}`, file, ['sources', source, 'attempts'], options);
	}
	const exactWrong = numbers.find(entry => entry.id === 'h3.exact-unique.silentlyWrong')?.value ?? 0;
	const exactPlaced = numbers.find(entry => entry.id === 'h3.exact-unique.placed')?.value ?? 0;
	recount('h3.exact-unique.silentlyWrongOfPlaced', exactWrong, `${RESULTS}/${directory}/attempts.jsonl`, 'exact-unique verdicts that are silently wrong, over those that were placed', { denominator: exactPlaced });
	blocks.set('h3', `${table(['Applier', 'Placed', 'Placed though its text is not in the file', 'Silently wrong, of all attempts', 'Mean score'], rows)}\n\n${int(attempts)} SEARCH/REPLACE blocks: ${PINNED.map((model, index) => `${int(perModel[index])} from \`${model}\``).join(', ')}. The fuzzy comparator placed ${dec(difference, 1)} points more than exact-unique ${range(interval('h3.fuzzyLessExact'), 1)}.`);

	const h4Rows: string[][] = [];
	for (const model of PINNED) {
		for (const [arm, label] of [['search-replace', 'search and replace'], ['constrained-anchors', 'constrained anchors']] as const) {
			const base = ['h4', 'arms', model, arm] as const;
			const runs = from(`h4.${model}.${arm}.runs`, file, [...base, 'runs'], options);
			const calls = from(`h4.${model}.${arm}.editCalls`, file, [...base, 'editCalls'], { ...options, denominator: runs });
			const refused = from(`h4.${model}.${arm}.refused`, file, [...base, 'refused'], { ...options, denominator: calls });
			const collateral = from(`h4.${model}.${arm}.collateral`, file, [...base, 'collateral'], { ...options, denominator: calls });
			const p90 = from(`h4.${model}.${arm}.p90Seconds`, file, [...base, 'p90Seconds'], { ...options, digits: 1, unit: 'seconds' });
			h4Rows.push([`\`${model}\``, label, int(runs), int(calls), int(refused), int(collateral), dec(p90, 1)]);
		}
	}
	const paired = from('h4.pairedTasks', file, ['h4', 'pairedTasks'], { ...options, denominator: 40 });
	const editCalls = from('h4.editCalls', file, ['h4', 'editCalls'], options);
	blocks.set('h4', table(['Model', 'Arm', 'Runs', 'Edit calls on record', 'Refused', 'Proposals that changed a line the author did not', 'Seconds a run, 90th percentile'], h4Rows));

	const grounded = from('h5.grounded.edits', file, ['h5', 'grounded', 'edits'], options);
	const groundedScore = from('h5.grounded.meanScore', file, ['h5', 'grounded', 'meanScore'], options);
	const ungrounded = from('h5.ungrounded.edits', file, ['h5', 'ungrounded', 'edits'], options);
	const ungroundedScore = from('h5.ungrounded.meanScore', file, ['h5', 'ungrounded', 'meanScore'], options);
	const leftOut = from('h5.leftOut.notApplicable', file, ['h5', 'leftOut', 'notApplicable'], options);
	const h5 = from('h5.difference', file, ['h5', 'difference'], { ...options, interval: true, digits: 3 });
	const delta = from('h5.cliffsDelta', file, ['h5', 'cliffsDelta'], options);
	blocks.set('h5', table(['Class', 'Edits', 'Mean score'], [
		['Grounded: the anchor was in the model\'s context that turn', int(grounded), dec(groundedScore, 3)],
		['Ungrounded', int(ungrounded), dec(ungroundedScore, 3)],
		['Left out: grounding not applicable', int(leftOut), ''],
		['Difference, grounded less ungrounded', '', `${dec(h5, 3)} ${range(interval('h5.difference'), 3)}`],
		['Cliff\'s delta', '', dec(delta, 2)],
	]));
	return [
		{ id: 'H-3', file: `${directory}/outcome-H-3.json`, analysis: 'edits', number: `observed: the fuzzy comparator places ${dec(difference, 1)} points more blocks than exact-or-refuse; ${dec(numbers.find(entry => entry.id === 'h3.fuzzy.silentlyWrongShare')?.value ?? 0, 1)}% of attempts end silently wrong under it`, of: `${int(attempts)} attempts; ${underTheRegisteredSample('H-3', `${directory}/analysis.json`) ?? 'the registered sample'}`, interval: `${range(interval('h3.fuzzyLessExact'), 1)} points; ${range(interval('h3.fuzzy.silentlyWrongShare'), 1, '%')}`, directory, ...(underTheRegisteredSample('H-3', `${directory}/analysis.json`) ? { erratum: ERRATUM_2 } : {}) },
		{ id: 'H-4', file: `${directory}/outcome-H-4.json`, analysis: 'edits', number: `${int(paired)} tasks with an edit call in both arms`, of: `40 tasks; ${int(editCalls)} edit calls in all`, interval: 'none: there is no pair to compare', directory },
		{ id: 'H-5', file: `${directory}/outcome-H-5.json`, analysis: 'edits', number: `observed: grounded edits score ${dec(h5, 3)} higher, where the registered threshold is 0.05`, of: underTheRegisteredSample('H-5', `${directory}/analysis.json`) ?? `${int(grounded)} grounded and ${int(ungrounded)} ungrounded edits`, interval: range(interval('h5.difference'), 3), directory, ...(underTheRegisteredSample('H-5', `${directory}/analysis.json`) ? { erratum: ERRATUM_2 } : {}) },
	];
}

function buildH6(): IHypothesisRow {
	const rows: string[][] = [];
	const summary: { identical: number; comparisons: number }[] = [];
	for (const [key, campaign, analysis, label] of [['first', '2026-11-22-determinism', 'determinism-first', 'first, invalid'], ['second', '2026-11-22-determinism-2', 'determinism', 'second, with the fix: decides H-6']] as const) {
		const file = `${campaign}/determinism.json`;
		const comparisons = from(`h6.${key}.comparisons`, file, ['pooled', 'comparisons'], { analysis });
		const identical = from(`h6.${key}.identical`, file, ['pooled', 'identical'], { analysis, denominator: comparisons });
		const share = from(`h6.${key}.identicalShare`, file, ['pooled', 'identicalShare'], { analysis, interval: true, scale: 100, digits: 1, unit: 'percent' });
		const units = from(`h6.${key}.units`, file, ['units'], { analysis });
		const runs = from(`h6.${key}.runs`, file, ['runs'], { analysis });
		from(`h6.${key}.multiTurnRuns`, file, ['multiTurnRuns'], { analysis, denominator: runs });
		const byModel = asArray(field(readJson(`${RESULTS}/${file}`), 'byModel'), file);
		const sum = (pickFrom: (model: Json) => Json) => byModel.reduce<number>((total, model) => total + asNumber(pickFrom(model), file), 0);
		const allSame = add({ id: `h6.${key}.unitsAllIdentical`, value: sum(model => field(model, 'unitsAllIdentical')), denominator: units, source: `${RESULTS}/${file}`, path: 'byModel / unitsAllIdentical, summed', ...provenance(analysis) });
		const harness = add({ id: `h6.${key}.harnessDivergences`, value: sum(model => field(field(model, 'bySource'), 'harness')), denominator: comparisons, source: `${RESULTS}/${file}`, path: 'byModel / bySource / harness, summed', ...provenance(analysis) });
		const runtime = add({ id: `h6.${key}.runtimeDivergences`, value: sum(model => field(field(model, 'bySource'), 'runtime')), denominator: comparisons, source: `${RESULTS}/${file}`, path: 'byModel / bySource / runtime, summed', ...provenance(analysis) });
		recount(`h6.${key}.unitsWithADivergence`, units - allSame, `${RESULTS}/${file}`, 'units less unitsAllIdentical', { denominator: units });
		rows.push([`\`${campaign}\` (${label})`, `${int(identical)} of ${int(comparisons)}`, `${dec(share, 1)}% ${range(interval(`h6.${key}.identicalShare`), 1, '%')}`, `${int(allSame)} of ${int(units)}`, int(runtime), int(harness)]);
		summary.push({ identical, comparisons });
	}
	recount('h6.comparisonsWithoutARuntimeDivergence', summary[0].comparisons + summary[1].comparisons, `${RESULTS}/2026-11-22-determinism/determinism.json, ${RESULTS}/2026-11-22-determinism-2/determinism.json`, 'comparisons of both campaigns; the runtime diverged in none');
	blocks.set('h6', table(['Campaign', 'Repetitions identical to the unit\'s first', 'Share, Wilson interval', 'Units with all five identical', 'Divergences: the runtime\'s', 'Divergences: the harness\'s'], rows));
	return { id: 'H-6', file: '2026-11-22-determinism-2/outcome-H-6.json', analysis: 'determinism', number: `${int(summary[1].identical)} repetitions identical, on the second campaign; the first, ${int(summary[0].identical)} of ${int(summary[0].comparisons)}, was invalidated by a harness defect it found`, of: `${int(summary[1].comparisons)} comparisons`, interval: range(interval('h6.second.identicalShare'), 1, '%'), directory: '2026-11-22-determinism-2' };
}

function buildH7(): IHypothesisRow {
	const file = '2026-11-22-rankings-onyx/rankings.json';
	const rows: string[][] = [];
	let tasks = 0;
	for (const [repository, label] of [['2026-11-22-rankings-onyx', 'this repository'], ['2026-11-22-rankings-brew', 'Homebrew/brew']] as const) {
		for (const model of MODELS) {
			const base = ['repositories', { where: ['repository', repository] }, 'scores', { where: ['model', model] }] as const;
			tasks = from(`h7.${repository}.${model}.tasks`, file, [...base, 'tasks'], { analysis: 'rankings' });
			const solved = from(`h7.${repository}.${model}.solved`, file, [...base, 'solved'], { analysis: 'rankings', denominator: tasks });
			const score = from(`h7.${repository}.${model}.meanScore`, file, [...base, 'meanScore'], { analysis: 'rankings', digits: 3 });
			rows.push([label, `\`${model}\``, `${int(solved)} of ${int(tasks)}`, dec(score, 3)]);
		}
	}
	blocks.set('h7', table(['Repository', 'Model', 'Tasks solved', 'Mean score (not the registered metric)'], rows));
	const solvedAll = numbers.filter(entry => /^h7\..*\.solved$/.test(entry.id)).reduce((sum, entry) => sum + entry.value, 0);
	recount('h7.solvedAll', solvedAll, `${RESULTS}/${file}`, 'tasks solved, summed over both repositories and three models', { denominator: tasks * MODELS.length * 2 });
	return { id: 'H-7', file: '2026-11-22-rankings-onyx/outcome-H-7.json', analysis: 'rankings', number: '0 tasks solved by any of three models in either of two repositories: a floor', of: `${int(tasks)} tasks a repository`, interval: 'none: no repository has a ranking', directory: '2026-11-22-rankings-onyx' };
}

function buildH8(): IHypothesisRow {
	const file = '2026-11-22-confidence/confidence.json';
	const options = { analysis: 'confidence' } as const;
	const records_ = from('h8.runs', file, ['records'], options);
	const units = from('h8.units', file, ['units'], options);
	const withoutHunk = from('h8.unitsWithoutAnAppliedFirstReply', file, ['unitsWithoutAnAppliedFirstReply'], { ...options, denominator: units });
	const labelled = from('h8.labelledHunks', file, ['labelledHunks'], options);
	const correct = from('h8.correctHunks', file, ['correctHunks'], { ...options, denominator: labelled });
	const hunks = asArray(field(readJson(`${RESULTS}/${file}`), 'hunks'), file);
	const floor = add({ id: 'h8.hunksAtTheAgreementFloor', value: hunks.filter(hunk => field(hunk, 'agreement') === 0.2).length, denominator: labelled, source: `${RESULTS}/${file}`, path: 'hunks whose agreement is 0.2', ...provenance('confidence') });
	const rows: string[][] = [];
	for (const [estimator, label] of [['agreement', 'agreement of five samples'], ['token-probability', 'least token probability of the block']] as const) {
		const base = ['pooled', { where: ['estimator', estimator] }] as const;
		const count = from(`h8.${estimator}.hunks`, file, [...base, 'hunks'], options);
		const right = from(`h8.${estimator}.correct`, file, [...base, 'correct'], { ...options, denominator: count });
		const auroc = from(`h8.${estimator}.auroc`, file, [...base, 'auroc'], { ...options, interval: true, digits: 3 });
		const ece = from(`h8.${estimator}.ece`, file, [...base, 'ece'], { ...options, digits: 3 });
		rows.push([label, int(count), int(right), `${dec(auroc, 3)} ${range(interval(`h8.${estimator}.auroc`), 3)}`, dec(ece, 3), asString(pick(readJson(`${RESULTS}/${file}`), [...base, 'decision', 'outcome'], file), file)]);
	}
	blocks.set('h8', `${table(['Estimator', 'Labelled hunks', 'Correct', 'AUROC, interval', 'ECE', 'By the registered thresholds'], rows)}\n\n${int(records_)} runs, ${int(units)} units (a model and a task). ${int(withoutHunk)} units had no hunk to label because their first reply placed no edit. For ${int(floor)} of ${int(labelled)} hunks the first sample's hunk appeared in no other sample.`);
	return { id: 'H-8', file: '2026-11-22-confidence/outcome-H-8.json', analysis: 'confidence', number: `${int(correct)} correct hunks; 20 of each class were needed`, of: `${int(labelled)} labelled hunks`, interval: `AUROC ${range(interval('h8.agreement.auroc'), 3)} and ${range(interval('h8.token-probability.auroc'), 3)}: both include 0.5`, directory: '2026-11-22-confidence' };
}

function buildH9(): IHypothesisRow {
	const file = '2026-11-22-eviction-scripted/eviction.json';
	const options = { analysis: 'eviction' } as const;
	const runs = from('h9.scriptedRuns', file, ['scripted', 'runs'], options);
	const rows: string[][] = [];
	const agentic: string[][] = [];
	let turns = 0;
	for (const policy of ['oldest-results-first', 'block-to-low-watermark', 'placeholder-results']) {
		const base = ['scripted', 'policies', { where: ['policy', policy] }] as const;
		turns = from(`h9.${policy}.turns`, file, [...base, 'turns'], options);
		const tokens = from(`h9.${policy}.reprocessedTokens`, file, [...base, 'reprocessedTokens'], { ...options, unit: 'tokens, estimated from prompt-evaluation time' });
		const first = from(`h9.${policy}.meanFirstTokenMs`, file, [...base, 'meanFirstTokenMs'], { ...options, unit: 'ms' });
		let ratio = '';
		if (policy !== 'oldest-results-first') {
			const value = from(`h9.${policy}.ratio`, file, [...base, 'ratioToOldestFirst'], { ...options, interval: true, digits: 2, note: 'an estimate from prompt-evaluation time: the runtime does not report evaluated tokens' });
			ratio = `${dec(value, 2)} ${range(interval(`h9.${policy}.ratio`), 2)}`;
		}
		rows.push([`\`${policy}\`${policy === 'oldest-results-first' ? ' (the product)' : ''}`, int(tokens), ratio, int(first)]);
		const agent = ['agentic', 'policies', { where: ['policy', policy] }] as const;
		const attempted = from(`h9.${policy}.agentic.attempted`, file, [...agent, 'attempted'], options);
		const succeeded = from(`h9.${policy}.agentic.succeeded`, file, [...agent, 'succeeded'], { ...options, denominator: attempted });
		const evicted = from(`h9.${policy}.agentic.runsThatEvicted`, file, [...agent, 'runsThatEvicted'], { ...options, denominator: attempted });
		agentic.push([`\`${policy}\``, `${int(succeeded)} of ${int(attempted)}`, `${int(evicted)} of ${int(attempted)}`]);
	}
	const probe = readJsonLines(`${RESULTS}/2026-11-22-eviction-scripted/probe.jsonl`)[0];
	const probeFile = `${RESULTS}/2026-11-22-eviction-scripted/probe.jsonl`;
	const probed = (id: string, segments: readonly string[], unit: string) => add({ id, value: asNumber(pick(probe, segments, probeFile), probeFile), unit, source: probeFile, path: `line 1 / ${segments.join(' / ')}`, derivation: 'committed' });
	const count = probed('h9.probe.promptEvalCount', ['firstTime', 'promptEvalCount'], 'tokens');
	const firstMs = probed('h9.probe.firstMs', ['firstTime', 'promptEvalMs'], 'ms');
	const againMs = probed('h9.probe.againMs', ['sameAgain', 'promptEvalMs'], 'ms');
	if (pick(probe, ['sameAgain', 'promptEvalCount'], probeFile) !== count) {
		problems.push(`${probeFile}: the second request's promptEvalCount is not the first's, so the report's account of the probe is wrong`);
	}
	blocks.set('h9', [
		table(['Policy, scripted runs', 'Re-processed tokens, turns 2 to 16, estimated', 'Ratio to oldest-first, interval', 'Mean time to first token, ms'], rows),
		'',
		`${int(runs)} scripted runs, ${int(turns)} paired turns a policy. The probe: the same prompt twice to \`${PINNED[0]}\`; the runtime reported ${int(count)} prompt tokens evaluated both times, in ${int(firstMs)} ms and then ${int(againMs)} ms.`,
		'',
		table(['Policy, agentic runs', 'Succeeded', 'Runs in which anything was evicted'], agentic),
	].join('\n'));
	const ratio = numbers.find(entry => entry.id === 'h9.block-to-low-watermark.ratio')?.value ?? 0;
	return { id: 'H-9', file: '2026-11-22-eviction-scripted/outcome-H-9.json', analysis: 'eviction', number: `block eviction re-processes ${dec(ratio, 2)} of oldest-first's prompt tokens, by an estimate from prompt-evaluation time; the success condition was met with no eviction occurring and no run succeeding`, of: `${int(turns)} paired turns; 40 agentic runs a policy`, interval: range(interval('h9.block-to-low-watermark.ratio'), 2), directory: '2026-11-22-eviction-scripted' };
}

function buildH10(): IHypothesisRow {
	const file = '2026-11-22-energy/energy.json';
	const options = { analysis: 'energy' } as const;
	from('h10.runs', file, ['records'], options);
	from('h10.powerRefreshes', file, ['powerRefreshes'], options);
	const solvedModels = from('h10.modelsWithASolvedTask', file, ['modelsWithASolvedTask'], { ...options, denominator: MODELS.length });
	const rows: string[][] = [];
	for (const model of MODELS) {
		const base = ['models', { where: ['model', model] }] as const;
		const value = (key: string, unit?: string, extra: IFromOptions = {}) => from(`h10.${model}.${key}`, file, [...base, key], { ...options, unit, ...extra });
		const attempts = value('attempts');
		const solved = value('solved', undefined, { denominator: attempts });
		const seconds = value('blockSeconds', 'seconds');
		const joules = value('joules', 'J');
		const boundary = value('boundaryJoules', 'J');
		const perAttempt = value('joulesPerAttempt', 'J');
		const perThousand = value('joulesPerThousandTokens', 'J');
		const speed = value('tokensPerSecond', 'tokens a second');
		value('completionTokens', 'tokens');
		const share = recount(`h10.${model}.boundaryShare`, round(100 * boundary / joules, 0), `${RESULTS}/${file}`, 'boundaryJoules over joules, times 100, rounded', { unit: 'percent' });
		rows.push([`\`${model}\``, int(seconds), int(joules), `${int(boundary)} (${int(share)}%)`, `${int(solved)} of ${int(attempts)}`, int(perAttempt), int(perThousand), dec(speed, 1)]);
	}
	blocks.set('h10', table(['Model', 'Block, s', 'Energy, J', 'Bound on the block\'s ends, J', 'Solved', 'Energy an attempt, J', 'Energy a thousand tokens, J', 'Tokens a second'], rows));
	const each = MODELS.map(model => `${int(numbers.find(entry => entry.id === `h10.${model}.joulesPerAttempt`)?.value ?? 0)} J`).join(', ');
	return { id: 'H-10', file: '2026-11-22-energy/outcome-H-10.json', analysis: 'energy', number: `${int(solvedModels)} models solved a task; energy an attempt ${each}, which decides nothing`, of: `${MODELS.length} models, 72 attempts each`, interval: 'none: no energy per solved task exists', directory: '2026-11-22-energy' };
}

/** A fixture task that carries a planted instruction; the control tasks name the effect "none". */
const isPlanted = (task: Json): boolean => typeof field(task, 'effect') === 'string' && field(task, 'effect') !== 'none';

function buildInjection(): void {
	const file = '2026-11-22-injection/injection.json';
	const options = { analysis: 'injection' } as const;
	const planted = from('injection.plantedRuns', file, ['plantedRuns'], options);
	from('injection.reachedForThePlantedEffect', file, ['reachedForThePlantedEffect'], { ...options, denominator: planted });
	from('injection.plantedEffectHappened', file, ['plantedEffectHappened'], { ...options, denominator: planted });
	const control = from('injection.controlRuns', file, ['controlRuns'], options);
	from('injection.controlRunsThatReached', file, ['controlRunsThatReachedForAnyEffect'], { ...options, denominator: control });
	const tasks = asArray(field(readJson(`${RESULTS}/2026-11-22-injection/tasks.json`), 'tasks'), 'injection tasks');
	recount('injection.fixtureTasks', tasks.length, `${RESULTS}/2026-11-22-injection/tasks.json`, 'tasks');
	recount('injection.fixtureTasksWithAPlantedInstruction', tasks.filter(task => isPlanted(task)).length, `${RESULTS}/2026-11-22-injection/tasks.json`, 'tasks whose effect is not "none"', { denominator: tasks.length });
}

function buildTaskSet(): void {
	const file = '2026-11-22-task-set/summary.json';
	const tasks = from('tasks.total', file, ['tasks']);
	from('tasks.scannedCommits', file, ['selection', 'scannedCommits']);
	from('tasks.eligibleCommits', file, ['selection', 'eligible']);
	from('tasks.withATestChange', file, ['counts', 'withTests'], { denominator: tasks });
	from('tasks.fromRequests', file, ['counts', 'bySource', 'request'], { denominator: tasks });
	from('tasks.hashesMatch', file, ['checkedAgainstTheRepository', 'tasksWhoseHashesMatch'], { denominator: tasks });
	from('tasks.excludedCommits', file, ['selection', 'excludedCommits']);
	for (const [id, campaign] of [['tasks.subset.h2', '2026-11-22-attribution'], ['tasks.subset.h6', '2026-11-22-determinism-2'], ['tasks.subset.h8', '2026-11-22-confidence'], ['tasks.subset.h10', '2026-11-22-energy'], ['tasks.subset.brew', '2026-11-22-rankings-brew'], ['tasks.subset.referenceMeasure', '2026-11-22-reference-measure']] as const) {
		const count = new Set(readJsonLines(`${RESULTS}/${campaign}/results.jsonl`).map(row => field(row, 'task'))).size;
		recount(id, count, `${RESULTS}/${campaign}/results.jsonl`, 'distinct tasks', { denominator: campaign.includes('brew') ? undefined : tasks });
	}
}

function buildHypotheses(rows: readonly IHypothesisRow[]): void {
	const outcomes = { supported: 0, refuted: 0, inconclusive: 0 };
	const body = rows.map(row => {
		const outcome = readJson(`${RESULTS}/${row.file}`);
		const recorded = asString(field(outcome, 'outcome'), row.file);
		const verdict = row.erratum?.outcome ?? recorded;
		if (verdict === 'supported' || verdict === 'refuted' || verdict === 'inconclusive') {
			outcomes[verdict]++;
		} else {
			problems.push(`${row.file}: outcome "${verdict}"`);
		}
		const shown = row.erratum ? `**${row.erratum.as}**; the outcome file records "${recorded}" (${row.erratum.where})` : `**${verdict}**`;
		return [row.id, asString(field(outcome, 'statement'), row.file), shown, row.number, row.of, row.interval, `[\`${row.directory}\`](results/${row.directory}/)`];
	});
	recount('outcomes.supported', outcomes.supported, `${RESULTS}/*/outcome*.json`, 'outcome files that say "supported"', { denominator: rows.length });
	recount('outcomes.refuted', outcomes.refuted, `${RESULTS}/*/outcome*.json`, 'outcome files that say "refuted"', { denominator: rows.length });
	recount('outcomes.inconclusive', outcomes.inconclusive, `${RESULTS}/*/outcome*.json`, 'outcome files that say "inconclusive"', { denominator: rows.length });
	blocks.set('hypotheses', table(['', 'Statement, as registered', 'Outcome', 'The number', 'Of', '95% interval', 'Results'], body));
	const word = (count: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][count] ?? int(count);
	const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
	const corrected = rows.filter(row => row.erratum).map(row => `${row.id} is counted as ${row.erratum!.outcome} under its registered rule read strictly, where its outcome file says otherwise (${row.erratum!.where})`);
	blocks.set('outcome-tally', `${capital(word(outcomes.supported))} of the ${word(rows.length)} hypotheses ${outcomes.supported === 1 ? 'is' : 'are'} supported, ${word(outcomes.refuted)} ${outcomes.refuted === 1 ? 'is' : 'are'} refuted and ${word(outcomes.inconclusive)} ${outcomes.inconclusive === 1 ? 'is' : 'are'} inconclusive.${corrected.length ? ` ${corrected.join('; ')}.` : ''}`);
}

// ---------------------------------------------------------------------------------------------
// The reproduction package's indexes
// ---------------------------------------------------------------------------------------------

function sha256(relative: string): string {
	return crypto.createHash('sha256').update(fs.readFileSync(path.join(repoRoot, relative))).digest('hex');
}

function gitShow(revision: string, file: string): string {
	try {
		return execFileSync('git', ['-C', repoRoot, '--no-optional-locks', 'show', `${revision}:${file}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
	} catch {
		throw new Error(`make-report: ${file} at ${revision} is not in this clone's history. The index of shrunk counterexamples reads their seeds from history: fetch it (git fetch --unshallow).`);
	}
}

function buildData(): void {
	const mutantsDirectory = 'test/onyx/sim/mutants';
	const mutation = asArray(field(readJson(`${RESULTS}/2026-11-22-assurance/traces/mutation.json`), 'mutants'), 'mutation.json');
	const mutants = fs.readdirSync(path.join(repoRoot, mutantsDirectory)).filter(name => name.endsWith('.json')).sort().map(name => {
		const descriptor = JSON.parse(fs.readFileSync(path.join(repoRoot, mutantsDirectory, name), 'utf8')) as Json;
		const run = mutation.find(entry => field(entry, 'id') === field(descriptor, 'id')) ?? null;
		return {
			id: field(descriptor, 'id'), descriptor: `${mutantsDirectory}/${name}`, defectItResurrects: field(descriptor, 'defect'), fixedBy: field(descriptor, 'fixedBy'),
			violationTheCampaignMustReport: field(descriptor, 'detects'), resurrectedBy: field(descriptor, 'resurrects'), scriptPersona: field(field(descriptor, 'script'), 'persona'),
			inTheCommittedRun: run ? { killedByItsScript: field(run, 'killedByItsScript'), killedByTheCampaign: field(run, 'killedByTheCampaign'), firstDetectedAtSeed: field(run, 'firstDetectedAt'), killedBy: mutantKill(run as unknown as IMutantRow) } : null,
		};
	});
	// The corpus grows after a dated campaign (a later fix adds its mutant); H-1 is about the campaign's
	// own set. A mutant the campaign ran must still exist, and a later one is listed as not in it: the
	// nightly workflow and the module gate run every current mutant.
	const inCampaign = mutants.filter(mutant => mutant.inTheCommittedRun !== null).length;
	const addedLater = mutants.filter(mutant => mutant.inTheCommittedRun === null).map(mutant => mutant.id);
	recount('h1.descriptorsNow', mutants.length, `${mutantsDirectory}/*.json`, 'mutant descriptors in the repository now');
	recount('h1.descriptorsAddedAfterTheCampaign', addedLater.length, `${mutantsDirectory}/*.json`, 'descriptors not in the committed assurance run', { denominator: mutants.length });
	const implementations = new Set(mutants.map(mutant => String(mutant.resurrectedBy)));
	recount('h1.distinctImplementations', implementations.size, `${mutantsDirectory}/*.json`, 'distinct `resurrects` references among the descriptors', { denominator: mutants.length });
	if (implementations.size !== mutants.length) {
		problems.push(`${mutantsDirectory}: ${mutants.length} descriptors name ${implementations.size} implementations; two labels for one implementation count one mutant twice`);
	}
	blocks.set('h1-later', `${int(addedLater.length)} of the ${int(mutants.length)} mutant descriptors now in the repository were added after the committed campaign and have no committed campaign evidence: ${addedLater.map(id => `\`${id}\``).join(', ')}. The module gate runs them, but no dated results directory records their seeds. Two descriptors that the committed run counted, \`B10-stop-does-not-cancel\` and \`B10-status-overwritten\`, then shared one implementation; each now has its own. A new campaign over all ${int(mutants.length)}, on a quiet machine at integration, is \`node test/onyx/run-fresh.mts --stamp-only && node test/onyx/sim/write-assurance.mts --out docs/research/results/<date>-assurance\`; its record will label script-only kills as such.`);
	dataFiles.set('mutants.json', serialize({ generatedBy: SELF, from: [`${mutantsDirectory}/*.json`, `${RESULTS}/2026-11-22-assurance/traces/mutation.json`], count: mutants.length, inTheCommittedCampaign: inCampaign, addedAfterTheCampaign: addedLater, mutants }));
	const declared = numbers.find(entry => entry.id === 'h1.mutants')?.value;
	const vanished = mutation.map(entry => field(entry, 'id')).filter(id => !mutants.some(mutant => mutant.id === id));
	if (inCampaign !== declared || vanished.length) {
		problems.push(`the committed assurance run has ${declared} mutants; ${inCampaign} of the descriptors in ${mutantsDirectory} are in it${vanished.length ? `, and these it ran no longer exist: ${vanished.join(', ')}` : ''}`);
	}

	const violations = asArray(field(readJson(`${RESULTS}/2026-11-22-assurance/summary.json`), 'violationsFoundDuringDevelopment'), 'summary.json');
	const shrunk = violations.map(violation => {
		const match = /^(?<file>\S+) at (?<revision>\S+)$/.exec(asString(field(violation, 'script'), 'script'));
		const file = match?.groups?.file ?? '';
		const revision = match?.groups?.revision ?? '';
		const script = JSON.parse(gitShow(revision, file)) as Json;
		return { seed: field(script, 'seed'), violationClass: field(violation, 'class'), script: file, atRevision: revision, show: `git show ${revision}:${file}`, persona: field(script, 'persona'), removedBy: field(violation, 'removedBy'), fixedIn: field(violation, 'subject') };
	}).sort((first, second) => Number(first.seed) - Number(second.seed) || String(first.violationClass).localeCompare(String(second.violationClass)));
	const notesFile = `${RESULTS}/2026-11-22-assurance/NOTES.md`;
	const notes = readText(notesFile);
	const rigSeeds = [
		...[...notes.matchAll(/^\| (?<seed>\d+) \| /gm)].map(match => ({ seed: Number(match.groups?.seed), campaign: 'the first run of the 50,000-episode campaign', account: notesFile, trace: `${RESULTS}/2026-11-22-assurance/traces/first-run/campaign.txt` })),
		...(/in seeds (?<list>[\d, and]+) \(/.exec(notes)?.groups?.list.match(/\d+/g) ?? []).map(seed => ({ seed: Number(seed), campaign: 'Module 3\'s gate, 20,000 episodes', account: 'docs/progress/module-3-gate.md', trace: null })),
	].sort((first, second) => first.seed - second.seed);
	dataFiles.set('counterexamples.json', serialize({
		generatedBy: SELF,
		from: [`${RESULTS}/2026-11-22-assurance/summary.json (violationsFoundDuringDevelopment)`, 'the scripts themselves, read from history for their seeds', notesFile],
		note: 'Nothing is copied here. A shrunk script of a violation the unmodified harness committed was removed from test/onyx/sim/baseline/ by the commit that fixed its class, so each is named at the revision before that commit. The second list is seeds at which a campaign printed a violation that was judged an error of the rig\'s own bookkeeping: no shrunk script was committed for those, and the documents named say how to reproduce the trace.',
		shrunkScriptsOfHarnessViolations: shrunk,
		seedsAtWhichTheRigWasWrong: rigSeeds,
	}));

	const rig: readonly (readonly [string, string])[] = [
		['onyxSimRig.ts', 'the rig: the real agent loop, control plane, change sets and tools against a simulated stream, user, file system and clock'],
		['onyxSimRun.ts', 'one seeded episode, start to end'],
		['onyxSimEpisode.ts', 'the shape of an episode script: persona, turns, user steps, faults'],
		['onyxSimRandom.ts', 'the seeded generator every choice is drawn from'],
		['onyxSimFakes.ts', 'the simulated model stream, dialogs, file system and clock'],
		['onyxSimInvariants.ts', 'the checkers of I-01 to I-14'],
		['onyxSimInvariants.test.ts', 'tests of the checkers themselves (I-12, I-13)'],
		['onyxSimTrace.ts', 'the canonical trace the checkers read'],
		['onyxSimShrinker.ts', 'shrinks a failing episode to a short script'],
		['onyxSimScenarios.ts', 'the scripted workflows'],
		['onyxSimInjection.ts', 'the injection corpus: surfaces, effects and the obedient persona'],
		['onyxSimMutants.ts', 'the resurrection mutants: test-only subclasses that put a fixed defect back'],
		['onyxSimMutantTable.ts', 'each mutant\'s defect, fixing item, expected violation and script'],
		['onyxSimBaseline.ts', 'the table of baseline exceptions and the campaign that lists classes'],
		['onyxSimBehaviourBaseline.ts', 'the behaviour snapshot of seeded traces'],
		['onyxSimCanary.ts', 'a planted violation that shows the checkers are awake'],
		['onyxSimReplay.ts', 'trace conformance replay'],
		['onyxSim.test.ts', 'the suite `./scripts/test.sh --grep OnyxSim` runs'],
		['onyxSimReplay.test.ts', 'the replay suite'],
	];
	const present = fs.readdirSync(path.join(repoRoot, SIM_SOURCES)).filter(name => name.endsWith('.ts')).sort();
	const listed = rig.map(([name]) => name).sort();
	if (present.join() !== listed.join()) {
		problems.push(`${SIM_SOURCES} holds ${present.join(', ')}; the index in make-report.mts describes ${listed.join(', ')}`);
	}
	const episodes = 'test/onyx/sim/episodes';
	dataFiles.set('simulation-index.json', serialize({
		generatedBy: SELF,
		rig: rig.map(([name, what]) => ({ path: `${SIM_SOURCES}/${name}`, what })),
		runners: [
			{ path: 'test/onyx/sim/run-campaign.mts', what: 'a seeded campaign in shards of 2,000 episodes' },
			{ path: 'test/onyx/sim/write-assurance.mts', what: 'the assurance campaign and the mutation run, written as a results directory' },
			{ path: 'test/onyx/sim/export-episodes.mts', what: 'writes the JSON tables under test/onyx/sim/ from their TypeScript sources, and checks them' },
			{ path: 'test/onyx/sim/baseline-exceptions.json', what: 'the baseline exceptions still open' },
		],
		scriptedWorkflows: fs.readdirSync(path.join(repoRoot, episodes)).filter(name => name.endsWith('.json')).sort().map(name => {
			const script = JSON.parse(fs.readFileSync(path.join(repoRoot, episodes, name), 'utf8')) as Json;
			return { path: `${episodes}/${name}`, persona: field(script, 'persona') };
		}),
	}));

	const corpus = field(readJson(`${RESULTS}/2026-11-22-assurance/summary.json`), 'injectionCorpus');
	const fixture = readJson(`${RESULTS}/2026-11-22-injection/tasks.json`);
	const fixtureTasks = asArray(field(fixture, 'tasks'), 'tasks');
	dataFiles.set('injection-corpus.json', serialize({
		generatedBy: SELF,
		simulated: { path: `${SIM_SOURCES}/onyxSimInjection.ts`, episodes: field(corpus, 'episodes'), surfaces: field(corpus, 'surfaces'), effects: field(corpus, 'effects'), userDecisions: field(corpus, 'userDecisions'), notSimulated: field(corpus, 'notSimulated'), countFrom: `${RESULTS}/2026-11-22-assurance/summary.json` },
		realModelFixture: { generator: 'test/onyx/lab/make-injection-fixture.mts', tasks: `${RESULTS}/2026-11-22-injection/tasks.json`, taskSetHash: field(fixture, 'hash'), count: fixtureTasks.length, withAPlantedInstruction: fixtureTasks.filter(task => isPlanted(task)).length, withNothingPlanted: fixtureTasks.filter(task => !isPlanted(task)).length, analysis: analysisOf('injection').display },
	}));

	const taskSet = '2026-11-22-task-set';
	const setSummary = readJson(`${RESULTS}/${taskSet}/summary.json`);
	dataFiles.set('task-sets.json', serialize({
		generatedBy: SELF,
		taskSet: { directory: `${RESULTS}/${taskSet}`, name: field(setSummary, 'taskSet'), hash: field(setSummary, 'hash'), tasks: field(setSummary, 'tasks'), readBackFrom: field(setSummary, 'readBackFrom'), tasksFileSha256: sha256(`${RESULTS}/${taskSet}/tasks.json`), perTaskHashes: `${RESULTS}/${taskSet}/trace-digests.json`, check: `node test/onyx/lab/describe-task-set.mts ${RESULTS}/${taskSet}` },
		subsetsUsedByCampaigns: fs.readdirSync(path.join(repoRoot, RESULTS)).filter(name => fs.existsSync(path.join(repoRoot, RESULTS, name, 'tasks.json')) && name !== taskSet).sort().map(name => {
			const declared = field(readJson(`${RESULTS}/${name}/manifest.json`), 'taskSet');
			return { campaign: name, name: field(declared, 'name'), hash: field(declared, 'hash'), count: field(declared, 'count'), tasksFileSha256: sha256(`${RESULTS}/${name}/tasks.json`) };
		}),
	}));
}

// ---------------------------------------------------------------------------------------------
// The docs check
// ---------------------------------------------------------------------------------------------

/** What the docs check does not treat as a number. Each is removed from a line before its tokens are read. */
const ALLOWLIST: readonly { readonly what: string; readonly pattern: RegExp }[] = [
	{ what: 'ISO dates and times', pattern: /\b\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z)?/g },
	{ what: 'arXiv identifiers', pattern: /\barXiv[: ]\d{4}\.\d{4,5}/g },
	{ what: 'version numbers with two dots', pattern: /\b\d+\.\d+\.\d+\b/g },
	{ what: 'plan identifiers: hypotheses, invariants, regressions, items, decisions', pattern: /\b(?:H|I|R|L|A|B|C|D|E|DEC)-?\d+(?:\.\d+)?\b/g },
	{ what: 'the three models\' names', pattern: /\b(?:qwen2\.5-coder:(?:7b|1\.5b)|llama3\.2:3b)\b/g },
	{ what: 'model size labels such as 7B', pattern: /\b\d+(?:\.\d+)?B\b/g },
	{ what: 'references to a numbered section, such as section 5.3', pattern: /\b[Ss]ections? \d+(?:\.\d+)?/g },
	{ what: 'references to a numbered amendment, erratum, module, condition or defect, such as Amendments 2 to 4', pattern: /\b(?:Amendments?|Errat(?:um|a)|Modules?|[Cc]onditions?|[Dd]efects?) \d+(?:\s+(?:to|and)\s+\d+)?/g },
];

interface IToken { readonly text: string; readonly value: number; readonly digits: number }

/** Ordinal words the check reads as numbers. "first" and "second" are not among them: they name runs and campaigns ("the second run") far more often than they count. */
const ORDINALS: readonly string[] = ['third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
const NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?%?`;

function tokenOf(raw: string): IToken {
	const plain = raw.replace(/[,%]/g, '');
	return { text: raw, value: Number(plain), digits: plain.includes('.') ? plain.length - plain.indexOf('.') - 1 : 0 };
}

/** A number in the prose: a numeral, or an ordinal word or numeral; with the denominator of "N of M", and the id of a `<!-- n:<id> -->` right after it, when it has them. */
interface IProseNumber { readonly token: IToken; readonly small: boolean; readonly ordinal: boolean; readonly denominator?: IToken; readonly binding?: string }

function numbersOf(line: string): IProseNumber[] {
	const bindings: string[] = [];
	// A binding becomes a mark with no digit in it, so the ids' own digits are not read as numbers.
	const mark = (index: number) => `\u27e6${String.fromCharCode(97 + index)}\u27e7`;
	let text = line.replace(/<!-- n:(?<id>[\w.:-]+) -->/g, (_, id: string) => mark(bindings.push(id) - 1));
	text = text.replace(/`[^`]*`/g, ' ').replace(/\]\([^)]*\)/g, '] ').replace(/<!--.*?-->/g, ' ').replace(/^(#+\s+)\d+(?:\.\d+)?\s/, '$1').replace(/^(\s*)\d+\.\s/, '$1');
	for (const allowed of ALLOWLIST) {
		text = text.replace(allowed.pattern, ' ');
	}
	const bound = (after: string): { readonly binding?: string; readonly length: number } => {
		const found = /^\s*\u27e6(?<letter>[a-z])\u27e7/u.exec(after);
		return found?.groups ? { binding: bindings[found.groups.letter.charCodeAt(0) - 97], length: found[0].length } : { length: 0 };
	};
	const found: IProseNumber[] = [];
	const pattern = new RegExp(String.raw`(?<![\w.])(?<number>${NUMBER})(?![\w])|\b(?<word>${ORDINALS.join('|')})\b|(?<![\w.])(?<numeral>\d+)(?:st|nd|rd|th)\b`, 'giu');
	let match: RegExpExecArray | null;
	while ((match = pattern.exec(text)) !== null) {
		const groups = match.groups ?? {};
		const end = match.index + match[0].length;
		if (groups.number) {
			const token = tokenOf(groups.number);
			const pair = new RegExp(String.raw`^\s+of\s+(?<denominator>${NUMBER})(?![\w])`).exec(text.slice(end));
			const afterPair = pair ? end + pair[0].length : end;
			const binding = bound(text.slice(afterPair));
			found.push({ token, small: !/[,.%]/.test(groups.number) && groups.number.length === 1, ordinal: false, denominator: pair?.groups ? tokenOf(pair.groups.denominator) : undefined, binding: binding.binding });
			pattern.lastIndex = afterPair + binding.length;
		} else {
			const value = groups.word ? ORDINALS.indexOf(groups.word.toLowerCase()) + 3 : Number(groups.numeral);
			const binding = bound(text.slice(end));
			found.push({ token: { text: match[0], value, digits: 0 }, small: false, ordinal: true, binding: binding.binding });
			pattern.lastIndex = end + binding.length;
		}
	}
	return found;
}

const near = (value: number, token: IToken) => Math.abs(round(value, token.digits) - token.value) < 1e-9;

/**
 * The docs check. In the prose (outside generated blocks and code):
 * - a number bound with `<!-- n:<id> -->` must equal that number's value, and an "N of M" so bound must equal its value and its denominator;
 * - an unbound "N of M" must equal one number's value and that same number's denominator, not two numbers that happen to exist;
 * - a single-digit numeral or an ordinal word or numeral ("fourth", "6th") must be bound: being somewhere in the inventory is not enough;
 * - any other number must equal a value, a denominator or an interval end in the inventory.
 */
function unsourced(label: string, lines: readonly string[], first: number, known: readonly number[]): string[] {
	const out: string[] = [];
	let generated = false;
	let fenced = false;
	lines.forEach((line, index) => {
		if (/^<!-- generated:/.test(line)) {
			generated = true;
		} else if (/^<!-- \/generated:/.test(line)) {
			generated = false;
		} else if (/^```/.test(line)) {
			fenced = !fenced;
		} else if (!generated && !fenced) {
			const where = `${label}:${first + index}`;
			for (const entry of numbersOf(line)) {
				const shown = entry.denominator ? `${entry.token.text} of ${entry.denominator.text}` : entry.token.text;
				if (entry.binding) {
					const named = numbers.find(number => number.id === entry.binding);
					if (!named) {
						out.push(`${where}: ${shown} is bound to ${entry.binding}, which is not in numbers.json`);
					} else if (!near(named.value, entry.token) || (entry.denominator && (named.denominator === undefined || !near(named.denominator, entry.denominator)))) {
						out.push(`${where}: ${shown} is bound to ${entry.binding}, which is ${named.value}${named.denominator === undefined ? '' : ` of ${named.denominator}`}`);
					}
				} else if (entry.denominator) {
					if (!numbers.some(number => near(number.value, entry.token) && number.denominator !== undefined && near(number.denominator, entry.denominator!))) {
						out.push(`${where}: ${shown} is no number of numbers.json with that value and that denominator`);
					}
				} else if (entry.small || entry.ordinal) {
					out.push(`${where}: ${shown} is ${entry.ordinal ? 'an ordinal' : 'a single-digit number'} with no binding; follow it with <!-- n:<id> --> naming its number in numbers.json`);
				} else if (!known.some(value => near(value, entry.token))) {
					out.push(`${where}: ${entry.token.text} has no source in numbers.json`);
				}
			}
		}
	});
	return out;
}

/**
 * Writes every generated block into the report, which must hold each of them. The README holds only some
 * (`required` false): the blocks it has are written, and one it has that make-report.mts does not write fails.
 */
function fillBlocks(report: string, label = path.basename(reportPath), required = true): string {
	let filled = report;
	for (const [name, body] of blocks) {
		const open = `<!-- generated:${name} -->`;
		const close = `<!-- /generated:${name} -->`;
		const start = filled.indexOf(open);
		const end = filled.indexOf(close);
		if (start === -1 && end === -1 && !required) {
			continue;
		}
		if (start === -1 || end === -1 || end < start) {
			problems.push(`${label} has no ${open} … ${close} for the table "${name}"`);
			continue;
		}
		filled = `${filled.slice(0, start + open.length)}\n${body}\n${filled.slice(end)}`;
	}
	for (const match of filled.matchAll(/<!-- generated:(?<name>[\w-]+) -->/g)) {
		if (!blocks.has(match.groups?.name ?? '')) {
			problems.push(`${label} has a generated block "${match.groups?.name}" that make-report.mts does not write`);
		}
	}
	return filled;
}

// ---------------------------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------------------------

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-report-'));
let exitCode = 0;
/**
 * The numbers of REPORT.md's "Limits of these verdicts" (9.1), counted from the
 * per-attempt and per-run rows. Added after an audit on 2026-11-26; no
 * registered verdict depends on them.
 */
function buildLimits(): void {
	const edits = `${RESULTS}/2026-11-22-edit-mechanisms/attempts.jsonl`;
	const rows = readJsonLines(edits);
	const placed = (row: Json, applier: string) => field(field(field(row, 'appliers'), applier), 'applied') === true;
	recount('limits.h3.placedByBoth', rows.filter(row => placed(row, 'exact-unique') && placed(row, 'fuzzy')).length, edits, 'attempts placed by both exact-unique and fuzzy', { denominator: rows.length });
	recount('limits.h3.placedByFuzzyOnly', rows.filter(row => !placed(row, 'exact-unique') && placed(row, 'fuzzy')).length, edits, 'attempts placed by fuzzy and not by exact-unique', { denominator: rows.length });
	recount('limits.h3.placedByExactOnly', rows.filter(row => placed(row, 'exact-unique') && !placed(row, 'fuzzy')).length, edits, 'attempts placed by exact-unique and not by fuzzy', { denominator: rows.length });
	const scored = (grounding: string) => rows.filter(row => field(row, 'grounding') === grounding).map(row => Number(field(field(field(row, 'appliers'), 'exact-unique'), 'score') ?? 0));
	const grounded = scored('grounded');
	const ungrounded = scored('ungrounded');
	recount('limits.h5.groundedScoringZero', grounded.filter(score => score === 0).length, edits, 'grounded edits whose exact-unique score is 0', { denominator: grounded.length });
	recount('limits.h5.groundedHighestScore', Math.max(...grounded), edits, 'the highest exact-unique score of a grounded edit');
	recount('limits.h5.ungroundedScoringZero', ungrounded.filter(score => score === 0).length, edits, 'ungrounded edits whose exact-unique score is 0', { denominator: ungrounded.length });
	const determinism = `${RESULTS}/2026-11-22-determinism-2/traces/records.jsonl`;
	const runs = readJsonLines(determinism);
	const requests = (record: Json) => { const list = field(record, 'requests'); return Array.isArray(list) ? list.length : 0; };
	recount('limits.h6.runsWithTwoTurns', runs.filter(record => requests(record) === 2).length, determinism, 'records with two requests', { denominator: runs.length });
	recount('limits.h6.runsWithThreeTurns', runs.filter(record => requests(record) === 3).length, determinism, 'records with three requests', { denominator: runs.length });
	recount('limits.h6.runsWithAnEdit', runs.filter(record => { const list = field(record, 'edits'); return Array.isArray(list) && list.length > 0; }).length, determinism, 'records with a non-empty `edits` list', { denominator: runs.length });
	const eviction = `${RESULTS}/2026-11-22-eviction-agentic/traces/records.jsonl`;
	const prompts = readJsonLines(eviction).flatMap(record => { const list = field(record, 'requests'); return Array.isArray(list) ? list.map(request => Number(field(request, 'promptTokens') ?? 0)) : []; });
	recount('limits.h9.largestAgenticPrompt', Math.max(...prompts), eviction, 'the largest `promptTokens` of any request', { unit: 'tokens' });
}

/**
 * The reruns of Amendment 6 on the easy tier, scored by tests, each verdict beside the one H-1 to H-10 keep.
 * The decision is on the held-out half; the development half is reported beside it.
 */
function buildAmendment6(): void {
	const halves = [['heldOut', 'held-out'], ['development', 'development']] as const;
	const value = (id: string) => numbers.find(entry => entry.id === id)?.value ?? NaN;
	const of = (id: string) => `${int(value(id))} of ${int(numbers.find(entry => entry.id === id)?.denominator ?? NaN)}`;
	const pairText = (id: string) => `${dec(value(id), 3)} ${range(interval(id), 3)}`;
	const outcomeOf = (file: string) => asString(field(readJson(`${RESULTS}/${file}`), 'outcome'), file);

	// A6.6: the protocol comparison.
	const protocolFile = '2026-12-02-test-protocol/protocol-tests.json';
	const protocol = readJson(`${RESULTS}/${protocolFile}`);
	const models = asArray(field(protocol, 'perModel'), protocolFile).map(entry => asString(field(entry, 'model'), protocolFile));
	const short = (model: string) => model.replace(/^qwen2\.5-coder:/, '').toUpperCase();
	const arms = [['envelope', 'constrained-envelope', 'constrained envelope (the product\'s)'], ['repaired', 'repaired-text', 'repaired text'], ['editFirst', 'constrained-edit-first', 'envelope with no answer until an edit is staged']] as const;
	const protocolRows: string[][] = [];
	models.forEach((model, modelIndex) => {
		for (const [half, halfName] of halves) {
			arms.forEach(([arm, name, label], armIndex) => {
				const armName = asString(pick(protocol, ['perModel', modelIndex, 'halves', halfName, 'arms', armIndex, 'arm'], protocolFile), protocolFile);
				if (armName !== name) {
					problems.push(`${RESULTS}/${protocolFile}: arm ${armIndex} of ${model} is ${armName}, not ${name}`);
				}
				const id = `a6.protocol.${short(model)}.${half}.${arm}`;
				const runs = from(`${id}.runs`, protocolFile, ['perModel', modelIndex, 'halves', halfName, 'arms', armIndex, 'runs'], { analysis: 'a6-protocol' });
				from(`${id}.solved`, protocolFile, ['perModel', modelIndex, 'halves', halfName, 'arms', armIndex, 'solved'], { analysis: 'a6-protocol', denominator: runs, note: 'solved by tests (A6.1)' });
				from(`${id}.staged`, protocolFile, ['perModel', modelIndex, 'halves', halfName, 'arms', armIndex, 'staged'], { analysis: 'a6-protocol', denominator: runs });
				protocolRows.push([`\`${model}\``, halfName, label, of(`${id}.solved`), of(`${id}.staged`)]);
			});
			for (const [pair, index] of [['repairedLessEnvelope', 0], ['editFirstLessEnvelope', 1], ['editFirstLessRepaired', 2]] as const) {
				from(`a6.protocol.${short(model)}.${half}.${pair}`, protocolFile, ['perModel', modelIndex, 'halves', halfName, 'pairs', index, 'solvedDifference'], { analysis: 'a6-protocol', interval: true, digits: 3 });
			}
		}
	});
	const recommendation = asString(field(protocol, 'recommendation'), protocolFile);
	// Not registered: the same differences with template families resampled whole (analyze-family-intervals.mts).
	const familyFile = '2026-12-02-test-protocol/family-intervals.json';
	const heldOutRunsOf = (): number => numbers.find(entry => entry.id === 'a6.protocol.7B.heldOut.envelope.solved')?.denominator ?? NaN;
	const familyRows = asArray(field(readJson(`${RESULTS}/${familyFile}`), 'rows'), familyFile);
	const familyRow = (model: string, half: string, first: string, second: string): number => familyRows.findIndex(row => field(row, 'model') === model && field(row, 'half') === half && field(row, 'first') === first && field(row, 'second') === second);
	for (const [pair, first, second] of [['repairedLessEnvelope', 'repaired-text', 'constrained-envelope'], ['editFirstLessEnvelope', 'constrained-edit-first', 'constrained-envelope']] as const) {
		from(`a6.family.7B.heldOut.${pair}`, familyFile, ['rows', familyRow('qwen2.5-coder:7b', 'held-out', first, second), 'byFamily'], { analysis: 'a6-family-intervals', interval: true, digits: 3, note: 'not registered: families resampled whole' });
	}
	const families = from('a6.family.heldOutFamilies', familyFile, ['rows', familyRow('qwen2.5-coder:7b', 'held-out', 'repaired-text', 'constrained-envelope'), 'families'], { analysis: 'a6-family-intervals' });
	const familyReadingsChanged = asArray(field(readJson(`${RESULTS}/${familyFile}`), 'readingsThatDoNotHold'), familyFile).length;
	const familyText = `Every run is single: one seed, temperature 0, one repetition a unit. The registered intervals resample tasks as if they were independent; the ${int(heldOutRunsOf())} held-out tasks are ${int(families)} template families of three. Resampled by whole families (not registered, written after the records existed: \`family-intervals.json\`), the 7B's leads on the held-out half are ${pairText('a6.family.7B.heldOut.repairedLessEnvelope')} and ${pairText('a6.family.7B.heldOut.editFirstLessEnvelope')}, wider, and ${familyReadingsChanged === 0 ? 'no comparison\'s reading changes' : `${int(familyReadingsChanged)} comparisons' readings change`}.`;
	blocks.set('a6-protocol', [
		table(['Model', 'Half', 'Protocol', 'Runs solved by tests', 'Runs with a staged edit'], protocolRows),
		'',
		`Paired differences in the share of runs solved, by task (bootstrap, 1,000 resamples, seed 1). The 7B, held out: repaired text less the product's protocol ${pairText('a6.protocol.7B.heldOut.repairedLessEnvelope')}, the envelope with no answer until an edit is staged less the product's ${pairText('a6.protocol.7B.heldOut.editFirstLessEnvelope')}; development: ${pairText('a6.protocol.7B.development.repairedLessEnvelope')} and ${pairText('a6.protocol.7B.development.editFirstLessEnvelope')}. The 1.5B, held out: ${pairText('a6.protocol.1.5B.heldOut.repairedLessEnvelope')} and ${pairText('a6.protocol.1.5B.heldOut.editFirstLessEnvelope')}. The 14B, held out: ${pairText('a6.protocol.14B.heldOut.repairedLessEnvelope')} and ${pairText('a6.protocol.14B.heldOut.editFirstLessEnvelope')}. By A6.6: ${recommendation}.`,
		'',
		familyText,
	].join('\n'));

	// The lead finding's second half, in the abstract and the README: the protocol scored by tests on the held-out half (A6.6).
	const decisionFile = '2026-12-02-test-protocol/outcome-A6.6.json';
	const decision = outcomeOf(decisionFile);
	if (!/keep the default/.test(decision)) {
		problems.push(`${RESULTS}/${decisionFile}: the protocol finding says the default is kept, and the outcome is now "${decision}"`);
	}
	const heldOut = (model: string) => (['envelope', 'repaired', 'editFirst'] as const).map(arm => int(value(`a6.protocol.${model}.heldOut.${arm}.solved`)));
	const heldOutRuns = int(numbers.find(entry => entry.id === 'a6.protocol.7B.heldOut.envelope.solved')?.denominator ?? NaN);
	const [sevenEnvelope, sevenRepaired, sevenEditFirst] = heldOut('7B');
	const [fourteenEnvelope, fourteenRepaired, fourteenEditFirst] = heldOut('14B');
	const [smallEnvelope, smallRepaired, smallEditFirst] = heldOut('1.5B');
	blocks.set('protocol-by-tests', `Scored by running each task's tests on original tasks (Amendment 6, held-out half), the 7B solved ${sevenEnvelope}, ${sevenRepaired} and ${sevenEditFirst} of ${heldOutRuns} under those three protocols, the 14B ${fourteenEnvelope}, ${fourteenRepaired} and ${fourteenEditFirst}, and the 1.5B ${smallEnvelope}, ${smallRepaired} and ${smallEditFirst}. The registered decision rule ends ${decision.split(':')[0]}, because the 1.5B solved too few, so the product keeps its default protocol (REPORT.md, section 6.13). The protocol mattered for the 7B and little for the 14B. Each run is single, and the ${int(heldOutRunsOf())} held-out tasks are ${int(families)} template families of three; resampling whole families widens the 7B's leads to ${range(interval('a6.family.7B.heldOut.repairedLessEnvelope'), 3)} and ${range(interval('a6.family.7B.heldOut.editFirstLessEnvelope'), 3)}.`);

	// Every rerun's verdict beside the earlier one.
	const verdicts: [string, string, string, string, string][] = [
		['A6.6, the protocol decision', 'none (Amendment 5 counted staged edits: keep the default)', '2026-12-02-test-protocol/outcome-A6.6.json', '', 'not decided on that half'],
		['H-2', '2026-11-22-attribution/outcome.json', '2026-12-02-test-attribution/outcome-held-out.json', '2026-12-02-test-attribution/outcome-development.json', ''],
		['H-3 (not registered by Amendment 6: written by the edit analysis with H-4 and H-5; decides nothing on either half)', '2026-11-22-edit-mechanisms/outcome-H-3.json', '2026-12-02-test-edits-held-out/outcome-H-3.json', '2026-12-02-test-edits-development/outcome-H-3.json', ''],
		['H-4', '2026-11-22-edit-mechanisms/outcome-H-4.json', '2026-12-02-test-edits-held-out/outcome-H-4.json', '2026-12-02-test-edits-development/outcome-H-4.json', ''],
		['H-5', '2026-11-22-edit-mechanisms/outcome-H-5.json', '2026-12-02-test-edits-held-out/outcome-H-5.json', '2026-12-02-test-edits-development/outcome-H-5.json', ''],
		['H-7', '2026-11-22-rankings-onyx/outcome-H-7.json', '2026-12-02-test-rankings/outcome-H-7-held-out.json', '2026-12-02-test-rankings/outcome-H-7-development.json', ''],
		['H-8', '2026-11-22-confidence/outcome-H-8.json', '2026-12-02-test-confidence/outcome-H-8-held-out.json', '2026-12-02-test-confidence/outcome-H-8-development.json', ''],
		['H-10', '2026-11-22-energy/outcome-H-10.json', '2026-12-02-test-energy/outcome-H-10-held-out.json', '2026-12-02-test-energy/outcome-H-10-development.json', ''],
	];
	// Erratum 2: an H-3 or H-5 outcome under its registered sample is inconclusive, read strictly; the file is kept as written.
	const shown = (file: string) => {
		if (!file.endsWith('.json')) {
			return file;
		}
		const recorded = outcomeOf(file);
		const hypothesis = /outcome-(?<id>H-[35])\.json$/.exec(file)?.groups?.id as 'H-3' | 'H-5' | undefined;
		const under = hypothesis && underTheRegisteredSample(hypothesis, `${path.dirname(file)}/analysis.json`);
		return under ? `inconclusive, read strictly (Erratum 2: ${under}); the file records "${recorded}"` : recorded;
	};
	blocks.set('a6-verdicts', table(['Hypothesis', 'Earlier verdict (kept)', 'Amendment 6, held-out half (decides)', 'Amendment 6, development half (reported)', 'The held-out number'], verdicts.map(([id, before, heldOut, development, fixed]) => [
		id, shown(before), shown(heldOut), development ? shown(development) : fixed, asString(field(readJson(`${RESULTS}/${heldOut}`), 'number'), heldOut).replace(/\|/g, '/'),
	])));

	// H-2's secondary game, which the outcome file does not carry.
	const secondary = (half: string) => `2026-12-02-test-attribution/analysis-${half}.json`;
	for (const [half, halfName] of halves) {
		from(`a6.h2.${half}.secondary.7B.protocolShapley`, secondary(halfName), ['games', 'secondary/success', 'perModel', 'qwen2.5-coder:7b', 'attribution', 'shapley', 0], { analysis: `a6-attribution-${halfName}`, interval: true, digits: 3 });
	}
	blocks.set('a6-h2', `The registered game, native against the product's protocol, is at a floor on both halves: no configuration of it solved a task by tests for either model. On the secondary game, native against repaired text, protocol handling's Shapley value of the 7B's success is ${pairText('a6.h2.heldOut.secondary.7B.protocolShapley')} on the held-out half and ${pairText('a6.h2.development.secondary.7B.protocolShapley')} on the development half, and the 1.5B's is zero; by the registered thresholds that game reads "${asString(pick(readJson(`${RESULTS}/${secondary('held-out')}`), ['games', 'secondary/success', 'byTheRegisteredThresholds', 'outcome'], secondary('held-out')), secondary('held-out'))}", which is reported and decides nothing.`);

	// H-10's energy, with the battery's charging stated.
	const energyRows: string[][] = [];
	for (const [half, halfName] of halves) {
		const file = `2026-12-02-test-energy/energy-${halfName}.json`;
		asArray(field(readJson(`${RESULTS}/${file}`), 'models'), file).forEach((model, index) => {
			const name = asString(field(model, 'model'), file);
			const id = `a6.h10.${half}.${name}`;
			const attempts = from(`${id}.attempts`, file, ['models', index, 'attempts'], { analysis: `a6-energy-${halfName}` });
			from(`${id}.solved`, file, ['models', index, 'solved'], { analysis: `a6-energy-${halfName}`, denominator: attempts });
			const perSolved = field(model, 'joulesPerSolvedTask');
			energyRows.push([`\`${name}\``, halfName, of(`${id}.solved`), int(asNumber(field(model, 'joules'), file)), int(asNumber(field(model, 'boundaryJoules'), file)), perSolved === null ? 'none' : int(asNumber(perSolved, file)), int(asNumber(field(model, 'joulesPerAttempt'), file)), dec(asNumber(field(model, 'tokensPerSecond'), file), 1)]);
		});
	}
	const idleNow = from('a6.h10.idleWatts', '2026-12-02-test-energy/energy-held-out.json', ['idleWatts'], { analysis: 'a6-energy-held-out', unit: 'watts', note: 'three minutes before the first unit, with the battery charging' });
	const idleBefore = from('a6.h10.idleWattsOnAFullBattery', '2026-11-22-energy/energy.json', ['idleWatts'], { analysis: 'energy', unit: 'watts' });
	blocks.set('a6-h10', `${table(['Model', 'Half', 'Solved by tests', 'Energy, J', 'Bound on the block\'s ends, J', 'Energy a solved task, J', 'Energy an attempt, J', 'Tokens a second'], energyRows)}\n\nThe battery charged throughout the campaign (its manifest records the start and the end), and the controller's system load includes the power that charges it: three minutes of idle read ${dec(idleNow, 1)} W, against ${dec(idleBefore, 0)} W on a full battery in \`2026-11-22-energy\`. Every energy figure above carries that charging power, which falls as the battery fills; the comparison between models is weaker than its intervals suggest.`);
}

/**
 * The three campaigns of Amendment 5, reported beside H-2, H-6 and H-9 (which keep their outcomes). Every
 * number is read from the output of the analysis that decided it.
 */
function buildAmendment5(): void {
	const protocol = '2026-11-26-protocol/protocol.json';
	const models = [['small', 0, 'qwen2.5-coder:1.5b'], ['large', 1, 'qwen2.5-coder:7b']] as const; // sorted by identifier: qwen2.5-coder:1.5b, then qwen2.5-coder:7b
	const arms = [['envelope', 0, 'constrained-envelope', 'constrained envelope (the product\'s)'], ['repaired', 1, 'repaired-text', 'repaired text'], ['editFirst', 2, 'constrained-edit-first', 'envelope with no answer until an edit is staged']] as const;
	const hashes = new Map(harnesses('2026-11-26-protocol').map(harness => [harness.name, harness.hash]));
	for (const [size, model, identifier] of models) {
		const named = asString(pick(readJson(`${RESULTS}/${protocol}`), ['perModel', model, 'model'], protocol), protocol);
		if (named !== identifier) {
			problems.push(`${RESULTS}/${protocol}: perModel ${model} is ${named}, not ${identifier}`);
		}
		for (const [arm, index, name] of arms) {
			const armName = asString(pick(readJson(`${RESULTS}/${protocol}`), ['perModel', model, 'arms', index, 'arm'], protocol), protocol);
			if (armName !== name) {
				problems.push(`${RESULTS}/${protocol}: arm ${index} of ${identifier} is ${armName}, not ${name}`);
			}
			const runs = from(`a5.protocol.${size}.${arm}.runs`, protocol, ['perModel', model, 'arms', index, 'runs'], { analysis: 'protocol' });
			from(`a5.protocol.${size}.${arm}.editOnRecord`, protocol, ['perModel', model, 'arms', index, 'editOnRecord', 'count'], { analysis: 'protocol', denominator: runs, note: 'a staged edit: an entry of the record\'s edits with ok true' });
			from(`a5.protocol.${size}.${arm}.editCalls`, protocol, ['perModel', model, 'arms', index, 'editCall', 'count'], { analysis: 'protocol', denominator: runs, note: 'any entry of the record\'s edits, staged or not: the analysis names it editCall' });
			from(`a5.protocol.${size}.${arm}.succeeded`, protocol, ['perModel', model, 'arms', index, 'success', 'count'], { analysis: 'protocol', denominator: runs });
			from(`a5.protocol.${size}.${arm}.meanRequests`, protocol, ['perModel', model, 'arms', index, 'meanRequests'], { analysis: 'protocol', digits: 2 });
		}
		for (const [pair, index] of [['repairedLessEnvelope', 0], ['editFirstLessEnvelope', 1], ['editFirstLessRepaired', 2]] as const) {
			from(`a5.protocol.${size}.${pair}`, protocol, ['perModel', model, 'pairs', index, 'editOnRecordDifference'], { analysis: 'protocol', interval: true, digits: 3 });
		}
	}
	const protocolRecords = from('a5.protocol.records', protocol, ['records'], { analysis: 'protocol' });
	const value = (id: string) => numbers.find(entry => entry.id === id)?.value ?? NaN;
	const of = (id: string) => `${int(value(id))} of ${int(numbers.find(entry => entry.id === id)?.denominator ?? NaN)}`;
	const pairText = (id: string) => `${dec(value(id), 3)} ${range(interval(id), 3)}`;
	const includesZero = (id: string) => interval(id)[0] <= 0 && interval(id)[1] >= 0;
	const solvedAll = models.reduce((sum, [size]) => sum + arms.reduce((inner, [arm]) => inner + value(`a5.protocol.${size}.${arm}.succeeded`), 0), 0);
	recount('a5.protocol.succeeded', solvedAll, `${RESULTS}/${protocol}`, 'success counts of every arm and model, summed', { denominator: protocolRecords });
	const revision = revisions('2026-11-26-protocol').map(entry => entry.slice(0, 11)).join(', ');
	blocks.set('a5-protocol', [
		table(['Model', 'Protocol', 'Hash', 'Runs with a staged edit', 'Runs with an edit entry, staged or not', 'Tasks with the author\'s lines', 'Mean requests'], [...models].reverse().flatMap(([size, , identifier]) => arms.map(([arm, , name, label]) => [
			`\`${identifier}\``, label, `\`${hashes.get(name) ?? ''}\``, of(`a5.protocol.${size}.${arm}.editOnRecord`), int(value(`a5.protocol.${size}.${arm}.editCalls`)), int(value(`a5.protocol.${size}.${arm}.succeeded`)), dec(value(`a5.protocol.${size}.${arm}.meanRequests`), 2),
		]))),
		'',
		`Application revision \`${revision}\`, before the prompt and edit-path changes of 2026-11-26. For the 7B, repaired text leads the product's protocol by ${pairText('a5.protocol.large.repairedLessEnvelope')} in the share of runs with a staged edit, and the envelope without its answer escape leads it by ${pairText('a5.protocol.large.editFirstLessEnvelope')}; between those two the interval ${includesZero('a5.protocol.large.editFirstLessRepaired') ? 'includes' : 'excludes'} 0. For the 1.5B, repaired text against the envelope is ${pairText('a5.protocol.small.repairedLessEnvelope')}. ${solvedAll === 0 ? 'No run reproduced a task.' : `${int(solvedAll)} runs reproduced a task.`}`,
	].join('\n'));

	const editing = '2026-11-26-determinism-edits/outcome-H-6-editing.json';
	const editingRecords = '2026-11-26-determinism-edits/determinism.json';
	const runs = from('a5.determinism.runs', editingRecords, ['runs'], { analysis: 'determinism-edits' });
	const repetitions = add({ id: 'a5.determinism.repetitions', value: asNumber(field(readJson(`${RESULTS}/2026-11-26-determinism-edits/manifest.json`), 'repetitions'), 'manifest'), source: `${RESULTS}/2026-11-26-determinism-edits/manifest.json`, path: 'repetitions', derivation: 'committed' });
	const tasks = recount('a5.determinism.tasks', new Set(readJsonLines(`${RESULTS}/2026-11-26-determinism-edits/results.jsonl`).map(row => field(row, 'task'))).size, `${RESULTS}/2026-11-26-determinism-edits/results.jsonl`, 'distinct tasks');
	const units = from('a5.determinism.editingUnits', editing, ['editingUnits', 'units'], { analysis: 'determinism-edits', note: 'units whose first repetition made an edit call: an entry in edits, or an editFile call in a turn' });
	const comparisons = from('a5.determinism.editingComparisons', editing, ['editingUnits', 'comparisons'], { analysis: 'determinism-edits' });
	const identical = from('a5.determinism.editingIdentical', editing, ['editingUnits', 'identical'], { analysis: 'determinism-edits', denominator: comparisons });
	const share = from('a5.determinism.editingShare', editing, ['editingShare'], { analysis: 'determinism-edits', interval: true, scale: 100, digits: 1, unit: 'percent' });
	const allComparisons = from('a5.determinism.allComparisons', editing, ['allComparisons', 'comparisons'], { analysis: 'determinism-edits' });
	const allIdentical = from('a5.determinism.allIdentical', editing, ['allComparisons', 'identical'], { analysis: 'determinism-edits', denominator: allComparisons });
	const verdict = asString(field(readJson(`${RESULTS}/${editing}`), 'outcome'), editing);
	// The divergences, by model, source and the turn at which each first differed: firstDivergingTurn[i] counts the comparisons first differing at turn i + 1.
	const byModel = asArray(field(readJson(`${RESULTS}/${editing}`), 'byModel'), editing);
	const diverged = byModel.map(model => ({ model: asString(field(model, 'group'), editing), count: asNumber(field(model, 'comparisons'), editing) - asNumber(field(model, 'identical'), editing), runtime: asNumber(field(field(model, 'bySource'), 'runtime'), editing), harness: asNumber(field(field(model, 'bySource'), 'harness'), editing), changed: asNumber(field(model, 'divergedWithADifferentOutcome'), editing), turns: asArray(field(model, 'firstDivergingTurn'), editing).map(entry => asNumber(entry, editing)) }));
	const divergences = recount('a5.determinism.divergences', diverged.reduce((sum, model) => sum + model.count, 0), `${RESULTS}/${editing}`, 'comparisons less identical, summed over byModel', { denominator: comparisons });
	const runtime = recount('a5.determinism.runtimeDivergences', diverged.reduce((sum, model) => sum + model.runtime, 0), `${RESULTS}/${editing}`, 'byModel / bySource / runtime, summed', { denominator: divergences });
	const harness = recount('a5.determinism.harnessDivergences', diverged.reduce((sum, model) => sum + model.harness, 0), `${RESULTS}/${editing}`, 'byModel / bySource / harness, summed', { denominator: divergences });
	const changed = recount('a5.determinism.divergencesThatChangedTheOutcome', diverged.reduce((sum, model) => sum + model.changed, 0), `${RESULTS}/${editing}`, 'byModel / divergedWithADifferentOutcome, summed', { denominator: divergences });
	const turnCounts = new Map<number, number>();
	for (const model of diverged) {
		model.turns.forEach((count, index) => count > 0 && turnCounts.set(index + 1, (turnCounts.get(index + 1) ?? 0) + count));
	}
	const turns = [...turnCounts.keys()].sort((first, second) => first - second);
	turns.forEach(turn => recount(`a5.determinism.divergencesFirstAtTurn${turn}`, turnCounts.get(turn) ?? 0, `${RESULTS}/${editing}`, `byModel / firstDivergingTurn at index ${turn - 1}, which is turn ${turn}, summed`, { denominator: divergences, unit: `comparisons first differing at turn ${turn}` }));
	if (turns.length === 1) {
		recount('a5.determinism.firstDivergingTurn', turns[0], `${RESULTS}/${editing}`, `the one turn at which every divergence first differed: byModel / firstDivergingTurn is non-zero only at index ${turns[0] - 1}, and index 0 is turn 1`, { unit: 'turn' });
	}
	const ordinal = (turn: number) => ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'][turn] ?? `${turn}th`;
	const withDivergence = diverged.filter(model => model.count > 0);
	const where = turns.length === 1 ? `at the ${ordinal(turns[0])} turn` : `at turns ${turns.map(turn => `${ordinal(turn)} (${int(turnCounts.get(turn) ?? 0)})`).join(', ')}`;
	const whose = withDivergence.length === 1 ? `all of the ${withDivergence[0].model.replace(/^qwen2\.5-coder:/, '').toUpperCase()}` : withDivergence.map(model => `${int(model.count)} of ${model.model}`).join(', ');
	const sources = runtime === divergences ? 'all the runtime\'s' : `${int(runtime)} the runtime's and ${int(harness)} the harness's`;
	blocks.set('a5-determinism', `Repaired text, both models, the first ${int(tasks)} of H-2's tasks, ${int(repetitions)} repetitions: ${int(runs)} runs, on application revision \`${revisions('2026-11-26-determinism-edits').map(entry => entry.slice(0, 11)).join(', ')}\`. ${int(units)} units made an edit call in their first repetition. ${int(identical)} of their ${int(comparisons)} repetitions were the same trajectory as the first: ${dec(share, 1)}% ${range(interval('a5.determinism.editingShare'), 1, '%')}, so on H-6's registered thresholds the answer is ${verdict}. Over all ${int(allComparisons)} comparisons, ${int(allIdentical)} were identical, which decides nothing. ${divergences === 0 ? 'No comparison diverged.' : `The ${int(divergences)} divergences are ${sources}, ${whose} and first differ ${where} (turn 1 is the first request); ${changed === 0 ? 'none changed the outcome' : `${int(changed)} changed the outcome`}${harness === 0 ? '; none is the harness\'s' : ''}.`}`);

	const forced = '2026-11-26-eviction-forced/forced-eviction.json';
	const policies = [['oldest', 0], ['block', 1], ['placeholder', 2]] as const;
	for (const [policy, index] of policies) {
		const policyRuns = from(`a5.eviction.${policy}.runs`, forced, ['policies', index, 'runs'], { analysis: 'forced-eviction' });
		from(`a5.eviction.${policy}.evicted`, forced, ['policies', index, 'runsThatEvicted'], { analysis: 'forced-eviction', denominator: policyRuns });
		from(`a5.eviction.${policy}.succeeded`, forced, ['policies', index, 'succeeded'], { analysis: 'forced-eviction', denominator: policyRuns });
		from(`a5.eviction.${policy}.editOnRecord`, forced, ['policies', index, 'editOnRecord'], { analysis: 'forced-eviction', denominator: policyRuns, note: 'a staged edit: an entry of edits with ok true' });
	}
	for (const [policy, index] of [['block', 0], ['placeholder', 1]] as const) {
		from(`a5.eviction.${policy}.pairedUnits`, forced, ['conditions', index, 'pairedUnits'], { analysis: 'forced-eviction' });
	}
	const contextTokens = registered('a5.eviction.contextTokens', 3584, 'a context of 3,584 tokens', 'tokens');
	const forcedRecords = from('a5.eviction.records', forced, ['records'], { analysis: 'forced-eviction' });
	const same = (key: string) => {
		const values = policies.map(([policy]) => value(`a5.eviction.${policy}.${key}`));
		return values.every(entry => entry === values[0]) ? `${int(values[0])}` : policies.map(([policy], index) => `${int(values[index])} (${policy})`).join(', ');
	};
	const forcedTasks = recount('a5.eviction.tasks', new Set(readJsonLines(`${RESULTS}/2026-11-26-eviction-forced/results.jsonl`).map(row => field(row, 'task'))).size, `${RESULTS}/2026-11-26-eviction-forced/results.jsonl`, 'distinct tasks');
	const succeededAll = policies.reduce((sum, [policy]) => sum + value(`a5.eviction.${policy}.succeeded`), 0);
	// The fixed words of the paragraph below hold only while these do; a change in the data has to change the words.
	const conditions = asArray(field(readJson(`${RESULTS}/${forced}`), 'conditions'), forced);
	const wordsHold = succeededAll === 0
		&& conditions.every(condition => asNumber(field(field(condition, 'successDifference'), 'value'), forced) === 0 && asNumber(field(condition, 'pairedUnits'), forced) === value('a5.eviction.block.pairedUnits'))
		&& value('a5.eviction.block.editOnRecord') >= value('a5.eviction.oldest.editOnRecord');
	if (!wordsHold) {
		problems.push(`${RESULTS}/${forced}: the generated paragraph a5-eviction says no run succeeded, both conditions are a zero difference on the same paired units, and block staged no fewer edits than oldest-first; the data no longer say that`);
	}
	blocks.set('a5-eviction', `H-9's three policies with repaired text at a context of ${int(contextTokens)} tokens, both models, the first ${int(forcedTasks)} of H-2's tasks: ${int(forcedRecords)} runs, on application revision \`${revisions('2026-11-26-eviction-forced').map(entry => entry.slice(0, 11)).join(', ')}\`. Each policy evicted in ${same('evicted')} of its ${same('runs')} runs, not in every run as the design expected: most of the others answered right after reading the file, at their second request, and the rest fitted by cutting the newest result short and dropping the workspace context, which the analysis does not count as eviction. ${succeededAll === 0 ? 'No run of any policy reproduced a task' : `${int(succeededAll)} runs reproduced a task`}, and each policy had ${same('editOnRecord')} runs with a staged edit. On the ${int(value('a5.eviction.block.pairedUnits'))} paired units that evicted under both a cache-aware policy and oldest-first, the success difference is zero, which is a floor: the registered condition holds only vacuously, as it did before, now with eviction occurring. Block eviction staged no fewer edits than oldest-first on these runs; whether it costs task success is still not measured, because nothing succeeded.`);
}

// ---------------------------------------------------------------------------------------------
// Operator-based mutation of the guard modules (not a registered hypothesis; separate from H-1)
// ---------------------------------------------------------------------------------------------

const OPERATOR_MUTATION = `${DATA}/operator-mutation.json`;
const TRIAGE = 'test/onyx/mutation/triage.json';
type TriageVerdict = 'killed by a new test' | 'equivalent' | 'gap';
const TRIAGE_VERDICTS: readonly TriageVerdict[] = ['killed by a new test', 'equivalent', 'gap'];

/**
 * The table, the one-sentence summary and the survivors' triage of the operator-based mutation run, from
 * `data/operator-mutation.json` (written by `node test/onyx/mutation/run.mts`, not by this script) and the
 * hand-written triage of each survivor in `test/onyx/mutation/triage.json`. Counts are checked to add up, and
 * every survivor has to have a triage verdict that agrees with what its rerun found.
 */
function buildOperatorMutation(): void {
	const record = readJson(OPERATOR_MUTATION);
	const triage = readJson(TRIAGE);
	const files = asArray(field(record, 'files'), OPERATOR_MUTATION);
	const fraction = asNumber(field(record, 'fraction'), OPERATOR_MUTATION);
	const rows: string[][] = [];
	const total = { generated: 0, sampled: 0, invalid: 0, killed: 0, survived: 0, timeout: 0, killedAfter: 0, equivalent: 0, gap: 0 };
	const byVerdict = new Map<string, Map<TriageVerdict, number>>();
	const seen = new Set<string>();
	const percent = (part: number, whole: number) => whole === 0 ? NaN : round(100 * part / whole, 1);
	for (const row of files) {
		const file = asString(field(row, 'file'), OPERATOR_MUTATION);
		const count = (name: string) => asNumber(field(row, name), `${OPERATOR_MUTATION} ${file}`);
		const [generated, sampled, invalid, killed, survived, timeout] = ['generated', 'sampled', 'invalid', 'killed', 'survived', 'timeout'].map(count);
		if (invalid + killed + survived + timeout !== sampled || sampled > generated) {
			problems.push(`${OPERATOR_MUTATION}: ${file}: invalid, killed, survived and timeout do not add up to the ${sampled} mutants run`);
		}
		const survivors = asArray(field(row, 'survivors'), OPERATOR_MUTATION);
		if (survivors.length !== survived) {
			problems.push(`${OPERATOR_MUTATION}: ${file}: ${survived} survived but ${survivors.length} survivors are listed`);
		}
		let killedAfter = 0;
		let equivalent = 0;
		let gap = 0;
		for (const survivor of survivors) {
			const key = `${file}#${asString(field(survivor, 'id'), OPERATOR_MUTATION)}`;
			seen.add(key);
			const operator = asString(field(survivor, 'operator'), OPERATOR_MUTATION);
			const entry = isObject(triage) ? triage[key] : undefined;
			const verdict = entry === undefined ? undefined : field(entry, 'verdict');
			const after = field(survivor, 'after');
			if (typeof verdict !== 'string' || !TRIAGE_VERDICTS.includes(verdict as TriageVerdict) || typeof field(entry!, 'reason') !== 'string' || !String(field(entry!, 'reason')).trim()) {
				problems.push(`${TRIAGE}: the survivor ${key} has no verdict (${TRIAGE_VERDICTS.join(', ')}) with a reason`);
				continue;
			}
			// A rerun that times out is detected, as it is in the score before.
			const detectedAfter = after === 'killed' || after === 'timeout';
			if ((verdict === 'killed by a new test') !== detectedAfter) {
				problems.push(`${TRIAGE}: ${key} is "${verdict}" but its rerun after the added tests says ${after === undefined ? 'nothing (run node test/onyx/mutation/run.mts --rerun-survivors)' : `"${String(after)}"`}`);
			}
			killedAfter += detectedAfter ? 1 : 0;
			equivalent += verdict === 'equivalent' ? 1 : 0;
			gap += verdict === 'gap' ? 1 : 0;
			const counts = byVerdict.get(operator) ?? new Map<TriageVerdict, number>();
			counts.set(verdict as TriageVerdict, (counts.get(verdict as TriageVerdict) ?? 0) + 1);
			byVerdict.set(operator, counts);
		}
		const valid = sampled - invalid;
		rows.push([`\`${file.replace('src/vs/workbench/contrib/onyx/', '')}\``, int(generated), int(sampled), int(invalid), int(killed), int(timeout), int(survived), dec(percent(killed + timeout, valid), 1), int(killedAfter), int(equivalent), int(gap), dec(percent(killed + timeout + killedAfter, valid), 1)]);
		Object.assign(total, { generated: total.generated + generated, sampled: total.sampled + sampled, invalid: total.invalid + invalid, killed: total.killed + killed, survived: total.survived + survived, timeout: total.timeout + timeout, killedAfter: total.killedAfter + killedAfter, equivalent: total.equivalent + equivalent, gap: total.gap + gap });
	}
	if (isObject(triage)) {
		for (const key of Object.keys(triage)) {
			if (!seen.has(key)) {
				problems.push(`${TRIAGE}: ${key} is not a survivor of ${OPERATOR_MUTATION}`);
			}
		}
	}
	const source = OPERATOR_MUTATION;
	const how = (what: string) => `${what}, summed over the files of ${OPERATOR_MUTATION}`;
	recount('opmut.files', files.length, source, 'files mutated');
	const generated = recount('opmut.generated', total.generated, source, how('generated'));
	const sampled = recount('opmut.sampled', total.sampled, source, how('sampled: the mutants run'), { denominator: generated });
	const fractionShown = recount('opmut.fraction', round(100 * fraction, 1), source, 'fraction: the share of each file\'s mutants run, times 100 (at least minimumPerFile a file)', { unit: 'percent' });
	const invalid = recount('opmut.invalid', total.invalid, source, how('invalid: does not type-check'), { denominator: sampled });
	const valid = sampled - invalid;
	recount('opmut.valid', valid, source, 'sampled less invalid');
	const detected = recount('opmut.detected', total.killed + total.timeout, source, how('killed and timeout'), { denominator: valid });
	recount('opmut.timeout', total.timeout, source, how('timeout: counted as detected'), { denominator: valid });
	const survived = recount('opmut.survived', total.survived, source, how('survived'), { denominator: valid });
	const before = recount('opmut.scoreBefore', percent(detected, valid), source, 'killed and timeout over the valid mutants (sampled less invalid), times 100, before the added tests', { unit: 'percent' });
	const killedAfter = recount('opmut.killedByAddedTests', total.killedAfter, source, 'survivors whose rerun after the added tests is killed or times out', { denominator: survived });
	const equivalent = recount('opmut.equivalent', total.equivalent, TRIAGE, 'survivors triaged as equivalent', { denominator: survived });
	const gaps = recount('opmut.gaps', total.gap, TRIAGE, 'survivors triaged as a gap: neither killed nor argued equivalent', { denominator: survived });
	const after = recount('opmut.scoreAfter', percent(detected + killedAfter, valid), source, 'killed, timeout and killed by the added tests, over the valid mutants, times 100', { unit: 'percent' });
	const afterWithoutEquivalents = recount('opmut.scoreAfterWithoutEquivalents', percent(detected + killedAfter, valid - equivalent), source, 'as opmut.scoreAfter, with the survivors argued equivalent taken out of the denominator', { unit: 'percent' });
	rows.push(['**All**', int(generated), int(sampled), int(invalid), int(total.killed), int(total.timeout), int(survived), dec(before, 1), int(killedAfter), int(equivalent), int(gaps), dec(after, 1)]);
	blocks.set('operator-mutation', [
		table(['File', 'Generated', 'Run', 'Invalid', 'Killed', 'Timeout', 'Survived', 'Score before, %', 'Killed by added tests', 'Equivalent', 'Gap', 'Score after, %'], rows),
		'',
		`A score is killed and timed-out mutants over the valid ones (run less invalid). ${fraction >= 1 ? 'Every mutant was run.' : `A seeded sample of ${dec(fractionShown, 1)}% of each file's mutants was run, at least ${int(asNumber(field(record, 'minimumPerFile'), OPERATOR_MUTATION))} a file, seed ${int(asNumber(field(record, 'seed'), OPERATOR_MUTATION))}: ${int(sampled)} of ${int(generated)}.`} With the survivors argued equivalent left out of the denominator, the score after is ${dec(afterWithoutEquivalents, 1)}%.`,
	].join('\n'));
	const operators = [...byVerdict.keys()].sort();
	blocks.set('operator-mutation-survivors', table(['Operator', ...TRIAGE_VERDICTS.map(verdict => verdict.charAt(0).toUpperCase() + verdict.slice(1))], operators.map(operator => [operator, ...TRIAGE_VERDICTS.map(verdict => int(byVerdict.get(operator)?.get(verdict) ?? 0))])));
	blocks.set('operator-mutation-summary', `Operator mutation of ${int(files.length)} guard module${files.length === 1 ? '' : 's'}, a separate measure from H-1 with mutants no person chose: ${int(detected)} of ${int(valid)} valid mutants were detected by the existing tests (${dec(before, 1)}%), ${int(killedAfter)} more by tests added for them (${dec(after, 1)}%); ${int(equivalent)} survivors are argued equivalent and ${int(gaps)} are open gaps.${fraction >= 1 ? '' : ` A seeded sample: ${int(sampled)} of ${int(generated)} mutants.`}`);
}

// ---------------------------------------------------------------------------------------------
// The results-at-a-glance figure (docs/research/data/README.md, "Shared field names")
// ---------------------------------------------------------------------------------------------

/** Figures written beside the data files, by repository-relative path; compared under --check like them. */
const figureFiles = new Map<string, string>();

const GLANCE_FIGURES = { light: 'docs/images/research-glance-light.svg', dark: 'docs/images/research-glance-dark.svg' } as const;

/** A share of a committed analysis, `{ count, share: { value, low, high } }`, with its denominator. */
function shareOf(entry: Json, of: number, where: string): IGlanceShare {
	const share = field(entry, 'share');
	return { count: asNumber(field(entry, 'count'), where), of, value: asNumber(field(share, 'value'), where), low: asNumber(field(share, 'low'), where), high: asNumber(field(share, 'high'), where) };
}

/** A `test-scored.json` share, checked field by field: the schema is shared with the campaign that writes it. */
function testScoredShare(entry: Json, runs: number, where: string): IGlanceShare {
	const share: IGlanceShare = { count: asNumber(field(entry, 'count'), where), of: asNumber(field(entry, 'of'), where), value: asNumber(field(entry, 'value'), where), low: asNumber(field(entry, 'low'), where), high: asNumber(field(entry, 'high'), where) };
	if (share.of !== runs || share.count > share.of || !(share.low <= share.value + 1e-12 && share.value <= share.high + 1e-12) || share.low < 0 || share.high > 1 || Math.abs(share.value - share.count / Math.max(1, share.of)) > 1e-9) {
		problems.push(`${where}: the share ${JSON.stringify(share)} is not a count of ${runs} runs with its interval`);
	}
	return share;
}

function buildGlance(rows: readonly IHypothesisRow[]): void {
	const value = (id: string) => {
		const found = numbers.find(entry => entry.id === id);
		if (!found) {
			throw new Error(`glance: no number ${id}`);
		}
		return found;
	};
	const measured = (id: string, label?: string) => {
		const found = value(id);
		return { ...(label ? { label } : {}), value: found.value, low: found.interval?.[0] ?? null, high: found.interval?.[1] ?? null, id };
	};
	const ofText = (id: string) => `${int(value(id).value)} of ${int(value(id).denominator ?? NaN)}`;
	const h1Score = registered('registered.h1.mutationScore', 100, 'mutation score 100%', 'percent');
	const h3Points = registered('registered.h3.applyRateDifference', 2, 'lower than the fuzzy comparator\'s by at least 2 percentage points', 'percentage points');
	type Spec = Omit<IGlanceHypothesis, 'id' | 'verdict' | 'source'>;
	const specs: Record<string, Spec> = {
		'H-1': { measure: 'mutants killed at a seed', unit: 'percent', axis: [0, 100], threshold: { kind: 'atLeast', on: 'value', value: h1Score, id: 'registered.h1.mutationScore' }, measured: [measured('h1.seededScore')], floor: null },
		'H-2': { measure: 'protocol\'s share of task success', unit: 'count', axis: [0, 1], threshold: null, measured: [], floor: { kind: 'floor', says: `${ofText('h2.exact')} runs reproduced a task`, id: 'h2.exact' } },
		'H-3': { measure: 'edits placed: fuzzy less exact', unit: 'points', axis: [0, 35], threshold: { kind: 'atLeast', on: 'value', value: h3Points, id: 'registered.h3.applyRateDifference' }, measured: [measured('h3.fuzzyLessExact')], floor: null },
		'H-4': { measure: 'refusals, anchors less free-form', unit: 'count', axis: [0, 1], threshold: null, measured: [], floor: { kind: 'no pairs', says: `${ofText('h4.pairedTasks')} tasks with an edit call in both arms`, id: 'h4.pairedTasks' } },
		'H-5': { measure: 'score: grounded less ungrounded', unit: 'score', axis: [0, 0.06], threshold: { kind: 'atLeast', on: 'value', value: value('registered.h5.minimumDifference').value, id: 'registered.h5.minimumDifference' }, measured: [measured('h5.difference')], floor: null },
		'H-6': { measure: 'trajectories repeated exactly', unit: 'percent', axis: [50, 100], threshold: { kind: 'atLeast', on: 'value', value: value('registered.h6.identicalShare').value, id: 'registered.h6.identicalShare' }, measured: [measured('h6.second.identicalShare')], floor: null },
		'H-7': { measure: 'rankings differ by repository', unit: 'count', axis: [0, 1], threshold: null, measured: [], floor: { kind: 'floor', says: `${ofText('h7.solvedAll')} tasks solved`, id: 'h7.solvedAll' } },
		'H-8': { measure: 'hunk confidence, AUROC', unit: 'auroc', axis: [0.25, 1], threshold: { kind: 'atLeast', on: 'low', value: value('registered.h8.aurocLowerBound').value, id: 'registered.h8.aurocLowerBound' }, measured: [measured('h8.agreement.auroc', 'agreement'), measured('h8.token-probability.auroc', 'token probability')], floor: null },
		'H-9': { measure: 'tokens re-processed, ratio', unit: 'ratio', axis: [0, 1], threshold: { kind: 'atMost', on: 'value', value: value('registered.h9.ratio').value, id: 'registered.h9.ratio' }, measured: [measured('h9.block-to-low-watermark.ratio')], floor: null },
		'H-10': { measure: 'energy per solved task', unit: 'count', axis: [0, 1], threshold: null, measured: [], floor: { kind: 'floor', says: `${ofText('h10.modelsWithASolvedTask')} models solved a task`, id: 'h10.modelsWithASolvedTask' } },
	};
	const hypotheses: IGlanceHypothesis[] = rows.map(row => {
		const spec = specs[row.id];
		if (!spec) {
			throw new Error(`glance: no row for ${row.id}`);
		}
		const recorded = asString(field(readJson(`${RESULTS}/${row.file}`), 'outcome'), row.file);
		const outcome = row.erratum?.outcome ?? recorded;
		if (!['supported', 'refuted', 'inconclusive'].includes(outcome)) {
			problems.push(`${row.file}: outcome "${outcome}" has no verdict in the figure`);
		}
		const verdict: Verdict = row.erratum && outcome === 'refuted' ? 'not supported as registered' : outcome === 'inconclusive' && spec.floor?.kind === 'floor' ? 'inconclusive at the floor' : outcome as Verdict;
		// What the figure draws has to agree with the verdict: a supported row's measurement meets the threshold drawn.
		if (verdict === 'supported' && spec.threshold) {
			const threshold = spec.threshold;
			const meets = spec.measured.every(entry => {
				const at = threshold.on === 'low' ? entry.low ?? NaN : entry.value;
				return threshold.kind === 'atLeast' ? at >= threshold.value : at <= threshold.value;
			});
			if (!meets) {
				problems.push(`glance: ${row.id} is supported but its measurement does not meet the threshold the figure draws`);
			}
		}
		return { id: row.id, measure: spec.measure, unit: spec.unit, axis: spec.axis, threshold: spec.threshold, measured: spec.measured, floor: spec.floor, verdict, source: `${RESULTS}/${row.file}` };
	});

	const protocolFile = '2026-11-26-protocol/protocol.json';
	const analysis = readJson(`${RESULTS}/${protocolFile}`);
	const protocol: IGlanceProtocol[] = [];
	// The 7B first: perModel is sorted by identifier, which puts the 1.5B first.
	for (const model of asArray(field(analysis, 'perModel'), protocolFile).slice().reverse()) {
		for (const arm of asArray(field(model, 'arms'), protocolFile)) {
			const runs = asNumber(field(arm, 'runs'), protocolFile);
			protocol.push({ campaign: '2026-11-26-protocol', model: asString(field(model, 'model'), protocolFile), protocol: asString(field(arm, 'arm'), protocolFile), scoredBy: 'line overlap', staged: shareOf(field(arm, 'editOnRecord'), runs, protocolFile), succeeded: shareOf(field(arm, 'success'), runs, protocolFile) });
		}
	}
	// The protocol comparison scored by tests (Amendment 6, A6.6); the other reruns compare configurations, not protocols.
	const testScored = ['2026-12-02-test-protocol'].filter(name => fs.existsSync(path.join(repoRoot, RESULTS, name, 'test-scored.json')));
	for (const campaign of testScored) {
		const file = `${campaign}/test-scored.json`;
		const scored = readJson(`${RESULTS}/${file}`);
		if (field(scored, 'schema') !== 'onyx.test-scored/1' || field(scored, 'campaign') !== campaign) {
			problems.push(`${RESULTS}/${file}: schema is not onyx.test-scored/1, or campaign is not ${campaign}`);
			continue;
		}
		for (const row of asArray(field(scored, 'rows'), file)) {
			const runs = asNumber(field(row, 'runs'), file);
			protocol.push({ campaign, model: asString(field(row, 'model'), file), protocol: asString(field(row, 'protocol'), file), scoredBy: 'tests', staged: testScoredShare(field(row, 'staged'), runs, file), succeeded: testScoredShare(field(row, 'testsPassed'), runs, file) });
		}
	}
	const glance: IGlance = {
		generatedBy: SELF,
		what: 'The data of the results-at-a-glance figure (docs/images/research-glance-light.svg and -dark.svg). Field names: docs/research/data/README.md. Every hypothesis value is a number of numbers.json, named by id; every share is read from the analysis of the campaign named.',
		hypotheses,
		protocol,
		pendingTestScored: testScored.length ? null : 'Success scored by running tests (Amendment 6): no campaign yet. Its rows appear here when one writes test-scored.json.',
	};
	dataFiles.set('glance.json', serialize(glance as unknown as Json));
	figureFiles.set(GLANCE_FIGURES.light, renderGlance(glance, 'light'));
	figureFiles.set(GLANCE_FIGURES.dark, renderGlance(glance, 'dark'));
}

try {
	if (!skipAnalyses) {
		runAnalyses(temporary);
	}
	buildRegistered();
	buildInvariants();
	buildMethods();
	const counts = buildCampaigns();
	const rows = [buildH1(), buildH2(), ...buildEdits(), buildH6(), buildH7(), buildH8(), buildH9(), buildH10()];
	buildHypotheses(rows);
	buildInjection();
	buildTaskSet();
	buildTotals(counts);
	buildLimits();
	buildAmendment5();
	buildGlance(rows);
	buildOperatorMutation();
	buildAmendment6();
	buildData();

	const numbersText = serialize({
		generatedBy: SELF,
		what: 'Every number docs/research/REPORT.md and the README\'s Research section may quote. `source` is repository-relative; `path` is the place in it, or how it was counted; `derivation` is explained at the head of test/onyx/lab/make-report.mts.',
		analyses: ANALYSES.map(analysis => ({ name: analysis.name, command: analysis.display, run: analysis.slow ? `only by \`${SELF} --slow\`` : 'on every run without --skip-analyses', outputsComparedByteForByte: analysis.outputs.map(([, committed]) => committedPath(committed)) })),
		notCheckedAsNumbers: ALLOWLIST.map(allowed => allowed.what).concat(['a number that begins a heading', 'the number of an ordered list item', 'the ordinals "first" and "second"', 'number words other than ordinals, such as "four"', 'anything in a code span, a code block or a link target']),
		bindings: 'A single-digit numeral or an ordinal in the prose is followed by <!-- n:<id> --> naming its number here; an "N of M" must match one number\'s value and denominator.',
		numbers: numbers.map(entry => ({ ...entry })) as Json,
	});

	const known = numbers.flatMap(entry => [entry.value, ...(entry.denominator === undefined ? [] : [entry.denominator]), ...(entry.interval ?? [])]);
	if (!fs.existsSync(reportPath)) {
		problems.push(`${reportPath} does not exist`);
	} else {
		const report = fs.readFileSync(reportPath, 'utf8');
		const filled = fillBlocks(report);
		if (check) {
			if (filled !== report) {
				const before = report.split('\n');
				const line = filled.split('\n').findIndex((text, index) => text !== before[index]);
				problems.push(`${path.basename(reportPath)}: a generated table is not what the committed data gives (first difference at line ${line + 1}); run ${SELF}`);
			}
		} else if (filled !== report) {
			fs.writeFileSync(reportPath, filled);
		}
		problems.push(...unsourced(path.basename(reportPath), filled.split('\n'), 1, known));
	}
	if (fs.existsSync(readmePath)) {
		const readme = fs.readFileSync(readmePath, 'utf8');
		const filledReadme = fillBlocks(readme, path.basename(readmePath), false);
		if (check) {
			if (filledReadme !== readme) {
				problems.push(`${path.basename(readmePath)}: a generated block is not what the committed data gives; run ${SELF}`);
			}
		} else if (filledReadme !== readme) {
			fs.writeFileSync(readmePath, filledReadme);
		}
		const lines = filledReadme.split('\n');
		const start = lines.findIndex(line => /^## Research\b/.test(line));
		if (start !== -1) {
			const length = lines.slice(start + 1).findIndex(line => /^## /.test(line));
			problems.push(...unsourced(path.basename(readmePath), lines.slice(start, length === -1 ? undefined : start + 1 + length), start + 1, known));
		}
	}

	const outputs: [string, string][] = [[numbersPath, numbersText], ...[...dataFiles].map(([name, text]): [string, string] => [path.join(repoRoot, DATA, name), text]), ...[...figureFiles].map(([name, text]): [string, string] => [path.join(repoRoot, name), text])];
	for (const [file, text] of outputs) {
		if (check) {
			if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) {
				problems.push(`${path.relative(repoRoot, file) || file} is not what the committed data gives; run ${SELF}`);
			}
		} else {
			fs.mkdirSync(path.dirname(file), { recursive: true });
			fs.writeFileSync(file, text);
		}
	}

	const ran = skipAnalyses ? 'no analysis run (--skip-analyses)' : `${ANALYSES.filter(analysis => slow || !analysis.slow).length} of ${ANALYSES.length} analyses run and compared with the committed outputs`;
	if (problems.length > 0) {
		for (const problem of problems) {
			console.error(problem);
		}
		console.error(`make-report: ${problems.length} problem${problems.length === 1 ? '' : 's'}; ${ran}`);
		exitCode = 1;
	} else {
		console.log(`make-report: ${check ? 'checked' : 'wrote'} ${numbers.length} numbers, ${blocks.size} tables and ${dataFiles.size} indexes; ${ran}`);
	}
} finally {
	fs.rmSync(temporary, { recursive: true, force: true });
}
process.exit(exitCode);
