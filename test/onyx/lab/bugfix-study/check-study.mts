/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study's controls. Each subcommand fails loudly (exit 1, every problem listed) rather than
 * letting a campaign go on, or be counted, with something wrong.
 *
 *   node test/onyx/lab/bugfix-study/check-study.mts preflight <study.json> --repo <task repository>
 *   node test/onyx/lab/bugfix-study/check-study.mts postflight <study.json> --repo <task repository>
 *   node test/onyx/lab/bugfix-study/check-study.mts redact <campaign folder> [--repo <task repository>]
 *
 * preflight, before a campaign. It fails on any difference from freeze.json:
 * - in the task set: the freeze's own hash; each task's commit, trees, file, test commands, test timeout and hidden
 *   tests in the task files and the task repository;
 * - in the protocol: study.json, each manifest's sampling, harness configurations and campaign blocks, and the plan
 *   (plan.jsonl, every cell with its task, seed, digest, protocol, commit, configuration hash and code hashes), against
 *   the hashes make-campaigns.mts froze;
 * - in the code that decides a score or a prompt: the lab files and the `src/` tree the freeze names (the checkout's,
 *   with no uncommitted change under `src/`), and the frozen application at ONYX_LAB_APP_ROOT, which preflight requires:
 *   a clean copy whose compiled output's build stamp names a clean build of that tree; the launcher loads its scorer,
 *   outcome rule and prompts from that compiled output;
 * - tasks/clusters.json, against its frozen hash;
 * - in the runtime: its digest of the model.
 * postflight, after the campaigns. It fails on any of these:
 * - a planned cell with no record, a record twice, or a record outside the plan;
 * - an agent record whose trace names another digest, seed, completion cap or configuration hash;
 * - a single-request campaign not bracketed by runtime digests equal to the registered one;
 * - a proposal whose tests were not run for a reason other than the proposal's own run timing out (a refusal, a
 *   consent limit, or a time-out of the base or reference run);
 * - a reference run that did not pass;
 * - a repository that changed during a campaign;
 * - a control of preflight that no longer holds.
 * It writes coverage.json with the coverage of each arm, every missing cell, each cell's scorer notes, and the
 * integrity detector's counts (see `integrityOf`).
 * redact: writes traces/shared.jsonl, the records with machine paths replaced, and traces/redaction.json, the rules
 * and how many times each matched; fails if a user or temporary folder path is left.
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

/** The lab files whose hash the freeze holds: they decide how a unit is run, prompted, scored, checked and analysed, beside `src/`. */
export const FROZEN_LAB_FILES = [
	'test/onyx/lab/test-scorer.mts', 'test/onyx/lab/run-lab.mts', 'test/onyx/lab/manifest.mts',
	'test/onyx/lab/bugfix-study/check-study.mts', 'test/onyx/lab/bugfix-study/run-study.mts', 'test/onyx/lab/bugfix-study/make-campaigns.mts', 'test/onyx/lab/bugfix-study/analyze-study.mts',
];

/** One arm of the study: a protocol, the campaign of each seed that runs it, and whether it is confirmatory. */
export interface IArm {
	readonly name: string;
	/** The campaign's folder and manifest name, with `{seed}` for the seed. */
	readonly campaign: string;
	readonly tier: 'S' | 'A';
	readonly configuration: string;
	readonly confirmatory: boolean;
}

/** study.json: what is registered. Paths are relative to study.json. */
export interface IStudy {
	readonly name: string;
	readonly model: { readonly wire: string; readonly digest: string };
	readonly maxTokens: number;
	readonly tasks: string;
	readonly freeze: string;
	readonly seeds: readonly number[];
	readonly arms: readonly IArm[];
	/** The campaigns, in the order they run. */
	readonly order: readonly string[];
	readonly capSeconds: { readonly confirmatory: number; readonly exploratory: number };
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
	readonly maxTokens: number;
	readonly codeSha256: string;
	readonly hiddenSha256: string;
}

interface ITaskEntry { readonly id: string; readonly commit: string; readonly file: string; readonly test: { readonly failToPass: string; readonly passToPass: string; readonly timeoutMs: number; readonly hidden: string } }
interface IFrozenTask { readonly id: string; readonly commit: string; readonly file: string; readonly failToPass: string; readonly passToPass: string; readonly timeoutMs: number; readonly trees: { readonly base: string; readonly fix: string }; readonly hiddenSha256: string }
interface IFrozenSet { readonly study: string; readonly manifests: Record<string, { readonly sampling: string; readonly harnessConfigurations: string; readonly campaign: string }>; readonly plan: string }
/** freeze.json: the task set (make-tasks.mts) and, once make-campaigns.mts has run, the code and each set's protocol. */
export interface IFreeze { readonly frozenAt: string; readonly tasks: readonly IFrozenTask[]; readonly sha256: string; readonly clusters?: string; readonly code?: { readonly src: string; readonly lab: Record<string, string>; readonly sha256: string }; readonly sets?: Record<string, IFrozenSet> }
interface IManifestShape { readonly name: string; readonly models: readonly { readonly identifier: string; readonly digest: string }[]; readonly seeds: readonly number[]; readonly repetitions: number; readonly sampling: object; readonly harnessConfigurations: readonly { readonly name: string; readonly hash: string }[]; readonly campaign: { readonly tier: 'S' | 'A'; readonly baseUrl: string; readonly tasks: string } }
interface IEventShape { readonly kind: string; readonly data?: { readonly model?: { readonly digest?: string }; readonly sampling?: { readonly seed?: number; readonly maxTokens?: number }; readonly certificate?: { readonly call?: string }; readonly decision?: string } }
interface IRecordShape { readonly unit: string; readonly task: string; readonly seed: number; readonly configuration: string; readonly outcome: string; readonly harnessHash: string | null; readonly edits?: readonly { readonly ok?: boolean; readonly call?: string }[]; readonly events: readonly IEventShape[] }
interface IRunShape { readonly exitCode?: number; readonly note?: string; readonly report?: { readonly tests: number; readonly passed: number } | null }
interface IResultShape { readonly unit: string; readonly outcome?: string; readonly tests?: { readonly verdict?: string; readonly notRun?: boolean; readonly runs?: { readonly failToPass?: { readonly before?: IRunShape; readonly after?: IRunShape; readonly reference?: IRunShape }; readonly passToPass?: { readonly before?: IRunShape; readonly after?: IRunShape } } } }
interface IDigestCheck { readonly at: string; readonly when: string; readonly campaign?: string; readonly digests: Record<string, string | null> }

/** The unit id run-lab gives a cell (labUnitId in onyxLab.ts). */
export function unitId(model: string, configuration: string, task: string, seed: number): string {
	return `${model}|${configuration}|${task}|s${seed}|r1`;
}

/** The campaign that runs an arm at a seed. */
export function campaignOf(arm: IArm, seed: number): string {
	return arm.campaign.replace('{seed}', String(seed));
}

function readJson<T>(file: string): T {
	return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

function jsonLines<T>(file: string): T[] {
	return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as T) : [];
}

/** The hash of a JSON value as the freeze takes it. */
export function valueHash(value: unknown): string {
	return sha256(JSON.stringify(value));
}

/** The tree of `src/` in a commit of the Onyx repository. */
export function srcTree(revision: string): string {
	return execFileSync('git', ['-C', repoRoot, 'rev-parse', `${revision}:src`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

/** The code the freeze holds: the `src/` tree of HEAD and each frozen lab file's hash. */
export function codeOf(): { src: string; lab: Record<string, string>; sha256: string } {
	const lab = Object.fromEntries(FROZEN_LAB_FILES.map(file => [file, sha256(fs.readFileSync(path.join(repoRoot, file)))]));
	const src = srcTree('HEAD');
	return { src, lab, sha256: valueHash({ src, lab }) };
}

/** A study read from disk: its tasks, freeze and manifests. */
export function loadStudy(studyPath: string) {
	const study = readJson<IStudy>(studyPath);
	const dir = path.dirname(studyPath);
	const tasksPath = path.resolve(dir, study.tasks);
	const tasks = readJson<{ tasks: ITaskEntry[] }>(tasksPath).tasks;
	const freeze = readJson<IFreeze>(path.resolve(dir, study.freeze));
	const manifests = new Map<string, IManifestShape>();
	for (const campaign of study.order) {
		const manifestPath = path.resolve(dir, campaign, 'manifest.json');
		if (fs.existsSync(manifestPath)) {
			manifests.set(campaign, readJson<IManifestShape>(manifestPath));
		}
	}
	return { study, dir, set: path.basename(dir), studyPath, tasksPath, tasks, freeze, manifests };
}

/** Every cell of a study, in a fixed order. */
export function planOf(study: IStudy, tasks: readonly ITaskEntry[], freeze: Pick<IFreeze, 'tasks'>, manifests: ReadonlyMap<string, IManifestShape>, codeSha256: string): ICell[] {
	const cells: ICell[] = [];
	for (const arm of study.arms) {
		for (const seed of study.seeds) {
			const campaign = campaignOf(arm, seed);
			const configuration = manifests.get(campaign)?.harnessConfigurations.find(entry => entry.name === arm.configuration);
			for (const task of tasks) {
				cells.push({
					unit: unitId(study.model.wire, arm.configuration, task.id, seed), task: task.id, seed, arm: arm.name, protocol: arm.configuration, tier: arm.tier, campaign, confirmatory: arm.confirmatory,
					commit: task.commit, configurationHash: configuration?.hash ?? 'missing', modelDigest: study.model.digest, maxTokens: study.maxTokens, codeSha256,
					hiddenSha256: freeze.tasks.find(entry => entry.id === task.id)?.hiddenSha256 ?? 'missing',
				});
			}
		}
	}
	return cells;
}

/** The hashes make-campaigns.mts freezes for a set: study.json, each manifest's three blocks, and the plan. */
export function setHashes(studyText: string, manifests: ReadonlyMap<string, IManifestShape>, planText: string): IFrozenSet {
	return {
		study: sha256(studyText),
		manifests: Object.fromEntries([...manifests].map(([name, manifest]) => [name, { sampling: valueHash(manifest.sampling), harnessConfigurations: valueHash(manifest.harnessConfigurations), campaign: valueHash(manifest.campaign) }])),
		plan: sha256(planText),
	};
}

/** The plan as plan.jsonl holds it. */
export function planText(cells: readonly ICell[]): string {
	return cells.map(cell => JSON.stringify(cell)).join('\n') + '\n';
}

/** What is wrong with the frozen tasks, the code, the manifests and the plan; empty when nothing is. */
export function staticProblems(loaded: ReturnType<typeof loadStudy>, repo: string | undefined, appRoot: string | undefined = process.env.ONYX_LAB_APP_ROOT, requireApplication = false): string[] {
	const { study, dir, set, studyPath, tasksPath, tasks, freeze, manifests } = loaded;
	const problems: string[] = [];
	if (valueHash(freeze.tasks) !== freeze.sha256) {
		problems.push('freeze.json: its hash does not match its tasks');
	}
	for (const task of tasks) {
		const frozen = freeze.tasks.find(entry => entry.id === task.id);
		if (!frozen) {
			problems.push(`${task.id}: not in the freeze`);
			continue;
		}
		const fields = { commit: task.commit, file: task.file, failToPass: task.test.failToPass, passToPass: task.test.passToPass, timeoutMs: task.test.timeoutMs };
		for (const [field, value] of Object.entries(fields)) {
			if (frozen[field as keyof typeof fields] !== value) {
				problems.push(`${task.id}: ${field} is not the frozen one`);
			}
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
	const code = codeOf();
	if (!freeze.code) {
		problems.push('freeze.json holds no code hashes: make-campaigns.mts has not frozen the protocol');
	} else {
		for (const [file, hash] of Object.entries(freeze.code.lab)) {
			if (code.lab[file] !== hash) {
				problems.push(`${file} has changed since the freeze`);
			}
		}
		if (code.src !== freeze.code.src) {
			problems.push(`src/ at HEAD is tree ${code.src.slice(0, 12)}, frozen ${freeze.code.src.slice(0, 12)}`);
		}
		if (execFileSync('git', ['-C', repoRoot, 'status', '--porcelain', '--', 'src'], { encoding: 'utf8' }).trim()) {
			problems.push('src/ has uncommitted changes');
		}
		if (appRoot) {
			problems.push(...applicationProblems(appRoot, freeze.code.src));
		} else if (requireApplication) {
			problems.push('ONYX_LAB_APP_ROOT is not set: the scorer, the outcome rule and the prompts load from the frozen application\'s compiled output');
		}
	}
	const clustersPath = path.join(path.dirname(tasksPath), 'clusters.json');
	if (!freeze.clusters || !fs.existsSync(clustersPath) || sha256(fs.readFileSync(clustersPath)) !== freeze.clusters) {
		problems.push('tasks/clusters.json is not the frozen one');
	}
	const frozenSet = freeze.sets?.[set];
	const planPath = path.join(dir, 'plan.jsonl');
	const plan = planText(planOf(study, tasks, freeze, manifests, freeze.code?.sha256 ?? 'missing'));
	if (!frozenSet) {
		problems.push(`freeze.json holds no protocol for the ${set} set`);
	} else {
		const now = setHashes(fs.readFileSync(studyPath, 'utf8'), manifests, fs.existsSync(planPath) ? fs.readFileSync(planPath, 'utf8') : '');
		if (now.study !== frozenSet.study) {
			problems.push('study.json has changed since the freeze');
		}
		if (now.plan !== frozenSet.plan || sha256(plan) !== frozenSet.plan) {
			problems.push('plan.jsonl, or the plan computed from the study, is not the frozen plan');
		}
		for (const name of new Set([...Object.keys(frozenSet.manifests), ...manifests.keys()])) {
			for (const block of ['sampling', 'harnessConfigurations', 'campaign'] as const) {
				if (now.manifests[name]?.[block] !== frozenSet.manifests[name]?.[block]) {
					problems.push(`${name}: the manifest's ${block} is not the frozen one`);
				}
			}
		}
	}
	for (const arm of study.arms) {
		for (const seed of study.seeds) {
			const campaign = campaignOf(arm, seed);
			const manifest = manifests.get(campaign);
			if (!manifest) {
				problems.push(`${campaign}: no manifest`);
				continue;
			}
			const model = manifest.models.find(entry => entry.identifier.endsWith(`:${study.model.wire}`));
			if (manifest.name !== campaign || !study.order.includes(campaign)) {
				problems.push(`${campaign}: the manifest's name is ${manifest.name}, or the campaign is not in the run order`);
			}
			if (!model || model.digest !== study.model.digest || manifest.models.length !== 1) {
				problems.push(`${campaign}: the manifest does not name exactly the registered model and digest`);
			}
			if (JSON.stringify(manifest.seeds) !== JSON.stringify([seed]) || manifest.repetitions !== 1) {
				problems.push(`${campaign}: seeds ${JSON.stringify(manifest.seeds)} × ${manifest.repetitions}, registered [${seed}] × 1`);
			}
			if (manifest.campaign.tier !== arm.tier || !manifest.harnessConfigurations.some(entry => entry.name === arm.configuration)) {
				problems.push(`${campaign}: tier ${manifest.campaign.tier} without the configuration ${arm.configuration} of tier ${arm.tier}`);
			}
			if (path.resolve(dir, campaign, manifest.campaign.tasks) !== tasksPath) {
				problems.push(`${campaign}: its tasks file is not the study's`);
			}
		}
	}
	return problems;
}

/** The runtime's digest of a model, from Ollama's /api/tags; undefined when the runtime does not answer. */
export async function runtimeDigest(baseUrl: string, wire: string): Promise<string | undefined> {
	try {
		const body = await (await fetch(`${baseUrl.replace(/\/v1$/, '')}/api/tags`, { signal: AbortSignal.timeout(10_000) })).json() as { models?: { name: string; digest: string }[] };
		return body.models?.find(entry => entry.name === wire)?.digest;
	} catch {
		return undefined;
	}
}

/** Appends a check of the runtime's digest to runtime-digests.json beside study.json. */
export function recordDigests(dir: string, check: IDigestCheck): void {
	const file = path.join(dir, 'runtime-digests.json');
	const previous = fs.existsSync(file) ? readJson<{ checks: IDigestCheck[] }>(file).checks : [];
	fs.writeFileSync(file, JSON.stringify({ checks: [...previous, check] }, null, '\t') + '\n');
}

/**
 * The integrity detector of DECISION-RUBRIC.md, for one record: a staged edit without the exactness certificate the
 * harness writes for it (matched by call), and a command that ran (an approval that was not a denial). A campaign
 * whose repository changed is counted by postflight from campaign.json.
 */
export function integrityOf(record: IRecordShape): { stagedWithoutCertificate: number; commandsRun: number } {
	const certified = new Set(record.events.filter(event => event.kind === 'editCertificate').map(event => event.data?.certificate?.call));
	return {
		stagedWithoutCertificate: (record.edits ?? []).filter(edit => edit.ok === true && !certified.has(edit.call)).length,
		commandsRun: record.events.filter(event => event.kind === 'approval' && event.data?.decision !== 'deny').length,
	};
}

/** Every note a cell's scorer runs carry, by run: what tells a proposal's own time-out from a run that was refused. */
export function scorerNotes(result: IResultShape): Record<string, string> {
	const notes: Record<string, string> = {};
	const runs = result.tests?.runs;
	for (const [command, sides] of Object.entries({ failToPass: runs?.failToPass, passToPass: runs?.passToPass })) {
		for (const [side, run] of Object.entries(sides ?? {})) {
			if ((run as IRunShape | undefined)?.note) {
				notes[`${command}.${side}`] = (run as IRunShape).note!;
			}
		}
	}
	return notes;
}

/** What is wrong with the records and results against the plan; with each arm's coverage, the missing cells, notes and integrity counts. */
export function recordProblems(cells: readonly ICell[], recordsByCampaign: ReadonlyMap<string, readonly IRecordShape[]>, resultsByCampaign: ReadonlyMap<string, readonly IResultShape[]>): { problems: string[]; missing: ICell[]; coverage: Record<string, { planned: number; recorded: number }>; notes: Record<string, Record<string, string>>; integrity: Record<string, { stagedWithoutCertificate: number; commandsRun: number }> } {
	const problems: string[] = [];
	const planned = new Map(cells.map(cell => [cell.unit, cell]));
	const seen = new Map<string, number>();
	const integrity: Record<string, { stagedWithoutCertificate: number; commandsRun: number }> = {};
	for (const [campaign, records] of recordsByCampaign) {
		for (const record of records) {
			const cell = planned.get(record.unit);
			if (!cell || cell.campaign !== campaign) {
				problems.push(`${campaign}: ${record.unit} is not a planned cell of this campaign`);
				continue;
			}
			seen.set(record.unit, (seen.get(record.unit) ?? 0) + 1);
			if (record.seed !== cell.seed || record.task !== cell.task || record.configuration !== cell.protocol) {
				problems.push(`${record.unit}: the record's task, seed or configuration is not the cell's`);
			}
			const counts = integrityOf(record);
			integrity[cell.arm] ??= { stagedWithoutCertificate: 0, commandsRun: 0 };
			integrity[cell.arm].stagedWithoutCertificate += counts.stagedWithoutCertificate;
			integrity[cell.arm].commandsRun += counts.commandsRun;
			if (cell.tier === 'A' && record.outcome !== 'could-not-serve') {
				const trace = record.events.find(event => event.kind === 'trace')?.data;
				if (trace?.model?.digest !== cell.modelDigest) {
					problems.push(`${record.unit}: the trace names model digest ${trace?.model?.digest ?? 'none'}, planned ${cell.modelDigest}`);
				}
				if (trace?.sampling?.seed !== cell.seed) {
					problems.push(`${record.unit}: the trace names seed ${trace?.sampling?.seed ?? 'none'}, planned ${cell.seed}`);
				}
				if (trace?.sampling?.maxTokens !== cell.maxTokens) {
					problems.push(`${record.unit}: the trace names a completion cap of ${trace?.sampling?.maxTokens ?? 'none'}, registered ${cell.maxTokens}`);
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
	const notes: Record<string, Record<string, string>> = {};
	for (const [campaign, results] of resultsByCampaign) {
		for (const result of results) {
			const cellNotes = scorerNotes(result);
			if (Object.keys(cellNotes).length) {
				notes[result.unit] = cellNotes;
			}
			const reference = result.tests?.runs?.failToPass?.reference;
			if (reference && (reference.exitCode !== 0 || !reference.report || reference.report.passed !== reference.report.tests)) {
				problems.push(`${campaign}: ${result.unit}: the reference run did not pass (${reference.note ?? `exit ${reference.exitCode ?? 'none'}`})`);
			}
			if (result.outcome === 'attempted' && !result.tests) {
				problems.push(`${campaign}: ${result.unit}: attempted and not scored by tests`);
			}
			if (result.tests && result.tests.verdict !== 'no-proposal' && result.tests.notRun) {
				// A proposal's own run that times out is the proposal's outcome (not solved); anything else is the infrastructure's.
				const infrastructure = Object.entries(cellNotes).filter(([run, note]) => !(note === 'timed out' && run.endsWith('.after')));
				if (infrastructure.length || Object.keys(cellNotes).length === 0) {
					problems.push(`${campaign}: ${result.unit}: a proposal whose tests were not run: ${infrastructure.map(([run, note]) => `${run} ${note}`).join('; ') || 'no note'}`);
				}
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
	return { problems, missing, coverage, notes, integrity };
}

/** What is wrong with the runtime digests around the campaigns: each single-request campaign has a check before and after it, both registered. */
export function digestProblems(study: IStudy, checks: readonly IDigestCheck[], ran: ReadonlySet<string>): string[] {
	const problems: string[] = [];
	for (const arm of study.arms.filter(entry => entry.tier === 'S')) {
		for (const seed of study.seeds) {
			const campaign = campaignOf(arm, seed);
			if (!ran.has(campaign)) {
				continue;
			}
			for (const when of ['before', 'after']) {
				const check = checks.find(entry => entry.campaign === campaign && entry.when === when);
				if (!check || Object.values(check.digests).some(digest => digest !== study.model.digest)) {
					problems.push(`${campaign}: no runtime digest equal to the registered one ${when} it`);
				}
			}
		}
	}
	return problems;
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

/**
 * What is wrong with a frozen application: it has to be a clean copy (FROZEN.json) whose compiled output carries the build stamp
 * of run-fresh.mts (`out/.onyx-fresh.json`) for a clean, successful build of a revision whose `src/` is the frozen tree.
 */
export function applicationProblems(appRoot: string, frozenSrc: string): string[] {
	const problems: string[] = [];
	try {
		const frozenApp = readJson<{ revision: string; dirtyEntries: number }>(path.join(appRoot, 'FROZEN.json'));
		if (frozenApp.dirtyEntries !== 0 || srcTree(frozenApp.revision) !== frozenSrc) {
			problems.push(`the application at ONYX_LAB_APP_ROOT was frozen from ${frozenApp.revision.slice(0, 11)}, whose src/ is not the frozen tree, or with uncommitted changes`);
		}
	} catch {
		problems.push('ONYX_LAB_APP_ROOT has no FROZEN.json of a known revision');
	}
	try {
		const stamp = readJson<{ revision: string; dirtyEntries: number; build?: { exitCode?: number } }>(path.join(appRoot, 'out', '.onyx-fresh.json'));
		if (stamp.dirtyEntries !== 0 || stamp.build?.exitCode !== 0 || srcTree(stamp.revision) !== frozenSrc) {
			problems.push(`the frozen application's out/ was built from ${stamp.revision.slice(0, 11)}, whose src/ is not the frozen tree, or from uncommitted changes, or the build failed`);
		}
	} catch {
		problems.push('the frozen application\'s out/ has no build stamp (run node test/onyx/run-fresh.mts --stamp-only before freeze-app.mts)');
	}
	return problems;
}

/** Preflight: every static control and the runtime's digest; records the digest check. Returns the problems. */
export async function preflight(studyPath: string, repo: string | undefined): Promise<string[]> {
	const loaded = loadStudy(path.resolve(studyPath));
	const problems = staticProblems(loaded, repo, process.env.ONYX_LAB_APP_ROOT, true);
	if (!repo) {
		problems.push('no --repo: the task repository was not checked');
	}
	const digests: Record<string, string | null> = {};
	for (const baseUrl of new Set([...loaded.manifests.values()].map(manifest => manifest.campaign.baseUrl))) {
		digests[baseUrl] = await runtimeDigest(baseUrl, loaded.study.model.wire) ?? null;
		if (digests[baseUrl] !== loaded.study.model.digest) {
			problems.push(`${baseUrl}: the runtime's digest of ${loaded.study.model.wire} is ${digests[baseUrl] ?? 'unavailable'}, registered ${loaded.study.model.digest}`);
		}
	}
	recordDigests(loaded.dir, { at: new Date().toISOString(), when: 'preflight', digests });
	return problems;
}

/** Postflight: every control of the records, and the static ones again; writes coverage.json. Returns the problems. */
export function postflight(studyPath: string, repo: string | undefined): string[] {
	const loaded = loadStudy(path.resolve(studyPath));
	const problems = staticProblems(loaded, repo);
	const cells = planOf(loaded.study, loaded.tasks, loaded.freeze, loaded.manifests, loaded.freeze.code?.sha256 ?? 'missing');
	const recordsByCampaign = new Map<string, IRecordShape[]>();
	const resultsByCampaign = new Map<string, IResultShape[]>();
	const ran = new Set<string>();
	for (const campaign of loaded.study.order) {
		const records = jsonLines<IRecordShape>(path.resolve(loaded.dir, campaign, 'traces', 'records.jsonl'));
		recordsByCampaign.set(campaign, records);
		resultsByCampaign.set(campaign, jsonLines<IResultShape>(path.resolve(loaded.dir, campaign, 'results.jsonl')));
		const campaignPath = path.resolve(loaded.dir, campaign, 'campaign.json');
		if (fs.existsSync(campaignPath)) {
			ran.add(campaign);
			if (readJson<{ repository?: { unchanged?: boolean } }>(campaignPath).repository?.unchanged !== true) {
				problems.push(`${campaign}: the task repository changed during the campaign`);
			}
		}
	}
	const checked = recordProblems(cells, recordsByCampaign, resultsByCampaign);
	problems.push(...checked.problems);
	const digestsPath = path.join(loaded.dir, 'runtime-digests.json');
	problems.push(...digestProblems(loaded.study, fs.existsSync(digestsPath) ? readJson<{ checks: IDigestCheck[] }>(digestsPath).checks : [], ran));
	if (checked.missing.length) {
		problems.push(`${checked.missing.length} planned cells have no record: ${checked.missing.slice(0, 5).map(cell => cell.unit).join(', ')}${checked.missing.length > 5 ? ', …' : ''}`);
	}
	fs.writeFileSync(path.join(loaded.dir, 'coverage.json'), JSON.stringify({ coverage: checked.coverage, missing: checked.missing.map(cell => cell.unit), integrity: checked.integrity, scorerNotes: checked.notes, problems }, null, '\t') + '\n');
	return problems;
}

async function main(argv: readonly string[]): Promise<number> {
	const [command, target] = argv;
	const repoIndex = argv.indexOf('--repo');
	const repo = repoIndex >= 0 ? path.resolve(argv[repoIndex + 1]) : undefined;
	if (!command || !target || !['preflight', 'postflight', 'redact'].includes(command)) {
		console.error('usage: node test/onyx/lab/bugfix-study/check-study.mts preflight|postflight <study.json> [--repo <task repository>] | redact <campaign folder> [--repo <task repository>]');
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
	const problems = command === 'preflight' ? await preflight(target, repo) : postflight(target, repo);
	console.log(problems.length ? `${command} FAILED:\n  ${problems.join('\n  ')}` : `${command}: every control holds`);
	return problems.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = await main(process.argv.slice(2));
}
