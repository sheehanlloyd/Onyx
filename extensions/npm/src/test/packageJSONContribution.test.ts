/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import 'mocha';
import * as sinon from 'sinon';
import { Location } from 'jsonc-parser';
import { CompletionItem, CompletionItemKind, Uri, workspace, WorkspaceConfiguration } from 'vscode';
import { XHRRequest } from 'request-light';
import { PackageJSONContribution } from '../features/packageJSONContribution';

suite('PackageJSONContribution online lookups', () => {
	teardown(() => sinon.restore());

	function locationAt(...segments: string[]): Location {
		return {
			path: segments,
			isAtPropertyKey: true,
			matches: patterns => patterns.length === segments.length && patterns.every((pattern, index) => pattern === '*' || pattern === segments[index]),
		};
	}

	/** Every request that would leave the machine, with the typed text in its URL. */
	async function requestsMade(fetchOnlinePackageInfo: boolean): Promise<string[]> {
		sinon.stub(workspace, 'getConfiguration').returns({ get: (key: string) => key === 'fetchOnlinePackageInfo' ? fetchOnlinePackageInfo : undefined } as unknown as WorkspaceConfiguration);
		const requests: string[] = [];
		const xhr: XHRRequest = async options => {
			requests.push(options.url);
			const responseText = '{"objects":[],"dist-tags":{"latest":"1.0.0"},"versions":{}}';
			return { responseText, body: new Uint8Array(), status: 200, headers: {} };
		};
		// A command path that cannot run: `npm view` must not even be attempted when the setting is off, and
		// where it is attempted it fails harmlessly here, so the count of xhr calls is what is compared.
		const contribution = new PackageJSONContribution(xhr, '/nonexistent/npm');
		const collector = { add: () => { }, error: () => { }, log: () => { }, setAsIncomplete: () => { } };
		const resource = Uri.file('/nonexistent/package.json');
		await contribution.collectPropertySuggestions(resource, locationAt('dependencies'), 'lodas', true, false, collector);
		await contribution.collectPropertySuggestions(resource, locationAt('dependencies'), '@types/nod', true, false, collector);
		await contribution.collectValueSuggestions(resource, locationAt('dependencies', 'lodash'), collector);
		await contribution.getInfoContribution(resource, locationAt('dependencies', 'lodash'));
		const item = new CompletionItem('lodash', CompletionItemKind.Property);
		await contribution.resolveSuggestion(resource, item);
		return requests;
	}

	test('with npm.fetchOnlinePackageInfo off, typed package names and hovers send no registry request; with it on they do', async () => {
		const off = await requestsMade(false);
		sinon.restore();
		const on = await requestsMade(true);
		assert.deepStrictEqual({ off, onlineRequestsMade: on.length > 0, onlyTheRegistry: on.every(url => url.startsWith('https://registry.npmjs.')) }, { off: [], onlineRequestsMade: true, onlyTheRegistry: true });
	});
});
