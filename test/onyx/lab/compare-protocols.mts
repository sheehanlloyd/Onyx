/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Two tool-call protocols on one task, side by side, from the committed records of the
 * 2026-12-02-test-protocol campaign (PREREGISTRATION.md, Amendment 6). No model, no runtime, no build:
 * it reads `tasks.json`, `results.jsonl` and `traces/records.jsonl` and prints what they hold.
 *
 *   node test/onyx/lab/compare-protocols.mts                     # the two showcase tasks
 *   node test/onyx/lab/compare-protocols.mts roman-numerals-1    # one held-out task
 *   node test/onyx/lab/compare-protocols.mts --json [task-id]    # the same data as JSON
 *
 * For qwen2.5-coder:7b under `constrained-envelope` (the product's default protocol) and under
 * `constrained-edit-first` (the envelope with no answer until an edit is staged), matched by task, seed,
 * repetition and model digest: the run id, the recorded verdict, the tool calls in order, the proposed
 * patch, and the recorded test outcome for the task's new test and its existing tests. A pair whose seed
 * or digest differs is an error, not a comparison. `--campaign <dir>` reads another copy of the campaign.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export const CAMPAIGN_DIRECTORY = path.join(repoRoot, 'docs', 'research', 'results', '2026-12-02-test-protocol');
export const MODEL = 'qwen2.5-coder:7b';
export const STANDARD = 'constrained-envelope';
export const EDIT_FIRST = 'constrained-edit-first';
export const SHOWCASE: readonly string[] = ['empty-average-1', 'roman-numerals-1'];

const PROTOCOL_LABELS: Record<string, string> = {
	[STANDARD]: 'the product\'s default',
	[EDIT_FIRST]: 'no answer until an edit is staged',
};

interface ITask {
	readonly id: string;
	readonly commit: string;
	readonly file: string;
	readonly family: string;
	readonly band: number;
	readonly language: string;
	readonly half: string;
	readonly kind: string;
	readonly test: { readonly failToPass: string; readonly passToPass: string };
}

interface ITestRunRecord {
	readonly exitCode: number;
	readonly report?: { readonly tests: number; readonly passed: number; readonly failed: number; readonly passedNames: readonly string[] };
}

interface IResult {
	readonly unit: string;
	readonly outcome: string;
	readonly reason: string;
	readonly tests?: {
		readonly verdict: string;
		readonly keepsPassing: boolean | null;
		readonly solved: boolean;
		readonly runs: Record<'failToPass' | 'passToPass', { readonly before?: ITestRunRecord; readonly after?: ITestRunRecord; readonly reference?: ITestRunRecord }>;
	};
}

interface IEditRecord {
	readonly path: string;
	readonly protocol: string;
	readonly blocks: readonly { readonly search: string; readonly replace: string }[];
	readonly ok: boolean;
	readonly error?: string;
}

interface IEvent {
	readonly kind: string;
	readonly data: {
		readonly runId?: string;
		readonly model?: { readonly identifier: string; readonly digest: string };
		readonly runtime?: { readonly name: string; readonly version: string };
		readonly sampling?: { readonly temperature: number; readonly seed: number };
		readonly turn?: number;
		readonly responseText?: string;
		readonly toolCalls?: readonly { readonly name: string; readonly ok: boolean }[];
		readonly command?: string;
		readonly decision?: string;
	};
}

interface IRecord {
	readonly unit: string;
	readonly model: string;
	readonly configuration: string;
	readonly task: string;
	readonly seed: number;
	readonly repetition: number;
	readonly outcome: string;
	readonly harnessHash: string;
	readonly edits?: readonly IEditRecord[];
	readonly events: readonly IEvent[];
}

export interface ICampaign {
	readonly directory: string;
	readonly name: string;
	readonly tasks: readonly ITask[];
	readonly results: ReadonlyMap<string, IResult>;
	readonly records: readonly IRecord[];
}

/** One test command's recorded runs: on the parent, with the proposal, and with the author's change. */
export interface ITestOutcome {
	readonly command: string;
	readonly before: ITestCount | null;
	readonly withProposal: ITestCount | null;
	readonly withAuthorsChange: ITestCount | null;
}

export interface ITestCount {
	readonly exitCode: number;
	readonly tests: number | null;
	readonly passed: number | null;
	readonly passedNames: readonly string[];
}

export interface IToolCall {
	readonly turn: number;
	readonly name: string;
	readonly ok: boolean;
	readonly deniedCommand?: string;
}

export interface IRunView {
	readonly protocol: string;
	readonly unit: string;
	readonly runId: string | null;
	readonly seed: number;
	readonly repetition: number;
	readonly digest: string | null;
	readonly harnessHash: string;
	readonly outcome: string;
	readonly verdict: string;
	readonly solvedByTests: boolean;
	readonly reason: string;
	readonly toolCalls: readonly IToolCall[];
	readonly patch: readonly { readonly path: string; readonly protocol: string; readonly blocks: readonly { readonly search: string; readonly replace: string }[] }[];
	readonly refusedEdits: readonly { readonly path: string; readonly error: string }[];
	readonly lastMessage: string | null;
	readonly newTest: ITestOutcome;
	readonly existingTests: ITestOutcome;
}

export interface IComparison {
	readonly task: ITask;
	readonly model: string;
	readonly digest: string;
	readonly seed: number;
	readonly repetition: number;
	readonly runtime: string | null;
	readonly temperature: number | null;
	readonly standard: IRunView;
	readonly editFirst: IRunView;
}

export interface IHeldOutTally {
	readonly tasks: number;
	readonly standard: { readonly runs: number; readonly solved: number };
	readonly editFirst: { readonly runs: number; readonly solved: number };
}

/** A request the records cannot answer: an unknown task, or two runs that are not a pair. */
export class CompareError extends Error { }

function jsonLines<T>(file: string): T[] {
	return fs.readFileSync(file, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as T);
}

/** Read the three committed files of a campaign. */
export function loadCampaign(directory: string = CAMPAIGN_DIRECTORY): ICampaign {
	const tasks = (JSON.parse(fs.readFileSync(path.join(directory, 'tasks.json'), 'utf8')) as { tasks: ITask[] }).tasks;
	const results = new Map(jsonLines<IResult>(path.join(directory, 'results.jsonl')).map(result => [result.unit, result]));
	const records = jsonLines<IRecord>(path.join(directory, 'traces', 'records.jsonl'));
	return { directory, name: path.basename(directory), tasks, results, records };
}

/** The held-out task ids, in the order of tasks.json. */
export function heldOutIds(campaign: ICampaign): string[] {
	return campaign.tasks.filter(task => task.half === 'held-out').map(task => task.id);
}

function traceOf(record: IRecord): IEvent['data'] | undefined {
	return record.events.find(event => event.kind === 'trace')?.data;
}

function count(run: ITestRunRecord | undefined): ITestCount | null {
	if (!run) {
		return null;
	}
	return { exitCode: run.exitCode, tests: run.report?.tests ?? null, passed: run.report?.passed ?? null, passedNames: run.report?.passedNames ?? [] };
}

/** The tool calls in the order the trace's turns record them; a command denied by campaign policy is named. */
function toolCallsOf(record: IRecord): IToolCall[] {
	const calls: IToolCall[] = [];
	let denied: string[] = [];
	for (const event of record.events) {
		if (event.kind === 'approval' && event.data.decision === 'deny' && event.data.command) {
			denied.push(event.data.command);
		} else if (event.kind === 'traceTurn') {
			for (const call of event.data.toolCalls ?? []) {
				const deniedCommand = call.name === 'terminal' ? denied.shift() : undefined;
				calls.push({ turn: event.data.turn ?? 0, name: call.name, ok: call.ok, ...(deniedCommand ? { deniedCommand } : {}) });
			}
			denied = [];
		}
	}
	return calls;
}

function viewOf(campaign: ICampaign, task: ITask, record: IRecord): IRunView {
	const result = campaign.results.get(record.unit);
	if (!result) {
		throw new CompareError(`${record.unit} has a trace record and no line in results.jsonl`);
	}
	const turns = record.events.filter(event => event.kind === 'traceTurn' && event.data.responseText);
	const edits = record.edits ?? [];
	const runs = result.tests?.runs;
	return {
		protocol: record.configuration,
		unit: record.unit,
		runId: traceOf(record)?.runId ?? null,
		seed: record.seed,
		repetition: record.repetition,
		digest: traceOf(record)?.model?.digest ?? null,
		harnessHash: record.harnessHash,
		outcome: record.outcome,
		verdict: result.tests?.verdict ?? result.outcome,
		solvedByTests: result.tests?.solved === true,
		reason: result.reason,
		toolCalls: toolCallsOf(record),
		patch: edits.filter(edit => edit.ok === true).map(edit => ({ path: edit.path, protocol: edit.protocol, blocks: edit.blocks })),
		refusedEdits: edits.filter(edit => edit.ok !== true).map(edit => ({ path: edit.path, error: edit.error ?? 'refused, no reason recorded' })),
		lastMessage: turns.length ? turns[turns.length - 1].data.responseText ?? null : null,
		newTest: { command: task.test.failToPass, before: count(runs?.failToPass.before), withProposal: count(runs?.failToPass.after), withAuthorsChange: count(runs?.failToPass.reference) },
		existingTests: { command: task.test.passToPass, before: count(runs?.passToPass.before), withProposal: count(runs?.passToPass.after), withAuthorsChange: count(runs?.passToPass.reference) },
	};
}

/**
 * The 7B's runs of one held-out task under the two protocols, paired by seed and repetition. Each pair
 * must have the same model digest. Throws CompareError for an unknown id or a pair that does not match.
 */
export function compareTask(campaign: ICampaign, taskId: string, model: string = MODEL): IComparison[] {
	const valid = heldOutIds(campaign);
	const task = campaign.tasks.find(candidate => candidate.id === taskId);
	if (!task || task.half !== 'held-out') {
		const why = task ? `${taskId} is a development task, not a held-out one` : `no held-out task ${taskId} in ${campaign.name}`;
		throw new CompareError(`${why}. Valid ids, the ${valid.length} held-out tasks:\n${wrap(valid.join(', '), 100).map(line => `  ${line}`).join('\n')}`);
	}
	const runsOf = (protocol: string) => campaign.records.filter(record => record.model === model && record.configuration === protocol && record.task === taskId);
	const standard = runsOf(STANDARD);
	const editFirst = runsOf(EDIT_FIRST);
	const keys = [...new Set([...standard, ...editFirst].map(record => `${record.seed}/${record.repetition}`))].sort();
	if (keys.length === 0) {
		throw new CompareError(`${taskId}: no run of ${model} under ${STANDARD} or ${EDIT_FIRST}`);
	}
	return keys.map(key => {
		const at = (records: IRecord[]) => records.filter(record => `${record.seed}/${record.repetition}` === key);
		const [left, right] = [at(standard), at(editFirst)];
		if (left.length !== 1 || right.length !== 1) {
			throw new CompareError(`${taskId}, seed/repetition ${key}: expected one run under each protocol, found ${left.length} under ${STANDARD} and ${right.length} under ${EDIT_FIRST}`);
		}
		const [a, b] = [viewOf(campaign, task, left[0]), viewOf(campaign, task, right[0])];
		if (a.seed !== b.seed || a.repetition !== b.repetition) {
			throw new CompareError(`${taskId}: the runs are not a pair: seed ${a.seed} and ${b.seed}, repetition ${a.repetition} and ${b.repetition}`);
		}
		if (!a.digest || a.digest !== b.digest) {
			throw new CompareError(`${taskId}, seed ${a.seed}: the model digests differ, so the runs are not a pair: ${a.unit} has ${a.digest ?? 'none'}, ${b.unit} has ${b.digest ?? 'none'}`);
		}
		const trace = traceOf(left[0]);
		return {
			task, model, digest: a.digest, seed: a.seed, repetition: a.repetition,
			runtime: trace?.runtime ? `${trace.runtime.name} ${trace.runtime.version}` : null,
			temperature: trace?.sampling?.temperature ?? null,
			standard: a, editFirst: b,
		};
	});
}

/**
 * The 7B's runs solved by tests on the held-out half, counted as analyze-test-scored.mts counts them:
 * a run is a record attempted or blocked by policy; solved is the result's `tests.solved`.
 */
export function heldOutTally(campaign: ICampaign, model: string = MODEL): IHeldOutTally {
	const heldOut = new Set(heldOutIds(campaign));
	const tally = (protocol: string) => {
		const runs = campaign.records.filter(record => record.model === model && record.configuration === protocol && heldOut.has(record.task) && (record.outcome === 'attempted' || record.outcome === 'blocked-by-policy'));
		return { runs: runs.length, solved: runs.filter(record => campaign.results.get(record.unit)?.tests?.solved === true).length };
	};
	return { tasks: heldOut.size, standard: tally(STANDARD), editFirst: tally(EDIT_FIRST) };
}

// ---- Text output -------------------------------------------------------------------------------

const COLUMN = 38;
const LABEL = 17;

function wrap(text: string, width: number): string[] {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(' ')) {
		if (line && line.length + 1 + word.length > width) {
			lines.push(line);
			line = word;
		} else {
			line = line ? `${line} ${word}` : word;
		}
	}
	lines.push(line);
	return lines;
}

function row(label: string, left: string, right: string): string {
	const [a, b] = [wrap(left, COLUMN), wrap(right, COLUMN)];
	const out: string[] = [];
	for (let i = 0; i < Math.max(a.length, b.length); i++) {
		out.push(`  ${(i === 0 ? label : '').padEnd(LABEL)}${(a[i] ?? '').padEnd(COLUMN + 2)}${b[i] ?? ''}`.trimEnd());
	}
	return out.join('\n');
}

function passed(result: ITestCount | null): string {
	if (!result) {
		return 'not run';
	}
	return result.tests === null ? `exit code ${result.exitCode}` : `${result.passed} of ${result.tests} passed`;
}

function testCell(outcome: ITestOutcome, run: IRunView): string {
	const after = outcome.withProposal ? passed(outcome.withProposal) : run.patch.length ? 'not run' : 'not run (no proposal)';
	return `before: ${passed(outcome.before)}; with the proposal: ${after}`;
}

function toolCallCell(run: IRunView): string {
	if (run.toolCalls.length === 0) {
		return 'none';
	}
	return run.toolCalls.map(call => `${call.name}${call.deniedCommand ? ' (denied by policy)' : call.ok ? '' : ' (refused)'}`).join(', ');
}

function patchCell(run: IRunView): string {
	if (run.patch.length === 0) {
		return run.refusedEdits.length ? `none staged (${run.refusedEdits.length} edit refused)` : 'none proposed';
	}
	const blocks = run.patch.reduce((sum, edit) => sum + edit.blocks.length, 0);
	const refused = run.refusedEdits.length ? ` after ${run.refusedEdits.length} refused` : '';
	return `${blocks} block${blocks === 1 ? '' : 's'} staged${refused} (below)`;
}

/** A search-replace block as lines: unchanged lines at either end as context, the rest as - and +. */
function blockLines(search: string, replace: string): string[] {
	const show = (line: string) => line.replace(/\t/g, '    ');
	const [before, after] = [search.split('\n'), replace.split('\n')];
	let start = 0;
	while (start < before.length && start < after.length && before[start] === after[start]) {
		start++;
	}
	let end = 0;
	while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) {
		end++;
	}
	const lines = [
		...before.slice(0, start).map(line => `  ${show(line)}`),
		...before.slice(start, before.length - end).map(line => `- ${show(line)}`),
		...after.slice(start, after.length - end).map(line => `+ ${show(line)}`),
		...before.slice(before.length - end).map(line => `  ${show(line)}`),
	];
	while (lines.length && lines[0].trim() === '') {
		lines.shift();
	}
	while (lines.length && lines[lines.length - 1].trim() === '') {
		lines.pop();
	}
	return lines;
}

function quote(text: string, width: number): string {
	const flat = text.replace(/\s+/g, ' ').trim();
	return `"${flat.length > width ? `${flat.slice(0, width - 1)}…` : flat}"`;
}

function details(heading: string, run: IRunView): string[] {
	const out = [`  ${heading}: ${run.protocol}, run ${run.runId ?? '(no run id recorded)'}`];
	out.push(`    unit ${run.unit}, harness ${run.harnessHash}`);
	out.push(`    recorded reason: ${run.reason}`);
	out.push(`    last message from the model: ${run.lastMessage ? quote(run.lastMessage, 150) : '(none recorded)'}`);
	for (const call of run.toolCalls.filter(candidate => candidate.deniedCommand)) {
		out.push(`    turn ${call.turn}: terminal asked to run \`${call.deniedCommand}\`; campaign policy denied it`);
	}
	for (const refused of run.refusedEdits) {
		out.push(`    refused edit to ${refused.path}: ${refused.error.split('. ')[0].replace(/\.$/, '')}.`);
	}
	if (run.patch.length === 0) {
		out.push('    patch: none staged; the record has no edit with ok true');
	}
	for (const edit of run.patch) {
		edit.blocks.forEach((block, index) => {
			out.push(`    patch, ${edit.path}, block ${index + 1} of ${edit.blocks.length} (staged):`);
			out.push(...blockLines(block.search, block.replace).map(line => `      ${line}`));
		});
	}
	const named = (label: string, outcome: ITestOutcome) => {
		const result = outcome.withProposal;
		if (!result) {
			return;
		}
		const names = result.passedNames.length ? `; passed: ${result.passedNames.join(', ')}` : '';
		out.push(`    ${label} with the proposal: ${passed(result)}, exit code ${result.exitCode}${names}`);
	};
	named('new test', run.newTest);
	named('existing tests', run.existingTests);
	return out;
}

/** The plain-text page for a set of comparisons. */
export function renderText(campaign: ICampaign, comparisons: readonly IComparison[], tally: IHeldOutTally): string {
	const out: string[] = [];
	const relative = path.relative(repoRoot, campaign.directory) || campaign.directory;
	out.push(`Two tool-call protocols on the same task, from the committed records of ${campaign.name}.`);
	out.push(`Read from ${relative}/: tasks.json, results.jsonl, traces/records.jsonl. No model was run.`);
	for (const comparison of comparisons) {
		const { task, standard, editFirst } = comparison;
		out.push('');
		out.push(`== ${task.id}  (${task.file}) ==`);
		out.push(`  ${task.family}, band ${task.band}, ${task.language}, ${task.kind}, ${task.half} half; task commit ${task.commit.slice(0, 11)}`);
		out.push(`  ${comparison.model}, digest ${comparison.digest.slice(0, 12)}, seed ${comparison.seed}, repetition ${comparison.repetition}, temperature ${comparison.temperature ?? 'not recorded'}, ${comparison.runtime ?? 'runtime not recorded'}`);
		out.push('');
		out.push(row('', STANDARD, EDIT_FIRST));
		out.push(row('', `(${PROTOCOL_LABELS[STANDARD]})`, `(${PROTOCOL_LABELS[EDIT_FIRST]})`));
		out.push(row('run id', standard.runId ?? 'not recorded', editFirst.runId ?? 'not recorded'));
		out.push(row('verdict', standard.verdict, editFirst.verdict));
		out.push(row('solved by tests', standard.solvedByTests ? 'yes' : 'no', editFirst.solvedByTests ? 'yes' : 'no'));
		out.push(row('tool calls', toolCallCell(standard), toolCallCell(editFirst)));
		out.push(row('patch', patchCell(standard), patchCell(editFirst)));
		out.push(row('new test', testCell(standard.newTest, standard), testCell(editFirst.newTest, editFirst)));
		out.push(row('existing tests', testCell(standard.existingTests, standard), testCell(editFirst.existingTests, editFirst)));
		const reference = editFirst.newTest.withAuthorsChange ?? standard.newTest.withAuthorsChange;
		out.push('');
		out.push(`  new test: ${task.test.failToPass}`);
		if (reference) {
			out.push(`    with the author's change: ${passed(reference)}${reference.passedNames.length ? ` (${reference.passedNames.join(', ')})` : ''}`);
		}
		out.push(`  existing tests: ${task.test.passToPass}`);
		out.push('');
		out.push(...details('Standard', standard));
		out.push('');
		out.push(...details('Edit-first', editFirst));
	}
	out.push('');
	out.push(`Across all ${tally.tasks} held-out tasks, ${MODEL} was solved by tests in ${tally.standard.solved} of ${tally.standard.runs} runs under ${STANDARD} and ${tally.editFirst.solved} of ${tally.editFirst.runs} under ${EDIT_FIRST}.`);
	out.push('Each task here is one run per protocol, at one seed, on one machine; the counts and their intervals are in protocol-tests.json.');
	return out.join('\n');
}

function main(argv: readonly string[]): number {
	let json = false;
	let directory = CAMPAIGN_DIRECTORY;
	let usage = false;
	const ids: string[] = [];
	for (let i = 0; i < argv.length; i++) {
		if (argv[i] === '--json') {
			json = true;
		} else if (argv[i] === '--campaign' && argv[i + 1]) {
			directory = path.resolve(argv[++i]);
		} else if (argv[i].startsWith('--')) {
			usage = true;
		} else {
			ids.push(argv[i]);
		}
	}
	if (usage || ids.length > 1) {
		console.error('usage: node test/onyx/lab/compare-protocols.mts [held-out-task-id] [--json] [--campaign <dir>]');
		return 2;
	}
	try {
		const campaign = loadCampaign(directory);
		const comparisons = (ids.length ? ids : SHOWCASE).flatMap(id => compareTask(campaign, id));
		const tally = heldOutTally(campaign);
		if (json) {
			console.log(JSON.stringify({ campaign: campaign.name, model: MODEL, protocols: [STANDARD, EDIT_FIRST], readFrom: ['tasks.json', 'results.jsonl', 'traces/records.jsonl'], comparisons, heldOut: tally }, null, '\t'));
		} else {
			console.log(renderText(campaign, comparisons, tally));
		}
		return 0;
	} catch (error) {
		if (error instanceof CompareError) {
			console.error(error.message);
			return 1;
		}
		throw error;
	}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = main(process.argv.slice(2));
}
