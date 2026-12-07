/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The end-to-end suite's closing summary repeats every failed check, so a
 * failure is named at the end of the output and not only hundreds of lines up;
 * and the gate finds those lines in a whole output.
 *
 *   node --test test/onyx/checks/e2e-report.test.mts
 */

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { failedCheckLines, failLine, failureSummary } from '../e2e-report.mts';

test('the summary repeats each failed check with its detail, and the count stays the last line', () => {
	const failures = [
		{ name: 'R-15: a running request is cancelled within two seconds', detail: 'took 2.4 s' },
		{ name: 'harness', detail: 'the run aborted: timed out waiting for the chat' },
		{ name: 'a check with no detail' },
	];
	assert.deepStrictEqual(failureSummary(failures, 83).split('\n'), [
		'',
		'failed checks (3):',
		'  FAIL R-15: a running request is cancelled within two seconds — took 2.4 s',
		'  FAIL harness — the run aborted: timed out waiting for the chat',
		'  FAIL a check with no detail',
		'',
		'3 of 83 checks failed',
	]);
});

test('a detail of several lines stays on the FAIL line, so a reader of FAIL lines sees all of it', () => {
	assert.equal(failLine({ name: 'keeping the hunk applies it to the file', detail: '### Result\n{"inBuffer":true,"proposed":true}\n### Ran Playwright code\n' }), '  FAIL keeping the hunk applies it to the file — ### Result ⏎ {"inBuffer":true,"proposed":true} ⏎ ### Ran Playwright code');
});

test('a run with no failure has no failure summary', () => {
	assert.equal(failureSummary([], 83), '');
});

test('the FAIL lines and the abort are found in a whole output, each once, in order, and a passing line is not', () => {
	const failure = { name: 'docs mirror: the page is indexed', detail: 'no result after 10 s' };
	const output = [
		'  ok   first',
		failLine(failure),
		'  ok   FAIL is a word in this check\'s name',
		'',
		'E2E aborted: the window closed',
		...failureSummary([failure], 2).split('\n'),
	].join('\n');
	assert.deepStrictEqual(failedCheckLines(output), [
		'FAIL docs mirror: the page is indexed — no result after 10 s',
		'E2E aborted: the window closed',
	]);
});
