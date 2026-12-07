/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Nothing in Onyx signs in to Copilot, so no shipped configuration names a Copilot account
 * endpoint. Upstream's `product.json` carries them under `defaultChatAgent`, and a merge brings
 * them back without a conflict: this check fails when one returns.
 *
 * The keys core reads as plain strings stay present and empty (REBASE.md, the `product.json`
 * row): core skips a request whose address is empty. The GitHub sign-in itself
 * (`extensions/github-authentication`) is kept, for the built-in Git and GitHub features.
 *
 *   node --test test/onyx/checks/copilot-signin.test.mts
 */

import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** A Copilot account endpoint: entitlement, token, sign-up, managed settings, MCP registry, or the Copilot API host. */
const COPILOT_ENDPOINT = /copilot_internal|api\.github\.com\/copilot|githubcopilot\.com|aka\.ms\/github-sign-up/i;

/** Every string in a JSON value, with the path that leads to it. */
function* strings(value: unknown, at: string): Generator<[path: string, value: string]> {
	if (typeof value === 'string') {
		yield [at, value];
	} else if (Array.isArray(value)) {
		for (const [index, item] of value.entries()) {
			yield* strings(item, `${at}[${index}]`);
		}
	} else if (value && typeof value === 'object') {
		for (const [key, item] of Object.entries(value)) {
			yield* strings(item, at ? `${at}.${key}` : key);
		}
	}
}

function readJson(relative: string): unknown {
	return JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
}

/** The built-in extensions the packaged product ships: every folder with a manifest, less the ones the build excludes. */
function shippedExtensionManifests(): string[] {
	const build = fs.readFileSync(path.join(root, 'build/lib/extensions.ts'), 'utf8');
	const excludedList = /const excludedExtensions = \[(?<list>[^\]]*)\]/.exec(build)?.groups?.list ?? '';
	const excluded = new Set([...excludedList.matchAll(/'(?<name>[^']+)'/g)].map(match => match.groups!.name));
	assert.ok(excluded.has('copilot'), 'build/lib/extensions.ts no longer excludes the Copilot extension');
	return fs.readdirSync(path.join(root, 'extensions'), { withFileTypes: true })
		.filter(entry => entry.isDirectory() && !excluded.has(entry.name) && fs.existsSync(path.join(root, 'extensions', entry.name, 'package.json')))
		.map(entry => `extensions/${entry.name}/package.json`);
}

test('product.json names no Copilot account endpoint, and keeps the keys core reads as empty strings', () => {
	const product = readJson('product.json') as { defaultChatAgent?: Record<string, unknown> };
	const agent = product.defaultChatAgent ?? {};
	assert.deepStrictEqual({
		endpoints: [...strings(product, '')].filter(([, value]) => COPILOT_ENDPOINT.test(value)),
		neutralised: Object.fromEntries(['entitlementUrl', 'entitlementSignupLimitedUrl', 'tokenEntitlementUrl', 'managedSettingsUrl', 'mcpRegistryDataUrl'].map(key => [key, agent[key]])),
		removed: ['signUpUrl', 'mcpConnectorsUrl'].filter(key => key in agent),
	}, {
		endpoints: [],
		neutralised: { entitlementUrl: '', entitlementSignupLimitedUrl: '', tokenEntitlementUrl: '', managedSettingsUrl: '', mcpRegistryDataUrl: '' },
		removed: [],
	});
});

test('no built-in extension the product ships names a Copilot account endpoint in its manifest', () => {
	const manifests = shippedExtensionManifests();
	assert.ok(manifests.includes('extensions/github-authentication/package.json') && !manifests.includes('extensions/copilot/package.json'));
	const found = manifests.flatMap(manifest => [...strings(readJson(manifest), '')].filter(([, value]) => COPILOT_ENDPOINT.test(value)).map(([at, value]) => `${manifest} ${at}: ${value}`));
	assert.deepStrictEqual(found, []);
});
