/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The phases of the egress audit (run-egress-audit.mts) and what each may contact, kept apart from the runner so
 * that the rule can be unit-tested without a packaged application.
 *
 * The two built-in extensions that reach a host nobody chose get a phase each, run twice:
 *   schema, packages              the shipped defaults. Nothing may be contacted.
 *   schemaOptIn, packagesOptIn    the setting turned on in the user's settings.json. These are the control: they
 *                                 show that the audit can see the request, and record the host contacted, what
 *                                 triggered it and whether typed text leaves.
 */

export type Phase = 'workflow' | 'idle' | 'asked' | 'schema' | 'packages' | 'schemaOptIn' | 'packagesOptIn';

export const PHASES: readonly Phase[] = ['workflow', 'idle', 'asked', 'schema', 'packages', 'schemaOptIn', 'packagesOptIn'];

/** The host a file's `$schema` names, which the JSON language server downloads from once downloads are on. */
export const SCHEMA_HOST = 'schemas.onyx-egress-audit.invalid';

/** The text typed into a package.json's dependencies, which the npm extension puts in a registry search. */
export const PACKAGE_PROBE = 'onyxegressprobe';

const OPEN_VSX_AND_GITHUB = (host: string) => host === 'open-vsx.org' || host.endsWith('.open-vsx.org') || host === 'openvsx.eclipsecontent.org' || host === 'api.github.com';

/** Whether `host` may be contacted during `phase`. Loopback is never passed here. */
export function isAllowedHost(phase: Phase, host: string): boolean {
	switch (phase) {
		case 'asked':
			return OPEN_VSX_AND_GITHUB(host);
		case 'schemaOptIn':
			return host === SCHEMA_HOST;
		case 'packagesOptIn':
			// The same window has json.schemaDownload.enable on, and package.json has a built-in schema on
			// www.schemastore.org whose parts (eslintrc, prettierrc and the rest) are on json.schemastore.org.
			return host === 'registry.npmjs.org' || host === 'registry.npmjs.com' || host === 'www.schemastore.org' || host === 'json.schemastore.org';
		default:
			return false;
	}
}

export interface IOptInRecord {
	readonly feature: 'json schema download' | 'npm package lookups';
	readonly trigger: string;
	/** Hosts contacted with the setting off, which must be none. */
	readonly hostsWithDefaults: readonly string[];
	/** Hosts contacted with the setting on. */
	readonly hostsWhenOptedIn: readonly string[];
	readonly typedTextLeaves: string;
}

/**
 * The record of one feature from the hosts seen in its two phases. `ok` is true when the default phase saw
 * nothing and the opt-in phase saw the expected host, so a blind observer cannot pass.
 */
export function optInRecord(feature: IOptInRecord['feature'], hostsWithDefaults: readonly string[], hostsWhenOptedIn: readonly string[]): IOptInRecord & { readonly ok: boolean } {
	const schema = feature === 'json schema download';
	const expected = (host: string) => isAllowedHost(schema ? 'schemaOptIn' : 'packagesOptIn', host);
	const registry = (host: string) => host.startsWith('registry.npmjs.');
	return {
		feature,
		trigger: schema
			? 'opening a JSON file whose $schema names a remote URL, with json.schemaDownload.enable on'
			: `typing a package name inside "dependencies" of a package.json, with npm.fetchOnlinePackageInfo on`,
		hostsWithDefaults,
		hostsWhenOptedIn,
		typedTextLeaves: schema
			? 'no typed text: the file\'s own $schema URL is requested'
			: 'yes, when on: the name typed so far is in the search URL (extensions/npm packageJSONContribution.ts); the proxy sees only the host of the TLS connection, so the audit cannot show the content',
		ok: hostsWithDefaults.length === 0 && hostsWhenOptedIn.length > 0 && hostsWhenOptedIn.every(expected) && (schema || hostsWhenOptedIn.some(registry)),
	};
}
