/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study's controls. Each subcommand fails loudly (exit 1, every problem listed) rather than
 * letting a campaign go on, or be counted, with something wrong.
 *
 *   node test/onyx/lab/bugfix-study/check-study.mts plan <study.json>                  write plan.json: every cell
 *   node test/onyx/lab/bugfix-study/check-study.mts preflight <study.json> --repo <task repository>
 *   node test/onyx/lab/bugfix-study/check-study.mts postflight <study.json> --repo <task repository>
 *   node test/onyx/lab/bugfix-study/check-study.mts redact <campaign folder> [--repo <task repository>]
 *
 * plan: one line a cell (task × seed × arm) with the task, the seed, the model's digest, the protocol, the task's
 * commit, the configuration's hash and the scorer's hash, written beside study.json.
 * preflight, before a campaign: the freeze's hash, each task's commits and trees in the task repository, each task's
 * hidden tests against their frozen hash, the scorer's hash, the manifests against study.json, and the runtime's
 * digest of the model against the manifests'. It also records the runtime's digest, so that postflight can compare.
 * postflight, after: every planned cell has exactly one record and no record is outside the plan; each tier A
 * record's trace names the planned digest, seed and configuration hash; the runtime's digest is the one preflight
 * recorded; every task and seed has a cell in every arm (or the missing cells are listed); every reference run passed;
 * the hidden tests have not changed. It writes coverage.json either way.
 * redact: writes traces/shared.jsonl, the records with machine paths replaced, and traces/redaction.json, the rules
 * and how many times each matched; fails if a path the rules know is left.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from './find-candidates.mts';
import { folderHash } from './make-tasks.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');

/** One arm of the study: a protocol, the campaign that runs it, and whether it is confirmatory. */
export interface IArm {
	readonly name: string;
	readonly campaign: string;
	readonly tier: 'S' | 'A';
	readonly configuration: string;
	readonly confirmatory: boolean;
}

/** study.json: what is registered. Paths are relative to study.json. */
export interface IStudy {
	readonly name: string;
	readonly model: { readonly wire: string; readonly digest: string };
	readonly tasks: string;
	readonly freeze: string;
	readonly seeds: readonly number[];
	readonly arms: readonly IArm[];
}

/** One planned cell. */
export interface ICell {
	readonly unit: string;
	readonly task: string;
	readonly seed: number;
	readonly arm: string;
	readonly protocol: string;
	readonly tier: 'S' | 'A';
	readonly campaign: string;
	readonly confirmatory: boolean;
	readonly commit: string;
	readonly configurationHash: string;
	readonly modelDigest: string;
	readonly scorerSha256: string;
	readonly hiddenSha256: string;
}

interface ITaskEntry { readonly id: string; readonly commit: string; readonly file: string; readonly test: { readonly hidden: string } }
interface IFrozenTask { readonly id: string; readonly commit: string; readonly trees: { readonly base: string; readonly fix: string }; readonly hiddenSha256: string }
interface IFreeze { readonly scorer: { readonly testScorer: string }; readonly tasks: readonly IFrozenTask[]; readonly sha256: string }
interface IManifestShape { readonly name: string; readonly models: readonly { readonly identifier: string; readonly digest: string }[]; readonly seeds: readonly number[]; readonly repetitions: number; readonly harnessConfigurations: readonly { readonly name: string; readonly hash: string }[]; readonly campaign: { readonly tier: 'S' | 'A'; readonly baseUrl: string; readonly tasks: string } }
interface IRecordShape { readonly unit: string; readonly task: string; readonly seed: number; readonly configuration: string; readonly outcome: string; readonly harnessHash: string | null; readonly events: readonly { readonly kind: string; readonly data?: { readonly model?: { readonly digest?: string }; readonly sampling?: { readonly seed?: number } } }[] }
interface IResultShape { readonly unit: string; readonly tests?: { readonly runs?: { readonly failToPass?: { readonly reference?: { readonly exitCode?: number; readonly report?: { readonly tests: number; readonly passed: number } | null } } } } }

/** The unit id run-lab gives a cell (labUnitId in onyxLab.ts). */
export function unitId(model: string, configuration: string, task: string, seed: number): string {
	return `${model}|${configuration}|${task}|s${seed}|r1`;
}

function readJson<T>(file: string): T {
	return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

function jsonLines<T>(file: string): T[] {
	return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as T) : [];
}

function loadStudy(studyPath: string) {
	const study = readJson<IStudy>(studyPath);
	const dir = path.dirname(studyPath);
	const tasksPath = path.resolve(dir, study.tasks);
	const tasks = readJson<{ tasks: ITaskEntry[] }>(tasksPath).tasks;
	const freeze = readJson<IFreeze>(path.resolve(dir, study.freeze));
	const manifests = new Map(study.arms.map(arm => [arm.campaign, readJson<IManifestShape>(path.resolve(dir, arm.campaign, 'manifest.json'))]));
	return { study, dir, tasksPath, tasks, freeze, manifests };
}

/** Every cell of a study, in a fixed order. */
export function planOf(study: IStudy, tasks: readonly ITaskEntry[], freeze: IFreeze, manifests: ReadonlyMap<string, IManifestShape>): ICell[] {
	const cells: ICell[] = [];
	for (const arm of study.arms) {
		const manifest = manifests.get(arm.campaign)!;
		const configuration = manifest.harnessConfigurations.find(entry => entry.name === arm.configuration);
		for (const task of tasks) {
			const frozen = freeze.tasks.find(entry => entry.id === task.id);
			for (const seed of study.seeds) {
				cells.push({
					unit: unitId(study.model.wire, arm.configuration, task.id, seed), task: task.id, seed, arm: arm.name, protocol: arm.configuration, tier: arm.tier, campaign: arm.campaign, confirmatory: arm.confirmatory,
					commit: task.commit, configurationHash: configuration?.hash ?? 'missing', modelDigest: study.model.digest, scorerSha256: freeze.scorer.testScorer, hiddenSha256: frozen?.hiddenSha256 ?? 'missing',
				});
			}
		}
	}
	return cells;
}

/** What is wrong with the frozen tasks, the scorer and the manifests; empty when nothing is. */
export function staticProblems(loaded: ReturnType<typeof loadStudy>, repo: string | undefined): string[] {
	const { study, dir, tasksPath, tasks, freeze, manifests } = loaded;
	const problems: string[] = [];
	const { sha256: recorded, ...rest } = freeze;
	void rest;
	if (sha256(JSON.stringify(freeze.tasks)) !== recorded) {
		problems.push('freeze.json: its hash does not match its tasks');
	}
	const scorer = sha256(fs.readFileSync(path.join(repoRoot, 'test', 'onyx', 'lab', 'test-scorer.mts')));
	if (scorer !== freeze.scorer.testScorer) {
		problems.push(`test-scorer.mts has changed since the freeze (${scorer.slice(0, 12)}, frozen ${freeze.scorer.testScorer.slice(0, 12)})`);
	}
	for (const task of tasks) {
		const frozen = freeze.tasks.find(entry => entry.id === task.id);
		if (!frozen) {
			problems.push(`${task.id}: not in the freeze`);
			continue;
		}
		if (frozen.commit !== task.commit) {
			problems.push(`${task.id}: commit ${task.commit} is not the frozen ${frozen.commit}`);
		}
		const hidden = path.resolve(path.dirname(tasksPath), task.test.hidden);
		if (!fs.existsSync(hidden) || folderHash(hidden) !== frozen.hiddenSha256) {
			problems.push(`${task.id}: the hidden tests differ from their frozen hash`);
		}
		if (repo) {
			const tree = (revision: string) => {
				try {
					return execFileSync('git', ['--git-dir', repo, 'rev-parse', `${revision}^{tree}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
				} catch {
					return 'absent';
				}
			};
			if (tree(task.commit) !== frozen.trees.fix || tree(`${task.commit}~1`) !== frozen.trees.base) {
				problems.push(`${task.id}: the task repository does not hold the frozen commits and trees`);
			}
		}
	}
	for (const arm of study.arms) {
		const manifest = manifests.get(arm.campaign)!;
		const model = manifest.models.find(entry => entry.identifier.endsWith(`:${study.model.wire}`));
		if (manifest.name !== path.basename(arm.campaign)) {
			problems.push(`${arm.campaign}: the manifest's name is ${manifest.name}`);
		}
		if (!model || model.digest !== study.model.digest || manifest.models.length !== 1) {
			problems.push(`${arm.campaign}: the manifest does not name exactly the registered model and digest`);
		}
		if (JSON.stringify(manifest.seeds) !== JSON.stringify(study.seeds) || manifest.repetitions !== 1) {
			problems.push(`${arm.campaign}: seeds ${JSON.stringify(manifest.seeds)} × ${manifest.repetitions} repetitions, registered ${JSON.stringify(study.seeds)} × 1`);
		}
		if (manifest.campaign.tier !== arm.tier || !manifest.harnessConfigurations.some(entry => entry.name === arm.configuration)) {
			problems.push(`${arm.campaign}: tier ${manifest.campaign.tier} without the configuration ${arm.configuration} of tier ${arm.tier}`);
		}
		if (path.resolve(dir, arm.campaign, manifest.campaign.tasks) !== tasksPath) {
			problems.push(`${arm.campaign}: its tasks file is not the study's`);
		}
	}
	return problems;
}

/** The runtime's digest of a model, from Ollama's /api/tags; undefined when the runtime does not answer. */
async function runtimeDigest(baseUrl: string, wire: string): Promise<string | undefined> {
	try {
		const body = await (await fetch(`${baseUrl.replace(/\/v1$/, '')}/api/tags`, { signal: AbortSignal.timeout(10_000) })).json() as { models?: { name: string; digest: string }[] };
		return body.models?.find(entry => entry.name === wire)?.digest;
	} catch {
		return undefined;
	}
}

/** What is wrong with a campaign's records and results against the plan, and the coverage of each arm. */
export function recordProblems(cells: readonly ICell[], recordsByCampaign: ReadonlyMap<string, readonly IRecordShape[]>, resultsByCampaign: ReadonlyMap<string, readonly IResultShape[]>): { problems: string[]; missing: ICell[]; coverage: Record<string, { planned: number; recorded: number }> } {
	const problems: string[] = [];
	const planned = new Map(cells.map(cell => [cell.unit, cell]));
	const seen = new Map<string, number>();
	for (const [campaign, records] of recordsByCampaign) {
		for (const record of records) {
			seen.set(record.unit, (seen.get(record.unit) ?? 0) + 1);
			const cell = planned.get(record.unit);
			if (!cell || cell.campaign !== campaign) {
				problems.push(`${campaign}: ${record.unit} is not a planned cell of this campaign`);
				continue;
			}
			if (record.seed !== cell.seed || record.task !== cell.task || record.configuration !== cell.protocol) {
				problems.push(`${record.unit}: the record's task, seed or configuration is not the cell's`);
			}
			if (cell.tier === 'A' && record.outcome !== 'could-not-serve') {
				const trace = record.events.find(event => event.kind === 'trace')?.data;
				if (trace?.model?.digest !== cell.modelDigest) {
					problems.push(`${record.unit}: the trace names model digest ${trace?.model?.digest ?? 'none'}, planned ${cell.modelDigest}`);
				}
				if (trace?.sampling?.seed !== cell.seed) {
					problems.push(`${record.unit}: the trace names seed ${trace?.sampling?.seed ?? 'none'}, planned ${cell.seed}`);
				}
				if (record.harnessHash !== cell.configurationHash) {
					problems.push(`${record.unit}: harness hash ${record.harnessHash}, planned ${cell.configurationHash}`);
				}
			}
		}
	}
	for (const [unit, count] of seen) {
		if (count > 1) {
			problems.push(`${unit}: ${count} records, one planned`);
		}
	}
	for (const [campaign, results] of resultsByCampaign) {
		for (const result of results) {
			const reference = result.tests?.runs?.failToPass?.reference;
			if (reference && (reference.exitCode !== 0 || !reference.report || reference.report.passed !== reference.report.tests)) {
				problems.push(`${campaign}: ${result.unit}: the reference run did not pass (exit ${reference.exitCode ?? 'none'})`);
			}
		}
	}
	const missing = cells.filter(cell => !seen.has(cell.unit));
	const coverage: Record<string, { planned: number; recorded: number }> = {};
	for (const cell of cells) {
		coverage[cell.arm] ??= { planned: 0, recorded: 0 };
		coverage[cell.arm].planned++;
		coverage[cell.arm].recorded += seen.has(cell.unit) ? 1 : 0;
	}
	return { problems, missing, coverage };
}

/** The redaction rules, in the order they are applied: each machine path and what replaces it. */
export function redactionRules(extra: readonly { readonly path: string; readonly as: string }[] = []): { readonly name: string; readonly pattern: RegExp; readonly as: string }[] {
	const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	return [
		...extra.map(entry => ({ name: entry.as, pattern: new RegExp(literal(entry.path), 'g'), as: entry.as })),
		{ name: 'the Onyx checkout', pattern: new RegExp(literal(repoRoot), 'g'), as: '<onyx>' },
		{ name: 'a macOS temporary folder', pattern: /\/(?:private\/)?var\/folders\/[A-Za-z0-9_+-]+\/[A-Za-z0-9_+-]+\/[A-Za-z]\//g, as: '<temporary>/' },
		{ name: 'the temporary folder', pattern: new RegExp(literal(fs.realpathSync(os.tmpdir())), 'g'), as: '<temporary>' },
		{ name: 'the home folder', pattern: new RegExp(literal(os.homedir()), 'g'), as: '~' },
	];
}

/** A text with every rule applied, and how many times each matched. */
export function redact(text: string, rules: ReturnType<typeof redactionRules>): { text: string; counts: Record<string, number> } {
	const counts: Record<string, number> = {};
	let out = text;
	for (const rule of rules) {
		out = out.replace(rule.pattern, () => {
			counts[rule.name] = (counts[rule.name] ?? 0) + 1;
			return rule.as;
		});
	}
	return { text: out, counts };
}

/** Machine paths a redacted text still holds: a user's folder or a macOS temporary folder. */
export function leftoverPaths(text: string): string[] {
	return [...new Set(text.match(/\/Users\/[^/"\s]+|\/(?:private\/)?var\/folders\/[^"\s]+/g) ?? [])];
}

async function main(argv: readonly string[]): Promise<number> {
	const [command, target] = argv;
	const repoIndex = argv.indexOf('--repo');
	const repo = repoIndex >= 0 ? path.resolve(argv[repoIndex + 1]) : undefined;
	if (!command || !target || !['plan', 'preflight', 'postflight', 'redact'].includes(command)) {
		console.error('usage: node test/onyx/lab/bugfix-study/check-study.mts plan|preflight|postflight <study.json> [--repo <task repository>] | redact <campaign folder> [--repo <task repository>]');
		return 2;
	}
	if (command === 'redact') {
		const recordsPath = path.join(target, 'traces', 'records.jsonl');
		const rules = redactionRules(repo ? [{ path: repo, as: '<task repository>' }] : []);
		const { text, counts } = redact(fs.readFileSync(recordsPath, 'utf8'), rules);
		const left = leftoverPaths(text);
		fs.writeFileSync(path.join(target, 'traces', 'shared.jsonl'), text);
		fs.writeFileSync(path.join(target, 'traces', 'redaction.json'), JSON.stringify({ schema: 'onyx.redaction/1', from: 'traces/records.jsonl', to: 'traces/shared.jsonl', rules: rules.map(rule => ({ name: rule.name, replacedBy: rule.as })), counts, left }, null, '\t') + '\n');
		console.log(`redact: ${Object.entries(counts).map(([name, count]) => `${count} × ${name}`).join(', ') || 'nothing to replace'}${left.length ? `; LEFT: ${left.join(', ')}` : ''}`);
		return left.length ? 1 : 0;
	}
	const studyPath = path.resolve(target);
	const loaded = loadStudy(studyPath);
	const cells = planOf(loaded.study, loaded.tasks, loaded.freeze, loaded.manifests);
	if (command === 'plan') {
		fs.writeFileSync(path.join(loaded.dir, 'plan.jsonl'), cells.map(cell => JSON.stringify(cell)).join('\n') + '\n');
		console.log(`plan: ${cells.length} cells (${loaded.tasks.length} tasks × ${loaded.study.seeds.length} seeds × ${loaded.study.arms.length} arms)`);
		return 0;
	}
	const problems = staticProblems(loaded, repo);
	if (!repo) {
		problems.push('no --repo: the task repository was not checked');
	}
	const digestsPath = path.join(loaded.dir, 'runtime-digests.json');
	const baseUrls = [...new Set([...loaded.manifests.values()].map(manifest => manifest.campaign.baseUrl))];
	const now: Record<string, string | null> = {};
	for (const baseUrl of baseUrls) {
		now[baseUrl] = await runtimeDigest(baseUrl, loaded.study.model.wire) ?? null;
		if (now[baseUrl] !== loaded.study.model.digest) {
			problems.push(`${baseUrl}: the runtime's digest of ${loaded.study.model.wire} is ${now[baseUrl] ?? 'unavailable'}, registered ${loaded.study.model.digest}`);
		}
	}
	if (command === 'preflight') {
		const previous = fs.existsSync(digestsPath) ? readJson<{ checks: object[] }>(digestsPath).checks : [];
		fs.writeFileSync(digestsPath, JSON.stringify({ checks: [...previous, { at: new Date().toISOString(), when: 'preflight', digests: now }] }, null, '\t') + '\n');
		console.log(problems.length ? `preflight FAILED:\n  ${problems.join('\n  ')}` : `preflight: ${cells.length} cells, the freeze, the task repository, the hidden tests, the scorer, the manifests and the runtime's digest agree`);
		return problems.length ? 1 : 0;
	}
	const recordsByCampaign = new Map<string, IRecordShape[]>();
	const resultsByCampaign = new Map<string, IResultShape[]>();
	for (const arm of loaded.study.arms) {
		recordsByCampaign.set(arm.campaign, jsonLines<IRecordShape>(path.resolve(loaded.dir, arm.campaign, 'traces', 'records.jsonl')));
		resultsByCampaign.set(arm.campaign, jsonLines<IResultShape>(path.resolve(loaded.dir, arm.campaign, 'results.jsonl')));
	}
	const checked = recordProblems(cells, recordsByCampaign, resultsByCampaign);
	problems.push(...checked.problems);
	if (checked.missing.length) {
		problems.push(`${checked.missing.length} planned cells have no record: ${checked.missing.slice(0, 5).map(cell => cell.unit).join(', ')}${checked.missing.length > 5 ? ', …' : ''}`);
	}
	fs.writeFileSync(path.join(loaded.dir, 'coverage.json'), JSON.stringify({ at: new Date().toISOString(), coverage: checked.coverage, missing: checked.missing.map(cell => cell.unit), problems }, null, '\t') + '\n');
	console.log(problems.length ? `postflight FAILED:\n  ${problems.join('\n  ')}` : `postflight: all ${cells.length} cells recorded once, matched and scored against a passing reference`);
	return problems.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = await main(process.argv.slice(2));
}
