/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Task success by tests (PREREGISTRATION.md, Amendment 6, A6.1). For a task that names test commands,
 * a unit's proposed file is put in a worktree at the task's parent commit and the commands are run by
 * the executable oracle, inside the sandbox that denies the network and every write outside the
 * worktree; the commands on the parent as it is are run once a task. Whether the unit is solved is
 * `labTestOutcome` in `common/onyxLab.ts`.
 *
 * The lab's consent to run model-written code is programmatic: the campaign manifest's
 * `campaign.oracle` names the most runs of each command (`maxRunsPerCommand`), and every run is
 * gated by `oracleGate` against the sandbox probe of this process and that consent. A refused or
 * unfinished run is `not-run`. Nothing is ever run outside the sandbox in its place.
 *
 * The command runner is injected, so that tests can use a fake (`checks/lab-test-scorer.test.mts`).
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** A task's tests, as tasks.json names them. */
export interface ILabTestCommands {
	/** Runs the tests of the change: has to fail on the parent and pass with the proposal. */
	readonly failToPass: string;
	/** Runs tests of behaviour the change has to keep: has to pass on both sides. */
	readonly passToPass?: string;
	/** Per run; 60 seconds when absent (A6.1). */
	readonly timeoutMs?: number;
	/**
	 * A folder of test files that are not in any commit of the task's repository, copied over the worktree before
	 * each run of `failToPass` and only then: the scoring tests a model never sees. `passToPass` runs on the
	 * worktree's own tests. Absolute by the time it reaches the scorer; tasks.json gives it relative to itself.
	 */
	readonly hidden?: string;
}

export interface ILabTestTask {
	readonly id: string;
	readonly commit: string;
	readonly file: string;
	readonly test?: ILabTestCommands;
}

export interface ILabCommandRun {
	readonly exitCode: number | undefined;
	readonly durationMs: number;
	/** The test runner's own summary, parsed from the run's output; null when it printed none. */
	readonly report?: { readonly tests: number; readonly passed: number; readonly failed: number } | null;
	/** Why nothing ran or the run did not count: a refusal by the gate, a time-out. */
	readonly note?: string;
}

/** Runs one command in a worktree inside the sandbox. */
export type LabCommandRunner = (worktree: string, command: string, timeoutMs: number) => Promise<ILabCommandRun>;

/** Whether one more run of this command for this task is allowed, and why not when it is not. */
export type LabCommandGate = (command: string, task?: string) => { readonly allowed: true } | { readonly allowed: false; readonly reason: string };

interface ILabTestOutcome { readonly verdict: string; readonly keepsPassing: boolean | null; readonly solved: boolean; readonly notRun: boolean; readonly confirmedByTheRunner: boolean | null }
type LabTestOutcomeRule = (runs: { failToPass: { before: ILabCommandRun; after?: ILabCommandRun; reference?: ILabCommandRun }; passToPass?: { before: ILabCommandRun; after?: ILabCommandRun } }, proposed: boolean) => ILabTestOutcome;

/** What is recorded for a unit, beside its line score: the outcome and every run with its exit code and time. */
export interface ILabTestScore extends ILabTestOutcome {
	readonly runs: { readonly failToPass: { readonly before: ILabCommandRun; readonly after?: ILabCommandRun; readonly reference?: ILabCommandRun }; readonly passToPass?: { readonly before: ILabCommandRun; readonly after?: ILabCommandRun } };
}

export const DEFAULT_TEST_TIMEOUT_MS = 60_000;

function git(cwd: string, args: readonly string[]): string {
	return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env: { ...process.env, GIT_LFS_SKIP_SMUDGE: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
}

export class LabTestScorer {
	private readonly _worktrees = new Map<string, string>();
	private readonly _before = new Map<string, { failToPass: ILabCommandRun; passToPass?: ILabCommandRun }>();
	private readonly _reference = new Map<string, ILabCommandRun>();

	private readonly _repo: string;
	private readonly _scratch: string;
	private readonly _outcome: LabTestOutcomeRule;
	private readonly _run: LabCommandRunner;
	private readonly _gate: LabCommandGate;

	constructor(repo: string, scratch: string, outcome: LabTestOutcomeRule, run: LabCommandRunner, gate: LabCommandGate) {
		this._repo = repo;
		this._scratch = scratch;
		this._outcome = outcome;
		this._run = run;
		this._gate = gate;
	}

	/**
	 * The test outcome of a unit whose proposed file is `proposed`, or undefined when the task has no tests. With
	 * `reference`, the author's file, the change's tests are also run once a task with it in place, so that a
	 * proposal's pass is compared with the number of tests the author's file runs and passes.
	 */
	async score(task: ILabTestTask, proposed: string | undefined, reference?: string): Promise<ILabTestScore | undefined> {
		if (!task.test) {
			return undefined;
		}
		const test = task.test;
		const timeout = test.timeoutMs ?? DEFAULT_TEST_TIMEOUT_MS;
		const worktree = this._worktree(task);
		let before = this._before.get(task.id);
		if (!before) {
			this._prepare(worktree, task);
			const failToPass = await this._runGated(worktree, task.id, test.failToPass, timeout);
			this._reset(worktree);
			before = { failToPass, ...(test.passToPass ? { passToPass: await this._runGated(worktree, task.id, test.passToPass, timeout) } : {}) };
			this._before.set(task.id, before);
		}
		if (proposed === undefined) {
			const runs = { failToPass: { before: before.failToPass }, ...(before.passToPass ? { passToPass: { before: before.passToPass } } : {}) };
			return { ...this._outcome(runs, false), runs };
		}
		let referenceRun = this._reference.get(task.id);
		if (reference !== undefined && !referenceRun) {
			this._prepare(worktree, task, reference);
			referenceRun = await this._runGated(worktree, task.id, test.failToPass, timeout);
			this._reference.set(task.id, referenceRun);
		}
		this._prepare(worktree, task, proposed);
		const afterFailToPass = await this._runGated(worktree, task.id, test.failToPass, timeout);
		let afterPassToPass: ILabCommandRun | undefined;
		if (test.passToPass) {
			if (test.hidden) {
				// The kept tests run on the worktree's own test files, without the hidden ones over them.
				this._reset(worktree);
				fs.writeFileSync(path.join(worktree, task.file), proposed);
			}
			afterPassToPass = await this._runGated(worktree, task.id, test.passToPass, timeout);
		}
		this._reset(worktree);
		const runs = {
			failToPass: { before: before.failToPass, after: afterFailToPass, ...(referenceRun ? { reference: referenceRun } : {}) },
			...(before.passToPass ? { passToPass: { before: before.passToPass, after: afterPassToPass } } : {}),
		};
		return { ...this._outcome(runs, true), runs };
	}

	/** Removes every worktree this scorer made. */
	dispose(): void {
		for (const worktree of this._worktrees.values()) {
			try {
				git(this._repo, ['worktree', 'remove', '--force', worktree]);
			} catch {
				fs.rmSync(worktree, { recursive: true, force: true });
			}
		}
		this._worktrees.clear();
		try {
			git(this._repo, ['worktree', 'prune']);
		} catch {
			// nothing to prune
		}
	}

	private async _runGated(worktree: string, task: string, command: string, timeoutMs: number): Promise<ILabCommandRun> {
		const gate = this._gate(command, task);
		if (!gate.allowed) {
			return { exitCode: undefined, durationMs: 0, note: `not run: ${gate.reason}` };
		}
		return this._run(worktree, command, timeoutMs);
	}

	private _worktree(task: ILabTestTask): string {
		let worktree = this._worktrees.get(task.id);
		if (!worktree) {
			worktree = path.join(this._scratch, `task-${task.id}`);
			git(this._repo, ['worktree', 'add', '--quiet', '--detach', worktree, `${task.commit}~1`]);
			this._worktrees.set(task.id, worktree);
		}
		return worktree;
	}

	/** The worktree for a run of `failToPass`: the parent commit, the file under test when given, and the hidden tests over it. */
	private _prepare(worktree: string, task: ILabTestTask, file?: string): void {
		this._reset(worktree);
		if (file !== undefined) {
			fs.writeFileSync(path.join(worktree, task.file), file);
		}
		const hidden = task.test?.hidden;
		if (hidden) {
			fs.cpSync(hidden, worktree, { recursive: true, force: true });
		}
	}

	/** Back to the parent commit exactly: tracked files restored, everything a run left removed. */
	private _reset(worktree: string): void {
		git(worktree, ['checkout', '--quiet', '--force', 'HEAD', '--', '.']);
		git(worktree, ['clean', '-fdxq']);
	}
}

/**
 * The programmatic consent of a campaign: each command at most `maxRunsPerCommand` times for each task, counted here.
 * The count is a task's, not the command string's: tasks that share a test command (the same test module kept by
 * several tasks) do not use up each other's runs.
 */
export function consentGate(gate: (command: string, runsSoFar: number) => { allowed: boolean; reason?: string }): LabCommandGate {
	const counts = new Map<string, number>();
	return (command, task) => {
		const key = `${task ?? ''}\u0000${command}`;
		const decision = gate(command, counts.get(key) ?? 0);
		if (!decision.allowed) {
			return { allowed: false, reason: decision.reason ?? 'refused' };
		}
		counts.set(key, (counts.get(key) ?? 0) + 1);
		return { allowed: true };
	};
}
