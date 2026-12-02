/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * One datasheet summary from several (Amendment 6): a campaign manifest names one `summary.json` for the
 * models' verified contexts and measured speeds, and the 14B was measured apart from the others. Each
 * section (`datasheets`, `descriptions`, `allocations`, `performance`) is the union of the inputs' by
 * model; a model in two inputs is an error.
 *
 *   node test/onyx/lab/merge-datasheets.mts --out <summary.json> <summary.json> <summary.json> […]
 */

import fs from 'node:fs';
import path from 'node:path';

const outIndex = process.argv.indexOf('--out');
const outFile = outIndex === -1 ? undefined : process.argv[outIndex + 1];
const inputs = process.argv.slice(2).filter((argument, index, all) => argument !== '--out' && all[index - 1] !== '--out');
if (!outFile || inputs.length < 2) {
	console.error('usage: node test/onyx/lab/merge-datasheets.mts --out <summary.json> <summary.json> <summary.json> […]');
	process.exit(2);
}
const merged: Record<string, Record<string, unknown>> = {};
for (const input of inputs) {
	const summary: Record<string, Record<string, unknown>> = JSON.parse(fs.readFileSync(input, 'utf8'));
	for (const [section, byModel] of Object.entries(summary)) {
		merged[section] ??= {};
		for (const [model, value] of Object.entries(byModel ?? {})) {
			if (model in merged[section]) {
				throw new Error(`merge-datasheets: ${model} is in more than one input's ${section}`);
			}
			merged[section][model] = value;
		}
	}
}
fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({ mergedFrom: inputs.map(input => path.relative(process.cwd(), path.resolve(input))), ...merged }, undefined, '\t') + '\n');
console.log(`merge-datasheets: ${Object.keys(merged.datasheets ?? {}).join(', ')} -> ${outFile}`);
