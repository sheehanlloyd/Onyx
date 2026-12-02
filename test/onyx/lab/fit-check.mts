/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Whether a model fits usefully at a context on this machine (PREREGISTRATION.md, Amendment 6, A6.4):
 * one request whose prompt fills about three quarters of the context, through Ollama's native API on a
 * runtime that is already running, with the model's resident size and the machine's memory before and
 * after. Nothing is started or downloaded; the runtime has to be on this machine.
 *
 *   node test/onyx/lab/fit-check.mts --base-url http://127.0.0.1:11500 --model qwen2.5-coder:14b --context 16384 --out <file.json>
 *
 * Prints and writes: prompt tokens evaluated and their time, tokens generated and their speed, the
 * runtime's reported size of the loaded model and how much of it is on the GPU, the machine's memory
 * pressure level and swap in use, and the load average at each end.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const flag = (name: string): string | undefined => {
	const index = process.argv.indexOf(name);
	return index === -1 ? undefined : process.argv[index + 1];
};
const baseUrl = flag('--base-url') ?? 'http://127.0.0.1:11500';
const model = flag('--model');
const context = Number(flag('--context') ?? 16384);
const outFile = flag('--out');
if (!model || !/^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(baseUrl)) {
	console.error('usage: node test/onyx/lab/fit-check.mts --base-url http://127.0.0.1:<port> --model <name> [--context 16384] [--out <file.json>]');
	process.exit(2);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

function memory(): { readonly pressure: string; readonly swapUsedMb: number | null; readonly loadAverage: readonly number[] } {
	let pressure = 'unknown';
	let swapUsedMb: number | null = null;
	try {
		pressure = execFileSync('sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'], { encoding: 'utf8' }).trim();
		const swap = /used = ([\d.]+)M/.exec(execFileSync('sysctl', ['-n', 'vm.swapusage'], { encoding: 'utf8' }));
		swapUsedMb = swap ? Number(swap[1]) : null;
	} catch {
		// not macOS
	}
	return { pressure: { '1': 'normal', '2': 'warning', '4': 'critical' }[pressure] ?? pressure, swapUsedMb, loadAverage: os.loadavg().map(value => Math.round(value * 100) / 100) };
}

// A prompt of real code from this repository, cut to about three quarters of the context at about 3.5 characters a token.
const source = fs.readFileSync(path.join(repoRoot, 'src', 'vs', 'workbench', 'contrib', 'onyx', 'common', 'onyxLab.ts'), 'utf8');
let code = '';
while (code.length < context * 0.75 * 3.5) {
	code += source;
}
code = code.slice(0, Math.floor(context * 0.75 * 3.5));
const prompt = `${code}\n\nIn one paragraph, say what the code above does.`;

const before = memory();
const started = Date.now();
const response = await fetch(`${baseUrl}/api/generate`, {
	method: 'POST',
	headers: { 'content-type': 'application/json' },
	body: JSON.stringify({ model, prompt, stream: false, options: { num_ctx: context, num_predict: 200, temperature: 0, seed: 1 } }),
});
if (!response.ok) {
	console.error(`fit-check: the runtime answered ${response.status}: ${await response.text()}`);
	process.exit(1);
}
const answer: { prompt_eval_count?: number; prompt_eval_duration?: number; eval_count?: number; eval_duration?: number; load_duration?: number; done_reason?: string } = await response.json();
const loaded: { models?: { name: string; size: number; size_vram: number; context_length?: number }[] } = await (await fetch(`${baseUrl}/api/ps`)).json();
const resident = loaded.models?.find(entry => entry.name === model || entry.name.startsWith(`${model}`));
const after = memory();
const result = {
	model, context, measuredAt: new Date().toISOString(), runtime: baseUrl,
	machine: { memoryGiB: Math.round(os.totalmem() / 1024 ** 3), cpu: os.cpus()[0]?.model ?? 'unknown' },
	promptTokens: answer.prompt_eval_count ?? null,
	promptSeconds: answer.prompt_eval_duration ? Math.round(answer.prompt_eval_duration / 1e7) / 100 : null,
	promptTokensPerSecond: answer.prompt_eval_count && answer.prompt_eval_duration ? Math.round(answer.prompt_eval_count / (answer.prompt_eval_duration / 1e9) * 10) / 10 : null,
	generatedTokens: answer.eval_count ?? null,
	generationTokensPerSecond: answer.eval_count && answer.eval_duration ? Math.round(answer.eval_count / (answer.eval_duration / 1e9) * 10) / 10 : null,
	loadSeconds: answer.load_duration ? Math.round(answer.load_duration / 1e7) / 100 : null,
	wallSeconds: Math.round((Date.now() - started) / 100) / 10,
	doneReason: answer.done_reason ?? null,
	residentGB: resident ? Math.round(resident.size / 1e7) / 100 : null,
	onGpuShare: resident && resident.size ? Math.round(resident.size_vram / resident.size * 1000) / 1000 : null,
	reportedContext: resident?.context_length ?? null,
	memoryBefore: before,
	memoryAfter: after,
};
console.log(JSON.stringify(result, undefined, '\t'));
if (outFile) {
	fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
	fs.writeFileSync(outFile, JSON.stringify(result, undefined, '\t') + '\n');
}
