/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study, step 4: run a set's campaigns as registered, one at a time, within the caps.
 *
 *   ONYX_LAB_APP_ROOT=.build/campaign-root node test/onyx/lab/bugfix-study/run-study.mts <study.json> --repo <task repository>
 *
 * It runs preflight (check-study.mts) and stops if it fails. Then it runs each campaign of study.json `order` with
 * run-lab.mts, after a check of the runtime's digest and before another, both recorded in runtime-digests.json. The
 * caps are machine seconds summed over every session's campaign.json: confirmatory campaigns share
 * `capSeconds.confirmatory`, exploratory ones `capSeconds.exploratory`. A campaign is not started once its cap is used,
 * and one that is running when its cap is reached is stopped with SIGINT, which cancels the unit in flight and leaves no
 * record of it. The study then ends with the missing cells, and the plan is not changed. Postflight runs at the end.
 * It resumes: a campaign's finished cells are not run again.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStudy, postflight, preflight, recordDigests, runtimeDigest } from './check-study.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');

/** The machine seconds a campaign has used over its sessions, from its campaign.json. */
function usedSeconds(dir: string): number {
	const file = path.join(dir, 'campaign.json');
	return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as { machineSeconds?: number }).machineSeconds ?? 0 : 0;
}

async function main(argv: readonly string[]): Promise<number> {
	const studyArg = argv[0];
	const repoIndex = argv.indexOf('--repo');
	const repo = repoIndex >= 0 ? path.resolve(argv[repoIndex + 1]) : undefined;
	if (!studyArg || !repo) {
		console.error('usage: ONYX_LAB_APP_ROOT=<frozen application> node test/onyx/lab/bugfix-study/run-study.mts <study.json> --repo <task repository>');
		return 2;
	}
	const studyPath = path.resolve(studyArg);
	const loaded = loadStudy(studyPath);
	const { study, dir } = loaded;
	if (study.arms.some(arm => arm.tier === 'A') && !process.env.ONYX_LAB_APP_ROOT) {
		console.error('run-study: the agent campaigns run in a frozen copy of the application: set ONYX_LAB_APP_ROOT (freeze-app.mts)');
		return 2;
	}
	const problems = await preflight(studyPath, repo);
	if (problems.length) {
		console.error(`run-study: preflight FAILED, nothing was run:\n  ${problems.join('\n  ')}`);
		return 1;
	}
	const confirmatory = (campaign: string) => study.arms.filter(arm => study.seeds.some(seed => arm.campaign.replace('{seed}', String(seed)) === campaign)).every(arm => arm.confirmatory);
	const used = (kind: boolean) => study.order.filter(campaign => confirmatory(campaign) === kind).reduce((sum, campaign) => sum + usedSeconds(path.join(dir, campaign)), 0);
	let stoppedAtCap: string | undefined;
	for (const campaign of study.order) {
		const kind = confirmatory(campaign);
		const cap = kind ? study.capSeconds.confirmatory : study.capSeconds.exploratory;
		const left = cap - used(kind);
		if (left <= 0) {
			stoppedAtCap ??= campaign;
			console.log(`run-study: the ${kind ? 'confirmatory' : 'exploratory'} cap of ${cap} s is used; ${campaign} is not started`);
			continue;
		}
		const manifestPath = path.join(dir, campaign, 'manifest.json');
		const baseUrl = loaded.manifests.get(campaign)!.campaign.baseUrl;
		recordDigests(dir, { at: new Date().toISOString(), when: 'before', campaign, digests: { [baseUrl]: await runtimeDigest(baseUrl, study.model.wire) ?? null } });
		console.log(`run-study: ${campaign}, ${left} s of the ${kind ? 'confirmatory' : 'exploratory'} cap left`);
		const child = spawn(process.execPath, [path.join(repoRoot, 'test', 'onyx', 'lab', 'run-lab.mts'), manifestPath, '--repo', repo], { stdio: 'inherit', env: process.env });
		let atCap = false;
		const timer = setTimeout(() => {
			atCap = true;
			console.log(`run-study: the cap is reached during ${campaign}; stopping it`);
			child.kill('SIGINT');
		}, left * 1000);
		const code: number | null = await new Promise(resolve => child.on('exit', resolve));
		clearTimeout(timer);
		recordDigests(dir, { at: new Date().toISOString(), when: 'after', campaign, digests: { [baseUrl]: await runtimeDigest(baseUrl, study.model.wire) ?? null } });
		if (atCap) {
			stoppedAtCap ??= campaign;
			continue;
		}
		if (code !== 0) {
			console.error(`run-study: ${campaign} ended with exit code ${code}; stopping here (run-lab.mts: 1 failed, 3 stopped before the end, 4 the repository changed, 130 cancelled)`);
			return 1;
		}
	}
	const after = postflight(studyPath, repo);
	if (stoppedAtCap) {
		console.log(`run-study: stopped at a cap from ${stoppedAtCap} on; coverage.json lists the missing cells`);
	}
	console.log(after.length ? `run-study: postflight FAILED:\n  ${after.join('\n  ')}` : 'run-study: postflight: every control holds');
	return after.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = await main(process.argv.slice(2));
}
