/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study, step 3: the protocol. For the smoke set or the held-out set, writes study.json, one run-lab manifest
 * a campaign and plan.jsonl from the registered parameters below (the study's PREREGISTRATION.md), and freezes them:
 * freeze.json gets the hash of tasks/clusters.json, the code hashes (FROZEN_LAB_FILES and the `src/` tree of HEAD) and,
 * for the set, the hashes of study.json, of each manifest's sampling, harness configuration and campaign blocks, and of
 * the plan. Runs nothing.
 *
 *   node test/onyx/lab/bugfix-study/make-campaigns.mts smoke|held-out
 *
 * A campaign runs one arm group at one seed, because run-lab.mts runs one tier a manifest and a manifest's cells in the
 * order task, configuration, seed. The registered order (study.json `order`) is rounds by seed: the agent campaign (the
 * default and edit-first, paired within each task), then the single-request campaign; after every confirmatory round,
 * the exploratory repaired-text campaigns. A cap that binds therefore drops the last cells of one round, spread over the
 * repositories by the task order (make-tasks.mts), not an arm or a repository. run-study.mts enforces the caps.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from './find-candidates.mts';
import { campaignOf, codeOf, loadStudy, planOf, planText, setHashes, valueHash, type IArm, type IStudy } from './check-study.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const studyDir = path.join(repoRoot, 'docs', 'research', '2026-12-23-bugfix-study');

/** The registered parameters. A change here after the freeze is a change of plan and has to be recorded as one. */
export const REGISTERED = {
	model: { identifier: 'ollama:qwen2.5-coder:7b', wire: 'qwen2.5-coder:7b', digest: 'dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364', runtime: { name: 'ollama', version: '0.33.0' } },
	baseUrl: 'http://127.0.0.1:11510/v1',
	temperature: 0.2,
	/**
	 * Completion tokens a request, for every arm: the product's own cap for a 16,384-token context (outputCapTokens in
	 * onyxContextBudget.ts, 15% of the context), which the agent arms use whatever a manifest says. The single request is
	 * given the same, so that no arm has a longer answer than another.
	 */
	maxTokens: 2457,
	contextTokens: 16384,
	maxSourceChars: 24000,
	seeds: { smoke: [1], 'held-out': [1, 2, 3] },
	/** Per unit, in milliseconds; the smoke set's longest unit set it (PREREGISTRATION.md, "Budgets"). */
	unitTimeoutMs: 600_000,
	/** Machine seconds, summed over sessions, for the confirmatory campaigns and then for the exploratory ones. */
	capSeconds: { smoke: { confirmatory: 3600, exploratory: 1800 }, 'held-out': { confirmatory: 43_200, exploratory: 14_400 } },
	oracle: { maxRunsPerCommand: 12, consent: 'the bug-fix study\'s PREREGISTRATION.md: the lab runs each task\'s own test commands in the sandboxed oracle, each at most 12 times a task' },
} as const;

const AGENT_BASE = { editProtocol: 'search-replace', promptStyle: 'compact', evictionPolicy: 'oldest-results-first', contextTokens: REGISTERED.contextTokens, turnCap: 8, verificationFeedback: true, toolSlotPolicy: 'essentials-first', maxTools: 8, toolResultChars: 4000, readToolLineNumbering: true };
/** The configurations: tier A's are the product's own for these models but for the protocol; the hashes are the engine's for these values. */
const CONFIGURATIONS = {
	'constrained-envelope': { name: 'constrained-envelope', hash: '9801945d', configuration: { ...AGENT_BASE, toolCallProtocol: 'constrained-envelope' } },
	'constrained-edit-first': { name: 'constrained-edit-first', hash: '11e5e498', configuration: { ...AGENT_BASE, toolCallProtocol: 'constrained-edit-first' } },
	'repaired-text': { name: 'repaired-text', hash: '12d979d4', configuration: { ...AGENT_BASE, toolCallProtocol: 'repaired-text' } },
	'none-single-turn': { name: 'none-single-turn', hash: '00000000', configuration: {} },
} as const;

/** The campaign groups: which arms run together, in which tier. */
const GROUPS = {
	agent: { tier: 'A', configurations: ['constrained-envelope', 'constrained-edit-first'] },
	single: { tier: 'S', configurations: ['none-single-turn'] },
	repaired: { tier: 'A', configurations: ['repaired-text'] },
} as const;

/** The arms. `repaired-text` is exploratory: it runs after the confirmatory rounds, within its own cap, and decides nothing. */
export const ARMS: readonly Omit<IArm, 'campaign'>[] = [
	{ name: 'default', tier: 'A', configuration: 'constrained-envelope', confirmatory: true },
	{ name: 'edit-first', tier: 'A', configuration: 'constrained-edit-first', confirmatory: true },
	{ name: 'single-turn', tier: 'S', configuration: 'none-single-turn', confirmatory: true },
	{ name: 'repaired-text', tier: 'A', configuration: 'repaired-text', confirmatory: false },
];

/** A campaign's name: dated, as run-lab.mts wants, and the same as its folder. */
export function campaignName(set: string, group: string, seed: number | string): string {
	return `2026-12-23-bugfix-${set}-${group}-s${seed}`;
}

function main(argv: readonly string[]): number {
	const set = argv[0];
	if (set !== 'smoke' && set !== 'held-out') {
		console.error('usage: node test/onyx/lab/bugfix-study/make-campaigns.mts smoke|held-out');
		return 2;
	}
	const setDir = path.join(studyDir, set);
	const tasksFile = path.join(studyDir, 'tasks', `${set}-tasks.json`);
	const freezePath = path.join(studyDir, 'tasks', 'freeze.json');
	const tasks: { tasks: { id: string }[] } = JSON.parse(fs.readFileSync(tasksFile, 'utf8'));
	const freeze = JSON.parse(fs.readFileSync(freezePath, 'utf8'));
	const seeds = REGISTERED.seeds[set];
	const order: string[] = [];
	for (const seed of seeds) {
		order.push(campaignName(set, 'agent', seed), campaignName(set, 'single', seed));
	}
	for (const seed of seeds) {
		order.push(campaignName(set, 'repaired', seed));
	}
	for (const [group, spec] of Object.entries(GROUPS)) {
		for (const seed of seeds) {
			const name = campaignName(set, group, seed);
			const dir = path.join(setDir, name);
			fs.mkdirSync(dir, { recursive: true });
			const display = path.relative(repoRoot, dir).split(path.sep).join('/');
			const manifest = {
				version: 1, name, createdAt: new Date().toISOString(),
				models: [{ identifier: REGISTERED.model.identifier, digest: REGISTERED.model.digest, runtime: REGISTERED.model.runtime, context: { requestedTokens: REGISTERED.contextTokens, reportedTokens: null, verifiedTokens: null, mechanism: 'OLLAMA_CONTEXT_LENGTH' } }],
				seeds: [seed], sampling: { temperature: REGISTERED.temperature, maxTokens: REGISTERED.maxTokens, responseFormat: spec.tier === 'A' },
				harnessConfigurations: spec.configurations.map(configuration => CONFIGURATIONS[configuration]),
				taskSet: { name: `bug-fix study, ${set} set`, hash: sha256(fs.readFileSync(tasksFile)).slice(0, 16), count: tasks.tasks.length },
				repetitions: 1,
				machine: { platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model ?? 'unknown', memoryGiB: Math.round(os.totalmem() / 2 ** 30), nodeVersion: process.versions.node },
				regenerate: [
					{ output: 'traces/records.jsonl, campaign.json', command: `node test/onyx/lab/bugfix-study/run-study.mts docs/research/2026-12-23-bugfix-study/${set}/study.json --repo <task repository>` },
					{ output: 'results.jsonl, summary.json', command: `node test/onyx/lab/run-lab.mts ${display}/manifest.json --repo <task repository> --rescore` },
				],
				notes: `The bug-fix study (docs/research/2026-12-23-bugfix-study), ${set} set, seed ${seed}. The task repository is built by make-tasks.mts.`,
				campaign: {
					tier: spec.tier, baseUrl: REGISTERED.baseUrl, tasks: path.relative(dir, tasksFile).split(path.sep).join('/'), unitTimeoutMs: REGISTERED.unitTimeoutMs,
					...(spec.tier === 'S' ? { maxBeforeChars: REGISTERED.maxSourceChars } : {}), oracle: REGISTERED.oracle,
				},
			};
			fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, '\t') + '\n');
		}
	}
	const study: IStudy = {
		name: `bug-fix study, ${set} set`, model: { wire: REGISTERED.model.wire, digest: REGISTERED.model.digest }, maxTokens: REGISTERED.maxTokens,
		tasks: `../tasks/${set}-tasks.json`, freeze: '../tasks/freeze.json', seeds: [...seeds],
		arms: ARMS.map(arm => ({ ...arm, campaign: campaignName(set, arm.tier === 'S' ? 'single' : arm.confirmatory ? 'agent' : 'repaired', '{seed}') })),
		order, capSeconds: REGISTERED.capSeconds[set],
	};
	const studyPath = path.join(setDir, 'study.json');
	fs.writeFileSync(studyPath, JSON.stringify(study, null, '\t') + '\n');
	const code = codeOf();
	const loaded = loadStudy(studyPath);
	for (const arm of study.arms) {
		for (const seed of study.seeds) {
			if (!loaded.manifests.has(campaignOf(arm, seed))) {
				throw new Error(`${campaignOf(arm, seed)}: no manifest was written`);
			}
		}
	}
	const plan = planText(planOf(study, loaded.tasks, freeze, loaded.manifests, code.sha256));
	fs.writeFileSync(path.join(setDir, 'plan.jsonl'), plan);
	const sets = { ...(freeze.sets ?? {}), [set]: setHashes(fs.readFileSync(studyPath, 'utf8'), loaded.manifests, plan) };
	const clusters = sha256(fs.readFileSync(path.join(studyDir, 'tasks', 'clusters.json')));
	fs.writeFileSync(freezePath, JSON.stringify({ ...freeze, clusters, code, sets, protocolSha256: valueHash({ clusters, code, sets }) }, null, '\t') + '\n');
	console.log(`${set}: study.json, plan.jsonl (${plan.trim().split('\n').length} cells) and ${order.length} manifests, frozen in freeze.json`);
	return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = main(process.argv.slice(2));
}
