/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * One chat session in the packaged application with a real runtime, as in the trial of
 * `docs/progress/chat-trial-2026-11-26.md`: a fresh profile whose only endpoint is the runtime given, a workspace
 * with `src/math.ts` (two functions) open, and the messages sent through the chat input in order, as a person would.
 *
 *   node test/onyx/lab/chat-trial.mts --app <path/to/Rockling.app> --runtime http://127.0.0.1:11501 --out <dir> \
 *        [--messages "hey|thank you"]
 *
 * For each message it records the reply the model gave, from the run's journal (`traceTurn` response text; the
 * page can show a progress label first), the milliseconds from Enter to the first text shown, and it copies
 * every run journal into `<out>/journals/` so that `replay-snapshot.mts` can send a turn's exact request again.
 * It writes `<out>/session.json`. It starts no runtime and never uses the mock.
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function argValue(flag: string): string | undefined {
	const index = process.argv.indexOf(flag);
	return index === -1 ? undefined : process.argv[index + 1];
}

const appArg = argValue('--app');
const runtime = argValue('--runtime')?.replace(/\/$/, '');
const outDir = argValue('--out');
const messages = (argValue('--messages') ?? 'hey|thank you').split('|');
if (!appArg || !fs.existsSync(appArg) || !runtime || !outDir || !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(runtime)) {
	console.error('usage: node test/onyx/lab/chat-trial.mts --app <path/to/Rockling.app> --runtime http://127.0.0.1:<port> --out <dir> [--messages "hey|thank you"]');
	process.exit(2);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const app = fs.realpathSync(path.resolve(appArg));
const out = path.resolve(outDir);
const cdpPort = Number(process.env.ONYX_CDP_PORT ?? 9338);
const session = `trial-${process.pid}`;
const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-trial-'));
const workspace = path.join(runDir, 'ws');
const userData = path.join(runDir, 'ud');
const playwrightCli = createRequire(import.meta.url).resolve('@playwright/cli/playwright-cli.js');

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function pw(...args: string[]): string {
	try {
		return execFileSync(process.execPath, [playwrightCli, `-s=${session}`, ...args], { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
	} catch (error) {
		const output = (error as { stdout?: string }).stdout ?? '';
		throw new Error(`playwright-cli ${args[0]} failed: ${output.slice(0, 600)}`);
	}
}
function value(output: string): string {
	const raw = /### Result\n(?<value>[\s\S]*?)\n### Ran Playwright code/.exec(output)?.groups?.value ?? output;
	try {
		const parsed: unknown = JSON.parse(raw);
		return typeof parsed === 'string' ? parsed : raw;
	} catch {
		return raw;
	}
}

function journalDir(): string | undefined {
	const root = path.join(userData, 'User', 'workspaceStorage');
	if (!fs.existsSync(root)) {
		return undefined;
	}
	return fs.readdirSync(root).map(hash => path.join(root, hash, 'onyx', 'journal', 'runs')).find(candidate => fs.existsSync(candidate));
}

/** The text of every response shown in the chat, in order. */
function responses(): string[] {
	return JSON.parse(value(pw('run-code', 'async (page) => JSON.stringify(await page.evaluate(() => Array.from(document.querySelectorAll(".interactive-response .rendered-markdown")).map(el => (el.textContent || "").trim())))')));
}

async function main(): Promise<number> {
	const version = await fetch(`${runtime}/api/version`).then(response => response.json() as Promise<{ version: string }>, () => undefined);
	const tags = await fetch(`${runtime}/api/tags`).then(response => response.json() as Promise<{ models: { name: string; digest: string }[] }>, () => undefined);
	if (!version || !tags) {
		throw new Error(`no runtime answers at ${runtime}; this script starts none`);
	}
	fs.mkdirSync(path.join(workspace, 'src'), { recursive: true });
	fs.writeFileSync(path.join(workspace, 'src', 'math.ts'), 'export function addNumbers(a: number, b: number): number {\n\treturn a + b;\n}\n\nexport function clamp(value: number, min: number, max: number): number {\n\treturn Math.min(Math.max(value, min), max);\n}\n');
	fs.mkdirSync(path.join(userData, 'User'), { recursive: true });
	fs.writeFileSync(path.join(userData, 'User', 'settings.json'), JSON.stringify({ 'onyx.endpoints': [{ baseUrl: `${runtime}/v1` }], 'window.dialogStyle': 'custom' }, undefined, '\t'));
	const product = JSON.parse(fs.readFileSync(path.join(app, 'Contents', 'Resources', 'app', 'product.json'), 'utf8')) as { nameShort?: string; commit?: string };
	const executable = path.join(app, 'Contents', 'MacOS', fs.readdirSync(path.join(app, 'Contents', 'MacOS'))[0]);
	const child = spawn(executable, [`--user-data-dir=${userData}`, `--extensions-dir=${path.join(runDir, 'ext')}`, `--remote-debugging-port=${cdpPort}`, '--use-mock-keychain', '--disable-workspace-trust', '--skip-release-notes', workspace, path.join(workspace, 'src', 'math.ts')], { cwd: runDir, stdio: 'ignore', detached: true });
	const turns: { message: string; reply: string; firstTextMs: number | null }[] = [];
	try {
		for (let attempt = 0; attempt < 120; attempt++) {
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
		for (const message of messages) {
			const before = responses().length;
			pw('run-code', `--filename=${path.join(repoRoot, '.agents', 'skills', 'launch', 'playwrightScripts', 'focus-chat-input.ts')}`);
			execFileSync(path.join(repoRoot, '.agents', 'skills', 'launch', 'scripts', 'monaco-paste.sh'), ['--session', session, message], { cwd: repoRoot, encoding: 'utf8' });
			const sent = Date.now();
			pw('press', 'Enter');
			let firstTextMs: number | null = null;
			let reply = '';
			while (Date.now() - sent < 180_000) {
				await sleep(200);
				const shown = responses();
				if (shown.length > before && shown[shown.length - 1]) {
					firstTextMs ??= Date.now() - sent;
					const busy = value(pw('run-code', 'async (page) => String(await page.locator(".chat-response-loading, .interactive-item-container.loading").count() > 0)'));
					reply = shown[shown.length - 1];
					if (busy === 'false') {
						break;
					}
				}
			}
			turns.push({ message, reply, firstTextMs });
			console.log(`${message} -> ${JSON.stringify(reply).slice(0, 160)} (${firstTextMs ?? 'no'} ms to first text)`);
			await sleep(2000);
		}
		try {
			pw('close');
		} catch {
			// nothing to close
		}
	} finally {
		for (const signal of ['SIGTERM', 'SIGKILL'] as const) {
			try {
				process.kill(-child.pid!, signal);
			} catch {
				// already gone
			}
			await sleep(2500);
		}
	}
	fs.mkdirSync(path.join(out, 'journals'), { recursive: true });
	const journals = journalDir();
	const names = journals ? fs.readdirSync(journals).filter(file => file.endsWith('.jsonl')).sort() : [];
	for (const name of names) {
		fs.copyFileSync(path.join(journals!, name), path.join(out, 'journals', name));
	}
	// One run a message, in order: the reply is the last model turn's text in that run's journal.
	names.forEach((name, index) => {
		const events = fs.readFileSync(path.join(journals!, name), 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line) as { kind: string; data?: { responseText?: string } });
		const replied = events.filter(event => event.kind === 'traceTurn').at(-1)?.data?.responseText;
		if (turns[index] && replied !== undefined) {
			turns[index] = { ...turns[index], reply: replied };
		}
	});
	fs.writeFileSync(path.join(out, 'session.json'), JSON.stringify({ ranAt: new Date().toISOString(), product: { nameShort: product.nameShort, commit: product.commit }, runtime: `Ollama ${version.version}`, models: tags.models.map(model => `${model.name} ${model.digest.slice(0, 12)}`), turns }, undefined, '\t'));
	fs.rmSync(runDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
	return 0;
}

main().then(code => process.exit(code), error => {
	console.error(`chat-trial: ${error instanceof Error ? error.message : error}`);
	process.exit(1);
});
