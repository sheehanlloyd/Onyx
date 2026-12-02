/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * What the extension smoke (run-extension-smoke.mts) counts as an extension being alive (IA-14).
 *
 * "Activation started" is a log line written before the extension's own code runs, and ten quiet seconds after it
 * prove nothing: a hung or crashed `activate()` looks the same. The positive signal here is the extension host's
 * own report, read by a small probe extension that the smoke loads into the window: `extension.isActive` is true
 * only after `activate()` has returned, and a command in the extension's namespace is registered only by code
 * that has run. Where it is practical one real operation is asked of the extension too (Prettier formats a file).
 */

/** What one supported extension must show, beyond being active. */
export interface IProbeTarget {
	readonly id: string;
	/** A command registered under this prefix proves the extension's own code ran. */
	readonly commandPrefix: string;
	/** A real operation asked of the extension, or undefined when none is practical without a network or a toolchain. */
	readonly operation?: 'format-javascript';
	readonly operationNote?: string;
}

export const PROBE_TARGETS: readonly IProbeTarget[] = [
	{ id: 'ms-python.python', commandPrefix: 'python.', operationNote: 'no operation: a language server or an interpreter would be needed' },
	{ id: 'dbaeumer.vscode-eslint', commandPrefix: 'eslint.', operationNote: 'no operation: linting needs the eslint package installed in the workspace, and the smoke does not run an install' },
	{ id: 'esbenp.prettier-vscode', commandPrefix: 'prettier.', operation: 'format-javascript' },
	{ id: 'eamodio.gitlens', commandPrefix: 'gitlens.', operationNote: 'no operation: its views need a signed-in account for most features' },
];

export interface IProbeEntry {
	readonly id: string;
	readonly isActive: boolean;
	readonly commands: number;
	readonly operation?: { readonly name: string; readonly ok: boolean; readonly detail: string };
}

export interface IVerdict {
	readonly activated: boolean;
	readonly detail: string;
}

/**
 * Whether one extension passes. A start without a completion is a failure, and so is a missing probe report,
 * so that a probe that never ran cannot pass anything.
 */
export function verdict(target: IProbeTarget, entry: IProbeEntry | undefined, activationStarted: boolean, activationFailure: string | undefined): IVerdict {
	if (activationFailure) {
		return { activated: false, detail: activationFailure };
	}
	if (!entry) {
		return { activated: false, detail: activationStarted ? 'activation started and the extension host never reported it active (a start without a completion)' : 'no activation, and no report from the probe' };
	}
	if (!entry.isActive) {
		return { activated: false, detail: activationStarted ? 'activation started and did not complete: the extension host reports it not active' : 'the extension host reports it not active, and it was never started' };
	}
	if (entry.commands === 0) {
		return { activated: false, detail: `active, but no command under "${target.commandPrefix}" is registered, so none of its code is shown to have run` };
	}
	if (target.operation && !entry.operation?.ok) {
		return { activated: false, detail: `active, but the operation "${target.operation}" failed: ${entry.operation?.detail ?? 'not attempted'}` };
	}
	return { activated: true, detail: `active; ${entry.commands} command(s) registered${entry.operation ? `; ${entry.operation.name}: ${entry.operation.detail}` : `; ${target.operationNote ?? 'activation only'}`}` };
}

/** The probe extension's entry point, written next to its package.json by the smoke. Plain CommonJS because a built-in loader runs it. */
export const PROBE_SOURCE = `
const vscode = require('vscode');
const fs = require('fs');
const targets = JSON.parse(process.env.ONYX_SMOKE_TARGETS);
const outFile = process.env.ONYX_SMOKE_PROBE_OUT;
const deadline = Date.now() + Number(process.env.ONYX_SMOKE_PROBE_MS || 150000);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function activate() {
	// Opening a file of each language is what activates the language extensions; wait for the report to be complete.
	while (Date.now() < deadline && !targets.every(target => vscode.extensions.getExtension(target.id)?.isActive)) {
		await sleep(2000);
	}
	const registered = await vscode.commands.getCommands(true);
	const entries = [];
	for (const target of targets) {
		const extension = vscode.extensions.getExtension(target.id);
		const entry = { id: target.id, isActive: !!extension?.isActive, commands: registered.filter(command => command.startsWith(target.commandPrefix)).length };
		if (target.operation === 'format-javascript' && entry.isActive) {
			const uri = vscode.Uri.file(process.env.ONYX_SMOKE_FORMAT_FILE);
			let detail = 'no edits returned';
			let ok = false;
			for (let attempt = 0; attempt < 15 && !ok; attempt++) {
				try {
					await vscode.workspace.openTextDocument(uri);
					const edits = await vscode.commands.executeCommand('vscode.executeFormatDocumentProvider', uri, { tabSize: 2, insertSpaces: true });
					ok = Array.isArray(edits) && edits.length > 0;
					detail = ok ? edits.length + ' edit(s) returned for an unformatted file' : 'no edits returned';
				} catch (error) {
					detail = String(error && error.message || error);
				}
				if (!ok) {
					await sleep(2000);
				}
			}
			entry.operation = { name: 'format a JavaScript file', ok, detail };
		}
		entries.push(entry);
	}
	fs.writeFileSync(outFile, JSON.stringify({ entries }));
}

module.exports = { activate };
`;

export const PROBE_MANIFEST = {
	name: 'onyx-extension-smoke-probe',
	publisher: 'onyx-smoke',
	version: '0.0.0',
	engines: { vscode: '^1.0.0' },
	main: './extension.js',
	activationEvents: ['onStartupFinished'],
};
