/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Replays the request a chat turn sent, from its run journal, against a runtime on this machine, several
 * times: the real-model thank-you trial of `docs/progress/chat-trial-2026-11-26.md`.
 *
 *   node test/onyx/lab/replay-snapshot.mts --journal <run.jsonl> --base-url http://127.0.0.1:11500/v1 \
 *        --model qwen2.5-coder:7b [--seeds 1,2,3,4,5] [--temperature 0.2] [--out <file.json>]
 *
 * The request is the journal's last `promptSnapshot`: its messages in order (system, user, assistant), and,
 * for a constrained-envelope run, the product's own envelope schema over the tools the snapshot names
 * (`buildToolEnvelopeFormat`). Tool definitions are reduced to their names, as in the trial of 2026-11-26:
 * the snapshot keeps names only. Each reply is printed with whether it is an answer action that
 * acknowledges thanks ("welcome", "glad", "happy to help", "anytime") and whether it calls a tool.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const flag = (name: string): string | undefined => {
	const index = process.argv.indexOf(name);
	return index === -1 ? undefined : process.argv[index + 1];
};
const journal = flag('--journal');
const baseUrl = flag('--base-url') ?? 'http://127.0.0.1:11500/v1';
const model = flag('--model');
const seeds = (flag('--seeds') ?? '1,2,3,4,5').split(',').map(Number);
const temperature = Number(flag('--temperature') ?? 0.2);
const outFile = flag('--out');
if (!journal || !model || !/^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d+\/v1$/.test(baseUrl)) {
	console.error('usage: node test/onyx/lab/replay-snapshot.mts --journal <run.jsonl> --base-url http://127.0.0.1:<port>/v1 --model <id> [--seeds 1,2,3,4,5] [--temperature 0.2] [--out <file.json>]');
	process.exit(2);
}
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { buildToolEnvelopeFormat }: { buildToolEnvelopeFormat(tools: readonly { name: string }[]): unknown } = await import(pathToFileURL(path.join(repoRoot, 'out', 'vs', 'workbench', 'contrib', 'onyx', 'common', 'onyxConstrainedToolCalls.js')).href);

interface IEvent { readonly kind: string; readonly data: { readonly messages?: readonly { readonly role: number; readonly content: readonly { readonly type: string; readonly value?: string }[] }[]; readonly tools?: readonly string[]; readonly harness?: { readonly configuration?: { readonly toolCallProtocol?: string } } } }
const events: IEvent[] = fs.readFileSync(journal, 'utf8').split('\n').filter(line => line.trim()).map(line => JSON.parse(line));
const snapshot = events.filter(event => event.kind === 'promptSnapshot').at(-1)?.data;
const protocol = events.find(event => event.kind === 'trace')?.data.harness?.configuration?.toolCallProtocol;
if (!snapshot?.messages) {
	console.error(`replay-snapshot: ${journal} has no promptSnapshot`);
	process.exit(1);
}
const ROLES = ['system', 'user', 'assistant'];
const messages = snapshot.messages.map(message => ({ role: ROLES[message.role] ?? 'user', content: message.content.filter(part => part.type === 'text').map(part => part.value ?? '').join('') }));
const tools = (snapshot.tools ?? []).map(name => ({ type: 'function', function: { name, parameters: { type: 'object', properties: {} } } }));
const constrained = protocol === 'constrained-envelope' || protocol === 'constrained-edit-first';

const replies = [];
for (const seed of seeds) {
	const response = await fetch(`${baseUrl}/chat/completions`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ model, messages, tools, temperature, seed, max_tokens: 4096, stream: false, ...(constrained ? { response_format: buildToolEnvelopeFormat(tools.map(tool => tool.function)) } : {}) }),
	});
	const body: { choices?: { message?: { content?: string; tool_calls?: unknown[] } }[] } = await response.json();
	const message = body.choices?.[0]?.message;
	const text = message?.content ?? '';
	let action: string | undefined;
	let answer = text;
	try {
		const envelope = JSON.parse(text) as { action?: string; answer?: string };
		action = envelope.action;
		answer = envelope.answer ?? '';
	} catch {
		// not an envelope
	}
	const callsATool = (message?.tool_calls?.length ?? 0) > 0 || action === 'tool';
	const acknowledges = !callsATool && (action === undefined || action === 'answer') && /\b(you're welcome|you are welcome|welcome|glad|happy to help|anytime|no problem)\b/i.test(answer);
	replies.push({ seed, status: response.status, action: action ?? null, answer, callsATool, acknowledges });
	console.log(`seed ${seed}: ${acknowledges ? 'acknowledges' : 'does not acknowledge'}${callsATool ? ', calls a tool' : ''}: ${JSON.stringify(answer).slice(0, 160)}`);
}
const result = { journal: path.basename(journal), model, baseUrl, protocol: protocol ?? null, temperature, seeds, messages: messages.length, toolNames: snapshot.tools ?? [], replies, acknowledged: replies.filter(reply => reply.acknowledges).length, calledATool: replies.filter(reply => reply.callsATool).length };
console.log(`${result.acknowledged} of ${replies.length} acknowledge the thanks; ${result.calledATool} call a tool`);
if (outFile) {
	fs.writeFileSync(outFile, JSON.stringify(result, undefined, '\t') + '\n');
}
