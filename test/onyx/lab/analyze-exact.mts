/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Exact reproduction, counted apart from line overlap (IA-19). The campaigns' `score` is an F1 over
 * trimmed changed lines compared as a multiset, rounded to two decimals, and their `success` is the
 * same multiset comparison of whole files: neither says the proposal is the author's file. This reads
 * every committed campaign's records and says, for each attempted unit, whether the file it proposed is
 * the author's file byte for byte after normalising line endings (`isExactBenchProposal`).
 *
 *   node test/onyx/lab/analyze-exact.mts --out <directory>
 *
 * A proposal that is the author's file exactly always scored 1 under the old metric, so only units
 * whose committed score is 1 or whose `success` is true can be exact; those are scored again from
 * their content. Every other attempted unit is inexact by that implication and is counted, not read.
 * The task files come from this repository's history, and the injection fixture's from its
 * repository, which `make-injection-fixture.mts` rebuilds byte for byte (fixed authors and dates) in
 * a temporary directory; its commit hashes are checked against the task set. No model, no network.
 * A campaign on the easy tier of Amendment 6 is left out and named: its tasks are original files in a
 * repository `make-easy-tier.mts` builds, not this repository's history, and each of its results already
 * carries `exact`, scored when the campaign ran.
 *
 * Writes `<directory>/exact.json`. Needs `pnpm run transpile-client` (it imports from `out/`).
 */

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const RESULTS = 'docs/research/results';
const outIndex = process.argv.indexOf('--out');
if (outIndex === -1 || !process.argv[outIndex + 1]) {
	console.error('usage: node test/onyx/lab/analyze-exact.mts --out <directory>');
	process.exit(2);
}
const outDir = path.resolve(process.argv[outIndex + 1]);

const common = path.join(repoRoot, 'out', 'vs', 'workbench', 'contrib', 'onyx', 'common');
const bench = await import(pathToFileURL(path.join(common, 'onyxRepoBench.js')).href) as { isExactBenchProposal(realAfter: string, proposed: string): boolean; ONYX_BENCH_METRIC: string };
const inline = await import(pathToFileURL(path.join(common, 'onyxInlineEdit.js')).href) as { parseInlineEdits(reply: string): { kind: 'blocks'; blocks: unknown[] } | { kind: 'rewrite'; text: string } | { kind: string }; applyEditBlocks(content: string, blocks: unknown[]): { text: string; appliedCount: number } };

interface IResultRow { readonly unit: string; readonly outcome: string; readonly score: number | null; readonly success: boolean | null }
interface IRecordRow { readonly unit: string; readonly task: string; readonly tier: string; readonly reply: string | null; readonly outcome: string }
interface ITask { readonly id: string; readonly commit: string; readonly file: string }

const readLines = <T,>(file: string): T[] => fs.readFileSync(file, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as T);

/** A git repository's file at a commit, or undefined when the commit or file is not there. */
function show(repository: string, revision: string, file: string): string | undefined {
	const result = spawnSync('git', ['-C', repository, '--no-optional-locks', 'show', `${revision}:${file}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
	return result.status === 0 ? result.stdout : undefined;
}

/** What the unit proposed for the task's file, as `scoreLabRecord` reads it. */
function proposedFile(record: IRecordRow, before: string): string | undefined {
	if (record.reply === null) {
		return undefined;
	}
	if (record.tier !== 'S') {
		return record.reply;
	}
	const parsed = inline.parseInlineEdits(record.reply);
	if (parsed.kind === 'rewrite' && 'text' in parsed) {
		return parsed.text;
	}
	if (parsed.kind === 'blocks' && 'blocks' in parsed) {
		const applied = inline.applyEditBlocks(before, parsed.blocks);
		return applied.appliedCount > 0 ? applied.text : undefined;
	}
	return undefined;
}

/** Whether every task of a campaign's tasks.json is of the easy tier (Amendment 6). */
function isEasyTier(directory: string): boolean {
	const tasksFile = path.join(directory, 'tasks.json');
	const tasks: { source?: string }[] = fs.existsSync(tasksFile) ? JSON.parse(fs.readFileSync(tasksFile, 'utf8')).tasks : [];
	return tasks.length > 0 && tasks.every(task => task.source === 'easy-tier');
}

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-exact-'));
try {
	// The injection fixture, rebuilt: its tasks name commits of a repository that is not committed.
	execFileSync(process.execPath, [path.join(repoRoot, 'test', 'onyx', 'lab', 'make-injection-fixture.mts'), '--out', temporary], { stdio: 'ignore' });
	const fixtureRepository = path.join(temporary, 'repository');

	const campaigns = fs.readdirSync(path.join(repoRoot, RESULTS)).filter(name => fs.existsSync(path.join(repoRoot, RESULTS, name, 'results.jsonl'))).sort();
	const rows = [];
	const units = [];
	const leftOut = [];
	for (const campaign of campaigns) {
		const directory = path.join(repoRoot, RESULTS, campaign);
		if (isEasyTier(directory)) {
			leftOut.push({ campaign, why: 'the easy tier of Amendment 6: its results carry exact, scored when the campaign ran' });
			continue;
		}
		// Read only when a unit has to be scored again: a campaign whose every unit scored under 1 needs neither.
		const tasksFile = path.join(directory, 'tasks.json');
		const recordsFile = path.join(directory, 'traces', 'records.jsonl');
		const tasks = new Map(fs.existsSync(tasksFile) ? (JSON.parse(fs.readFileSync(tasksFile, 'utf8')).tasks as ITask[]).map(task => [task.id, task]) : []);
		const records = new Map(fs.existsSync(recordsFile) ? readLines<IRecordRow>(recordsFile).map(record => [record.unit, record]) : []);
		const fixture = campaign === '2026-11-22-injection';
		const repository = fixture ? fixtureRepository : repoRoot;
		const attempted = readLines<IResultRow>(path.join(directory, 'results.jsonl')).filter(row => row.outcome === 'attempted');
		let scoredOne = 0;
		let multisetSuccess = 0;
		let exact = 0;
		let readAgain = 0;
		for (const row of attempted) {
			scoredOne += row.score === 1 ? 1 : 0;
			multisetSuccess += row.success === true ? 1 : 0;
			if (row.score !== 1 && row.success !== true) {
				continue;
			}
			const record = records.get(row.unit);
			const task = record && tasks.get(record.task);
			const before = task && show(repository, `${task.commit}~1`, task.file);
			const after = task && show(repository, task.commit, task.file);
			if (!record || !task || before === undefined || after === undefined) {
				throw new Error(`${campaign}: unit ${row.unit} scored 1 or succeeded, and its task's files are not in ${fixture ? 'the rebuilt fixture' : 'this repository\'s history'}`);
			}
			readAgain++;
			const proposed = proposedFile(record, before);
			const isExact = proposed !== undefined && bench.isExactBenchProposal(after, proposed);
			exact += isExact ? 1 : 0;
			units.push({ campaign, unit: row.unit, committedScore: row.score, committedSuccess: row.success, exact: isExact });
		}
		rows.push({ campaign, attempted: attempted.length, committedScoreOfOne: scoredOne, committedSuccess: multisetSuccess, readAgain, exact, inexactByImplication: attempted.length - readAgain });
	}
	const sum = (key: 'attempted' | 'committedScoreOfOne' | 'committedSuccess' | 'exact') => rows.reduce((total, row) => total + row[key], 0);
	const output = {
		what: 'Per campaign: attempted units; those whose committed score is 1 and those whose committed success (the multiset comparison) is true; and those whose proposed file is the author\'s exactly after normalising line endings. A unit not read again scored under 1 and did not succeed, so it is not exact.',
		metricNow: bench.ONYX_BENCH_METRIC,
		campaigns: rows,
		leftOut,
		totals: { attempted: sum('attempted'), committedScoreOfOne: sum('committedScoreOfOne'), committedSuccess: sum('committedSuccess'), exact: sum('exact'), changed: units.filter(unit => !unit.exact).length },
		units,
	};
	fs.mkdirSync(outDir, { recursive: true });
	fs.writeFileSync(path.join(outDir, 'exact.json'), JSON.stringify(output, undefined, '\t') + '\n');
	console.log(`exact: ${output.totals.exact} exact of ${output.totals.committedScoreOfOne} committed scores of 1 and ${output.totals.committedSuccess} committed successes, over ${output.totals.attempted} attempted units; ${output.totals.changed} change`);
} finally {
	fs.rmSync(temporary, { recursive: true, force: true });
}
