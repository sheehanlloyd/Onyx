/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The workflows keep their own rules. Read as text, with no YAML parser, so the check needs no dependency:
 *   - every workflow sets `permissions` for the whole file, and none grants a write there;
 *   - every action is pinned to a full commit, never to a tag or a branch;
 *   - every job has a timeout;
 *   - every workflow limits its concurrency;
 *   - no `run:` script has an expression pasted into it that a person or a pull request can write;
 *   - nothing starts on `pull_request_target`;
 *   - the two workflows a pull request must pass have the summary job a branch-protection rule requires, and
 *     neither is kept from starting by a `paths:` filter on its pull-request trigger.
 *
 *   node --test test/onyx/checks/workflows.test.mts
 */

import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const workflowsDir = path.join(repoRoot, '.github', 'workflows');

/** The summary job each required workflow ends with; its name is what a branch-protection rule lists. */
const REQUIRED_SUMMARIES: Record<string, string> = { 'onyx-ci.yml': 'CI required', 'onyx-packaged.yml': 'Packaged smoke required' };

/** The problems of one workflow's text, one line each. */
export function workflowProblems(name: string, text: string): string[] {
	const problems: string[] = [];
	const lines = text.split('\n');
	const topLevel = (key: string) => lines.findIndex(line => line.startsWith(`${key}:`));
	const block = (start: number): string[] => {
		const end = lines.findIndex((line, index) => index > start && /^\S/.test(line) && !line.startsWith('#'));
		return lines.slice(start + 1, end === -1 ? undefined : end);
	};

	const permissions = topLevel('permissions');
	if (permissions === -1) {
		problems.push('no top-level permissions');
	} else if ([lines[permissions], ...block(permissions)].some(line => /\bwrite\b|write-all/.test(line))) {
		problems.push('top-level permissions grant a write');
	}
	if (topLevel('concurrency') === -1) {
		problems.push('no concurrency');
	}
	if (/^\s*pull_request_target\s*:/m.test(text) || /^on:.*pull_request_target/m.test(text)) {
		problems.push('starts on pull_request_target');
	}

	lines.forEach((line, index) => {
		const uses = /^\s*(?:- )?uses:\s*(?<action>\S+)/.exec(line)?.groups?.action;
		if (uses && !uses.startsWith('./') && !/@[0-9a-f]{40}$/.test(uses)) {
			problems.push(`line ${index + 1}: ${uses} is not pinned to a commit`);
		}
	});

	// Jobs: the keys two spaces in, under `jobs:`.
	const jobs = topLevel('jobs');
	const jobLines = jobs === -1 ? [] : block(jobs);
	const jobStarts = jobLines.map((line, index) => ({ name: /^ {2}(?<name>[A-Za-z0-9_-]+):\s*$/.exec(line)?.groups?.name, index })).filter(job => job.name !== undefined);
	jobStarts.forEach((job, position) => {
		const body = jobLines.slice(job.index + 1, jobStarts[position + 1]?.index);
		if (!body.some(line => /^ {4}timeout-minutes:\s*\d+/.test(line))) {
			problems.push(`job ${job.name}: no timeout-minutes`);
		}
	});

	// `run:` scripts: an expression that carries text a person typed belongs in `env:`, not in the script.
	let inRun = false;
	let runIndent = 0;
	lines.forEach((line, index) => {
		const run = /^(?<indent>\s*)(?:- )?run:\s*(?<rest>.*)$/.exec(line);
		const indent = /^\s*/.exec(line)![0].length;
		let script: string | undefined;
		if (run?.groups) {
			runIndent = run.groups.indent.length;
			inRun = /^[|>]/.test(run.groups.rest);
			script = run.groups.rest;
		} else if (inRun && (line.trim() === '' || indent > runIndent)) {
			script = line;
		} else {
			inRun = false;
		}
		if (script !== undefined && /\$\{\{\s*(?:inputs\.|github\.event\.(?!pull_request\.number\b)|github\.head_ref)/.test(script)) {
			problems.push(`line ${index + 1}: an expression a person can write is pasted into a run script`);
		}
	});

	const summary = REQUIRED_SUMMARIES[name];
	if (summary) {
		const summaryJob = jobStarts.map((job, position) => jobLines.slice(job.index + 1, jobStarts[position + 1]?.index)).find(body => body.some(line => line.trim() === `name: ${summary}`));
		if (!summaryJob) {
			problems.push(`no job named "${summary}"`);
		} else {
			if (!summaryJob.some(line => line.trim() === 'if: always()')) {
				problems.push(`"${summary}" does not always run`);
			}
			if (!summaryJob.some(line => /^ {4}needs:/.test(line))) {
				problems.push(`"${summary}" needs no job`);
			}
		}
		const on = topLevel('on');
		const onBlock = on === -1 ? [] : block(on);
		const pullRequest = onBlock.findIndex(line => /^ {2}pull_request:/.test(line));
		const end = onBlock.findIndex((line, index) => index > pullRequest && /^ {2}\S/.test(line));
		const trigger = pullRequest === -1 ? [] : onBlock.slice(pullRequest + 1, end === -1 ? undefined : end);
		if (pullRequest === -1) {
			problems.push('does not start on pull_request');
		} else if (trigger.some(line => /^\s*paths(-ignore)?:/.test(line))) {
			problems.push('a paths filter can keep the required workflow from starting');
		}
	}
	return problems;
}

test('workflows: every committed workflow keeps the rules', () => {
	const found = Object.fromEntries(fs.readdirSync(workflowsDir).filter(name => /\.ya?ml$/.test(name)).sort().map(name => [name, workflowProblems(name, fs.readFileSync(path.join(workflowsDir, name), 'utf8'))]));
	assert.deepStrictEqual(found, { 'onyx-ci.yml': [], 'onyx-nightly.yml': [], 'onyx-packaged.yml': [], 'onyx-release.yml': [], 'onyx-upstream-drill.yml': [] });
});

test('workflows: a workflow that breaks a rule fails, and each broken rule is named', () => {
	const sound = [
		'name: Onyx CI',
		'on:',
		'  pull_request:',
		'    branches: [main]',
		'permissions:',
		'  contents: read',
		'concurrency:',
		'  group: x',
		'jobs:',
		'  build:',
		'    runs-on: ubuntu-24.04',
		'    timeout-minutes: 10',
		'    steps:',
		`      - uses: actions/checkout@${'a'.repeat(40)} # v4`,
		'      - run: echo "$TITLE"',
		'        env:',
		'          TITLE: ${{ github.event.pull_request.title }}',
		'  required:',
		'    name: CI required',
		'    if: always()',
		'    needs: [build]',
		'    runs-on: ubuntu-24.04',
		'    timeout-minutes: 5',
		'    steps:',
		'      - run: echo done',
	].join('\n');
	const change = (from: string, to: string) => workflowProblems('onyx-ci.yml', sound.replace(from, to));
	assert.deepStrictEqual({
		sound: workflowProblems('onyx-ci.yml', sound),
		noPermissions: change('permissions:\n  contents: read\n', ''),
		writePermission: change('contents: read', 'contents: write'),
		noConcurrency: change('concurrency:\n  group: x\n', ''),
		unpinned: change(`@${'a'.repeat(40)} # v4`, '@v4'),
		noTimeout: change('    timeout-minutes: 10\n', ''),
		pastedExpression: change('echo "$TITLE"', 'echo "${{ github.event.pull_request.title }}"'),
		pastedInput: change('echo done', 'echo ${{ inputs.version }}'),
		pullRequestTarget: change('  pull_request:', '  pull_request_target:'),
		pathsFilter: change('    branches: [main]', '    branches: [main]\n    paths:\n      - src/**'),
		noSummary: change('    name: CI required\n', ''),
		summaryCanBeSkipped: change('    if: always()\n', ''),
	}, {
		sound: [],
		noPermissions: ['no top-level permissions'],
		writePermission: ['top-level permissions grant a write'],
		noConcurrency: ['no concurrency'],
		unpinned: ['line 14: actions/checkout@v4 is not pinned to a commit'],
		noTimeout: ['job build: no timeout-minutes'],
		pastedExpression: ['line 15: an expression a person can write is pasted into a run script'],
		pastedInput: ['line 25: an expression a person can write is pasted into a run script'],
		pullRequestTarget: ['starts on pull_request_target', 'does not start on pull_request'],
		pathsFilter: ['a paths filter can keep the required workflow from starting'],
		noSummary: ['no job named "CI required"'],
		summaryCanBeSkipped: ['"CI required" does not always run'],
	});
});
