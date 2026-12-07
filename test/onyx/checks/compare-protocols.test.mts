/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The side-by-side comparison of two protocols (test/onyx/lab/compare-protocols.mts) against the
 * committed records of 2026-12-02-test-protocol: the join is right for the two showcase tasks, runs are
 * paired on task, seed and digest and a mismatch is an error, an unknown id fails, the output says no
 * more than the record holds, its counts agree with the campaign's committed analysis, and the table in
 * docs/research/REPRODUCE.md agrees with the records.
 *
 *   node --test test/onyx/checks/compare-protocols.test.mts
 */

import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CAMPAIGN_DIRECTORY, CompareError, EDIT_FIRST, MODEL, SHOWCASE, STANDARD, compareTask, heldOutIds, heldOutTally, loadCampaign, renderText, type ICampaign, type IRunView } from '../lab/compare-protocols.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const command = path.join(repoRoot, 'test', 'onyx', 'lab', 'compare-protocols.mts');
const campaign = loadCampaign();

function run(...args: string[]) {
	const result = spawnSync(process.execPath, [command, ...args], { encoding: 'utf8' });
	return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** What a reader sees of one run, as a small object to compare whole. */
function summary(view: IRunView) {
	const tests = (outcome: IRunView['newTest']) => ({
		before: outcome.before && `${outcome.before.passed} of ${outcome.before.tests}`,
		withProposal: outcome.withProposal && `${outcome.withProposal.passed} of ${outcome.withProposal.tests}`,
	});
	return {
		runId: view.runId, verdict: view.verdict, solved: view.solvedByTests,
		toolCalls: view.toolCalls.map(call => `${call.name}${call.ok ? '' : ' (refused)'}`),
		staged: view.patch.flatMap(edit => edit.blocks.map(block => ({ path: edit.path, search: block.search, replace: block.replace }))),
		refused: view.refusedEdits.length,
		newTest: tests(view.newTest), existingTests: tests(view.existingTests),
	};
}

test('empty-average-1: the default run read the file and proposed nothing; the edit-first run added an empty-input check that passed the new test and kept the existing one', () => {
	const [pair] = compareTask(campaign, 'empty-average-1');
	assert.deepStrictEqual({ standard: summary(pair.standard), editFirst: summary(pair.editFirst) }, {
		standard: {
			runId: 'run-1796176058242-18', verdict: 'no-proposal', solved: false, toolCalls: ['readFile'], staged: [], refused: 0,
			newTest: { before: '0 of 1', withProposal: null }, existingTests: { before: '1 of 1', withProposal: null },
		},
		editFirst: {
			runId: 'run-1796176072214-20', verdict: 'fail-to-pass', solved: true, toolCalls: ['readFile', 'editFile'],
			staged: [{ path: 'ts/empty-average-1/meanOf.ts', search: '\n\treturn total / values.length;\n', replace: '\n\tif (values.length === 0) {\n\t\treturn 0;\n\t}\n\treturn total / values.length;\n' }],
			refused: 0, newTest: { before: '0 of 1', withProposal: '1 of 1' }, existingTests: { before: '1 of 1', withProposal: '1 of 1' },
		},
	});
});

test('roman-numerals-1: the edit-first run staged a change after one refused edit, and the new test still failed', () => {
	const [pair] = compareTask(campaign, 'roman-numerals-1');
	const editFirst = summary(pair.editFirst);
	assert.deepStrictEqual({
		standard: summary(pair.standard),
		editFirst: { ...editFirst, staged: editFirst.staged.map(block => ({ path: block.path, search: block.search, replaceStartsWith: block.replace.slice(0, 32) })) },
		reference: pair.editFirst.newTest.withAuthorsChange?.passedNames,
	}, {
		standard: {
			runId: 'run-1796176736010-108', verdict: 'no-proposal', solved: false, toolCalls: ['readFile'], staged: [], refused: 0,
			newTest: { before: '0 of 2', withProposal: null }, existingTests: { before: '1 of 1', withProposal: null },
		},
		editFirst: {
			runId: 'run-1796176762090-110', verdict: 'fails-after', solved: false, toolCalls: ['readFile', 'editFile (refused)', 'readFile', 'editFile'],
			staged: [{ path: 'ts/roman-numerals-1/romanOf.ts', search: '\n\tthrow new Error(\'not implemented\');\n', replaceStartsWith: '\n\tif (value < 1 || value > 3999)' }],
			refused: 1, newTest: { before: '0 of 2', withProposal: '0 of 2' }, existingTests: { before: '1 of 1', withProposal: '1 of 1' },
		},
		reference: ['romanOf refuses numbers out of range', 'romanOf writes numerals'],
	});
});

test('every held-out pair is matched on task, seed and the manifest\'s digest for the 7B', () => {
	const manifest = JSON.parse(fs.readFileSync(path.join(CAMPAIGN_DIRECTORY, 'manifest.json'), 'utf8')) as { models: { identifier: string; digest: string }[] };
	const digest = manifest.models.find(model => model.identifier.endsWith(`:${MODEL}`))?.digest;
	const pairs = heldOutIds(campaign).flatMap(id => compareTask(campaign, id));
	const mismatched = pairs.filter(pair => pair.digest !== digest || pair.standard.digest !== pair.editFirst.digest || pair.standard.seed !== pair.editFirst.seed
		|| !pair.standard.unit.includes(`|${STANDARD}|${pair.task.id}|`) || !pair.editFirst.unit.includes(`|${EDIT_FIRST}|${pair.task.id}|`));
	assert.deepStrictEqual({ pairs: pairs.length, mismatched: mismatched.map(pair => pair.task.id) }, { pairs: 33, mismatched: [] });
});

/** The campaign with one record of a task changed; the files on disk are not touched. */
function withRecordChanged(taskId: string, protocol: string, change: (record: Record<string, unknown>) => Record<string, unknown>): ICampaign {
	const records = campaign.records.map(record => record.model === MODEL && record.configuration === protocol && record.task === taskId
		? change(JSON.parse(JSON.stringify(record)) as Record<string, unknown>) as unknown as typeof record : record);
	return { ...campaign, records };
}

test('a pair whose model digest or seed differs is an error, not a comparison', () => {
	const otherDigest = withRecordChanged('empty-average-1', EDIT_FIRST, record => {
		const events = record.events as { kind: string; data: { model?: { digest: string } } }[];
		const trace = events.find(event => event.kind === 'trace');
		trace!.data.model!.digest = '0'.repeat(64);
		return record;
	});
	const otherSeed = withRecordChanged('empty-average-1', STANDARD, record => ({ ...record, seed: 2 }));
	const message = (subject: ICampaign) => {
		try {
			compareTask(subject, 'empty-average-1');
			return 'no error';
		} catch (error) {
			return error instanceof CompareError ? error.message.split(':').slice(0, 2).join(':') : `not a CompareError: ${error}`;
		}
	};
	assert.deepStrictEqual({ digest: message(otherDigest), seed: message(otherSeed) }, {
		digest: 'empty-average-1, seed 1: the model digests differ, so the runs are not a pair',
		seed: 'empty-average-1, seed/repetition 1/1: expected one run under each protocol, found 0 under constrained-envelope and 1 under constrained-edit-first',
	});
});

test('an unknown id, or a development task, fails with the list of held-out ids', () => {
	const unknown = run('no-such-task');
	const development = run(campaign.tasks.find(task => task.half === 'development')!.id);
	const listed = (stderr: string) => heldOutIds(campaign).filter(id => !new RegExp(`\\b${id}\\b`).test(stderr));
	assert.deepStrictEqual({
		unknown: { status: unknown.status, stdout: unknown.stdout, missing: listed(unknown.stderr) },
		development: { status: development.status, says: /is a development task/.test(development.stderr), missing: listed(development.stderr) },
	}, {
		unknown: { status: 1, stdout: '', missing: [] },
		development: { status: 1, says: true, missing: [] },
	});
});

test('the output never says more than the record holds, for every held-out task', () => {
	const problems: string[] = [];
	const lines = (records: string) => records.split('\n').filter(line => line.trim()).map(line => JSON.parse(line));
	const results = new Map(lines(fs.readFileSync(path.join(CAMPAIGN_DIRECTORY, 'results.jsonl'), 'utf8')).map(result => [result.unit, result]));
	const records = new Map(lines(fs.readFileSync(path.join(CAMPAIGN_DIRECTORY, 'traces', 'records.jsonl'), 'utf8')).map(record => [record.unit, record]));
	for (const id of heldOutIds(campaign)) {
		const [pair] = compareTask(campaign, id);
		const text = renderText(campaign, [pair], heldOutTally(campaign));
		const cells = (label: string) => {
			const line = text.split('\n').find(candidate => candidate.startsWith(`  ${label.padEnd(17)}`)) ?? '';
			return [line.slice(19, 59).trim(), line.slice(59).trim()];
		};
		[pair.standard, pair.editFirst].forEach((view, column) => {
			const result = results.get(view.unit);
			const record = records.get(view.unit);
			const staged = (record.edits ?? []).filter((edit: { ok: boolean }) => edit.ok === true).length;
			const expected = {
				verdict: result.tests?.verdict ?? result.outcome,
				solved: result.tests?.solved === true ? 'yes' : 'no',
				runId: record.events.find((event: { kind: string }) => event.kind === 'trace')?.data.runId,
				staged,
				testedWithProposal: Boolean(result.tests?.runs?.failToPass?.after),
			};
			const actual = {
				verdict: cells('verdict')[column],
				solved: cells('solved by tests')[column],
				runId: cells('run id')[column],
				staged: view.patch.length,
				testedWithProposal: view.newTest.withProposal !== null,
			};
			if (JSON.stringify(actual) !== JSON.stringify(expected)) {
				problems.push(`${view.unit}: ${JSON.stringify(actual)} but the record holds ${JSON.stringify(expected)}`);
			}
			if (!staged && /with the proposal: \d+ of/.test(cells('new test')[column] + cells('existing tests')[column])) {
				problems.push(`${view.unit}: claims a test run with a proposal the record does not have`);
			}
		});
	}
	assert.deepStrictEqual(problems, []);
});

test('the printed held-out counts agree with the committed protocol-tests.json and test-scored.json', () => {
	const read = (file: string) => JSON.parse(fs.readFileSync(path.join(CAMPAIGN_DIRECTORY, file), 'utf8'));
	const arms = (read('protocol-tests.json') as { perModel: { model: string; halves: Record<string, { arms: { arm: string; runs: number; solved: number }[] }> }[] })
		.perModel.find(model => model.model === MODEL)!.halves['held-out'].arms;
	const scored = (read('test-scored.json') as { rows: { model: string; protocol: string; halves: Record<string, { runs: number; testsPassed: { count: number } }> }[] }).rows;
	const committed = (protocol: string) => {
		const arm = arms.find(candidate => candidate.arm === protocol)!;
		const row = scored.find(candidate => candidate.model === MODEL && candidate.protocol === protocol)!.halves['held-out'];
		return { runs: arm.runs, solved: arm.solved, scoredRuns: row.runs, scoredSolved: row.testsPassed.count };
	};
	const tally = heldOutTally(campaign);
	const printed = run().stdout;
	const footer = /solved by tests in (?<standard>\d+) of (?<standardRuns>\d+) runs under constrained-envelope and (?<editFirst>\d+) of (?<editFirstRuns>\d+) under constrained-edit-first/.exec(printed)?.groups;
	assert.deepStrictEqual({
		standard: { runs: tally.standard.runs, solved: tally.standard.solved, scoredRuns: tally.standard.runs, scoredSolved: tally.standard.solved },
		editFirst: { runs: tally.editFirst.runs, solved: tally.editFirst.solved, scoredRuns: tally.editFirst.runs, scoredSolved: tally.editFirst.solved },
		printed: footer && { standard: `${footer.standard} of ${footer.standardRuns}`, editFirst: `${footer.editFirst} of ${footer.editFirstRuns}` },
	}, {
		standard: committed(STANDARD),
		editFirst: committed(EDIT_FIRST),
		printed: { standard: `${tally.standard.solved} of ${tally.standard.runs}`, editFirst: `${tally.editFirst.solved} of ${tally.editFirst.runs}` },
	});
});

test('--json carries the same pairs as the text, and the default prints the two showcase tasks', () => {
	const json = JSON.parse(run('--json').stdout) as { comparisons: { task: { id: string }; standard: IRunView; editFirst: IRunView }[] };
	const text = run().stdout;
	assert.deepStrictEqual({
		ids: json.comparisons.map(comparison => comparison.task.id),
		runIds: json.comparisons.map(comparison => [comparison.standard.runId, comparison.editFirst.runId]),
		inText: json.comparisons.flatMap(comparison => [comparison.standard.runId, comparison.editFirst.runId]).every(id => text.includes(id!)),
	}, {
		ids: [...SHOWCASE],
		runIds: SHOWCASE.map(id => compareTask(campaign, id)[0]).map(pair => [pair.standard.runId, pair.editFirst.runId]),
		inText: true,
	});
});

test('the table in REPRODUCE.md agrees with the records', () => {
	const doc = fs.readFileSync(path.join(repoRoot, 'docs', 'research', 'REPRODUCE.md'), 'utf8');
	const section = /^## Two tasks, side by side\n(?<body>[\s\S]*?)(?=^## )/m.exec(doc)?.groups?.body ?? '';
	const rows = section.split('\n').filter(line => /^\| `[a-z-]+-\d` \|/.test(line)).map(line => line.split('|').slice(1, -1).map(cell => cell.trim().replace(/`/g, '')));
	const after = (outcome: IRunView['newTest']) => outcome.withProposal ? `${outcome.withProposal.passed} of ${outcome.withProposal.tests} passed` : 'not run';
	const expected = SHOWCASE.flatMap(id => {
		const [pair] = compareTask(campaign, id);
		return [pair.standard, pair.editFirst].map(view => [id, view.protocol, view.runId, view.verdict, after(view.newTest), after(view.existingTests)]);
	});
	const heldOut = heldOutIds(campaign);
	const families = new Set(campaign.tasks.filter(task => heldOut.includes(task.id)).map(task => task.family)).size;
	const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
	const [pair] = compareTask(campaign, SHOWCASE[0]);
	assert.deepStrictEqual({
		command: section.includes('node test/onyx/lab/compare-protocols.mts'),
		rows: rows.map(cells => [cells[0], cells[1], cells[2], cells[3], cells[5], cells[6]]),
		scope: section.includes(`${heldOut.length} project-written tasks in ${words[families]} families`),
		runtime: section.includes(`(${pair.runtime?.replace('ollama', 'Ollama')})`) && section.includes(`seed ${pair.seed} and temperature ${pair.temperature}`),
	}, { command: true, rows: expected, scope: true, runtime: true });
});
