/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study, step 3: the campaigns. Writes study.json and one run-lab manifest a campaign for the smoke
 * set or the held-out set, from the registered parameters below (PREREGISTRATION.md of the study). Runs nothing.
 *
 *   node test/onyx/lab/bugfix-study/make-campaigns.mts smoke|held-out
 *
 * Three campaigns a set, because run-lab.mts runs one tier a manifest and runs a manifest's configurations together:
 * `agent` (tier A, the agent loop in the application: the default and edit-first), `single` (tier S, one request with
 * the file in it) and `repaired` (tier A, the exploratory repaired-text arm, run last).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from './find-candidates.mts';
import type { IArm, IStudy } from './check-study.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const studyDir = path.join(repoRoot, 'docs', 'research', '2026-12-23-bugfix-study');

/** The registered parameters. A change here after the freeze is a change of plan and has to be recorded as one. */
export const REGISTERED = {
	model: { identifier: 'ollama:qwen2.5-coder:7b', wire: 'qwen2.5-coder:7b', digest: 'dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364', runtime: { name: 'ollama', version: '0.33.0' } },
	baseUrl: 'http://127.0.0.1:11510/v1',
	temperature: 0.2,
	maxTokens: 4096,
	contextTokens: 16384,
	maxSourceChars: 24000,
	seeds: { smoke: [1], 'held-out': [1, 2, 3] },
	/** Per unit, in milliseconds; the smoke set's longest unit set it (PREREGISTRATION.md, "Budgets"). */
	unitTimeoutMs: { smoke: 900_000, 'held-out': 600_000 },
	oracle: { maxRunsPerCommand: 12, consent: 'the bug-fix study\'s PREREGISTRATION.md: the lab runs each task\'s own test commands in the sandboxed oracle' },
} as const;

const AGENT_BASE = { editProtocol: 'search-replace', promptStyle: 'compact', evictionPolicy: 'oldest-results-first', contextTokens: REGISTERED.contextTokens, turnCap: 8, verificationFeedback: true, toolSlotPolicy: 'essentials-first', maxTools: 8, toolResultChars: 4000, readToolLineNumbering: true };
/** The tier A configurations, the product's own for these models but for the protocol; the hashes are the engine's for these values. */
const CONFIGURATIONS = [
	{ name: 'constrained-envelope', hash: '9801945d', configuration: { ...AGENT_BASE, toolCallProtocol: 'constrained-envelope' } },
	{ name: 'constrained-edit-first', hash: '11e5e498', configuration: { ...AGENT_BASE, toolCallProtocol: 'constrained-edit-first' } },
	{ name: 'repaired-text', hash: '12d979d4', configuration: { ...AGENT_BASE, toolCallProtocol: 'repaired-text' } },
];
const SINGLE = { name: 'none-single-turn', hash: '00000000', configuration: {} };

/** The arms. `repaired-text` is exploratory: it runs after the three confirmatory arms, within the cap, and decides nothing. */
export const ARMS: readonly Omit<IArm, 'campaign'>[] = [
	{ name: 'default', tier: 'A', configuration: 'constrained-envelope', confirmatory: true },
	{ name: 'edit-first', tier: 'A', configuration: 'constrained-edit-first', confirmatory: true },
	{ name: 'single-turn', tier: 'S', configuration: 'none-single-turn', confirmatory: true },
	{ name: 'repaired-text', tier: 'A', configuration: 'repaired-text', confirmatory: false },
];

function main(argv: readonly string[]): number {
	const set = argv[0];
	if (set !== 'smoke' && set !== 'held-out') {
		console.error('usage: node test/onyx/lab/bugfix-study/make-campaigns.mts smoke|held-out');
		return 2;
	}
	const setDir = path.join(studyDir, set);
	const tasksFile = path.join(studyDir, 'tasks', `${set}-tasks.json`);
	const tasks: { tasks: { id: string }[] } = JSON.parse(fs.readFileSync(tasksFile, 'utf8'));
	const freeze: { sha256: string } = JSON.parse(fs.readFileSync(path.join(studyDir, 'tasks', 'freeze.json'), 'utf8'));
	const seeds = REGISTERED.seeds[set];
	// run-lab.mts wants a dated name, the same as the campaign's folder.
	const campaigns = { agent: `2026-12-23-bugfix-${set}-agent`, single: `2026-12-23-bugfix-${set}-single`, repaired: `2026-12-23-bugfix-${set}-repaired` };
	for (const [kind, name] of Object.entries(campaigns)) {
		const dir = path.join(setDir, name);
		fs.mkdirSync(dir, { recursive: true });
		const relative = path.relative(dir, tasksFile).split(path.sep).join('/');
		const display = path.relative(repoRoot, dir).split(path.sep).join('/');
		const manifest = {
			version: 1, name, createdAt: new Date().toISOString(),
			models: [{ identifier: REGISTERED.model.identifier, digest: REGISTERED.model.digest, runtime: REGISTERED.model.runtime, context: { requestedTokens: REGISTERED.contextTokens, reportedTokens: null, verifiedTokens: null, mechanism: 'OLLAMA_CONTEXT_LENGTH' } }],
			seeds, sampling: { temperature: REGISTERED.temperature, maxTokens: REGISTERED.maxTokens, responseFormat: kind !== 'single' },
			harnessConfigurations: kind === 'agent' ? CONFIGURATIONS.slice(0, 2) : kind === 'repaired' ? CONFIGURATIONS.slice(2) : [SINGLE],
			taskSet: { name: `bug-fix study, ${set} set`, hash: sha256(fs.readFileSync(tasksFile)).slice(0, 16), count: tasks.tasks.length },
			repetitions: 1,
			machine: { platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model ?? 'unknown', memoryGiB: Math.round(os.totalmem() / 2 ** 30), nodeVersion: process.versions.node },
			regenerate: [
				{ output: 'traces/records.jsonl, campaign.json', command: `node test/onyx/lab/run-lab.mts ${display}/manifest.json --repo <task repository>` },
				{ output: 'results.jsonl, summary.json', command: `node test/onyx/lab/run-lab.mts ${display}/manifest.json --repo <task repository> --rescore` },
			],
			notes: `The bug-fix study (docs/research/2026-12-23-bugfix-study), ${set} set, frozen as ${freeze.sha256.slice(0, 16)}. The task repository is built by make-tasks.mts.`,
			campaign: {
				tier: kind === 'single' ? 'S' : 'A', baseUrl: REGISTERED.baseUrl, tasks: relative, unitTimeoutMs: REGISTERED.unitTimeoutMs[set],
				...(kind === 'single' ? { maxBeforeChars: REGISTERED.maxSourceChars } : {}), oracle: REGISTERED.oracle,
			},
		};
		fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, '\t') + '\n');
	}
	const study: IStudy = {
		name: `bug-fix study, ${set} set`, model: { wire: REGISTERED.model.wire, digest: REGISTERED.model.digest }, tasks: `../tasks/${set}-tasks.json`, freeze: '../tasks/freeze.json', seeds: [...seeds],
		arms: ARMS.map(arm => ({ ...arm, campaign: arm.tier === 'S' ? campaigns.single : arm.confirmatory ? campaigns.agent : campaigns.repaired })),
	};
	fs.writeFileSync(path.join(setDir, 'study.json'), JSON.stringify(study, null, '\t') + '\n');
	console.log(`${set}: study.json and the manifests of ${Object.values(campaigns).join(', ')}`);
	return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = main(process.argv.slice(2));
}
