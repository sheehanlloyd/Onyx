/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Module 5's documents (D2, D4, D6, D8, L19, E3): the public material says what the plan requires of it and
 * nothing the plan forbids.
 *
 *   node --test test/onyx/checks/module5-docs.test.mts
 */

import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openClaimDecisions, recordProblem, tagProblem } from './owner-evidence.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (relative: string) => fs.readFileSync(path.join(repoRoot, relative), 'utf8');
const exists = (relative: string) => fs.existsSync(path.join(repoRoot, relative));

/** The documents a reader outside the project sees. Progress records and raw results are history, not public claims. */
function publicDocuments(): string[] {
	const launch = exists('docs/launch') ? fs.readdirSync(path.join(repoRoot, 'docs', 'launch')).map(name => `docs/launch/${name}`) : [];
	return ['README.md', 'docs/ROADMAP.md', 'docs/SUPPORT.md', 'docs/DESIGN.md', 'docs/UPDATING.md', 'docs/RELEASING.md', 'docs/RUNBOOK-clean-install.md', 'docs/release/NOTES-TEMPLATE.md', 'docs/research/REPORT.md', 'docs/research/REPRODUCE.md', '.github/SECURITY.md', '.github/CONTRIBUTING.md', 'CITATION.cff', ...launch].filter(exists);
}

test('D8: the open-source files and Module 5\'s documents exist', () => {
	const required = [
		'LICENSE.txt', 'NOTICE.md', 'ThirdPartyNotices.txt', 'CITATION.cff', 'docs/ROADMAP.md', 'README.md',
		'.github/CONTRIBUTING.md', '.github/CODE_OF_CONDUCT.md', '.github/SECURITY.md', '.github/pull_request_template.md',
		'.github/ISSUE_TEMPLATE/onyx_bug_report.yml', '.github/ISSUE_TEMPLATE/onyx_feature_request.yml',
		'.github/workflows/onyx-release.yml', 'build/darwin/onyx-release.ts',
		'docs/SUPPORT.md', 'docs/DESIGN.md', 'docs/UPDATING.md', 'docs/RELEASING.md', 'docs/RUNBOOK-clean-install.md', 'docs/release/NOTES-TEMPLATE.md',
		'docs/research/REPORT.md', 'docs/research/RELATED.md', 'docs/research/REPRODUCE.md', 'docs/research/data/numbers.json',
		'docs/pilot/README.md', 'docs/pilot/TASKS.md', 'docs/pilot/REPOSITORIES.md', 'docs/pilot/PROTOCOL.md', 'docs/pilot/RECORDING-SHEET.md',
		'docs/launch/VIDEO-SCRIPT.md', 'docs/launch/THREAD.md', 'docs/launch/SHOW-HN.md',
		'docs/naming/README.md', 'docs/brand/README.md',
		'docs/progress/production-readiness.md', 'docs/progress/dependency-audit.json', 'docs/progress/secret-scan.json',
		// The soak, egress and budget records are measurements of a packaged candidate that only the
		// reference machine can take. The module gate holds them, more strictly than existence:
		// candidate-evidence.mts (D8-soak, D8-budgets) checks that each record is there, is for the
		// candidate and passed, and R-60 runs the egress audit again. Listing them here made this CI
		// job fail whenever a measurement was still pending.
	];
	assert.deepStrictEqual(required.filter(file => !exists(file)), []);
});

test('the fork notice ships in the packaged licence files', () => {
	const licenceSources = /const license = gulp\.src\((?<list>\[[^\]]*\])/.exec(read('build/gulpfile.vscode.ts'))?.groups?.list ?? '';
	assert.deepStrictEqual({ listsNotice: licenceSources.includes('\'NOTICE.md\''), noticeExists: exists('NOTICE.md') }, { listsNotice: true, noticeExists: true });
});

test('the clean-install runbook lists what its fixture needs, with a check for each, and UPDATING.md says rollback evidence is same-build only', () => {
	const runbook = read('docs/RUNBOOK-clean-install.md');
	const updating = read('docs/UPDATING.md');
	assert.deepStrictEqual({
		prerequisites: /^## Prerequisites for the task in step 5$/m.test(runbook),
		checks: ['git --version', 'sys.version_info >= (3, 11)', 'python3 -m pip --version', 'pytest --version'].filter(check => !runbook.includes(check)),
		recordNamesCandidate: /^Candidate commit: /m.test(runbook) && /^Candidate SHA-256: /m.test(runbook),
		rollbackSameBuildOnly: /Only a replacement and a rollback between two copies of the same build/.test(updating) && /across versions is therefore untested/.test(updating),
	}, { prerequisites: true, checks: [], recordNamesCandidate: true, rollbackSameBuildOnly: true });
});

test('D6: the first screen of the README has the download, the supported matrix, the tool list and the research report within reach', () => {
	const firstScreen = read('README.md').split('\n').slice(0, 45).join('\n');
	assert.deepStrictEqual({
		download: /\(#download\)|releases\/download\//.test(firstScreen),
		support: firstScreen.includes('docs/SUPPORT.md'),
		tools: /SUPPORT\.md#[a-z-]*tool/.test(firstScreen),
		research: firstScreen.includes('docs/research/REPORT.md') || firstScreen.includes('#research'),
		experimental: /experimental/i.test(firstScreen),
		authorshipBoxAtTop: /What I built/.test(firstScreen),
		badgeImage: firstScreen.includes('badges.svg'),
	}, { download: true, support: true, tools: true, research: true, experimental: true, authorshipBoxAtTop: false, badgeImage: false });
});

test('D6: the README no longer uses the words the plan replaced, and the Research section has at most four findings', () => {
	const readme = read('README.md');
	const banned = [/token-exact/i, /exact wire prompt/i, /nothing leaves your machine/i, /\blearns?\b/i, /from scratch/i];
	const research = /^## Research\n(?<body>[\s\S]*?)(?=^## )/m.exec(readme)?.groups?.body ?? '';
	assert.deepStrictEqual({
		banned: banned.filter(pattern => pattern.test(readme)).map(String),
		hasResearch: research.length > 0,
		findingsAtMostFour: research.split('\n').filter(line => /^(?:\d+\.|-) /.test(line)).length <= 4,
	}, { banned: [], hasResearch: true, findingsAtMostFour: true });
});

test('DEC-08: no document tells a user to get around Gatekeeper', () => {
	const offenders: string[] = [];
	for (const file of [...publicDocuments(), 'docs/archive/macos-shipping-checklist-2026-08.md', 'docs/ARCHITECTURE.md']) {
		read(file).split('\n').forEach((line, index) => {
			// A sentence that says not to do it is the opposite of an instruction to do it.
			const instructs = /xattr\s+-|spctl\s+--master-disable|right-click (?:it )?and choose \*\*Open\*\*|Control-click.*Open/i.test(line) && !/do not|never|no longer|cannot|not use/i.test(line);
			if (instructs) {
				offenders.push(`${file}:${index + 1}`);
			}
		});
	}
	assert.deepStrictEqual(offenders, []);
});

test('DEC-09: no novelty wording in public text until the owner has approved it', () => {
	const approved = (JSON.parse(read('docs/progress/owner-decisions.json')) as { publicClaimsApprovedOn: string | null }).publicClaimsApprovedOn;
	const novelty = /\b(?:novel|unprecedented|never (?:been )?done|state[- ]of[- ]the[- ]art|world'?s first|the first (?:editor|ide|tool|system|harness|study|benchmark|to)\b|first[- ]of[- ]its[- ]kind|groundbreaking|revolutionary)\b/i;
	const offenders: string[] = [];
	for (const file of publicDocuments()) {
		read(file).split('\n').forEach((line, index) => {
			if (novelty.test(line)) {
				offenders.push(`${file}:${index + 1}: ${line.trim().slice(0, 90)}`);
			}
		});
	}
	assert.deepStrictEqual(approved ? [] : offenders, []);
});

test('DEC-12: nothing in docs/SUPPORT.md is left "planned"', () => {
	const planned = read('docs/SUPPORT.md').split('\n').filter(line => /^\|[^|]*\|\s*\**planned\**\s*\|/.test(line));
	assert.deepStrictEqual(planned, []);
});

test('D6: links between the public documents resolve', () => {
	const broken: string[] = [];
	for (const file of publicDocuments().filter(name => name.endsWith('.md') && name !== 'docs/release/NOTES-TEMPLATE.md')) {
		for (const match of read(file).matchAll(/\]\((?<target>[^)\s]+)\)/g)) {
			const target = match.groups!.target;
			if (/^(?:https?:|mailto:|#)/.test(target)) {
				continue;
			}
			const resolved = path.join(repoRoot, path.dirname(file), decodeURIComponent(target.split('#')[0]));
			if (!fs.existsSync(resolved)) {
				broken.push(`${file} → ${target}`);
			}
		}
	}
	assert.deepStrictEqual(broken, []);
});

test('D2: the release script refuses to run without credentials and changes nothing', () => {
	const env = { ...process.env };
	for (const name of ['CODESIGN_IDENTITY', 'ONYX_NOTARY_KEY', 'ONYX_NOTARY_KEY_ID', 'ONYX_NOTARY_ISSUER']) {
		delete env[name];
	}
	// A bundle that is only an Info.plist: enough to get past the argument checks, and it must be untouched afterwards.
	const scratch = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR ?? '/tmp'), 'onyx-release-check-'));
	const app = path.join(scratch, 'Empty.app');
	fs.mkdirSync(path.join(app, 'Contents'), { recursive: true });
	fs.writeFileSync(path.join(app, 'Contents', 'Info.plist'), '<plist/>');
	const result = spawnSync(process.execPath, [path.join(repoRoot, 'build', 'darwin', 'onyx-release.ts'), '--app', app, '--out', path.join(scratch, 'out')], { encoding: 'utf8', env });
	const after = { files: fs.readdirSync(path.join(app, 'Contents')), outCreated: fs.existsSync(path.join(scratch, 'out')) };
	fs.rmSync(scratch, { recursive: true, force: true });
	assert.deepStrictEqual({
		exit: result.status,
		namesWhatIsMissing: ['CODESIGN_IDENTITY', 'ONYX_NOTARY_KEY', 'ONYX_NOTARY_KEY_ID', 'ONYX_NOTARY_ISSUER'].every(name => result.stderr.includes(name)),
		after,
	}, { exit: 1, namesWhatIsMissing: true, after: { files: ['Info.plist'], outCreated: false } });
});

test('notarization submits the archive, staples the bundle and the disk image, then validates and assesses what ships', () => {
	// Stand-in tools record their arguments and, like the real `stapler`, refuse an archive. The notarized branch
	// is the one an ad-hoc rehearsal never reaches, so it is run here with credentials that are placeholders.
	const scratch = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR ?? '/tmp'), 'onyx-release-seq-'));
	const tools = path.join(scratch, 'tools');
	const log = path.join(scratch, 'commands.log');
	fs.mkdirSync(tools);
	const script = [
		'#!/bin/sh',
		'echo "$(basename "$0") $*" >> "$ONYX_STAND_IN_LOG"',
		'case "$(basename "$0") $1" in',
		'\t"xcrun stapler") case "$3" in *.zip) echo "Could not staple an archive" >&2; exit 73;; esac; echo "The $2 action worked!";;',
		'\t"xcrun notarytool") echo \'{"status":"Accepted","id":"stand-in"}\';;',
		'\t"hdiutil create") for last; do :; done; : > "$last";;',
		'\t"codesign --display") echo "flags=0x10000(runtime)" >&2;;',
		'\t"spctl --assess") echo "accepted source=Notarized Developer ID";;',
		'\t"spctl -a") echo "accepted";;',
		'esac',
		'',
	].join('\n');
	for (const name of ['xcrun', 'ditto', 'hdiutil', 'codesign', 'spctl']) {
		fs.writeFileSync(path.join(tools, name), script, { mode: 0o755 });
	}
	const app = path.join(scratch, 'Onyx.app');
	fs.mkdirSync(path.join(app, 'Contents', 'Resources', 'app'), { recursive: true });
	fs.writeFileSync(path.join(app, 'Contents', 'Info.plist'), '<plist/>');
	fs.writeFileSync(path.join(app, 'Contents', 'Resources', 'app', 'product.json'), JSON.stringify({ nameLong: 'Onyx', commit: 'abc' }));
	const keyFile = path.join(scratch, 'key.p8');
	fs.writeFileSync(keyFile, 'stand-in');
	const env = { ...process.env, PATH: `${tools}${path.delimiter}${process.env.PATH}`, ONYX_RELEASE_STAND_IN_TOOLS: tools, ONYX_STAND_IN_LOG: log, CODESIGN_IDENTITY: 'Developer ID Application: Stand-in', ONYX_NOTARY_KEY: keyFile, ONYX_NOTARY_KEY_ID: 'KEYID', ONYX_NOTARY_ISSUER: 'ISSUER' };
	const result = spawnSync(process.execPath, [path.join(repoRoot, 'build', 'darwin', 'onyx-release.ts'), '--app', app, '--out', path.join(scratch, 'out'), '--skip-sign'], { encoding: 'utf8', env });
	const commands = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : [];
	fs.rmSync(scratch, { recursive: true, force: true });
	const normalised = commands
		.map(line => line.split(scratch).join('<scratch>').replace(/\/[^ ]*\/onyx-dmg-mount-\w+/g, '<mount>').replace(/\/[^ ]*\/onyx-dmg-\w+/g, '<staging>').replace(/\S*Onyx-[\w.-]+-darwin-arm64\.dmg/g, '<dmg>').replace(/\S*Onyx-[\w.-]+-darwin-arm64-\d+\.zip/g, '<zip>'))
		.filter(line => !line.startsWith('codesign') && !line.startsWith('ditto') && !line.startsWith('hdiutil create'));
	assert.deepStrictEqual({ exit: result.status, stderr: result.status === 0 ? '' : result.stderr, commands: normalised }, {
		exit: 0,
		stderr: '',
		commands: [
			'xcrun notarytool submit <zip> --key <scratch>/key.p8 --key-id KEYID --issuer ISSUER --wait --output-format json',
			'xcrun stapler staple <scratch>/Onyx.app',
			'xcrun notarytool submit <dmg> --key <scratch>/key.p8 --key-id KEYID --issuer ISSUER --wait --output-format json',
			'xcrun stapler staple <dmg>',
			'hdiutil attach -readonly -nobrowse -noverify -mountpoint <mount> <dmg>',
			'xcrun stapler validate <mount>/Onyx.app',
			'xcrun stapler validate <dmg>',
			'spctl --assess --type execute -vvv <mount>/Onyx.app',
			'spctl -a -vvv -t open --context context:primary-signature <dmg>',
			'hdiutil detach <mount>',
		],
	});
});

/**
 * The jobs of a workflow by id, each with its body (comment lines left out). Read as text, like
 * workflows.test.mts, so the check needs no YAML parser.
 */
function workflowJobs(text: string): Map<string, string> {
	const jobs = new Map<string, string>();
	const lines = text.split('\n');
	const start = lines.findIndex(line => line === 'jobs:');
	let current: string | undefined;
	for (const line of start === -1 ? [] : lines.slice(start + 1)) {
		if (/^\S/.test(line) && !line.startsWith('#')) {
			break;
		}
		const id = /^ {2}(?<id>[A-Za-z0-9_-]+):\s*$/.exec(line)?.groups?.id;
		if (id) {
			current = id;
			jobs.set(id, '');
		} else if (current !== undefined && !/^\s*#/.test(line)) {
			jobs.set(current, `${jobs.get(current)}${line}\n`);
		}
	}
	return jobs;
}

/** The jobs a job's `needs:` names. */
function jobNeeds(body: string): string[] {
	const needs = /^ {4}needs: (?:\[(?<list>[^\]]*)\]|(?<one>\S+))$/m.exec(body)?.groups;
	return (needs?.list ?? needs?.one ?? '').split(',').map(name => name.trim()).filter(name => name.length > 0);
}

/** What a release job can reach and what it runs, one fact each. */
function releaseJobFacts(body: string) {
	const permissions = /^ {4}permissions:\n(?<block>(?: {6}.*\n)*)/m.exec(body)?.groups?.block ?? '';
	const steps = body.split(/^ {6}- /m).slice(1);
	const checkouts = steps.filter(step => /uses: actions\/checkout@/.test(step));
	return {
		writeToken: /:\s*write\b|write-all/.test(permissions),
		signingSecrets: /secrets\.APPLE_/.test(body),
		// Code from the dependencies: an install that runs their scripts, a package script, or the gulp build.
		runsDependencyCode: /\bpnpm (?:install(?![^\n]*--ignore-scripts)|i\b(?![^\n]*--ignore-scripts)|run|exec|dlx)\b|\bnpx\b|\bgulp\b/.test(body),
		checkouts: checkouts.length,
		checkoutsKeepingCredentials: checkouts.filter(step => !/^\s+persist-credentials: false$/m.test(step)).length,
	};
}

/** The job in onyx-ci.yml and in onyx-packaged.yml whose own conclusion the release preflight must read. */
const RELEASE_PREFLIGHT_JOBS: Record<string, string> = { 'onyx-ci.yml': 'onyx', 'onyx-packaged.yml': 'packaged' };

/**
 * What is wrong with the release workflow's trust boundaries, one line each. `workflows` holds the text of the
 * workflows the preflight reads, by file name.
 */
function releaseWorkflowProblems(release: string, workflows: Record<string, string>): string[] {
	const problems: string[] = [];
	const jobs = workflowJobs(release);
	const preflight = jobs.get('preflight') ?? '';
	// Only a push to main counts: a pull request's run is for its head commit and may have skipped the build.
	if (!/actions\/workflows\/\$workflow\/runs\?head_sha=\$\{GITHUB_SHA\}[^"\s]*&event=push\b/.test(preflight) || !/\.event == "push"/.test(preflight)) {
		problems.push('preflight: accepts a run that was not started by a push');
	}
	if (!/[?&]branch=main\b/.test(preflight) || !/\.head_branch == "main"/.test(preflight)) {
		problems.push('preflight: accepts a run that was not on main');
	}
	// A successful run is not enough: its summary job passes when the packaged build was skipped.
	if (!/actions\/runs\/\$id\/jobs\?/.test(preflight) || !/\.jobs\[\] \| select\(\.conclusion == "success"\) \| \.name/.test(preflight)) {
		problems.push('preflight: does not read the conclusion of the job that does the work');
	}
	for (const [file, jobId] of Object.entries(RELEASE_PREFLIGHT_JOBS)) {
		const expected = /^ {4}name: (?<name>.+)$/m.exec(workflowJobs(workflows[file] ?? '').get(jobId) ?? '')?.groups?.name;
		const checked = new RegExp(`^\\s+${file.replace(/\./g, '\\.')}\\) job='(?<name>[^']+)' ;;$`, 'm').exec(preflight)?.groups?.name;
		if (!expected || checked !== expected) {
			problems.push(checked === undefined ? `preflight: checks no job of ${file} (its job ${jobId} is "${expected}")` : `preflight: checks the job "${checked}" of ${file}, whose job ${jobId} is "${expected}"`);
		}
	}
	for (const [id, body] of jobs) {
		const facts = releaseJobFacts(body);
		if (facts.checkoutsKeepingCredentials > 0) {
			problems.push(`job ${id}: a checkout keeps the token in the clone (no persist-credentials: false)`);
		}
		if (facts.writeToken && id !== 'release') {
			problems.push(`job ${id}: can write to the repository`);
		}
		if (facts.runsDependencyCode && facts.signingSecrets) {
			problems.push(`job ${id}: runs dependency code with the signing secrets in scope`);
		}
		if (facts.runsDependencyCode && facts.writeToken) {
			problems.push(`job ${id}: runs dependency code with a token that can write`);
		}
		if (facts.writeToken && (facts.checkouts > 0 || /^\s+run: node\b/m.test(body))) {
			problems.push(`job ${id}: runs code from the repository with a token that can write`);
		}
		if (id !== 'preflight' && !reachesPreflight(jobs, id, new Set())) {
			problems.push(`job ${id}: does not wait for preflight`);
		}
	}
	if (!releaseJobFacts(jobs.get('release') ?? '').writeToken) {
		problems.push('no job named release can write the draft');
	}
	return problems;
}

function reachesPreflight(jobs: Map<string, string>, id: string, seen: Set<string>): boolean {
	if (seen.has(id)) {
		return false;
	}
	seen.add(id);
	return jobNeeds(jobs.get(id) ?? '').some(need => need === 'preflight' || reachesPreflight(jobs, need, seen));
}

test('D2: the release workflow checks the secrets before building, is dispatched by hand, and only ever drafts', () => {
	const workflow = read('.github/workflows/onyx-release.yml');
	const secrets = ['APPLE_DEVELOPER_ID_P12_BASE64', 'APPLE_DEVELOPER_ID_P12_PASSWORD', 'APPLE_NOTARY_KEY_P8_BASE64', 'APPLE_NOTARY_KEY_ID', 'APPLE_NOTARY_ISSUER_ID'];
	const triggers = /^on:\n(?<body>(?:[ \t]+.*\n|\n)+)/m.exec(workflow)?.groups?.body ?? '';
	const jobs = workflowJobs(workflow);
	assert.deepStrictEqual({
		preflightNamesEverySecret: secrets.every(secret => new RegExp(`missing="\\$missing ${secret}"`).test(workflow)),
		buildNeedsPreflight: jobNeeds(jobs.get('build') ?? '').includes('preflight') && [...jobs.keys()].every(id => id === 'preflight' || reachesPreflight(jobs, id, new Set())),
		onlyManualDispatch: /workflow_dispatch:/.test(triggers) && !/^\s+(?:push|pull_request|schedule|release):/m.test(triggers),
		draftsOnly: /gh release create[^\n]*\\\n\s+--draft/.test(workflow) && !/gh release (?:edit|publish)|--draft=false/.test(workflow),
		createsNoTag: !/git tag|git push[^\n]*--tags/.test(workflow),
	}, { preflightNamesEverySecret: true, buildNeedsPreflight: true, onlyManualDispatch: true, draftsOnly: true, createsNoTag: true });
});

test('the release job needs main with passing CI and packaged smoke for the exact commit, pins its actions, and uploads artifacts only on success', () => {
	const workflow = read('.github/workflows/onyx-release.yml');
	const uses = [...workflow.matchAll(/^\s+uses: (?<action>\S+)/gm)].map(match => match.groups!.action);
	const jobs = workflowJobs(workflow);
	const preflight = jobs.get('preflight') ?? '';
	const uploadSteps = [...jobs].flatMap(([job, body]) => body.split(/^ {6}- name: /m).filter(step => step.includes('actions/upload-artifact@')).map(step => ({ job, step })));
	assert.deepStrictEqual({
		unpinned: uses.filter(action => !/@[0-9a-f]{40}$/.test(action)),
		requiresMain: preflight.includes('refs/heads/main'),
		queriesWorkflows: /for workflow in onyx-ci\.yml onyx-packaged\.yml; do/.test(preflight) && /actions\/workflows\/\$workflow\/runs\?head_sha=\$\{GITHUB_SHA\}/.test(preflight),
		preflightPermissions: /permissions:\n\s+actions: read\n\s+contents: read/.test(preflight),
		uploads: uploadSteps.map(({ job, step }) => ({ job, condition: /^\s+if: (?<condition>.+)$/m.exec(step)?.groups?.condition, name: /^\s+name: (?<name>.+)$/m.exec(step.split('with:')[1] ?? '')?.groups?.name })),
		// The draft is made only from the set the verify job uploads after every step passed.
		draftNeedsVerify: jobNeeds(jobs.get('release') ?? '').includes('verify') && /download-artifact@[0-9a-f]{40}[^\n]*\n\s+with:\n\s+name: onyx-release-\$\{\{ inputs\.version \}\}\n/.test(jobs.get('release') ?? ''),
	}, {
		unpinned: [],
		requiresMain: true,
		queriesWorkflows: true,
		preflightPermissions: true,
		uploads: [
			// Hand-offs between jobs, under names that cannot be mistaken for a release.
			{ job: 'build', condition: 'success()', name: 'intermediate-unsigned-app-${{ github.run_id }}' },
			{ job: 'sign', condition: 'success()', name: 'intermediate-signed-${{ github.run_id }}' },
			{ job: 'sign', condition: 'failure()', name: 'onyx-release-FAILED-diagnostics-${{ inputs.version }}-${{ github.run_id }}' },
			{ job: 'verify', condition: 'success()', name: 'onyx-release-${{ inputs.version }}' },
			{ job: 'verify', condition: 'failure()', name: 'onyx-release-FAILED-diagnostics-${{ inputs.version }}-${{ github.run_id }}' },
		],
		draftNeedsVerify: true,
	});
});

test('the release preflight takes only a push to main whose packaged build itself passed, and only the draft job can write', () => {
	const workflow = read('.github/workflows/onyx-release.yml');
	const others = Object.fromEntries(Object.keys(RELEASE_PREFLIGHT_JOBS).map(file => [file, read(`.github/workflows/${file}`)]));
	assert.deepStrictEqual({
		problems: releaseWorkflowProblems(workflow, others),
		jobs: Object.fromEntries([...workflowJobs(workflow)].map(([id, body]) => [id, releaseJobFacts(body)])),
	}, {
		problems: [],
		jobs: {
			preflight: { writeToken: false, signingSecrets: true, runsDependencyCode: false, checkouts: 1, checkoutsKeepingCredentials: 0 },
			build: { writeToken: false, signingSecrets: false, runsDependencyCode: true, checkouts: 1, checkoutsKeepingCredentials: 0 },
			// Its one install is of build/ with --ignore-scripts; the signing script then runs @electron/osx-sign.
			sign: { writeToken: false, signingSecrets: true, runsDependencyCode: false, checkouts: 1, checkoutsKeepingCredentials: 0 },
			verify: { writeToken: false, signingSecrets: false, runsDependencyCode: true, checkouts: 1, checkoutsKeepingCredentials: 0 },
			release: { writeToken: true, signingSecrets: false, runsDependencyCode: false, checkouts: 0, checkoutsKeepingCredentials: 0 },
		},
	});
});

test('the release trust checks fail on each weakening, and name it', () => {
	const workflow = read('.github/workflows/onyx-release.yml');
	const others = Object.fromEntries(Object.keys(RELEASE_PREFLIGHT_JOBS).map(file => [file, read(`.github/workflows/${file}`)]));
	const change = (from: string | RegExp, to: string) => {
		const changed = workflow.replace(from, to);
		assert.notStrictEqual(changed, workflow, `the fixture no longer finds ${from}`);
		return releaseWorkflowProblems(changed, others);
	};
	const packagedName = /^ {4}name: (?<name>.+)$/m.exec(workflowJobs(others['onyx-packaged.yml']).get('packaged') ?? '')!.groups!.name;
	assert.deepStrictEqual({
		anyEvent: change('&event=push&branch=main', '&branch=main'),
		anyBranch: change(' and .head_branch == "main"', ''),
		runConclusionOnly: change('/actions/runs/$id/jobs?', '/actions/runs/$id?'),
		summaryJobInstead: change(`job='${packagedName}'`, 'job=\'Packaged smoke required\''),
		buildCanWrite: change(/(\n {2}build:\n(?:.*\n)*? {4}permissions:\n {6}contents: )read/, '$1write'),
		checkoutKeepsToken: change(/(\n {2}sign:\n(?:.*\n)*?) {10}persist-credentials: false\n/, '$1'),
		secretInBuild: change('          PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: \'1\'\n', '          PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: \'1\'\n          P12: ${{ secrets.APPLE_DEVELOPER_ID_P12_BASE64 }}\n'),
		installScriptsInSign: change(' --frozen-lockfile --ignore-scripts', ' --frozen-lockfile'),
		draftJobChecksOut: change(/(\n {2}release:\n(?:.*\n)*? {4}steps:\n)/, '$1      - name: Checkout\n        uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4\n        with:\n          persist-credentials: false\n\n'),
		buildSkipsPreflight: change(/(\n {2}build:\n(?:.*\n)*?) {4}needs: preflight\n/, '$1'),
	}, {
		anyEvent: ['preflight: accepts a run that was not started by a push'],
		anyBranch: ['preflight: accepts a run that was not on main'],
		runConclusionOnly: ['preflight: does not read the conclusion of the job that does the work'],
		summaryJobInstead: [`preflight: checks the job "Packaged smoke required" of onyx-packaged.yml, whose job packaged is "${packagedName}"`],
		buildCanWrite: ['job build: can write to the repository', 'job build: runs dependency code with a token that can write', 'job build: runs code from the repository with a token that can write'],
		checkoutKeepsToken: ['job sign: a checkout keeps the token in the clone (no persist-credentials: false)'],
		secretInBuild: ['job build: runs dependency code with the signing secrets in scope'],
		installScriptsInSign: ['job sign: runs dependency code with the signing secrets in scope'],
		draftJobChecksOut: ['job release: runs code from the repository with a token that can write'],
		buildSkipsPreflight: ['job build: does not wait for preflight', 'job sign: does not wait for preflight', 'job verify: does not wait for preflight', 'job release: does not wait for preflight'],
	});
});

test('owner evidence is judged by what a record says: the commit and the digest, the tag\'s commit, and the edit-protocol decision', () => {
	const commit = 'a'.repeat(40);
	const digest = 'b'.repeat(64);
	const evidence = { commit, sha256: digest };
	const record = (extra: string) => `# Clean install\n${extra}\n`;
	assert.deepStrictEqual({
		fileNameAlone: recordProblem(record(''), evidence),
		wrongCommit: recordProblem(record(`Candidate commit: ${'c'.repeat(40)}\nCandidate SHA-256: ${digest}`), evidence),
		wrongDigest: recordProblem(record(`Candidate commit: ${commit}\nCandidate SHA-256: ${'d'.repeat(64)}`), evidence),
		matching: recordProblem(record(`Candidate commit: ${commit}\nCandidate SHA-256: ${digest}`), evidence),
		tagElsewhere: tagProblem('v1', 'c'.repeat(40), commit),
		tagOnTheBuild: tagProblem('v1', commit, commit),
		editProtocolOpen: openClaimDecisions({ publicClaimsApprovedOn: 'x', pinnedModelRecommendation: 'x', repositoryDescriptionAndTopicsSetOn: 'x' }),
		editProtocolRecorded: (JSON.parse(read('docs/progress/owner-decisions.json')) as { defaultEditProtocol?: string | null }).defaultEditProtocol,
	}, {
		fileNameAlone: 'it has no "Candidate commit:" line with the full 40-digit commit',
		wrongCommit: `it is for commit ${'c'.repeat(11)}, the Gatekeeper evidence is for ${'a'.repeat(11)}`,
		wrongDigest: `it names disk image ${'d'.repeat(12)}, the Gatekeeper evidence is for ${'b'.repeat(12)}`,
		matching: undefined,
		tagElsewhere: `the tag v1 points at ${'c'.repeat(11)} but the notarized build is ${'a'.repeat(11)}`,
		tagOnTheBuild: undefined,
		editProtocolOpen: ['decide the default edit protocol the product ships with (defaultEditProtocol)'],
		editProtocolRecorded: null,
	});
});

test('D4: release notes are refused for a rehearsal and for a placeholder left unfilled', () => {
	const scratch = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR ?? '/tmp'), 'onyx-notes-check-'));
	const write = (name: string, value: object) => {
		fs.writeFileSync(path.join(scratch, name), JSON.stringify(value));
		return path.join(scratch, name);
	};
	const version = /export const ONYX_VERSION = '(?<version>[^']+)'/.exec(read('src/vs/workbench/contrib/onyx/common/onyxUpdateCheck.ts'))!.groups!.version;
	const evidence = (extra: object) => write('evidence.json', { adHocRehearsal: false, product: 'Onyx', version, commit: 'abc', artifact: 'Onyx.dmg', sha256: 'f'.repeat(64), passed: true, requirements: [{ requirement: 'x', met: true }], ...extra });
	const smoke = write('smoke.json', { checks: [{ ok: true }] });
	const extensions = write('extensions.json', { passed: true, results: [{ what: 'Python', version: '1.0.0' }] });
	const run = (evidenceFile: string) => spawnSync(process.execPath, [path.join(repoRoot, 'test', 'onyx', 'release', 'make-release-notes.mts'), '--version', version, '--evidence', evidenceFile, '--smoke', smoke, '--extensions', extensions, '--out', path.join(scratch, 'notes.md')], { encoding: 'utf8' });
	const accepted = run(evidence({}));
	const notes = accepted.status === 0 ? fs.readFileSync(path.join(scratch, 'notes.md'), 'utf8') : accepted.stderr;
	const rehearsal = run(evidence({ adHocRehearsal: true, passed: false }));
	fs.rmSync(scratch, { recursive: true, force: true });
	assert.deepStrictEqual({
		accepted: accepted.status,
		noPlaceholderLeft: !/\{\{[A-Z_]+\}\}/.test(notes),
		carriesChecksum: notes.includes('f'.repeat(64)),
		rehearsalRefused: rehearsal.status,
	}, { accepted: 0, noPlaceholderLeft: true, carriesChecksum: true, rehearsalRefused: 1 });
});
