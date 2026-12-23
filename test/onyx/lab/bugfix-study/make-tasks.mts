/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The bug-fix study, step 2: tasks from the shortlist, verified, split and frozen. Runs no model.
 *
 *   node test/onyx/lab/bugfix-study/make-tasks.mts --sources <clones> --repo <task repository> [--check]
 *
 * For each candidate of shortlist.json (find-candidates.mts):
 *
 * 1. The task repository. `--repo` is a bare repository this command makes or adds to. A task is two commits on
 *    `refs/heads/task/<id>`: a root commit whose tree is the upstream parent's tree (plus the repository's setup
 *    files, sources.json `setup`), and a commit that replaces the one source file with the upstream fix's version and
 *    whose message is the task's prompt. Authors and dates are fixed, so the same upstream commits always give the
 *    same hashes; `--check` rebuilds them and fails on any difference. Only trees and blobs are copied from upstream,
 *    never a commit, so no upstream commit or history is in it; a ref's name carries the task's id, which ends in the
 *    first seven digits of the upstream commit. Every task's fix commit is in it, under its ref: a worktree of this
 *    repository can reach them with git, which a campaign never runs for a model, and the read tools cannot reach the
 *    repository's objects, which are outside the workspace.
 * 2. The tests. The test files the upstream commit changes are taken at the fix and kept out of the task repository,
 *    in `tasks/scoring/<id>/`: the scorer copies them over its own worktree for the targeted run only, and the model's
 *    worktree never has them. The targeted tests are the test methods those files add or change (by Python's `ast`)
 *    that each fail at the base and pass with the reference fix, each run on its own. The pre-existing tests are the
 *    changed test modules as they are at the base, run without the hidden files.
 * 3. Verification, with the lab's own scorer and sandbox (test-scorer.mts, the oracle in `out/`): the reference fix
 *    has to make the targeted tests go from failing to passing with the pre-existing tests passing on both sides
 *    (`solved` by labTestOutcome), the same way in two separate runs.
 * 4. The split. Families are source files. They are ordered by sha256 of "<seed>:<family>"; the smoke set takes
 *    families in that order, skipping one that would take it over six tasks, until it has four; every other verified
 *    task is held out (at most thirty: past thirty, those with the smallest sha256 of "<seed>:<id>" are kept). No
 *    family is in both.
 * 5. The freeze. freeze.json holds, for every task, the commits, trees, prompt, commands and hidden tests' hash, and
 *    one hash over all of it. It is written before any model sees a task.
 */

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LabTestScorer, consentGate, type ILabCommandRun, type ILabTestScore, type ILabTestTask } from '../test-scorer.mts';
import { cloneOf, git, sha256, type ICandidate, type ISource, type ISources } from './find-candidates.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const studyDir = path.join(repoRoot, 'docs', 'research', '2026-12-23-bugfix-study');
const tasksDir = path.join(studyDir, 'tasks');
const SEED = 1;
const SMOKE = { min: 4, max: 6 };
const HELD_OUT_MAX = 30;
const TEST_TIMEOUT_MS = 60_000;
const IDENTITY = { GIT_AUTHOR_NAME: 'Onyx lab', GIT_AUTHOR_EMAIL: 'lab@onyx.invalid', GIT_COMMITTER_NAME: 'Onyx lab', GIT_COMMITTER_EMAIL: 'lab@onyx.invalid' };

/** A verified task, as the lab's tasks.json gives it, with where it came from. */
interface IStudyTask {
	readonly id: string;
	readonly commit: string;
	readonly file: string;
	readonly family: string;
	readonly repository: string;
	readonly language: string;
	readonly half?: 'smoke' | 'held-out';
	readonly prompt: string;
	readonly sourceChars: number;
	readonly test: { readonly failToPass: string; readonly passToPass: string; readonly timeoutMs: number; readonly hidden: string };
	readonly hiddenSha256: string;
	readonly targetedTests: readonly string[];
	readonly trees: { readonly base: string; readonly fix: string };
	readonly upstream: { readonly url: string; readonly commit: string; readonly parent: string; readonly date: string; readonly subject: string; readonly testFiles: readonly string[]; readonly assistedBy: string | null };
}

/** The prompt: the upstream subject, without an issue number in front ("Fix #12: ") or a pull request number behind (" (#12)"). */
export function promptOf(subject: string): string {
	return subject.replace(/^Fix #\d+:\s*/, '').replace(/\s*\(#\d+\)\s*$/, '').trim();
}

/** The task's id: the repository, the source file's stem and the first seven characters of the upstream commit. */
export function taskIdOf(candidate: Pick<ICandidate, 'repository' | 'commit' | 'sourceFiles'>): string {
	const stem = path.basename(candidate.sourceFiles[0], '.py').replace(/^_+|_+$/g, '').replace(/_/g, '-');
	return `${candidate.repository}-${stem}-${candidate.commit.slice(0, 7)}`;
}

/** A test module's dotted name: tests/test_x.py is tests.test_x. */
export function moduleOf(file: string): string {
	return file.replace(/\.py$/, '').split('/').join('.');
}

const CHANGED_TESTS = String.raw`
import ast, json, sys
data = json.load(sys.stdin)
def methods(text):
    found = {}
    if text is None:
        return found
    tree = ast.parse(text)
    for node in tree.body:
        if isinstance(node, ast.ClassDef):
            for item in node.body:
                if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)) and item.name.startswith('test'):
                    found[node.name + '.' + item.name] = ast.dump(item)
    return found
before = methods(data['base'])
after = methods(data['fix'])
print(json.dumps(sorted(name for name, body in after.items() if before.get(name) != body)))
`;

/** The test methods a commit adds or changes in one test file, as Class.method. */
function changedTests(base: string | undefined, fix: string): string[] {
	return JSON.parse(execFileSync('python3', ['-c', CHANGED_TESTS], { input: JSON.stringify({ base: base ?? null, fix }), encoding: 'utf8' }));
}

function show(clone: string, revision: string, file: string): string | undefined {
	try {
		return git(clone, ['show', `${revision}:${file}`]);
	} catch {
		return undefined;
	}
}

/** The setup files a repository's base commit gets (sources.json `setup`), path to content. */
function setupFiles(source: ISource, clone: string, parent: string): Record<string, string> {
	if (source.setup === null) {
		return {};
	}
	if (source.setup === 'markdown-entry-points') {
		const pyproject = show(clone, parent, 'pyproject.toml') ?? '';
		const table = /^\[project\.entry-points\.'markdown\.extensions'\]\n(?<body>(?:.+\n)+)/m.exec(pyproject)?.groups?.body;
		if (!table) {
			throw new Error(`${source.name} ${parent}: pyproject.toml has no markdown.extensions entry points`);
		}
		return {
			'Markdown.egg-info/PKG-INFO': 'Metadata-Version: 2.1\nName: Markdown\nVersion: 0\n',
			'Markdown.egg-info/entry_points.txt': `[markdown.extensions]\n${table.replace(/'/g, '')}`,
		};
	}
	throw new Error(`unknown setup ${source.setup}`);
}

/** Runs git on the task repository with a fixed identity and date, and an index of its own. */
function taskGit(repo: string, args: readonly string[], env: Record<string, string> = {}, input?: string): string {
	return execFileSync('git', ['--git-dir', repo, ...args], { encoding: 'utf8', input, env: { ...process.env, ...IDENTITY, ...env }, maxBuffer: 256 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
}

/** A tree: `base` with each path in `files` set to its content. */
function treeWith(repo: string, base: string, files: Record<string, string>): string {
	if (Object.keys(files).length === 0) {
		return base;
	}
	const index = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-bugfix-index-')), 'index');
	try {
		taskGit(repo, ['read-tree', base], { GIT_INDEX_FILE: index });
		for (const [file, content] of Object.entries(files)) {
			const blob = taskGit(repo, ['hash-object', '-w', '--stdin'], {}, content);
			taskGit(repo, ['update-index', '--add', '--cacheinfo', `100644,${blob},${file}`], { GIT_INDEX_FILE: index });
		}
		return taskGit(repo, ['write-tree'], { GIT_INDEX_FILE: index });
	} finally {
		fs.rmSync(path.dirname(index), { recursive: true, force: true });
	}
}

/** The two commits of a task, made the same way every time. */
function buildTask(repo: string, clone: string, source: ISource, candidate: ICandidate, id: string, prompt: string): { base: string; fix: string; trees: { base: string; fix: string } } {
	const parent = candidate.parent!;
	const file = candidate.sourceFiles[0];
	// Only the parent's tree and the fixed file's blob are copied, never a commit: the task repository holds no upstream history.
	const parentTree = git(clone, ['rev-parse', `${parent}^{tree}`]).trim();
	const objects = `${git(clone, ['rev-list', '--objects', '--no-object-names', parentTree]).trim()}\n${git(clone, ['rev-parse', `${candidate.commit}:${file}`]).trim()}\n`;
	const pack = execFileSync('git', ['-C', clone, 'pack-objects', '--stdout', '--quiet'], { input: objects, maxBuffer: 512 * 1024 * 1024 });
	execFileSync('git', ['--git-dir', repo, 'index-pack', '--stdin'], { input: pack, stdio: ['pipe', 'ignore', 'pipe'] });
	const baseTree = treeWith(repo, parentTree, setupFiles(source, clone, parent));
	const fixTree = treeWith(repo, baseTree, { [file]: show(clone, candidate.commit, file)! });
	const date = { GIT_AUTHOR_DATE: `${candidate.date}T00:00:00Z`, GIT_COMMITTER_DATE: `${candidate.date}T00:00:00Z` };
	const base = taskGit(repo, ['commit-tree', baseTree, '-m', 'The base of a task'], date);
	const fix = taskGit(repo, ['commit-tree', fixTree, '-p', base, '-m', prompt], date);
	taskGit(repo, ['update-ref', `refs/heads/task/${id}`, fix]);
	return { base, fix, trees: { base: baseTree, fix: fixTree } };
}

/** sha256 over a folder's files, each as "<path>\0<sha256 of its bytes>\n", sorted by path. */
export function folderHash(folder: string): string {
	const files = (fs.readdirSync(folder, { recursive: true, encoding: 'utf8' }) as string[]).filter(file => fs.statSync(path.join(folder, file)).isFile()).sort();
	return sha256(files.map(file => `${file.split(path.sep).join('/')}\0${sha256(fs.readFileSync(path.join(folder, file)))}\n`).join(''));
}

/** The lab's scorer, with the sandboxed runner and gate run-lab.mts uses; undefined when the sandbox cannot be established. */
async function sandboxedScorer(repo: string): Promise<{ scorer: () => LabTestScorer; dispose: () => void }> {
	const out = (relative: string) => pathToFileURL(path.join(repoRoot, 'out', relative)).href;
	const lab: { labTestOutcome(runs: object, proposed: boolean): never; labTestReport(output: string): ILabCommandRun['report'] } = await import(out('vs/workbench/contrib/onyx/common/onyxLab.js'));
	const { OnyxCommandRunner } = await import(out('vs/platform/onyxRuntime/node/onyxCommandRunner.js'));
	const oracleNode: { probeOracleSandbox(runner: unknown, platform: string, scratch: string): Promise<{ available: boolean; reason?: string }>; runOracleCommand(runner: unknown, worktree: string, command: string, timeoutMs: number): Promise<{ exitCode: number | undefined; timedOut: boolean; refusal: unknown; durationMs: number; output: string }> } = await import(out('vs/platform/onyxRuntime/node/onyxOracle.js'));
	const runner = new OnyxCommandRunner();
	const probe = await oracleNode.probeOracleSandbox(runner, process.platform, os.tmpdir());
	if (!probe.available) {
		throw new Error(`the sandbox could not be established: ${probe.reason}`);
	}
	const scratches: string[] = [];
	const scorers: LabTestScorer[] = [];
	return {
		scorer: () => {
			const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-bugfix-verify-')));
			scratches.push(scratch);
			const scorer = new LabTestScorer(repo, scratch, (runs, proposed) => lab.labTestOutcome(runs, proposed), async (worktree, command, timeoutMs) => {
				const result = await oracleNode.runOracleCommand(runner, worktree, command, timeoutMs);
				const finished = !result.timedOut && !result.refusal;
				return { exitCode: finished ? result.exitCode : undefined, durationMs: result.durationMs, ...(finished ? { report: lab.labTestReport(result.output) ?? null } : {}), ...(result.timedOut ? { note: 'timed out' } : result.refusal ? { note: 'refused by the runner' } : {}) };
			}, consentGate(() => ({ allowed: true })));
			scorers.push(scorer);
			return scorer;
		},
		dispose: () => {
			scorers.forEach(scorer => scorer.dispose());
			scratches.forEach(scratch => fs.rmSync(scratch, { recursive: true, force: true }));
		},
	};
}

/** What a verification run kept of a score: the verdict and each run's exit code and counts. */
function digest(score: ILabTestScore | undefined): object | null {
	if (!score) {
		return null;
	}
	const run = (value: ILabCommandRun | undefined) => value && { exitCode: value.exitCode ?? null, report: value.report ? { tests: value.report.tests, passed: value.report.passed, failed: value.report.failed } : null, ...(value.note ? { note: value.note } : {}) };
	return {
		verdict: score.verdict, solved: score.solved, keepsPassing: score.keepsPassing, confirmedByTheRunner: score.confirmedByTheRunner,
		failToPass: { before: run(score.runs.failToPass.before), withReference: run(score.runs.failToPass.after), reference: run(score.runs.failToPass.reference) },
		passToPass: score.runs.passToPass ? { before: run(score.runs.passToPass.before), withReference: run(score.runs.passToPass.after) } : null,
	};
}

/** The test modules a task's commands run: the dotted names on its command lines. */
export function modulesOf(task: { readonly targetedTests: readonly string[]; readonly test: { readonly passToPass: string } }): string[] {
	const kept = task.test.passToPass.split(/\s+/).filter(token => /^[A-Za-z_]\w*(?:\.\w+)+$/.test(token));
	const targeted = task.targetedTests.map(name => name.split('.').slice(0, -2).join('.'));
	return [...new Set([...kept, ...targeted])].sort();
}

/** The clusters of a set of tasks: tasks that share a source file or a test module are in one, transitively. */
export function clustersOf<T extends { readonly id: string; readonly family: string; readonly repository: string; readonly targetedTests: readonly string[]; readonly test: { readonly passToPass: string } }>(tasks: readonly T[]): { readonly cluster: string; readonly repository: string; readonly tasks: readonly string[]; readonly families: readonly string[]; readonly modules: readonly string[] }[] {
	const parent = new Map<string, string>();
	const find = (key: string): string => {
		const up = parent.get(key) ?? key;
		if (up === key) {
			parent.set(key, key);
			return key;
		}
		const root = find(up);
		parent.set(key, root);
		return root;
	};
	const join = (a: string, b: string) => parent.set(find(a), find(b));
	for (const task of tasks) {
		join(`task:${task.id}`, `family:${task.family}`);
		for (const module of modulesOf(task)) {
			join(`task:${task.id}`, `module:${task.repository}:${module}`);
		}
	}
	const groups = new Map<string, T[]>();
	for (const task of tasks) {
		const root = find(`task:${task.id}`);
		groups.set(root, [...(groups.get(root) ?? []), task]);
	}
	return [...groups.values()].map(members => {
		const families = [...new Set(members.map(task => task.family))].sort();
		return { cluster: families.join(' + '), repository: members[0].repository, tasks: members.map(task => task.id).sort(), families, modules: [...new Set(members.flatMap(modulesOf))].sort() };
	}).sort((a, b) => a.cluster.localeCompare(b.cluster));
}

/** Each repository's licence, verbatim, beside the test files taken from it, and a page saying where each came from. */
function writeLicences(sources: ISources, sourcesFolder: string, repositories: readonly string[], tasks: readonly IStudyTask[]): void {
	const dir = path.join(tasksDir, 'scoring', 'LICENSES');
	fs.mkdirSync(dir, { recursive: true });
	const rows: string[] = [];
	for (const name of [...repositories].sort()) {
		const source = sources.repositories.find(entry => entry.name === name)!;
		const text = git(cloneOf(sourcesFolder, source), ['show', `${source.head}:${source.licence.file}`]);
		fs.writeFileSync(path.join(dir, `${name}.txt`), text);
		const commits = tasks.filter(task => task.repository === name).map(task => `\`${task.upstream.commit.slice(0, 12)}\``).join(', ');
		rows.push(`| \`${name}.txt\` | ${source.url.replace(/\.git$/, '')} | ${source.licence.spdx} | \`${source.licence.file}\` at \`${source.head}\` | ${commits} |`);
	}
	fs.writeFileSync(path.join(dir, 'README.md'), [
		'# Licences of the test files in this folder',
		'',
		'Each folder beside this one holds test files copied unchanged from an upstream repository at the commit of a fix (`provenance.json`, `upstream.commit`). They stay under their repository\'s licence, which is copied here verbatim from the repository at the commit the study pinned it at (`test/onyx/lab/bugfix-study/sources.json`). `make-tasks.mts` writes this folder.',
		'',
		'| File | Repository | Licence | Copied from | Test files taken at these commits |',
		'|---|---|---|---|---|',
		...rows,
		'',
	].join('\n'));
}

/** The families in the order the split reads them. */
export function familyOrder(families: readonly string[], seed: number = SEED): string[] {
	return [...families].sort((a, b) => sha256(`${seed}:${a}`).localeCompare(sha256(`${seed}:${b}`)));
}

/** The split of verified tasks into a smoke set and a held-out set, by family (see the header). */
export function split<T extends { readonly id: string; readonly family: string }>(tasks: readonly T[], seed: number = SEED): { smoke: T[]; heldOut: T[]; dropped: T[] } {
	const smoke: T[] = [];
	for (const family of familyOrder([...new Set(tasks.map(task => task.family))], seed)) {
		if (smoke.length >= SMOKE.min) {
			break;
		}
		const members = tasks.filter(task => task.family === family);
		if (smoke.length + members.length <= SMOKE.max) {
			smoke.push(...members);
		}
	}
	const smokeFamilies = new Set(smoke.map(task => task.family));
	const rest = tasks.filter(task => !smokeFamilies.has(task.family));
	const kept = new Set([...rest].sort((a, b) => sha256(`${seed}:${a.id}`).localeCompare(sha256(`${seed}:${b.id}`))).slice(0, HELD_OUT_MAX).map(task => task.id));
	return { smoke, heldOut: rest.filter(task => kept.has(task.id)), dropped: rest.filter(task => !kept.has(task.id)) };
}

async function main(argv: readonly string[]): Promise<number> {
	const value = (name: string) => {
		const index = argv.indexOf(name);
		return index >= 0 ? argv[index + 1] : undefined;
	};
	const sourcesFolder = value('--sources');
	const repoArg = value('--repo');
	const check = argv.includes('--check');
	if (!sourcesFolder || !repoArg) {
		console.error('usage: node test/onyx/lab/bugfix-study/make-tasks.mts --sources <clones> --repo <task repository> [--check]');
		return 2;
	}
	const repo = path.resolve(repoArg);
	if (!fs.existsSync(repo)) {
		execFileSync('git', ['init', '--quiet', '--bare', repo]);
	}
	const sources: ISources = JSON.parse(fs.readFileSync(path.join(here, 'sources.json'), 'utf8'));
	const shortlist: { candidates: ICandidate[] } = JSON.parse(fs.readFileSync(path.join(tasksDir, 'shortlist.json'), 'utf8'));
	const candidates = shortlist.candidates.filter(candidate => candidate.status === 'candidate');
	const scoringDir = path.join(tasksDir, 'scoring');
	if (check) {
		// Rebuild the commits and hidden tests and compare them with the frozen record; runs no test.
		const frozen: { tasks: IStudyTask[] } = JSON.parse(fs.readFileSync(path.join(tasksDir, 'provenance.json'), 'utf8'));
		const problems: string[] = [];
		for (const task of frozen.tasks) {
			const source = sources.repositories.find(entry => entry.name === task.repository)!;
			const candidate = candidates.find(entry => entry.commit === task.upstream.commit);
			if (!candidate) {
				problems.push(`${task.id}: no longer a candidate in shortlist.json`);
				continue;
			}
			const built = buildTask(repo, cloneOf(path.resolve(sourcesFolder), source), source, candidate, task.id, task.prompt);
			if (built.fix !== task.commit || built.trees.base !== task.trees.base || built.trees.fix !== task.trees.fix) {
				problems.push(`${task.id}: rebuilt as ${built.fix}, frozen as ${task.commit}`);
			}
			if (folderHash(path.join(tasksDir, task.test.hidden)) !== task.hiddenSha256) {
				problems.push(`${task.id}: the hidden tests differ from their frozen hash`);
			}
		}
		console.log(problems.length ? problems.join('\n') : `make-tasks --check: ${frozen.tasks.length} tasks rebuilt with the frozen commits and hidden tests`);
		return problems.length ? 1 : 0;
	}
	fs.rmSync(scoringDir, { recursive: true, force: true });
	const sandbox = await sandboxedScorer(repo);
	const verified: IStudyTask[] = [];
	const exclusions: { id: string; repository: string; commit: string; reason: string; detail?: object }[] = [];
	const verification: Record<string, object> = {};
	try {
		for (const candidate of candidates) {
			const source = sources.repositories.find(entry => entry.name === candidate.repository)!;
			const clone = cloneOf(path.resolve(sourcesFolder), source);
			const id = taskIdOf(candidate);
			const prompt = promptOf(candidate.subject);
			const exclude = (reason: string, detail?: object) => {
				exclusions.push({ id, repository: candidate.repository, commit: candidate.commit, reason, ...(detail ? { detail } : {}) });
				console.log(`  excluded ${id}: ${reason}`);
			};
			const testFiles = candidate.testFiles.filter(file => show(clone, candidate.commit, file) !== undefined);
			const hidden = path.join(scoringDir, id);
			for (const file of testFiles) {
				fs.mkdirSync(path.dirname(path.join(hidden, file)), { recursive: true });
				fs.writeFileSync(path.join(hidden, file), show(clone, candidate.commit, file)!);
			}
			const changed = testFiles.filter(file => file.endsWith('.py')).flatMap(file => {
				const fix = show(clone, candidate.commit, file)!;
				return changedTests(show(clone, candidate.parent!, file), fix).map(name => `${moduleOf(file)}.${name}`);
			});
			const kept = testFiles.filter(file => file.endsWith('.py') && /(^|\/)test_[^/]*\.py$/.test(file) && show(clone, candidate.parent!, file) !== undefined).map(moduleOf);
			if (changed.length === 0) {
				fs.rmSync(hidden, { recursive: true, force: true });
				exclude('the commit adds or changes no test method');
				continue;
			}
			if (kept.length === 0) {
				fs.rmSync(hidden, { recursive: true, force: true });
				exclude('no test module the commit changes exists at the base, so there is no pre-existing test to keep');
				continue;
			}
			const built = buildTask(repo, clone, source, candidate, id, prompt);
			const file = candidate.sourceFiles[0];
			const reference = show(clone, candidate.commit, file)!;
			const runner = source.runner!;
			const asTask = (failToPass: string): ILabTestTask & { test: IStudyTask['test'] } => ({ id, commit: built.fix, file, test: { failToPass, passToPass: `${runner} ${kept.join(' ')}`, timeoutMs: TEST_TIMEOUT_MS, hidden } });
			// Each changed test on its own: the targeted ones fail at the base and pass with the reference.
			const perTest: Record<string, object | null> = {};
			const targeted: string[] = [];
			for (const name of changed) {
				const score = await sandbox.scorer().score({ ...asTask(`${runner} ${name}`), test: { failToPass: `${runner} ${name}`, timeoutMs: TEST_TIMEOUT_MS, hidden } }, reference, reference);
				perTest[name] = digest(score);
				if (score && score.runs.failToPass.before.exitCode !== 0 && score.runs.failToPass.before.exitCode !== undefined && score.runs.failToPass.after?.exitCode === 0) {
					targeted.push(name);
				}
			}
			if (targeted.length === 0) {
				verification[id] = { perTest };
				fs.rmSync(hidden, { recursive: true, force: true });
				exclude('no test the commit adds or changes fails at the base and passes with the fix', { perTest });
				continue;
			}
			const task = asTask(`${runner} ${targeted.join(' ')}`);
			const first = await sandbox.scorer().score(task, reference, reference);
			const second = await sandbox.scorer().score(task, reference, reference);
			verification[id] = { perTest, first: digest(first), second: digest(second) };
			if (!first?.solved || JSON.stringify(digest(first)) !== JSON.stringify(digest(second))) {
				fs.rmSync(hidden, { recursive: true, force: true });
				exclude(first?.solved ? 'the reference fix passed once and not the second time' : first?.keepsPassing === false ? 'a pre-existing test fails with the reference fix' : 'the reference fix does not solve the task by its tests', { first: digest(first) as object });
				continue;
			}
			const assisted = /^Assisted by (?<who>.+?)(?: with|$)/m.exec(git(clone, ['log', '-1', '--format=%B', candidate.commit]))?.groups?.who ?? null;
			verified.push({
				id, commit: built.fix, file, family: `${candidate.repository}:${file}`, repository: candidate.repository, language: source.language, prompt, sourceChars: candidate.sourceChars!,
				test: { ...task.test, hidden: path.relative(tasksDir, hidden).split(path.sep).join('/') }, hiddenSha256: folderHash(hidden), targetedTests: targeted, trees: built.trees,
				upstream: { url: source.url, commit: candidate.commit, parent: candidate.parent!, date: candidate.date, subject: candidate.subject, testFiles, assistedBy: assisted },
			});
			console.log(`  verified ${id}: ${targeted.length} targeted test${targeted.length === 1 ? '' : 's'}`);
		}
	} finally {
		sandbox.dispose();
	}
	const { smoke, heldOut, dropped } = split(verified);
	for (const task of dropped) {
		exclusions.push({ id: task.id, repository: task.repository, commit: task.upstream.commit, reason: `over the held-out set's ${HELD_OUT_MAX} tasks: dropped by sha256 of "${SEED}:<id>"` });
	}
	const half = (tasks: readonly IStudyTask[], name: 'smoke' | 'held-out') => tasks.map(task => ({ ...task, half: name }));
	const all = [...half(smoke, 'smoke'), ...half(heldOut, 'held-out')];
	// The order the campaigns run the tasks in: by sha256 of "order:<seed>:<id>", so that a cap that binds drops cells spread over
	// the repositories rather than the last repository.
	const ordered = (tasks: readonly IStudyTask[]) => [...tasks].sort((a, b) => sha256(`order:${SEED}:${a.id}`).localeCompare(sha256(`order:${SEED}:${b.id}`)));
	const lab = (tasks: readonly IStudyTask[]) => ordered(tasks).map(task => ({ id: task.id, commit: task.commit, file: task.file, family: task.family, repository: task.repository, language: task.language, half: task.half, test: task.test }));
	const write = (name: string, body: object) => fs.writeFileSync(path.join(tasksDir, name), JSON.stringify(body, null, '\t') + '\n');
	write('smoke-tasks.json', { name: 'bug-fix study, smoke set', seed: SEED, tasks: lab(all.filter(task => task.half === 'smoke')) });
	write('held-out-tasks.json', { name: 'bug-fix study, held-out set', seed: SEED, tasks: lab(all.filter(task => task.half === 'held-out')) });
	write('provenance.json', { schema: 'onyx.bugfix-provenance/1', builtBy: 'node test/onyx/lab/bugfix-study/make-tasks.mts --sources <clones> --repo <task repository>', tasks: all, exclusions });
	write('verification.json', { schema: 'onyx.bugfix-verification/1', how: 'each changed test alone, then the targeted tests twice, by the lab scorer in the oracle sandbox, with the reference fix as the proposal', tasks: verification });
	write('clusters.json', { schema: 'onyx.bugfix-clusters/1', how: 'tasks that share a source file or a test module (targeted or pre-existing) are one cluster, transitively', smoke: clustersOf(all.filter(task => task.half === 'smoke')), 'held-out': clustersOf(all.filter(task => task.half === 'held-out')) });
	writeLicences(sources, path.resolve(sourcesFolder), [...new Set(all.map(task => task.repository))], all);
	const frozen = ordered(all).map(task => ({ id: task.id, half: task.half, commit: task.commit, trees: task.trees, file: task.file, promptSha256: sha256(task.prompt), failToPass: task.test.failToPass, passToPass: task.test.passToPass, timeoutMs: task.test.timeoutMs, hiddenSha256: task.hiddenSha256 }));
	write('freeze.json', { schema: 'onyx.bugfix-freeze/2', frozenAt: new Date().toISOString(), tasks: frozen, sha256: sha256(JSON.stringify(frozen)) });
	console.log(`${verified.length} of ${candidates.length} candidates verified: ${smoke.length} smoke, ${heldOut.length} held out, ${dropped.length} dropped over the cap; ${exclusions.length} excluded in all`);
	return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exitCode = await main(process.argv.slice(2));
}
