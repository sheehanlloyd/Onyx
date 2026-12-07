/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Module gate runner (A12, DEC-11, R-57). One command proves a module:
 *
 *   node test/onyx/run-module-gate.mts --module <n> [--gates <dir>] [--out <dir>] [--logs <dir>] [--only <id>[,<id>]]
 *
 * A gate file (`test/onyx/gates/module-<n>.json`) lists checks: an id, the
 * command it runs or the regression ids it covers, its layer, whether it is
 * required or depends on a scope state in `docs/SUPPORT.md`, and the expected
 * outcome. The runner refuses to run on stale output (Section 11: the stamp
 * `out/.onyx-fresh.json` must match the tree), runs module n's checks and
 * those of every earlier module, prints one line per check, writes
 * `docs/progress/gate-module-<n>.json` with the revision, the dirty state, the
 * build evidence and every result, and exits non-zero when any required check
 * failed, is missing, or was skipped without a declared reason. A baseline
 * exception is a check with `"expect": "fail"` and an `owner`; it prints as an
 * expected failure and is never counted as a pass. If it passes, the gate
 * fails too: the exception no longer applies and must be removed. A unit-test
 * check (`scripts/test.sh --grep …`) that ran no test fails: a `--grep` that
 * matches nothing, such as one naming a suite that was renamed, exits 0. A
 * `--grep` alternation (`A|B`) covers several requirements, so each branch
 * needs a passing test of its own; one passing branch does not stand in for
 * a renamed one.
 *
 * Only a complete run can produce the gate's record. `--only` must name ids
 * the gate files declare (an unknown id is refused before anything runs), and
 * a filtered run writes `gate-module-<n>.partial.json` with its filter, never
 * the canonical file, and never prints or records a gate pass; when its
 * subset passed it exits 4, never 0. A complete run refuses (exit 3, as for
 * stale output) while the harness has uncommitted entries. A run with no
 * result fails. The canonical record lists the manifest of every declared
 * check id and passes only when each has exactly one result. It also records
 * a digest of the harness inputs (`test/onyx`, `build`, `extensions`,
 * `product.json`) as they were when the gate ran, beside the build stamp's
 * digest of `src`.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { failedCheckLines } from './e2e-report.mts';
import { harnessState, isFresh, repoRoot, sourceState } from './run-fresh.mts';

type Expectation = 'pass' | 'fail';
type Outcome = 'pass' | 'fail' | 'expected-failure' | 'unexpected-pass' | 'missing' | 'skipped' | 'unexpected-skip';

interface IGateCheck {
	readonly id: string;
	/** What it proves, for the printed line and the results file. */
	readonly title?: string;
	readonly layer: string;
	/** Regression ids this check covers, from Section 10. */
	readonly regressions?: readonly string[];
	/** The command to run from the repository root. Omitted for evidence-only checks that name `files`. */
	readonly command?: readonly string[];
	/** Files that must exist for the check to count as present (a regression test file, an evidence report). */
	readonly files?: readonly string[];
	/** Extra environment for the command. `$VAR` in a command argument is also expanded from the gate's environment. */
	readonly env?: Readonly<Record<string, string>>;
	readonly required?: boolean;
	readonly expect?: Expectation;
	/** For `expect: "fail"`: the item that owns the fix, and why it fails today. */
	readonly owner?: string;
	readonly reason?: string;
	/** Platform and environment variables the check needs; unmet ones skip it, which fails a required check unless `skipAllowed`. */
	readonly requires?: { readonly platform?: string; readonly env?: readonly string[] };
	/** A scope state in docs/SUPPORT.md this check depends on: it runs when the item is `included`, skips (expectedly) when `deferred`. */
	readonly scope?: { readonly item: string; readonly when: 'included' | 'deferred' };
	readonly skipAllowed?: boolean;
	readonly timeoutMs?: number;
}

interface IGateFile {
	readonly module: number;
	readonly title?: string;
	readonly checks: readonly IGateCheck[];
}

interface IGateResult {
	readonly module: number;
	readonly id: string;
	readonly title?: string;
	readonly layer: string;
	readonly regressions: readonly string[];
	readonly required: boolean;
	readonly expect: Expectation;
	readonly outcome: Outcome;
	readonly exitCode?: number;
	readonly durationMs: number;
	readonly detail?: string;
	readonly owner?: string;
	readonly reason?: string;
	readonly command?: string;
}

function argValue(flag: string): string | undefined {
	const index = process.argv.indexOf(flag);
	return index === -1 ? undefined : process.argv[index + 1];
}

const moduleArg = argValue('--module');
if (!moduleArg || !/^[1-5]$/.test(moduleArg)) {
	console.error('usage: node test/onyx/run-module-gate.mts --module <1-5> [--gates <dir>] [--out <dir>] [--logs <dir>] [--only <id>[,<id>]]');
	process.exit(2);
}
const moduleNumber = Number(moduleArg);
const gatesDir = path.resolve(argValue('--gates') ?? path.join(path.dirname(fileURLToPath(import.meta.url)), 'gates'));
const outDir = path.resolve(argValue('--out') ?? path.join(repoRoot, 'docs', 'progress'));
/** Where the whole output of a failed check is written, so a hosted run can upload it. */
const logsDir = path.resolve(argValue('--logs') ?? path.join(repoRoot, '.build', 'module-gate'));
const only = argValue('--only')?.split(',').map(id => id.trim()).filter(Boolean);
/** A filtered run is never the gate: it writes its own record and cannot claim a pass. */
const resultsFile = path.join(outDir, only ? `gate-module-${moduleNumber}.partial.json` : `gate-module-${moduleNumber}.json`);

/**
 * Scope states recorded in docs/SUPPORT.md as table rows whose first cell begins with the item's id
 * (`| C9 bounded line diff | included | …`) or as `C9: deferred` lines. Keyed by the id.
 */
function readScopeStates(): Map<string, string> {
	const states = new Map<string, string>();
	const support = path.join(repoRoot, 'docs', 'SUPPORT.md');
	if (!fs.existsSync(support)) {
		return states;
	}
	for (const line of fs.readFileSync(support, 'utf8').split('\n')) {
		const match = /^\|\s*`?(?<item>[A-Z]\d{1,2})\b[^|]*\|\s*\**(?<state>planned|included|deferred)\**/i.exec(line)
			?? /^\s*[-*]?\s*`?(?<item>[A-Z]\d{1,2})`?\s*[:—-]\s*\**(?<state>planned|included|deferred)\**/i.exec(line);
		if (match?.groups) {
			states.set(match.groups.item.trim(), match.groups.state.toLowerCase());
		}
	}
	return states;
}

function expandEnv(argument: string, env: NodeJS.ProcessEnv): string {
	return argument.replace(/\$(?<name>[A-Z_][A-Z0-9_]*)/g, (whole, name: string) => env[name] ?? whole);
}

function loadGate(moduleIndex: number): IGateFile {
	const file = path.join(gatesDir, `module-${moduleIndex}.json`);
	if (!fs.existsSync(file)) {
		throw new Error(`gate file missing: ${path.relative(repoRoot, file)}`);
	}
	const gate = JSON.parse(fs.readFileSync(file, 'utf8')) as IGateFile;
	if (gate.module !== moduleIndex || !Array.isArray(gate.checks)) {
		throw new Error(`${path.relative(repoRoot, file)} does not describe module ${moduleIndex}`);
	}
	return gate;
}

/**
 * A failed check's detail: the failure lines of its output first (a suite's
 * `FAIL <check> — <why>`, or its abort), then the tail. The tail alone is the
 * suite's summary, which can name the count and not the check. The whole
 * output goes to `<logs>/module-<n>/<id>.log`, which the record points to.
 */
function failedDetail(moduleIndex: number, id: string, output: string, tail: string): string {
	const logFile = path.join(logsDir, `module-${moduleIndex}`, `${id}.log`);
	fs.mkdirSync(path.dirname(logFile), { recursive: true });
	fs.writeFileSync(logFile, output);
	const failed = failedCheckLines(output).join(' ⏎ ').slice(0, 4000);
	return `${failed ? `${failed} ⏎ … ⏎ ` : ''}${tail} ⏎ whole output: ${path.relative(repoRoot, logFile)}`;
}

function runCheck(moduleIndex: number, check: IGateCheck, scopeStates: Map<string, string>): IGateResult {
	const required = check.required !== false;
	const expect = check.expect ?? 'pass';
	const base = { module: moduleIndex, id: check.id, title: check.title, layer: check.layer, regressions: check.regressions ?? [], required, expect, owner: check.owner, reason: check.reason, command: check.command?.join(' ') };
	const started = Date.now();
	const done = (outcome: Outcome, extra: Partial<IGateResult> = {}): IGateResult => ({ ...base, outcome, durationMs: Date.now() - started, ...extra });

	if (check.scope) {
		const state = scopeStates.get(check.scope.item);
		if (state !== check.scope.when) {
			const detail = `docs/SUPPORT.md records ${check.scope.item} as ${state ?? 'nothing'}; this check applies when ${check.scope.when}`;
			return done(state === undefined || state === 'planned' ? 'unexpected-skip' : 'skipped', { detail });
		}
	}
	if (check.requires?.platform && check.requires.platform !== process.platform) {
		return done(check.skipAllowed ? 'skipped' : 'unexpected-skip', { detail: `needs ${check.requires.platform}, this is ${process.platform}` });
	}
	const missingEnv = (check.requires?.env ?? []).filter(name => !process.env[name]);
	if (missingEnv.length) {
		return done(check.skipAllowed ? 'skipped' : 'unexpected-skip', { detail: `needs ${missingEnv.join(', ')} in the environment` });
	}
	const missingFiles = (check.files ?? []).filter(file => !fs.existsSync(path.join(repoRoot, file)));
	if (missingFiles.length) {
		return done('missing', { detail: `missing: ${missingFiles.join(', ')}` });
	}
	if (!check.command) {
		return done(expect === 'pass' ? 'pass' : 'unexpected-pass', { detail: 'evidence files present' });
	}
	const env = { ...process.env, ...check.env };
	const argv = check.command.map(argument => expandEnv(argument, env));
	const result = spawnSync(argv[0], argv.slice(1), { cwd: repoRoot, env, encoding: 'utf8', timeout: check.timeoutMs ?? 60 * 60_000, maxBuffer: 256 * 1024 * 1024 });
	if (result.error && (result.error as NodeJS.ErrnoException).code === 'ENOENT') {
		return done('missing', { detail: `command not found: ${argv[0]}` });
	}
	const exitCode = result.status ?? (result.signal ? 128 : 1);
	const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
	const tail = output.trim().split('\n').slice(-6).join(' ⏎ ').slice(-700);
	if (result.error) {
		return done('fail', { exitCode, detail: `${result.error.message}; ${failedDetail(moduleIndex, check.id, output, tail)}` });
	}
	// A check that ran no test proved nothing, whatever it expected.
	if (exitCode === 0 && unitTestsRun(argv, output) === 0) {
		return done('fail', { exitCode, detail: `no test matched ${argv.slice(argv.indexOf('--grep'), argv.indexOf('--grep') + 2).join(' ')}; ${tail}` });
	}
	// Each branch of an alternation is a requirement of its own and needs a passing test of its own.
	const unmatched = exitCode === 0 ? unmatchedGrepBranches(argv, output) : [];
	if (unmatched.length) {
		return done('fail', { exitCode, detail: `no passing test matched ${unmatched.map(branch => `"${branch}"`).join(', ')} of the --grep alternation; ${tail}` });
	}
	if (expect === 'fail') {
		return exitCode === 0 ? done('unexpected-pass', { exitCode, detail: tail }) : done('expected-failure', { exitCode, detail: tail });
	}
	if (exitCode === 0) {
		return done('pass', { exitCode, detail: tail });
	}
	return done('fail', { exitCode, detail: failedDetail(moduleIndex, check.id, output, tail) });
}

/**
 * How many tests a unit-test run reports as run (passing and failing), or
 * undefined when the command is not a unit-test run. Mocha prints "N passing"
 * and, when some failed, "N failing"; a run that matched no test prints
 * "0 passing" or nothing at all.
 */
function unitTestsRun(argv: readonly string[], output: string): number | undefined {
	if (path.basename(argv[0] ?? '') !== 'test.sh' || !argv.includes('--grep')) {
		return undefined;
	}
	const count = (word: string) => [...output.matchAll(new RegExp(`(?<count>\\d+) ${word}\\b`, 'g'))].reduce((sum, match) => sum + Number(match.groups?.count ?? 0), 0);
	return count('passing') + count('failing');
}

/**
 * The top-level branches of a regular expression's alternation: `A|B(C|D)`
 * gives `A` and `B(C|D)`. Bars inside groups, classes or escapes do not split.
 */
function grepBranches(pattern: string): string[] {
	const branches: string[] = [];
	let depth = 0;
	let inClass = false;
	let current = '';
	for (let index = 0; index < pattern.length; index++) {
		const character = pattern[index];
		if (character === '\\') {
			current += character + (pattern[index + 1] ?? '');
			index++;
			continue;
		}
		if (inClass) {
			inClass = character !== ']';
		} else if (character === '[') {
			inClass = true;
		} else if (character === '(') {
			depth++;
		} else if (character === ')') {
			depth--;
		} else if (character === '|' && depth === 0) {
			branches.push(current);
			current = '';
			continue;
		}
		current += character;
	}
	branches.push(current);
	return branches;
}

/**
 * The full titles of the tests mocha's spec reporter printed as passing:
 * each `✔ title` (or `✓`) line joined to the suites above it by indentation,
 * with a space, as mocha joins them for `--grep`.
 */
function passingTestTitles(output: string): string[] {
	const titles: string[] = [];
	const suites: { indent: number; title: string }[] = [];
	for (const raw of output.replace(/\x1b\[[0-9;]*m/g, '').split('\n')) {
		const match = /^(?<indent> *)(?<text>\S.*?)\s*$/.exec(raw);
		if (!match?.groups) {
			continue;
		}
		const indent = match.groups.indent.length;
		const text = match.groups.text;
		while (suites.length && suites[suites.length - 1].indent >= indent) {
			suites.pop();
		}
		const passing = /^[✔✓]\s+(?<title>.*?)(?:\s+\(\d+ms\))?$/u.exec(text);
		if (passing?.groups) {
			titles.push([...suites.map(suite => suite.title), passing.groups.title].join(' '));
		} else if (!/^\d+\)\s|^-\s|^\d+ (?:passing|failing|pending)\b/.test(text) && indent > 0) {
			suites.push({ indent, title: text });
		}
	}
	return titles;
}

/**
 * For a unit-test run whose `--grep` is an alternation, the branches no
 * passing test matched. A single pattern returns nothing here; the count of
 * tests run covers it.
 */
function unmatchedGrepBranches(argv: readonly string[], output: string): string[] {
	if (path.basename(argv[0] ?? '') !== 'test.sh' || !argv.includes('--grep')) {
		return [];
	}
	const branches = grepBranches(argv[argv.indexOf('--grep') + 1] ?? '');
	if (branches.length < 2) {
		return [];
	}
	const titles = passingTestTitles(output);
	return branches.filter(branch => !titles.some(title => new RegExp(branch).test(title)));
}

function label(result: IGateResult): string {
	switch (result.outcome) {
		case 'pass': return 'ok  ';
		case 'fail': return 'FAIL';
		case 'expected-failure': return 'expected failure';
		case 'unexpected-pass': return 'UNEXPECTED PASS';
		case 'missing': return 'MISSING';
		case 'skipped': return 'skip';
		case 'unexpected-skip': return 'UNEXPECTED SKIP';
	}
}

function blocks(result: IGateResult): boolean {
	if (!result.required) {
		return false;
	}
	return result.outcome === 'fail' || result.outcome === 'missing' || result.outcome === 'unexpected-skip' || result.outcome === 'unexpected-pass';
}

/**
 * The package manager the checks will run with, as it answers on PATH. The
 * gate's commands call `pnpm`; the repository pins its version in package.json
 * and refuses any other at install time.
 */
function packageManagerOnPath(): string {
	const result = spawnSync('pnpm', ['--version'], { cwd: repoRoot, encoding: 'utf8' });
	return result.status === 0 ? `pnpm ${result.stdout.trim()}` : 'pnpm is not on PATH (enable it with `corepack enable pnpm`)';
}

function writeRecord(record: object): void {
	fs.mkdirSync(outDir, { recursive: true });
	fs.writeFileSync(resultsFile, JSON.stringify(record, undefined, '\t'));
}

function main(): number {
	const gates: IGateFile[] = [];
	for (let moduleIndex = 1; moduleIndex <= moduleNumber; moduleIndex++) {
		gates.push(loadGate(moduleIndex));
	}
	// The manifest: every check id the gate files of modules 1..n declare, as `<module>:<id>`.
	const manifest = gates.flatMap(gate => gate.checks.map(check => `${gate.module}:${check.id}`));
	const repeated = manifest.filter((key, index) => manifest.indexOf(key) !== index);
	if (repeated.length) {
		console.error(`refusing to run: a gate file declares the same check id more than once: ${[...new Set(repeated)].join(', ')}`);
		return 2;
	}
	const declared = new Set(gates.flatMap(gate => gate.checks.map(check => check.id)));
	const unknown = (only ?? []).filter(id => !declared.has(id));
	if (unknown.length) {
		console.error(`refusing to run: --only names ${unknown.length === 1 ? 'an id' : 'ids'} no gate file of modules 1 to ${moduleNumber} declares: ${unknown.join(', ')}`);
		return 2;
	}
	const freshness = isFresh();
	const state = sourceState();
	const harness = harnessState();
	const packageManager = packageManagerOnPath();
	const filter = only ? { partial: true, filter: only } : {};
	console.log(`module gate ${moduleNumber} · ${state.revision.slice(0, 11)}${state.dirtyEntries ? ` with ${state.dirtyEntries} dirty source entries` : ' (clean source tree)'}${harness.dirtyEntries ? ` and ${harness.dirtyEntries} dirty harness entries` : ''} · node ${process.version} · ${packageManager}`);
	if (only) {
		console.log(`filtered run (--only ${only.join(',')}): writes ${path.relative(repoRoot, resultsFile)} and is not a gate result`);
	}
	// A complete run records a gate result, which has to be reproducible from a commit: uncommitted changes to the
	// harness (test/onyx, build, extensions, product.json) are refused, as stale output is. A filtered run is never a
	// gate result and may run on a working tree.
	if (!only && harness.dirtyEntries > 0) {
		const reason = `the harness has ${harness.dirtyEntries} uncommitted ${harness.dirtyEntries === 1 ? 'entry' : 'entries'} under ${harness.scope.join(', ')}; commit or remove them`;
		console.error(`refusing to run: ${reason}`);
		writeRecord({ module: moduleNumber, ...filter, revision: state.revision, dirtyDigest: state.dirtyDigest, dirtyEntries: state.dirtyEntries, harness, ranAt: new Date().toISOString(), refused: reason, build: freshness.stamp?.build, results: [], passed: false });
		return 3;
	}
	if (!freshness.fresh) {
		console.error(`refusing to run on stale output: ${freshness.reason}`);
		writeRecord({ module: moduleNumber, ...filter, revision: state.revision, dirtyDigest: state.dirtyDigest, dirtyEntries: state.dirtyEntries, harness, ranAt: new Date().toISOString(), refused: freshness.reason, build: freshness.stamp?.build, results: [], passed: false });
		return 3;
	}
	console.log(`fresh output: ${freshness.reason}`);
	const scopeStates = readScopeStates();
	const results: IGateResult[] = [];
	for (const gate of gates) {
		console.log(`\n${gate.title ?? `module ${gate.module}`}`);
		for (const check of gate.checks) {
			if (only && !only.includes(check.id)) {
				continue;
			}
			const result = runCheck(gate.module, check, scopeStates);
			results.push(result);
			const owner = result.outcome === 'expected-failure' || result.outcome === 'unexpected-pass' ? ` (owner ${result.owner ?? 'UNOWNED'}${result.reason ? `: ${result.reason}` : ''})` : '';
			const detail = result.outcome === 'pass' || result.outcome === 'expected-failure' ? '' : result.detail ? ` — ${result.detail}` : '';
			console.log(`  ${label(result).padEnd(16)} ${result.id.padEnd(22)} ${result.layer.padEnd(10)} ${(result.durationMs / 1000).toFixed(1).padStart(7)}s${result.required ? '' : '  (optional)'}${owner}${detail}`);
		}
	}
	const blocking = results.filter(blocks);
	const exceptions = results.filter(result => result.outcome === 'expected-failure');
	const unowned = exceptions.filter(result => !result.owner);
	const ran = results.map(result => `${result.module}:${result.id}`);
	const notRun = only ? [] : manifest.filter(key => ran.filter(id => id === key).length !== 1);
	const checksPassed = results.length > 0 && blocking.length === 0 && unowned.length === 0 && notRun.length === 0;
	writeRecord({
		module: moduleNumber,
		...filter,
		revision: state.revision,
		dirtyDigest: state.dirtyDigest,
		dirtyEntries: state.dirtyEntries,
		harness,
		ranAt: new Date().toISOString(),
		platform: `${process.platform}-${process.arch}`,
		node: process.version,
		packageManager,
		build: freshness.stamp?.build,
		manifest: { ids: manifest },
		results,
		...(only ? { subsetPassed: checksPassed } : {}),
		passed: only ? false : checksPassed,
	});
	console.log(`\n${results.length} checks: ${results.filter(result => result.outcome === 'pass').length} passed, ${exceptions.length} expected failure(s), ${results.filter(result => result.outcome === 'skipped').length} skipped, ${blocking.length} blocking`);
	if (results.length === 0) {
		console.log('  blocking: no check ran; a gate with no result proves nothing');
	}
	for (const result of blocking) {
		console.log(`  blocking: ${result.id} (${result.outcome})${result.detail ? ` — ${result.detail}` : ''}`);
	}
	for (const result of unowned) {
		console.log(`  blocking: ${result.id} is an expected failure without an owner item`);
	}
	for (const key of notRun) {
		console.log(`  blocking: ${key} is in the manifest but has no single result`);
	}
	console.log(`results: ${path.relative(repoRoot, resultsFile)}`);
	if (only) {
		console.log(`module ${moduleNumber} gate: PARTIAL (${results.length} of ${manifest.length} checks; the subset ${checksPassed ? 'passed' : 'failed'}; not a gate result)`);
	} else {
		console.log(checksPassed ? `module ${moduleNumber} gate: PASSED` : `module ${moduleNumber} gate: FAILED`);
	}
	// A filtered run that passed exits 4, not 0: its subset passed, and it is not a gate result.
	return checksPassed ? (only ? 4 : 0) : 1;
}

process.exit(main());
