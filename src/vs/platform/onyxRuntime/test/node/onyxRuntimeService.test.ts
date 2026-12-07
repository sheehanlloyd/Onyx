/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import type * as http from 'http';
import { AddressInfo } from 'net';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { NullLogService } from '../../../log/common/log.js';
import { IOnyxStreamEvent } from '../../common/onyxRuntime.js';
import { OnyxRuntimeService } from '../../node/onyxRuntimeService.js';

/**
 * R-43 (L3): the seed goes on the wire when a profile sets one, and the
 * `done` event says whether the runtime honoured it: true only when the
 * runtime echoed the seed it was sent, unknown when it stayed silent.
 */
suite('OnyxRuntimeService', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	interface IObservedRequest { readonly seed: unknown; readonly temperature: unknown }

	/** A one-route OpenAI-compatible server that streams two chunks and, when asked, echoes the request's seed on each. */
	async function serve(echo: boolean): Promise<{ readonly baseUrl: string; readonly requests: IObservedRequest[]; close(): Promise<void> }> {
		const requests: IObservedRequest[] = [];
		const { createServer } = await import('http');
		const server = createServer((request: http.IncomingMessage, response: http.ServerResponse) => {
			let raw = '';
			request.on('data', (chunk: Buffer) => { raw += chunk.toString(); });
			request.on('end', () => {
				const body = JSON.parse(raw) as { seed?: number; temperature?: number };
				requests.push({ seed: body.seed, temperature: body.temperature });
				response.writeHead(200, { 'Content-Type': 'text/event-stream' });
				const provenance = echo && body.seed !== undefined ? { seed: body.seed, system_fingerprint: 'fp_test' } : {};
				const chunk = (delta: object, finish: string | null) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', ...provenance, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
				response.write(chunk({ content: 'hello' }, null));
				response.write(chunk({}, 'stop'));
				response.write('data: [DONE]\n\n');
				response.end();
			});
		});
		await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
		const { port } = server.address() as AddressInfo;
		return { baseUrl: `http://127.0.0.1:${port}/v1`, requests, close: () => new Promise(resolve => server.close(() => resolve())) };
	}

	async function run(baseUrl: string, seed: number | undefined): Promise<{ readonly text: string; readonly done: { readonly finishReason: string | undefined; readonly seedHonoured: boolean | undefined; readonly fingerprint: string | undefined } | undefined }> {
		const disposables = new DisposableStore();
		const service = disposables.add(new OnyxRuntimeService(new NullLogService()));
		const events: IOnyxStreamEvent[] = [];
		disposables.add(service.onDidStream(event => events.push(event)));
		try {
			await service.startChatCompletion('op', { baseUrl, model: 'm', messages: [{ role: 'user', content: 'hi' }], temperature: 0, seed });
		} finally {
			disposables.dispose();
		}
		const text = events.filter(event => event.kind === 'delta').map(event => event.text).join('');
		const done = events.find(event => event.kind === 'done');
		return { text, done: done && { finishReason: done.finishReason, seedHonoured: done.seedHonoured, fingerprint: done.fingerprint } };
	}

	test('R-43: the seed is sent when set, and honoured only when the runtime echoes it', async () => {
		const echoing = await serve(true);
		const silent = await serve(false);
		store.add({ dispose: () => { echoing.close(); silent.close(); } });
		const withSeed = await run(echoing.baseUrl, 42);
		const withoutSeed = await run(echoing.baseUrl, undefined);
		const silentWithSeed = await run(silent.baseUrl, 42);
		assert.deepStrictEqual({
			onTheWire: { echoing: echoing.requests, silent: silent.requests },
			withSeed,
			withoutSeed,
			silentWithSeed,
		}, {
			onTheWire: { echoing: [{ seed: 42, temperature: 0 }, { seed: undefined, temperature: 0 }], silent: [{ seed: 42, temperature: 0 }] },
			withSeed: { text: 'hello', done: { finishReason: 'stop', seedHonoured: true, fingerprint: 'fp_test' } },
			withoutSeed: { text: 'hello', done: { finishReason: 'stop', seedHonoured: undefined, fingerprint: undefined } },
			silentWithSeed: { text: 'hello', done: { finishReason: 'stop', seedHonoured: undefined, fingerprint: undefined } },
		});
	});

	/** A server that answers like Ollama 0.33: `/v1/models`, plus `/api/version`, `/api/tags` with digests, `/api/show` and `/api/ps`. Listens on every loopback name. */
	async function serveOllama(models: readonly string[]): Promise<{ readonly port: number; close(): Promise<void> }> {
		const { createServer } = await import('http');
		const server = createServer((request: http.IncomingMessage, response: http.ServerResponse) => {
			request.resume();
			request.on('end', () => {
				const reply = (body: object) => {
					response.writeHead(200, { 'Content-Type': 'application/json' });
					response.end(JSON.stringify(body));
				};
				switch (request.url) {
					case '/v1/models': return reply({ object: 'list', data: models.map(id => ({ id, object: 'model', owned_by: 'library' })) });
					case '/api/version': return reply({ version: '0.33.0' });
					case '/api/tags': return reply({ models: models.map((name, index) => ({ name, model: name, digest: `sha256:${index}`.padEnd(71, '0'), size: 4_700_000_000, details: { family: 'qwen2', parameter_size: '7.6B', quantization_level: 'Q4_K_M' } })) });
					case '/api/show': return reply({ capabilities: ['completion', 'tools'], model_info: { 'qwen2.context_length': 32768 } });
					case '/api/ps': return reply({ models: [] });
					default:
						response.writeHead(404);
						response.end();
				}
			});
		});
		await new Promise<void>(resolve => server.listen(0, '::', resolve));
		const { port } = server.address() as AddressInfo;
		return { port, close: () => new Promise(resolve => server.close(() => resolve())) };
	}

	test('one runtime reached under two loopback names is one runtime; a server on another port stays its own', async () => {
		const ollama = await serveOllama(['qwen2.5-coder:7b', 'llama3.2:3b']);
		const other = await serveOllama(['phi4:14b']);
		store.add({ dispose: () => { ollama.close(); other.close(); } });
		const service = store.add(new OnyxRuntimeService(new NullLogService(), undefined, [{ url: `http://localhost:${ollama.port}/v1`, kind: 'ollama' }]));
		const endpoints = await service.discoverRuntimes([
			`http://127.0.0.1:${ollama.port}/v1`,
			`http://[::1]:${ollama.port}`,
			`localhost:${ollama.port}/`,
			`http://127.0.0.1:${other.port}/v1`,
		]);
		assert.deepStrictEqual(endpoints.map(endpoint => ({ baseUrl: endpoint.baseUrl, kind: endpoint.kind, models: endpoint.models.map(model => `${model.id} ${model.digest?.slice(0, 8)} ${model.runtimeVersion}`) })), [
			{ baseUrl: `http://127.0.0.1:${ollama.port}/v1`, kind: 'ollama', models: ['qwen2.5-coder:7b sha256:0 0.33.0', 'llama3.2:3b sha256:1 0.33.0'] },
			{ baseUrl: `http://127.0.0.1:${other.port}/v1`, kind: 'ollama', models: ['phi4:14b sha256:0 0.33.0'] },
		]);
	});
});
