/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Named extension set from Open VSX, in the packaged app (D1, R-32).
 *
 *   node test/onyx/run-extension-smoke.mts --app <path/to/Lodvane.app> [--json-out <file>] [--screenshot <file>] [--keep]
 *
 * Installs each extension of the supported set (Section 2 of the release
 * definition: Python, ESLint, Prettier, GitLens) through the packaged app's
 * own command line into a throwaway profile, opens a small workspace with a
 * Python and a JavaScript file, and asks the extension host which of them are
 * active. It passes when every one installed and completed its activation.
 *
 * "Activation started" in the log, followed by quiet, is not activation (IA-14):
 * a small probe extension loaded into the window reports `isActive` for each,
 * which is true only after `activate()` has returned, whether a command of the
 * extension's own is registered, and, for Prettier, the result of formatting a
 * file. A start with no completion fails. ESLint, Python and GitLens are checked
 * by activation and registered commands only; the report says so for each.
 *
 * This is the one Onyx check that needs the internet: the gallery is
 * open-vsx.org. It records the versions it was given, which are whatever the
 * gallery serves on the day; nothing is pinned.
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROBE_MANIFEST, PROBE_SOURCE, PROBE_TARGETS, verdict, type IProbeEntry } from './extension-smoke-probe.mts';

function argValue(flag: string): string | undefined {
	const index = process.argv.indexOf(flag);
	return index === -1 ? undefined : process.argv[index + 1];
}

const appPath = argValue('--app') ?? process.env.ONYX_PACKAGED_APP;
const jsonOut = argValue('--json-out');
const screenshot = argValue('--screenshot');
const keep = process.argv.includes('--keep');
if (!appPath || !fs.existsSync(appPath)) {
	console.error('usage: node test/onyx/run-extension-smoke.mts --app <path/to/Lodvane.app> [--json-out <file>] [--screenshot <file>] [--keep]');
	process.exit(2);
}

/** The supported set. The identifier is the one Open VSX publishes it under. */
const EXTENSIONS: readonly { readonly id: string; readonly what: string }[] = [
	{ id: 'ms-python.python', what: 'Python' },
	{ id: 'dbaeumer.vscode-eslint', what: 'ESLint' },
	{ id: 'esbenp.prettier-vscode', what: 'Prettier' },
	{ id: 'eamodio.gitlens', what: 'GitLens' },
];

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const app = path.resolve(appPath);
const cdpPort = Number(process.env.ONYX_CDP_PORT ?? 9335);
const session = `ext-${process.pid}`;
const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-ext-'));
const workspace = path.join(runDir, 'ws');
const userDataDir = path.join(runDir, 'user-data');
const extensionsDir = path.join(runDir, 'extensions');
const children: ReturnType<typeof spawn>[] = [];

interface IExtensionResult {
	readonly id: string;
	readonly what: string;
	installed: boolean;
	version: string | undefined;
	activated: boolean;
	detail: string | undefined;
	/** The probe's report for it, when there was one. */
	probe: IProbeEntry | undefined;
}

function sleep(ms: number) {
	return new Promise(resolve => setTimeout(resolve, ms));
}

function appFile(...segments: string[]): string {
	return path.join(app, 'Contents', ...segments);
}

function cli(...args: string[]): string {
	return execFileSync(appFile('Resources', 'app', 'bin', 'code'), [`--user-data-dir=${userDataDir}`, `--extensions-dir=${extensionsDir}`, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 5 * 60_000 });
}

function seedWorkspace() {
	fs.mkdirSync(workspace, { recursive: true });
	fs.writeFileSync(path.join(workspace, 'app.py'), 'def add(a, b):\n    return a + b\n\n\nprint(add(1, 2))\n');
	// Deliberately not Prettier's style, so that formatting it returns edits.
	fs.writeFileSync(path.join(workspace, 'index.js'), 'export function add(a,b){return a+b}\n');
	fs.writeFileSync(path.join(workspace, 'eslint.config.js'), 'export default [{ rules: { semi: "error" } }];\n');
	fs.writeFileSync(path.join(workspace, 'package.json'), JSON.stringify({ name: 'extension-smoke', private: true, type: 'module' }, undefined, '\t'));
	const git = (...args: string[]) => execFileSync('git', ['-C', workspace, '-c', 'user.name=Extension Smoke', '-c', 'user.email=smoke@example.invalid', ...args], { stdio: 'ignore' });
	git('init', '-q');
	git('add', '-A');
	git('commit', '-q', '-m', 'seed');
}

/** Every extension host log of the run, concatenated. */
function extensionHostLog(): string {
	const logs = path.join(userDataDir, 'logs');
	const found: string[] = [];
	const walk = (directory: string) => {
		for (const entry of fs.existsSync(directory) ? fs.readdirSync(directory, { withFileTypes: true }) : []) {
			const full = path.join(directory, entry.name);
			if (entry.isDirectory()) {
				walk(full);
			} else if (entry.name === 'exthost.log') {
				found.push(fs.readFileSync(full, 'utf8'));
			}
		}
	};
	walk(logs);
	return found.join('\n');
}

/** The line written when an extension's activation starts. It is not evidence that it finished. */
function activationLine(log: string, id: string): string | undefined {
	return log.split('\n').find(line => line.toLowerCase().includes(`_doactivateextension ${id.toLowerCase()},`));
}

function activationFailure(log: string, id: string): string | undefined {
	return log.split('\n').find(line => /activating extension .* failed|Activating extension .* failed/i.test(line) && line.toLowerCase().includes(id.toLowerCase()));
}

async function main(): Promise<number> {
	const product = JSON.parse(fs.readFileSync(appFile('Resources', 'app', 'product.json'), 'utf8')) as { nameShort?: string; commit?: string; extensionsGallery?: { serviceUrl?: string } };
	console.log(`extension smoke · ${product.nameShort} ${product.commit?.slice(0, 11)} · gallery ${product.extensionsGallery?.serviceUrl ?? 'NONE'}`);
	const results: IExtensionResult[] = EXTENSIONS.map(extension => ({ ...extension, installed: false, version: undefined, activated: false, detail: undefined, probe: undefined }));
	seedWorkspace();

	for (const result of results) {
		try {
			const output = cli('--install-extension', result.id);
			result.installed = /was successfully installed|is already installed/.test(output);
			result.detail = result.installed ? undefined : output.trim().split('\n').slice(-2).join(' ');
		} catch (error) {
			const failure = error as { stdout?: string; stderr?: string; message: string };
			result.detail = `${failure.stdout ?? ''}${failure.stderr ?? ''}`.trim().split('\n').slice(-2).join(' ') || failure.message;
		}
	}
	const listed = new Map(cli('--list-extensions', '--show-versions').trim().split('\n').map(line => line.trim().toLowerCase().split('@') as [string, string]));
	for (const result of results) {
		result.version = listed.get(result.id.toLowerCase());
		result.installed = result.installed && result.version !== undefined;
	}

	if (await fetch(`http://127.0.0.1:${cdpPort}/json/version`).then(() => true, () => false)) {
		throw new Error(`something is already debugging on :${cdpPort}; close it, or set ONYX_CDP_PORT`);
	}
	const executable = appFile('MacOS', fs.readdirSync(appFile('MacOS'))[0]);
	const probeDir = path.join(runDir, 'probe');
	const probeOut = path.join(runDir, 'probe-report.json');
	fs.mkdirSync(probeDir, { recursive: true });
	fs.writeFileSync(path.join(probeDir, 'package.json'), JSON.stringify(PROBE_MANIFEST));
	fs.writeFileSync(path.join(probeDir, 'extension.js'), PROBE_SOURCE);
	children.push(spawn(executable, [
		`--extensionDevelopmentPath=${probeDir}`,
		`--user-data-dir=${userDataDir}`,
		`--extensions-dir=${extensionsDir}`,
		`--remote-debugging-port=${cdpPort}`,
		'--use-mock-keychain',
		'--disable-workspace-trust',
		'--skip-release-notes',
		'--disable-updates',
		workspace,
		path.join(workspace, 'index.js'),
		path.join(workspace, 'app.py'),
	], {
		cwd: runDir,
		stdio: 'ignore',
		detached: true,
		env: {
			...process.env,
			ONYX_SMOKE_PROBE_OUT: probeOut,
			ONYX_SMOKE_PROBE_MS: '150000',
			ONYX_SMOKE_FORMAT_FILE: path.join(workspace, 'index.js'),
			ONYX_SMOKE_TARGETS: JSON.stringify(PROBE_TARGETS.filter(target => results.some(result => result.installed && result.id === target.id))),
		},
	}));

	// The probe writes its report when every installed extension is active or its time is up.
	const deadline = Date.now() + 240_000;
	while (Date.now() < deadline && !fs.existsSync(probeOut)) {
		await sleep(3000);
	}
	const reported = new Map<string, IProbeEntry>();
	if (fs.existsSync(probeOut)) {
		for (const entry of (JSON.parse(fs.readFileSync(probeOut, 'utf8')) as { entries: IProbeEntry[] }).entries) {
			reported.set(entry.id, entry);
		}
	}
	const log = extensionHostLog();
	for (const result of results) {
		const target = PROBE_TARGETS.find(candidate => candidate.id === result.id)!;
		result.probe = reported.get(result.id);
		const outcome = verdict(target, result.probe, !!activationLine(log, result.id), activationFailure(log, result.id));
		result.activated = result.installed && outcome.activated;
		result.detail = result.detail ?? outcome.detail;
	}

	if (screenshot) {
		try {
			const playwrightCli = createRequire(import.meta.url).resolve('@playwright/cli/playwright-cli.js');
			const pw = (...args: string[]) => execFileSync(process.execPath, [playwrightCli, `-s=${session}`, ...args], { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
			pw('attach', `--cdp=http://127.0.0.1:${cdpPort}`);
			// The first-run dialog is modal and covers the window; step through it, then show the Extensions view.
			pw('run-code', 'async (page) => { for (let step = 0; step < 6 && await page.locator(".onboarding-a-overlay.visible").count(); step++) { await page.locator("button.onboarding-a-btn-primary").click().catch(() => undefined); await page.waitForTimeout(1200); } await page.keyboard.press("Meta+Shift+X"); await page.waitForTimeout(4000); }');
			pw('screenshot', `--filename=${path.resolve(screenshot)}`);
			pw('close');
		} catch (error) {
			console.log(`  note: no screenshot (${(error as Error).message.split('\n')[0]})`);
		}
	}

	for (const result of results) {
		const ok = result.installed && result.activated;
		console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${result.what.padEnd(9)} ${result.id}@${result.version ?? 'not installed'} — ${result.installed ? 'installed' : 'NOT installed'}, ${result.activated ? 'activated' : 'NOT activated'}${ok ? '' : ` (${result.detail})`}`);
	}
	const passed = results.every(result => result.installed && result.activated);
	if (jsonOut) {
		fs.mkdirSync(path.dirname(path.resolve(jsonOut)), { recursive: true });
		fs.writeFileSync(path.resolve(jsonOut), JSON.stringify({
			ranAt: new Date().toISOString(),
			product: { nameShort: product.nameShort, commit: product.commit },
			gallery: product.extensionsGallery?.serviceUrl,
			alsoInstalled: [...listed].filter(([id]) => !EXTENSIONS.some(extension => extension.id.toLowerCase() === id)).map(([id, version]) => `${id}@${version}`),
			results,
			passed,
		}, undefined, '\t'));
	}
	console.log(passed ? `extension smoke: all ${results.length} installed, active and showing their own code ran` : 'extension smoke: FAILED');
	return passed ? 0 : 1;
}

/** SIGTERM, then SIGKILL: the application does not always leave on the first, and one left behind keeps the debugging port. */
async function cleanup() {
	for (const signal of ['SIGTERM', 'SIGKILL'] as const) {
		for (const child of children) {
			if (!child.pid) {
				continue;
			}
			try {
				process.kill(-child.pid, signal);
			} catch {
				// already gone
			}
		}
		if (signal === 'SIGTERM') {
			await sleep(2000);
		}
	}
	if (!keep) {
		fs.rmSync(runDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
	} else {
		console.log(`kept: ${runDir}`);
	}
}

main().then(async code => {
	await cleanup();
	process.exit(code);
}, async error => {
	console.error(error);
	await cleanup();
	process.exit(1);
});
