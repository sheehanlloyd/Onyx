/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { PROBE_SOURCE, PROBE_TARGETS, verdict, type IProbeEntry } from '../extension-smoke-probe.mts';

const prettier = PROBE_TARGETS.find(target => target.id === 'esbenp.prettier-vscode')!;
const eslint = PROBE_TARGETS.find(target => target.id === 'dbaeumer.vscode-eslint')!;

test('IA-14: an extension counts as activated only on the host\'s own report, with its code shown to have run', () => {
	const active = (extra: Partial<IProbeEntry> = {}): IProbeEntry => ({ id: 'x', isActive: true, commands: 3, ...extra });
	const passes = (outcome: { activated: boolean }) => outcome.activated;
	assert.deepStrictEqual({
		startedAndQuiet: verdict(eslint, undefined, true, undefined),
		startedAndNotActive: verdict(eslint, active({ isActive: false, commands: 0 }), true, undefined),
		neverStarted: verdict(eslint, undefined, false, undefined),
		failedLoudly: verdict(eslint, active(), true, 'Activating extension eslint failed'),
		activeWithNoCodeRun: verdict(eslint, active({ commands: 0 }), true, undefined),
		prettierActiveButCannotFormat: verdict(prettier, active({ operation: { name: 'format', ok: false, detail: 'no edits returned' } }), true, undefined),
		prettierNotAsked: verdict(prettier, active(), true, undefined),
		eslintActive: passes(verdict(eslint, active(), true, undefined)),
		prettierFormats: passes(verdict(prettier, active({ operation: { name: 'format a JavaScript file', ok: true, detail: '1 edit(s)' } }), true, undefined)),
	}, {
		startedAndQuiet: { activated: false, detail: 'activation started and the extension host never reported it active (a start without a completion)' },
		startedAndNotActive: { activated: false, detail: 'activation started and did not complete: the extension host reports it not active' },
		neverStarted: { activated: false, detail: 'no activation, and no report from the probe' },
		failedLoudly: { activated: false, detail: 'Activating extension eslint failed' },
		activeWithNoCodeRun: { activated: false, detail: 'active, but no command under "eslint." is registered, so none of its code is shown to have run' },
		prettierActiveButCannotFormat: { activated: false, detail: 'active, but the operation "format-javascript" failed: no edits returned' },
		prettierNotAsked: { activated: false, detail: 'active, but the operation "format-javascript" failed: not attempted' },
		eslintActive: true,
		prettierFormats: true,
	});
});

test('IA-14: the probe extension reports the host\'s view of each extension and waits for the slow one', async () => {
	const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-probe-')), 'report.json');
	let polls = 0;
	// ESLint becomes active on the third look; Prettier never does.
	const extensions: Record<string, { isActive: boolean } | undefined> = { 'dbaeumer.vscode-eslint': { get isActive() { return ++polls > 2; } }, 'esbenp.prettier-vscode': { isActive: false } };
	const vscode = {
		extensions: { getExtension: (id: string) => extensions[id] },
		commands: { getCommands: async () => ['eslint.executeAutofix', 'workbench.action.files.save'], executeCommand: async () => [] },
		workspace: { openTextDocument: async () => ({}) },
		Uri: { file: (file: string) => file },
	};
	const env = { ONYX_SMOKE_TARGETS: JSON.stringify([eslint, prettier]), ONYX_SMOKE_PROBE_OUT: out, ONYX_SMOKE_PROBE_MS: '300', ONYX_SMOKE_FORMAT_FILE: '/x.js' };
	const module: { exports: { activate?(): Promise<void> } } = { exports: {} };
	new Function('require', 'module', 'process', 'setTimeout', PROBE_SOURCE)((name: string) => name === 'vscode' ? vscode : name === 'fs' ? fs : undefined, module, { env }, (callback: () => void) => callback());
	await module.exports.activate?.();
	const report = JSON.parse(fs.readFileSync(out, 'utf8')) as { entries: IProbeEntry[] };
	fs.rmSync(path.dirname(out), { recursive: true, force: true });
	assert.deepStrictEqual(report.entries, [
		{ id: 'dbaeumer.vscode-eslint', isActive: true, commands: 1 },
		{ id: 'esbenp.prettier-vscode', isActive: false, commands: 0 },
	]);
});
