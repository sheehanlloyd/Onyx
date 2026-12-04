/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { ONYX_OPEN_SAMPLE_PROPOSAL_COMMAND_ID, SAMPLE_PROPOSAL_CURSOR_LINE, sampleProposalContents } from '../../browser/onboarding/onyxFirstProposal.js';
import { runtimesFoundHeadline, runtimeStateLabel } from '../../browser/onboarding/onyxRuntimeStep.js';
import { CommandsRegistry } from '../../../../../platform/commands/common/commands.js';

suite('OnyxOnboarding', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('the headline names every runtime that answered, not just the first', () => {
		const ollama = { displayName: 'Ollama', host: 'localhost:11434', modelCount: 3 };
		const lmStudio = { displayName: 'LM Studio', host: 'localhost:1234', modelCount: 3 };
		const llamacpp = { displayName: 'llama.cpp', host: 'localhost:8080', modelCount: 1 };
		// Found live: with Ollama and LM Studio both up, the step said
		// "Ollama is running — 6 models ready", crediting LM Studio's three
		// models to Ollama. The separator is the house middle dot, not a dash.
		assert.deepStrictEqual({
			one: runtimesFoundHeadline([ollama]),
			oneModel: runtimesFoundHeadline([{ ...ollama, modelCount: 1 }]),
			two: runtimesFoundHeadline([ollama, lmStudio]),
			three: runtimesFoundHeadline([ollama, lmStudio, llamacpp]),
		}, {
			one: 'Ollama · 3 models ready',
			oneModel: 'Ollama · 1 model ready',
			two: 'Ollama and LM Studio · 6 models ready',
			three: '3 local runtimes · 7 models ready',
		});
	});

	test('every runtime state mark carries a word, so the state is never shape or colour alone', () => {
		assert.deepStrictEqual({
			probing: runtimeStateLabel('probing'),
			found: runtimeStateLabel('found'),
			none: runtimeStateLabel('none'),
		}, {
			probing: 'Looking',
			found: 'Ready',
			none: 'Not found',
		});
	});

	test('the first proposal starts from a registered command and a sample with one obvious bug, the cursor inside it', () => {
		const lines = sampleProposalContents().split('\n');
		assert.deepStrictEqual({
			registered: !!CommandsRegistry.getCommand(ONYX_OPEN_SAMPLE_PROPOSAL_COMMAND_ID),
			commandId: ONYX_OPEN_SAMPLE_PROPOSAL_COMMAND_ID,
			bug: lines.filter(line => line.includes('i <= numbers.length')).length,
			cursorLine: lines[SAMPLE_PROPOSAL_CURSOR_LINE - 1],
		}, {
			registered: true,
			commandId: 'onyx.openSampleProposal',
			bug: 1,
			cursorLine: '\tlet total = 0;',
		});
	});
});
