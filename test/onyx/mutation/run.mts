/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Operator-based mutation of the harness's guard modules. One mutant at a time: the file with one
 * operator applied (`operators.mts`) is type-checked, transpiled into `out/` the way
 * `pnpm run transpile-client` does it, and the unit test files that import it, directly or through
 * other modules, are run against it. The original file is put back in `out/` after each file.
 *
 *   node test/onyx/mutation/run.mts [--file <src path>]... [--seed 1] [--budget-hours 3 | --fraction <0..1>] [--record <json>]
 *                                   [--list] [--only <mutant id>] [--progress <jsonl>]
 *
 *   --file           a source file to mutate, repository-relative; repeatable; default: every file in GUARDS
 *   --seed           the seed of the sample, when the full set does not fit the budget
 *   --budget-hours   the CPU time the whole run may take, estimated from each file's baseline test time;
 *                    over it, the same share of every file is drawn, by a seeded shuffle of that file's mutants
 *   --fraction       that share, given instead of estimated (so that runs of different files share it)
 *   --min-per-file   a sampled file has at least this many mutants run, or all of them (default 25)
 *   --record         the committed JSON record to write (default docs/research/data/operator-mutation.json);
 *                    rows of files not mutated in this run are kept from the file already there
 *   --progress       a JSON-lines file of finished mutants; a run started again with the same file skips them
 *   --list           print each file's mutants, its test files and its sample, and run nothing
 *   --only           run one mutant (by `<file>#<id>`) and print what the tests said
 *   --rerun-survivors  run every survivor of the record again, against every test file that covers its file now,
 *                    and write what the tests say as the survivor's `after`; the source must be the one the record
 *                    was made from (tests may have been added, the guard modules may not have changed)
 *
 * Outcomes: `invalid` (the mutant does not type-check: a compile error the original does not have, in the
 * mutated file), `killed` (a test failed), `survived` (every test passed), `timeout` (the tests ran past
 * three times the baseline plus 30 seconds and were stopped). A file whose test files cannot be found, or
 * whose tests fail before any mutation, is an error and stops the run.
 *
 * Needs `out/` from the checked-out sources (`pnpm run transpile-client`) and the test runner's Electron
 * (`./scripts/test.sh` fetches it). No model and no network.
 */

import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { apply, type IMutant, mutantsOf, type Operator, OPERATORS, sample, type ValueKind } from './operators.mts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ONYX = 'src/vs/workbench/contrib/onyx';

/** The guard modules, in the order the record lists them. */
export const GUARDS: readonly string[] = [
	'common/onyxTerminalPolicy.ts',
	'common/onyxCommandClassifier.ts',
	'common/onyxShellWords.ts',
	'browser/terminal/onyxTerminalTool.ts',
	'browser/intelligence/onyxWorkspaceAccess.ts',
	'common/onyxWorkspacePaths.ts',
	'common/onyxInlineEdit.ts',
	'common/onyxEditCertificate.ts',
	'common/onyxAnchorEdit.ts',
	'common/onyxChangeSet.ts',
	'browser/changes/onyxChangeSetService.ts',
	'common/onyxTextToolCalls.ts',
	'common/onyxToolArguments.ts',
	'common/onyxConstrainedToolCalls.ts',
	'browser/controlPlane/onyxControlPlaneService.ts',
	'browser/agent/onyxAgentLoop.ts',
	'common/onyxContextBudget.ts',
	'common/onyxDiagnostics.ts',
].map(file => `${ONYX}/${file}`);

export type Outcome = 'invalid' | 'killed' | 'survived' | 'timeout';

export interface IMutantResult {
	readonly file: string;
	readonly id: string;
	readonly operator: Operator;
	readonly line: number;
	readonly column: number;
	readonly original: string;
	readonly mutated: string;
	readonly outcome: Outcome;
	readonly seconds: number;
	/** For `invalid`: the first compile error. For `killed`: the first failing test's title. */
	readonly detail?: string;
	/** For a survivor run again by `--rerun-survivors` after tests were added: what the tests say now, and the test that failed. */
	readonly after?: Outcome;
	readonly afterDetail?: string;
}

export interface IFileRecord {
	readonly file: string;
	/** The commit the file's mutants were run at: its tests are the tests of that commit. */
	readonly revision: string;
	/** SHA-256 of the source the mutants were made from. */
	readonly sourceHash: string;
	readonly testFiles: readonly string[];
	readonly baselineTests: number;
	readonly baselineSeconds: number;
	/** Every mutant the operators make in the file. */
	readonly generated: number;
	/** How many of them were run: all of them, or the file's share of the sample. */
	readonly sampled: number;
	readonly invalid: number;
	readonly killed: number;
	readonly survived: number;
	readonly timeout: number;
	readonly byOperator: Readonly<Record<string, { readonly sampled: number; readonly killed: number; readonly survived: number; readonly invalid: number; readonly timeout: number }>>;
	readonly survivors: readonly IMutantResult[];
	readonly timeouts: readonly IMutantResult[];
}

export interface IRecord {
	readonly what: string;
	readonly command: string;
	/** The commit of the latest run; each file has its own. */
	readonly revision: string;
	readonly seed: number;
	readonly budgetHours: number;
	/** The share of each file's mutants run, when the full set did not fit the budget; at least `minimumPerFile` a file. */
	readonly fraction: number;
	readonly minimumPerFile: number;
	readonly operators: readonly Operator[];
	/** What happened to the record that its numbers alone do not say, oldest first. Kept from run to run. */
	readonly notes: readonly string[];
	readonly files: readonly IFileRecord[];
}

// ---------------------------------------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------------------------------------

function values(name: string): string[] {
	const out: string[] = [];
	process.argv.forEach((argument, index) => argument === name && process.argv[index + 1] !== undefined && out.push(process.argv[index + 1]));
	return out;
}
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

// ---------------------------------------------------------------------------------------------------------
// The type checker
// ---------------------------------------------------------------------------------------------------------

/** A language service over `src/tsconfig.json`, where one file's text can be replaced. */
class Checker {
	private readonly _overrides = new Map<string, string>();
	/** Bumped on every change, the restore included: a version the service has seen before is taken to mean the text it saw then. */
	private readonly _versions = new Map<string, number>();
	private readonly _service: ts.LanguageService;
	private readonly _options: ts.CompilerOptions;
	readonly fileNames: readonly string[];

	constructor() {
		const parsed = ts.getParsedCommandLineOfConfigFile(path.join(repoRoot, 'src', 'tsconfig.json'), { noEmit: true }, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: diagnostic => { throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')); } });
		if (!parsed) {
			throw new Error('src/tsconfig.json could not be read');
		}
		this._options = { ...parsed.options, noEmit: true, plugins: [] };
		// Rooted at the declaration files and the Onyx folder: imports pull in the rest. The whole of src/ does not fit a default heap.
		this.fileNames = parsed.fileNames.filter(fileName => fileName.endsWith('.d.ts') || fileName.includes(`${path.sep}contrib${path.sep}onyx${path.sep}`));
		const host: ts.LanguageServiceHost = {
			getCompilationSettings: () => this._options,
			getScriptFileNames: () => [...this.fileNames],
			getScriptVersion: fileName => String(this._versions.get(path.resolve(fileName)) ?? 0),
			getScriptSnapshot: fileName => {
				const override = this._overrides.get(path.resolve(fileName));
				if (override) {
					return ts.ScriptSnapshot.fromString(override);
				}
				return fs.existsSync(fileName) ? ts.ScriptSnapshot.fromString(fs.readFileSync(fileName, 'utf8')) : undefined;
			},
			getCurrentDirectory: () => path.join(repoRoot, 'src'),
			getDefaultLibFileName: options => ts.getDefaultLibFilePath(options),
			fileExists: ts.sys.fileExists,
			readFile: ts.sys.readFile,
			readDirectory: ts.sys.readDirectory,
			directoryExists: ts.sys.directoryExists,
			getDirectories: ts.sys.getDirectories,
		};
		this._service = ts.createLanguageService(host, ts.createDocumentRegistry());
	}

	set(file: string, text: string | undefined): void {
		const key = path.resolve(file);
		this._versions.set(key, (this._versions.get(key) ?? 0) + 1);
		if (text === undefined) {
			this._overrides.delete(key);
		} else {
			this._overrides.set(key, text);
		}
	}

	/** The compile errors of one file, as messages. */
	errors(file: string): string[] {
		const fileName = path.resolve(file);
		return [...this._service.getSyntacticDiagnostics(fileName), ...this._service.getSemanticDiagnostics(fileName)]
			.filter(diagnostic => diagnostic.category === ts.DiagnosticCategory.Error)
			.map(diagnostic => `${diagnostic.start === undefined ? '' : `${(diagnostic.file?.getLineAndCharacterOfPosition(diagnostic.start).line ?? 0) + 1}: `}${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`);
	}

	/** The parsed source and a value-kind function for the return operator. */
	sourceOf(file: string): { source: ts.SourceFile; kindOf: (expression: ts.Expression) => ValueKind } {
		const program = this._service.getProgram();
		const source = program?.getSourceFile(path.resolve(file));
		if (!program || !source) {
			throw new Error(`${file} is not in src/tsconfig.json`);
		}
		const checker = program.getTypeChecker();
		const kindOf = (expression: ts.Expression): ValueKind => {
			const type = checker.getTypeAtLocation(expression);
			const parts = type.isUnion() ? type.types : [type];
			if (parts.every(part => part.flags & ts.TypeFlags.BooleanLike)) {
				return 'boolean';
			}
			if (parts.every(part => part.flags & ts.TypeFlags.StringLike)) {
				return 'string';
			}
			if (parts.every(part => checker.isArrayType(part) || checker.isTupleType(part))) {
				return 'array';
			}
			return 'other';
		};
		return { source, kindOf };
	}

	/**
	 * Test files under `src/` that import `target`, directly or through other files of `src/`: `nearest` are those
	 * the fewest imports away (those that import it directly, when any do), `rest` the others.
	 */
	testFilesOf(target: string): { nearest: string[]; rest: string[] } {
		const program = this._service.getProgram()!;
		const importsOf = new Map<string, string[]>();
		const resolved = (fileName: string): string[] => {
			let list = importsOf.get(fileName);
			if (!list) {
				const sourceFile = program.getSourceFile(fileName);
				list = [];
				if (sourceFile) {
					for (const imported of ts.preProcessFile(sourceFile.text, true, true).importedFiles) {
						const resolution = ts.resolveModuleName(imported.fileName, fileName, this._options, ts.sys).resolvedModule;
						if (resolution && !resolution.isExternalLibraryImport && resolution.resolvedFileName.startsWith(path.join(repoRoot, 'src')) && !resolution.resolvedFileName.endsWith('.d.ts')) {
							list.push(path.resolve(resolution.resolvedFileName));
						}
					}
				}
				importsOf.set(fileName, list);
			}
			return list;
		};
		const wanted = path.resolve(target);
		const tests = this.fileNames.filter(fileName => /\/test\/(?:browser|common)\/.*\.test\.ts$/.test(fileName) && fileName.includes(`${path.sep}onyx`));
		// Breadth first from each test file: the number of imports between it and the target, or none.
		const distanceOf = (test: string): number | undefined => {
			const seen = new Set<string>([test]);
			let frontier = [test];
			for (let distance = 1; frontier.length; distance++) {
				const next: string[] = [];
				for (const file of frontier) {
					for (const imported of resolved(file)) {
						if (imported === wanted) {
							return distance;
						}
						if (!seen.has(imported)) {
							seen.add(imported);
							next.push(imported);
						}
					}
				}
				frontier = next;
			}
			return undefined;
		};
		const covering = tests.map(test => ({ test, distance: distanceOf(test) })).filter((entry): entry is { test: string; distance: number } => entry.distance !== undefined);
		const nearest = Math.min(...covering.map(entry => entry.distance));
		const relative = (list: typeof covering) => list.map(entry => path.relative(repoRoot, entry.test)).sort();
		return { nearest: relative(covering.filter(entry => entry.distance === nearest)), rest: relative(covering.filter(entry => entry.distance !== nearest)) };
	}
}

// ---------------------------------------------------------------------------------------------------------
// Running the tests
// ---------------------------------------------------------------------------------------------------------

interface ITestRun { readonly exit: number | null; readonly timedOut: boolean; readonly passing: number; readonly failing: number; readonly firstFailure?: string; readonly seconds: number }

const runList = path.join(os.tmpdir(), `onyx-mutation-runlist-${process.pid}.txt`);

function runTests(testFiles: readonly string[], timeoutSeconds: number): Promise<ITestRun> {
	fs.writeFileSync(runList, testFiles.map(file => `${file}\n`).join(''));
	const started = Date.now();
	return new Promise(resolve => {
		const child = spawn(path.join(repoRoot, 'scripts', 'test.sh'), ['--runList', runList, '--reporter', 'dot'], { cwd: repoRoot, env: { ...process.env, VSCODE_SKIP_PRELAUNCH: '1' }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
		let output = '';
		child.stdout.on('data', chunk => output += chunk);
		child.stderr.on('data', chunk => output += chunk);
		let timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			try {
				process.kill(-child.pid!, 'SIGKILL');
			} catch {
				// already gone
			}
		}, timeoutSeconds * 1000);
		child.on('close', exit => {
			clearTimeout(timer);
			const plain = output.replace(/\u001b\[[0-9;]*m/g, '');
			const passing = Number(/(?<count>\d+) passing/.exec(plain)?.groups?.count ?? 0);
			const failing = Number(/(?<count>\d+) failing/.exec(plain)?.groups?.count ?? 0);
			const failure = /\n\s*1\) (?<suite>[^\n]+)\n\s+(?<title>[^\n]+?):?\n/.exec(plain)?.groups;
			const firstFailure = failure ? `${failure.suite.trim()} › ${failure.title.trim()}` : undefined;
			resolve({ exit, timedOut, passing, failing, firstFailure, seconds: (Date.now() - started) / 1000 });
		});
	});
}

// ---------------------------------------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------------------------------------

function outPathOf(file: string): string {
	return path.join(repoRoot, 'out', path.relative(path.join(repoRoot, 'src'), file).replace(/\.ts$/, '.js'));
}

interface IEsbuild { transform(source: string, options: object): Promise<{ code: string }> }
/** The esbuild of the build scripts, loaded from where they load it. */
const esbuild = createRequire(path.join(repoRoot, 'build', 'package.json'))('esbuild') as IEsbuild;

/**
 * `pnpm run transpile-client`'s transform of one file (build/next/transpile.ts: `transformOptions` and
 * `adjustEsmUrl`). `checkTranspile` fails the run when this no longer gives what that command wrote to `out/`.
 */
async function transpile(file: string, text: string): Promise<string> {
	const result = await esbuild.transform(text, {
		loader: 'ts', format: 'esm', target: 'es2024', sourcemap: 'inline', sourcesContent: false,
		tsconfigRaw: JSON.stringify({ compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false } }),
		sourcefile: file,
	});
	return result.code.replace(/\.ts(\?esm['"])/g, '.js$1');
}

async function writeOut(file: string, text: string): Promise<void> {
	fs.writeFileSync(outPathOf(file), await transpile(file, text));
}

/** The unmutated file, transpiled here, has to be byte for byte what `out/` holds: otherwise `out/` is stale or the options above have drifted. */
async function checkTranspile(file: string, text: string): Promise<void> {
	const out = outPathOf(file);
	if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== await transpile(file, text)) {
		throw new Error(`${path.relative(repoRoot, out)} is not what this tool transpiles from ${path.relative(repoRoot, file)}: run pnpm run transpile-client, and if it still differs, bring transpile() in line with build/next/transpile.ts`);
	}
}

function summarize(file: string, sourceHash: string, testFiles: readonly string[], baseline: ITestRun, generated: number, results: readonly IMutantResult[]): Omit<IFileRecord, 'revision'> {
	const count = (outcome: Outcome, list = results) => list.filter(result => result.outcome === outcome).length;
	const byOperator: Record<string, { sampled: number; killed: number; survived: number; invalid: number; timeout: number }> = {};
	for (const result of results) {
		const row = byOperator[result.operator] ??= { sampled: 0, killed: 0, survived: 0, invalid: 0, timeout: 0 };
		row.sampled++;
		row[result.outcome]++;
	}
	const strip = ({ seconds: _seconds, file: _file, ...rest }: IMutantResult) => rest as IMutantResult;
	return {
		file, sourceHash, testFiles, baselineTests: baseline.passing, baselineSeconds: Math.round(baseline.seconds * 10) / 10,
		generated, sampled: results.length, invalid: count('invalid'), killed: count('killed'), survived: count('survived'), timeout: count('timeout'),
		byOperator: Object.fromEntries(Object.entries(byOperator).sort(([first], [second]) => first.localeCompare(second))),
		survivors: results.filter(result => result.outcome === 'survived').map(strip),
		timeouts: results.filter(result => result.outcome === 'timeout').map(strip),
	};
}

interface IPlan { readonly file: string; readonly absolute: string; readonly text: string; readonly sourceHash: string; readonly mutants: readonly IMutant[]; readonly testFiles: readonly string[]; readonly stages: readonly (readonly string[])[] }

/** Runs a mutant against the plan's stages; a kill in any stage is a kill. */
async function runMutant(plan: IPlan, mutated: string, timeouts: readonly number[]): Promise<{ outcome: Outcome; detail?: string }> {
	await writeOut(plan.absolute, mutated);
	for (const [stage, testFiles] of plan.stages.entries()) {
		const run = await runTests(testFiles, timeouts[stage] ?? 600);
		if (run.timedOut) {
			return { outcome: 'timeout' };
		}
		if (run.exit !== 0 || run.failing > 0 || run.passing === 0) {
			return { outcome: 'killed', detail: run.firstFailure?.slice(0, 200) ?? `exit ${run.exit}, ${run.passing} passing` };
		}
	}
	return { outcome: 'survived' };
}

/** `--rerun-survivors`: each survivor of the record against the tests as they are now. */
async function rerunSurvivors(plans: readonly IPlan[], recordPath: string, progressPath: string | undefined): Promise<void> {
	const record = JSON.parse(fs.readFileSync(recordPath, 'utf8')) as IRecord;
	const done = new Map<string, { after: Outcome; afterDetail?: string }>();
	if (progressPath && fs.existsSync(progressPath)) {
		for (const line of fs.readFileSync(progressPath, 'utf8').split('\n').filter(Boolean)) {
			const entry = JSON.parse(line) as { key: string; after: Outcome; afterDetail?: string };
			done.set(entry.key, entry);
		}
	}
	const files: IFileRecord[] = [];
	for (const row of record.files) {
		const plan = plans.find(candidate => candidate.file === row.file);
		if (!plan) {
			files.push(row);
			continue;
		}
		if (plan.sourceHash !== row.sourceHash) {
			throw new Error(`${row.file} has changed since the record was made; run the file again instead`);
		}
		const survivors: IMutantResult[] = [];
		try {
			for (const survivor of row.survivors) {
				const key = `${row.file}#${survivor.id}`;
				let entry = done.get(key);
				if (!entry) {
					const mutant = plan.mutants.find(candidate => candidate.id === survivor.id);
					if (!mutant || mutant.original !== survivor.original || mutant.replacement !== survivor.mutated) {
						throw new Error(`${key} is not the mutant the record names`);
					}
					const result = await runMutant(plan, apply(plan.text, mutant), plan.stages.map(() => 900));
					entry = { after: result.outcome, ...(result.detail ? { afterDetail: result.detail } : {}) };
					if (progressPath) {
						fs.appendFileSync(progressPath, `${JSON.stringify({ key, ...entry })}\n`);
					}
				}
				console.log(`${key} ${survivor.outcome} → ${entry.after}`);
				const { after: _after, afterDetail: _afterDetail, ...rest } = survivor;
				survivors.push({ ...rest, ...entry });
			}
		} finally {
			await writeOut(plan.absolute, plan.text);
		}
		files.push({ ...row, survivors });
	}
	fs.writeFileSync(recordPath, `${JSON.stringify({ ...record, files }, undefined, '\t')}\n`);
	console.log(`mutation: wrote ${path.relative(repoRoot, recordPath)} with each survivor's outcome after the added tests`);
}

async function main(): Promise<void> {
	const files = values('--file').length ? values('--file') : [...GUARDS];
	const seed = Number(values('--seed')[0] ?? 1);
	const budgetHours = Number(values('--budget-hours')[0] ?? 3);
	const recordPath = path.resolve(values('--record')[0] ?? path.join(repoRoot, 'docs', 'research', 'data', 'operator-mutation.json'));
	const progressPath = values('--progress')[0];
	const list = process.argv.includes('--list');
	const only = values('--only')[0];

	for (const file of files) {
		if (!fs.existsSync(path.join(repoRoot, file))) {
			throw new Error(`${file} does not exist`);
		}
	}
	if (!fs.existsSync(path.join(repoRoot, 'out', 'vs'))) {
		throw new Error('out/ is missing: run pnpm run transpile-client first');
	}

	console.log('mutation: loading src/tsconfig.json');
	const checker = new Checker();
	const plans: (IPlan & { nearestTestFiles: readonly string[] })[] = files.map(file => {
		const absolute = path.join(repoRoot, file);
		const text = fs.readFileSync(absolute, 'utf8');
		const { source, kindOf } = checker.sourceOf(absolute);
		const { nearest, rest } = checker.testFilesOf(absolute);
		if (!nearest.length) {
			throw new Error(`${file}: no test file imports it; a file with no tests cannot be mutation-tested`);
		}
		// Two stages: the nearest test files, then, for a mutant they do not kill, the rest. A kill in either is a kill.
		const stages = [nearest, rest].filter(stage => stage.length > 0);
		return { file, absolute, text, sourceHash: crypto.createHash('sha256').update(text).digest('hex'), mutants: mutantsOf(source, { kindOf }), testFiles: [...nearest, ...rest], nearestTestFiles: nearest, stages };
	});

	const done = new Map<string, IMutantResult>();
	if (progressPath && fs.existsSync(progressPath)) {
		for (const line of fs.readFileSync(progressPath, 'utf8').split('\n').filter(Boolean)) {
			const result = JSON.parse(line) as IMutantResult & { sourceHash: string };
			const plan = plans.find(candidate => candidate.file === result.file);
			if (plan && plan.sourceHash === result.sourceHash) {
				done.set(`${result.file}#${result.id}`, result);
			}
		}
	}

	if (process.argv.includes('--rerun-survivors')) {
		for (const plan of plans) {
			await checkTranspile(plan.absolute, plan.text);
		}
		await rerunSurvivors(plans, recordPath, progressPath);
		return;
	}

	if (list) {
		for (const plan of plans) {
			const counts = new Map<string, number>();
			plan.mutants.forEach(mutant => counts.set(mutant.operator, (counts.get(mutant.operator) ?? 0) + 1));
			console.log(`\n${plan.file}: ${plan.mutants.length} mutants (${[...counts].map(([operator, count]) => `${operator} ${count}`).join(', ')})\n  nearest tests: ${plan.nearestTestFiles.map(file => path.basename(file)).join(', ')}\n  all tests: ${plan.testFiles.length}`);
			if (process.argv.includes('--verbose')) {
				for (const mutant of plan.mutants) {
					console.log(`  ${mutant.id}  ${JSON.stringify(mutant.original).slice(0, 70)} → ${JSON.stringify(mutant.replacement).slice(0, 70)}`);
				}
			}
		}
		return;
	}

	for (const plan of plans) {
		await checkTranspile(plan.absolute, plan.text);
	}

	// Baselines first: a file whose tests fail unmutated stops the run before any mutant.
	const baselines = new Map<string, ITestRun>();
	const stageSeconds = new Map<string, number[]>();
	for (const plan of plans) {
		await writeOut(plan.absolute, plan.text);
		const stageRuns: ITestRun[] = [];
		for (const stage of plan.stages) {
			stageRuns.push(await runTests(stage, 1800));
		}
		const baseline: ITestRun = { exit: stageRuns.find(run => run.exit !== 0)?.exit ?? 0, timedOut: stageRuns.some(run => run.timedOut), passing: stageRuns.reduce((sum, run) => sum + run.passing, 0), failing: stageRuns.reduce((sum, run) => sum + run.failing, 0), firstFailure: stageRuns.find(run => run.firstFailure)?.firstFailure, seconds: stageRuns.reduce((sum, run) => sum + run.seconds, 0) };
		stageSeconds.set(plan.file, stageRuns.map(run => run.seconds));
		if (baseline.exit !== 0 || baseline.passing === 0) {
			throw new Error(`${plan.file}: its tests do not pass unmutated (exit ${baseline.exit}, ${baseline.passing} passing, ${baseline.failing} failing${baseline.firstFailure ? `, first: ${baseline.firstFailure}` : ''})`);
		}
		baselines.set(plan.file, baseline);
		console.log(`baseline ${plan.file}: ${plan.mutants.length} mutants, ${plan.testFiles.length} test files, ${baseline.passing} tests, ${baseline.seconds.toFixed(1)} s`);
	}

	// The sample: in proportion to each file's share of the full set's estimated time, when that is over the budget.
	// A mutant the direct test files kill costs one stage; about a third go on to the second (the share seen on the first files run).
	const estimate = plans.reduce((sum, plan) => {
		const [first, second = 0] = stageSeconds.get(plan.file)!;
		return sum + plan.mutants.length * (first + 2 + second / 3);
	}, 0);
	const fraction = values('--fraction').length ? Number(values('--fraction')[0]) : Math.min(1, budgetHours * 3600 / estimate);
	const minimum = Number(values('--min-per-file')[0] ?? 25);
	const chosen = new Map(plans.map(plan => [plan.file, fraction >= 1 ? plan.mutants : sample(plan.mutants, Math.min(plan.mutants.length, Math.max(minimum, Math.round(plan.mutants.length * fraction))), seed)]));
	console.log(`mutation: ${plans.reduce((sum, plan) => sum + plan.mutants.length, 0)} mutants, estimated ${(estimate / 3600).toFixed(1)} CPU hours; ${fraction >= 1 ? 'running all of them' : `sampling ${(fraction * 100).toFixed(1)}% of each file with seed ${seed}`}`);


	const records: Omit<IFileRecord, 'revision'>[] = [];
	for (const plan of plans) {
		const baseline = baselines.get(plan.file)!;
		const timeouts = stageSeconds.get(plan.file)!.map(seconds => Math.ceil(seconds * 3 + 30));
		if (checker.errors(plan.absolute).length) {
			throw new Error(`${plan.file}: does not type-check unmutated: ${checker.errors(plan.absolute)[0]}`);
		}
		const results: IMutantResult[] = [];
		const mutants: readonly IMutant[] = only ? plan.mutants.filter(mutant => `${plan.file}#${mutant.id}` === only) : chosen.get(plan.file)!;
		try {
			for (const [index, mutant] of mutants.entries()) {
				const key = `${plan.file}#${mutant.id}`;
				const started = Date.now();
				const mutated = apply(plan.text, mutant);
				checker.set(plan.absolute, mutated);
				const errors = checker.errors(plan.absolute);
				checker.set(plan.absolute, undefined);
				// A resumed result is kept only where the type check agrees with it: the check is cheap and is always redone.
				const previous = done.get(key);
				if (previous && (previous.outcome === 'invalid') === (errors.length > 0)) {
					results.push(previous);
					continue;
				}
				let result: IMutantResult;
				const base = { file: plan.file, id: mutant.id, operator: mutant.operator, line: mutant.line, column: mutant.column, original: mutant.original, mutated: mutant.replacement };
				if (errors.length) {
					result = { ...base, outcome: 'invalid', seconds: (Date.now() - started) / 1000, detail: errors[0].slice(0, 200) };
				} else {
					const { outcome, detail } = await runMutant(plan, mutated, timeouts);
					result = { ...base, outcome, seconds: (Date.now() - started) / 1000, ...(detail ? { detail } : {}) };
				}
				results.push(result);
				if (progressPath) {
					fs.appendFileSync(progressPath, `${JSON.stringify({ ...result, sourceHash: plan.sourceHash })}\n`);
				}
				console.log(`${plan.file} ${index + 1}/${mutants.length} ${mutant.id} ${result.outcome}${result.outcome === 'survived' ? `  ${JSON.stringify(mutant.original).slice(0, 50)} → ${JSON.stringify(mutant.replacement).slice(0, 50)}` : ''}`);
			}
		} finally {
			checker.set(plan.absolute, undefined);
			await writeOut(plan.absolute, plan.text);
		}
		if (only) {
			console.log(JSON.stringify(results, undefined, 2));
			return;
		}
		records.push(summarize(plan.file, plan.sourceHash, plan.testFiles, baseline, plan.mutants.length, results));
	}

	const previous: IRecord | undefined = fs.existsSync(recordPath) ? JSON.parse(fs.readFileSync(recordPath, 'utf8')) : undefined;
	const kept = (previous?.files ?? []).filter(row => !records.some(record => record.file === row.file));
	const order = (file: string) => GUARDS.indexOf(file) === -1 ? GUARDS.length : GUARDS.indexOf(file);
	const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim();
	const record: IRecord = {
		what: 'Operator-based mutation of the guard modules: per file, the mutants the operators of test/onyx/mutation/operators.mts make, how many were run, and each outcome; every survivor and timeout with its line, operator, original and mutated text. Separate from H-1, whose mutants are hand-written (docs/research/data/mutants.json).',
		command: 'node test/onyx/mutation/run.mts',
		revision,
		seed,
		budgetHours,
		fraction: Math.min(1, fraction),
		minimumPerFile: minimum,
		operators: OPERATORS,
		notes: previous?.notes ?? [],
		files: [...kept.map(row => ({ ...row, revision: row.revision ?? previous?.revision ?? revision })), ...records.map(row => ({ ...row, revision }))].sort((first, second) => order(first.file) - order(second.file)),
	};
	fs.writeFileSync(recordPath, `${JSON.stringify(record, undefined, '\t')}\n`);
	console.log(`mutation: wrote ${path.relative(repoRoot, recordPath)}`);
}

if (isMain) {
	main().catch(error => {
		console.error(`mutation: ${error instanceof Error ? error.message : String(error)}`);
		process.exit(1);
	}).finally(() => fs.rmSync(runList, { force: true }));
}
