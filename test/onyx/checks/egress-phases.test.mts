/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { isAllowedHost, optInRecord, PHASES, SCHEMA_HOST } from '../egress-phases.mts';

test('the egress audit allows nothing in the default schema and package phases, and only the named hosts when opted in', () => {
	const allowed = (phase: Parameters<typeof isAllowedHost>[0], host: string) => isAllowedHost(phase, host);
	assert.deepStrictEqual({
		phases: PHASES.length,
		schemaDefault: allowed('schema', SCHEMA_HOST),
		packagesDefault: allowed('packages', 'registry.npmjs.org'),
		schemaOptIn: [allowed('schemaOptIn', SCHEMA_HOST), allowed('schemaOptIn', 'registry.npmjs.org')],
		packagesOptIn: [allowed('packagesOptIn', 'registry.npmjs.org'), allowed('packagesOptIn', SCHEMA_HOST)],
		schemaStoreOnlyWhenOptedIn: ['www.schemastore.org', 'json.schemastore.org'].map(host => [allowed('packages', host), allowed('schema', host), allowed('packagesOptIn', host)]),
		askedStillOpenVsx: allowed('asked', 'open-vsx.org'),
		okWhenDefaultsQuietAndControlSeen: optInRecord('npm package lookups', [], ['registry.npmjs.org']).ok,
		failsWhenDefaultSendsAnything: optInRecord('npm package lookups', ['registry.npmjs.org'], ['registry.npmjs.org']).ok,
		failsWhenOnlyTheSchemaHostWasSeenForPackages: optInRecord('npm package lookups', [], ['www.schemastore.org']).ok,
		failsWhenTheControlSawNothing: optInRecord('json schema download', [], []).ok,
		failsOnAnUnexpectedHostWhenOptedIn: optInRecord('json schema download', [], ['elsewhere.example']).ok,
	}, {
		phases: 7,
		schemaDefault: false,
		packagesDefault: false,
		schemaOptIn: [true, false],
		packagesOptIn: [true, false],
		schemaStoreOnlyWhenOptedIn: [[false, false, true], [false, false, true]],
		askedStillOpenVsx: true,
		okWhenDefaultsQuietAndControlSeen: true,
		failsWhenDefaultSendsAnything: false,
		failsWhenOnlyTheSchemaHostWasSeenForPackages: false,
		failsWhenTheControlSawNothing: false,
		failsOnAnUnexpectedHostWhenOptedIn: false,
	});
});
