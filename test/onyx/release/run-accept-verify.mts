/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * One edit proposed by a real local model, accepted in the packaged app, and verified, recorded as it happened.
 *
 *   node test/onyx/release/run-accept-verify.mts --app <path/to/Onyx.app> --runtime http://127.0.0.1:11500 --out <dir>
 *
 * The protocol is fixed here, before any run, and the record repeats it:
 *   - At most ATTEMPTS attempts. Each one is a fresh profile and a fresh copy of the demo repository. The first
 *     attempt that succeeds ends the run; every attempt, failed or not, is written to the record in order.
 *   - The repository is `invoice-demo`: `invoiceTotal` sums price times quantity, and its test file has two tests,
 *     one that passes and one that fails until items whose quantity is not a positive number are skipped. The tests
 *     are run before the attempt, and must fail, so a pass afterwards is the edit's doing.
 *   - The runtime must list only `qwen2.5-coder:7b` (the script refuses to start otherwise). The user settings
 *     name it, with `onyx.verification.task: test`, so Onyx runs the workspace's default test task (`node --test`) after an accepted file is saved.
 *   - The request: Cmd+I on the whole of `invoiceTotal`, with the instruction INSTRUCTION. The proposal must show
 *     as hunks within 120 s. Each hunk is accepted with Cmd+Enter, the file is saved with Cmd+S, and the project
 *     check's approval dialog is answered with Run Once, as a person would.
 *   - Success: a proposal was shown; at least one hunk was accepted; the run's timeline says "Checks passed"; and
 *     `node --test`, run by this script on the saved file afterwards, exits 0. Anything else is a failure, recorded
 *     with what the editor said.
 *
 * It writes `accept-verify.json` (what ran, the build, the runtime, the model digest, timestamps and each
 * attempt's outcome, with `node --test`'s TAP summary before and after), each attempt's journal in
 * `attempt-<n>-journal/`, the screenshots of the last attempt, and `onyx-accept-verify.gif`, one frame a second of
 * that attempt played at two frames a second. The mock runtime is never used here.
 */

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ATTEMPTS = 3;
const MODEL = 'qwen2.5-coder:7b';
const INSTRUCTION = 'Skip items whose quantity is not a positive number';
const PROPOSAL_TIMEOUT_MS = 120_000;
const CHECK_TIMEOUT_MS = 120_000;

function argValue(flag: string): string | undefined {
	const index = process.argv.indexOf(flag);
	return index === -1 ? undefined : process.argv[index + 1];
}

const appArg = argValue('--app') ?? process.env.ONYX_PACKAGED_APP;
const runtime = argValue('--runtime')?.replace(/\/$/, '');
const outDir = argValue('--out');
if (!appArg || !fs.existsSync(appArg) || !runtime || !outDir) {
	console.error('usage: node test/onyx/release/run-accept-verify.mts --app <path/to/Onyx.app> --runtime http://127.0.0.1:11500 --out <dir>');
	process.exit(2);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const app = fs.realpathSync(path.resolve(appArg));
const out = path.resolve(outDir);
const cdpPort = Number(process.env.ONYX_CDP_PORT ?? 9341);
const playwrightCli = createRequire(import.meta.url).resolve('@playwright/cli/playwright-cli.js');

interface IAttempt {
	attempt: number;
	startedAt: string;
	endedAt?: string;
	testsBefore: { exitCode: number | null; summary: string };
	proposal: { shown: boolean; seconds?: number; hunks?: number; status?: string };
	accepted: number;
	saved: boolean;
	checkApproved: boolean;
	timeline: string[];
	modelInJournal: string[];
	diff?: string;
	testsAfter?: { exitCode: number | null; summary: string };
	outcome: 'verified' | 'failed';
	reason: string;
	screenshots: string[];
	journal?: string;
}

function sleep(ms: number) {
	return new Promise(resolve => setTimeout(resolve, ms));
}

function portFree(port: number): Promise<boolean> {
	return new Promise(resolve => {
		const server = net.createServer();
		server.once('error', () => resolve(false));
		server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
	});
}

function nodeTest(workspace: string): { exitCode: number | null; summary: string } {
	// The TAP reporter, so the summary lines below are there to keep; Node's default reporter writes none of them.
	const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], { cwd: workspace, encoding: 'utf8' });
	const summary = `${result.stdout}\n${result.stderr}`.split('\n').filter(line => /^# (tests|pass|fail)\b|^not ok|^ok /.test(line.trim())).map(line => line.trim()).join('; ');
	return { exitCode: result.status, summary };
}

function seed(runDir: string): string {
	const workspace = path.join(runDir, 'invoice-demo');
	const git = (...args: string[]) => execFileSync('git', ['-C', workspace, '-c', 'user.name=Demo', '-c', 'user.email=demo@example.invalid', ...args], { stdio: 'ignore' });
	fs.mkdirSync(path.join(workspace, 'src'), { recursive: true });
	fs.writeFileSync(path.join(workspace, 'package.json'), JSON.stringify({ name: 'invoice-demo', private: true, type: 'module', scripts: { test: 'node --test' } }, undefined, '\t'));
	fs.writeFileSync(path.join(workspace, 'src', 'invoice.js'), [
		'/** Sums the line items of an invoice. */',
		'export function invoiceTotal(items) {',
		'\tlet total = 0;',
		'\tfor (const item of items) {',
		'\t\ttotal += item.price * item.quantity;',
		'\t}',
		'\treturn total;',
		'}',
		'',
		'/** Formats an amount in cents as dollars. */',
		'export function formatCents(cents) {',
		'\treturn `$${(cents / 100).toFixed(2)}`;',
		'}',
		'',
	].join('\n'));
	fs.writeFileSync(path.join(workspace, 'src', 'invoice.test.js'), [
		'import { test } from \'node:test\';',
		'import assert from \'node:assert\';',
		'import { invoiceTotal } from \'./invoice.js\';',
		'',
		'test(\'sums line items\', () => {',
		'\tassert.strictEqual(invoiceTotal([{ price: 250, quantity: 2 }]), 500);',
		'});',
		'',
		'test(\'skips items whose quantity is not a positive number\', () => {',
		'\tassert.strictEqual(invoiceTotal([{ price: 250, quantity: 2 }, { price: 100, quantity: 0 }, { price: 100, quantity: -3 }]), 500);',
		'});',
		'',
	].join('\n'));
	fs.mkdirSync(path.join(workspace, '.vscode'), { recursive: true });
	fs.writeFileSync(path.join(workspace, '.vscode', 'tasks.json'), JSON.stringify({ version: '2.0.0', tasks: [{ label: 'test', type: 'shell', command: 'node --test', group: { kind: 'test', isDefault: true }, problemMatcher: [] }] }, undefined, '\t'));
	git('init', '-q');
	git('add', '-A');
	git('commit', '-q', '-m', 'Add invoice totals');
	const profile = path.join(runDir, 'user-data', 'User');
	fs.mkdirSync(profile, { recursive: true });
	fs.writeFileSync(path.join(profile, 'settings.json'), JSON.stringify({
		'onyx.endpoints': [{ baseUrl: `${runtime}/v1`, models: [MODEL] }],
		'onyx.verification.task': 'test',
		'window.dialogStyle': 'custom',
		'window.autoDetectColorScheme': false,
		'workbench.colorTheme': 'Onyx Dark',
	}, undefined, '\t'));
	return workspace;
}

function journal(runDir: string): { kind: string; data?: { label?: string; model?: string } }[] {
	const storageRoot = path.join(runDir, 'user-data', 'User', 'workspaceStorage');
	if (!fs.existsSync(storageRoot)) {
		return [];
	}
	const events: { kind: string; data?: { label?: string; model?: string } }[] = [];
	for (const hash of fs.readdirSync(storageRoot)) {
		const dir = path.join(storageRoot, hash, 'onyx', 'journal', 'runs');
		if (!fs.existsSync(dir)) {
			continue;
		}
		for (const name of fs.readdirSync(dir).filter(file => file.endsWith('.jsonl')).sort()) {
			for (const line of fs.readFileSync(path.join(dir, name), 'utf8').split('\n').filter(Boolean)) {
				try {
					events.push(JSON.parse(line));
				} catch {
					// a line still being written
				}
			}
		}
	}
	return events;
}

const timelineOf = (runDir: string) => journal(runDir).filter(event => event.kind === 'note' && typeof event.data?.label === 'string').map(event => String(event.data!.label));

async function attempt(number: number, product: { commit?: string }): Promise<IAttempt> {
	const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-accept-verify-'));
	const workspace = seed(runDir);
	const session = `av-${process.pid}-${number}`;
	const pw = (...args: string[]) => execFileSync(process.execPath, [playwrightCli, `-s=${session}`, ...args], { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
	const value = (output: string): string => {
		const raw = /### Result\n(?<value>[\s\S]*?)\n### Ran Playwright code/.exec(output)?.groups?.value ?? output;
		try {
			const parsed: unknown = JSON.parse(raw);
			return typeof parsed === 'string' ? parsed : raw;
		} catch {
			return raw;
		}
	};
	const record: IAttempt = { attempt: number, startedAt: new Date().toISOString(), testsBefore: nodeTest(workspace), proposal: { shown: false }, accepted: 0, saved: false, checkApproved: false, timeline: [], modelInJournal: [], outcome: 'failed', reason: '', screenshots: [] };
	const shoot = (file: string) => {
		pw('screenshot', `--filename=${path.join(out, file)}`);
		record.screenshots.push(file);
	};
	console.log(`attempt ${number} · ${product.commit?.slice(0, 11)} · tests before: exit ${record.testsBefore.exitCode} (${record.testsBefore.summary})`);
	if (record.testsBefore.exitCode === 0) {
		record.reason = 'the task test passed before any edit, so a pass afterwards would show nothing';
		record.endedAt = new Date().toISOString();
		return record;
	}
	const frames = path.join(runDir, 'frames');
	fs.mkdirSync(frames);
	const executable = path.join(app, 'Contents', 'MacOS', fs.readdirSync(path.join(app, 'Contents', 'MacOS'))[0]);
	const child = spawn(executable, [`--user-data-dir=${path.join(runDir, 'user-data')}`, `--extensions-dir=${path.join(runDir, 'extensions')}`, `--remote-debugging-port=${cdpPort}`, '--use-mock-keychain', '--disable-workspace-trust', '--skip-release-notes', workspace, path.join(workspace, 'src', 'invoice.js')], { cwd: runDir, stdio: 'ignore', detached: true });
	let frameTimer: NodeJS.Timeout | undefined;
	try {
		for (let wait = 0; wait < 120; wait++) {
			try {
				await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json();
				break;
			} catch {
				await sleep(1000);
			}
		}
		pw('attach', `--cdp=http://127.0.0.1:${cdpPort}`);
		pw('resize', '1440', '900');
		await sleep(10_000);
		for (let step = 0; step < 6 && value(pw('run-code', 'async (page) => String(await page.locator(".onboarding-a-overlay.visible").count())')) !== '0'; step++) {
			pw('run-code', 'async (page) => { await page.locator("button.onboarding-a-btn-primary").click().catch(() => undefined); }');
			await sleep(1500);
		}
		await sleep(3000);
		let frame = 0;
		frameTimer = setInterval(() => {
			try {
				pw('screenshot', `--filename=${path.join(frames, `${String(frame++).padStart(4, '0')}.png`)}`);
			} catch {
				// a frame missed is a frame missed
			}
		}, 1000);

		// The request: Cmd+I on the whole of invoiceTotal (lines 1 to 8).
		pw('run-code', 'async (page) => { await page.locator(".editor-instance .view-lines").first().click(); }');
		pw('press', 'Meta+ArrowUp');
		for (let line = 0; line < 8; line++) {
			pw('press', 'Shift+ArrowDown');
		}
		pw('press', 'Meta+i');
		await sleep(1500);
		pw('run-code', `async (page) => { const input = await page.$(".onyx-inline-edit-input"); if (input) { await input.fill(${JSON.stringify(INSTRUCTION)}); } }`);
		pw('press', 'Enter');
		const began = Date.now();
		const hunkCount = () => Number(value(pw('run-code', 'async (page) => String(await page.locator(".onyx-inline-hunk, .onyx-inline-hunk-deletion").count())')));
		const status = () => value(pw('run-code', 'async (page) => page.evaluate(() => (document.querySelector(".onyx-inline-edit-status")?.textContent || "").trim())'));
		while (Date.now() - began < PROPOSAL_TIMEOUT_MS && hunkCount() === 0) {
			await sleep(2000);
		}
		record.proposal.status = status();
		if (hunkCount() === 0) {
			record.proposal.seconds = Math.round((Date.now() - began) / 1000);
			shoot(`attempt-${number}-no-proposal.png`);
			record.reason = `no proposal shown as hunks within ${PROPOSAL_TIMEOUT_MS / 1000} s; the widget said: ${record.proposal.status || '(nothing)'}`;
			return record;
		}
		record.proposal = { shown: true, seconds: Math.round((Date.now() - began) / 1000), hunks: hunkCount(), status: record.proposal.status };
		await sleep(2000);
		shoot(`attempt-${number}-proposal.png`);

		// Accept each hunk with the keyboard, as the widget's own hint says, then save.
		for (let press = 0; press < 10 && hunkCount() > 0; press++) {
			pw('run-code', 'async (page) => { const ed = await page.$(".editor-instance .native-edit-context, .editor-instance textarea.inputarea"); if (ed) { await ed.focus(); } }');
			pw('press', 'Meta+Enter');
			record.accepted++;
			await sleep(2500);
		}
		const onDiskBeforeSave = fs.readFileSync(path.join(workspace, 'src', 'invoice.js'), 'utf8');
		pw('press', 'Meta+s');
		await sleep(2000);
		record.saved = fs.readFileSync(path.join(workspace, 'src', 'invoice.js'), 'utf8') !== onDiskBeforeSave;

		// The project check asks before it runs; answer Run Once.
		const checkBegan = Date.now();
		while (Date.now() - checkBegan < CHECK_TIMEOUT_MS) {
			const clicked = value(pw('run-code', 'async (page) => { const button = page.locator(".monaco-dialog-box .monaco-button", { hasText: "Run Once" }); if (await button.count()) { await button.first().click(); return "clicked"; } return "none"; }'));
			if (clicked === 'clicked') {
				record.checkApproved = true;
			}
			if (timelineOf(runDir).some(label => /^Checks (passed|failed|could not run|not run|skipped)/.test(label) && !label.includes('unsaved changes'))) {
				break;
			}
			await sleep(1500);
		}
		await sleep(2000);
		record.timeline = timelineOf(runDir);
		record.modelInJournal = [...new Set(journal(runDir).map(event => event.data?.model).filter((model): model is string => typeof model === 'string'))];
		record.diff = spawnSync('git', ['-C', workspace, 'diff', '--', 'src/invoice.js'], { encoding: 'utf8' }).stdout;
		record.testsAfter = nodeTest(workspace);

		// The frame to keep: the accepted file, with the run's timeline in the control plane.
		pw('press', 'F1');
		await sleep(800);
		pw('run-code', 'async (page) => { await page.fill(\'.quick-input-box input\', \'>Open Onyx Control Plane\'); }');
		await sleep(1200);
		pw('press', 'Enter');
		await sleep(5000);
		shoot(`attempt-${number}-verified-state.png`);

		const passedNote = record.timeline.find(label => label.startsWith('Checks passed'));
		if (record.accepted > 0 && record.saved && passedNote && record.testsAfter.exitCode === 0) {
			record.outcome = 'verified';
			record.reason = `${record.accepted} hunk(s) accepted and saved; the timeline said "${passedNote}"; node --test exited 0 afterwards`;
		} else {
			record.reason = `accepted ${record.accepted}, saved ${record.saved}, timeline check: ${record.timeline.filter(label => label.startsWith('Checks')).join(' | ') || 'none'}, node --test afterwards exited ${record.testsAfter.exitCode}`;
		}
		return record;
	} finally {
		if (frameTimer) {
			clearInterval(frameTimer);
		}
		const count = fs.readdirSync(frames).length;
		if (count > 3) {
			spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '2', '-i', path.join(frames, '%04d.png'), '-vf', 'scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse', path.join(out, `attempt-${number}.gif`)]);
		}
		try {
			pw('close');
		} catch {
			// nothing to close
		}
		for (const signal of ['SIGTERM', 'SIGKILL'] as const) {
			try {
				process.kill(-child.pid!, signal);
			} catch {
				// already gone
			}
			await sleep(2500);
		}
		record.endedAt ??= new Date().toISOString();
		// Keep the attempt's journal, the run's own account of what happened, before its profile is deleted.
		const kept = path.join(out, `attempt-${number}-journal`);
		const storageRoot = path.join(runDir, 'user-data', 'User', 'workspaceStorage');
		for (const hash of fs.existsSync(storageRoot) ? fs.readdirSync(storageRoot) : []) {
			const dir = path.join(storageRoot, hash, 'onyx', 'journal', 'runs');
			for (const name of fs.existsSync(dir) ? fs.readdirSync(dir).filter(file => file.endsWith('.jsonl')) : []) {
				fs.mkdirSync(kept, { recursive: true });
				fs.copyFileSync(path.join(dir, name), path.join(kept, name));
			}
		}
		if (fs.existsSync(kept)) {
			record.journal = path.basename(kept);
		}
		fs.rmSync(runDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
	}
}

async function main(): Promise<number> {
	const version = await fetch(`${runtime}/api/version`).then(response => response.json() as Promise<{ version: string }>, () => undefined);
	if (!version) {
		throw new Error(`no runtime answers at ${runtime}; this script starts none and never uses the mock`);
	}
	const tags = await fetch(`${runtime}/api/tags`).then(response => response.json() as Promise<{ models: { name: string; digest: string }[] }>);
	const model = tags.models.find(entry => entry.name === MODEL);
	if (!model) {
		throw new Error(`${MODEL} is not on the runtime; this script downloads nothing`);
	}
	// Only the pinned model may be on the runtime, so nothing in the app can pick another one.
	const exposed = tags.models.map(entry => entry.name);
	if (exposed.length !== 1) {
		throw new Error(`the runtime exposes ${exposed.join(', ')}; start it with a models folder that holds only ${MODEL}`);
	}
	if (!await portFree(cdpPort)) {
		throw new Error(`port ${cdpPort} is in use; set ONYX_CDP_PORT to a free one`);
	}
	fs.mkdirSync(out, { recursive: true });
	const product = JSON.parse(fs.readFileSync(path.join(app, 'Contents', 'Resources', 'app', 'product.json'), 'utf8')) as { nameShort?: string; commit?: string };
	const ranAt = new Date().toISOString();
	const attempts: IAttempt[] = [];
	for (let number = 1; number <= ATTEMPTS; number++) {
		const result = await attempt(number, product);
		attempts.push(result);
		console.log(`attempt ${number}: ${result.outcome}: ${result.reason}`);
		if (result.outcome === 'verified') {
			break;
		}
	}
	const last = attempts[attempts.length - 1];
	if (fs.existsSync(path.join(out, `attempt-${last.attempt}.gif`))) {
		fs.copyFileSync(path.join(out, `attempt-${last.attempt}.gif`), path.join(out, 'onyx-accept-verify.gif'));
	}
	fs.writeFileSync(path.join(out, 'accept-verify.json'), JSON.stringify({
		ranAt,
		endedAt: new Date().toISOString(),
		script: 'test/onyx/release/run-accept-verify.mts',
		protocol: { attempts: ATTEMPTS, stopAtFirstSuccess: true, instruction: INSTRUCTION, proposalTimeoutSeconds: PROPOSAL_TIMEOUT_MS / 1000, success: 'a proposal shown as hunks, at least one hunk accepted with Cmd+Enter and saved, "Checks passed" on the run\'s timeline from onyx.verification.task = test, and node --test exiting 0 afterwards' },
		product: { nameShort: product.nameShort, commit: product.commit },
		runtime: `Ollama ${version.version} at ${runtime}`,
		model: { name: model.name, digest: model.digest },
		runtimeModels: exposed,
		machine: { platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model, memoryGB: Math.round(os.totalmem() / 2 ** 30), release: os.release() },
		outcome: last.outcome,
		attemptsRun: attempts.length,
		attempts,
	}, undefined, '\t'));
	console.log(`${last.outcome} after ${attempts.length} attempt(s)`);
	return 0;
}

main().then(code => process.exit(code), error => {
	console.error(`accept-verify: ${error instanceof Error ? error.message : error}`);
	process.exit(1);
});
