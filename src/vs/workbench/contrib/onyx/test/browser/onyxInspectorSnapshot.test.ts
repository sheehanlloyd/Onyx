/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { describePromptSnapshot } from '../../common/onyxInspectorSnapshot.js';

const HEAD = '3f2a9c41d07be5a8e6c1f0b9d2e4a7c5b8f1e0d3';
const MODEL = 'onyx:127.0.0.1:11434/qwen2.5-coder:7b';
const prompt = (turn: number | undefined, model: string | undefined, user: string) => ({
	...(turn !== undefined ? { turn } : {}),
	...(model !== undefined ? { model } : {}),
	tools: ['readFile', 'editFile'],
	messages: [{ role: 0, content: [{ type: 'text', value: 'system prompt' }] }, { role: 1, content: [{ type: 'text', value: user }] }],
});

/**
 * What the Inspector shows for each `promptSnapshot` a run journals. The
 * agent loop journals two kinds under that name: the prompt of every turn,
 * and once per run the commit the run started from (`resumeMeta`), which a
 * later resume compares with the workspace. Only the first is a turn.
 */
suite('OnyxInspectorSnapshot', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	const shown = (data: unknown) => {
		const entry = describePromptSnapshot(data);
		return entry.kind === 'prompt' ? `prompt | ${entry.header} | ${entry.tools.length} tools | ${entry.messages.length} messages` : `${entry.kind} | ${entry.line}`;
	};

	test('a fresh run and a resumed run: the commit each started from is a labelled line, not a turn, and every turn names its number and model', () => {
		const fresh = [{ resumeMeta: { head: HEAD } }, prompt(1, MODEL, 'Fix the off-by-one in range()'), prompt(2, MODEL, 'Fix the off-by-one in range()')];
		const resumed = [{ resumeMeta: { head: HEAD } }, prompt(1, MODEL, 'Continue the interrupted run "Fix the off-by-one in range()".')];
		assert.deepStrictEqual({ fresh: fresh.map(shown), resumed: resumed.map(shown) }, {
			fresh: [
				`start | The run started from commit ${HEAD}.`,
				`prompt | Turn 1 → ${MODEL} | 2 tools | 2 messages`,
				`prompt | Turn 2 → ${MODEL} | 2 tools | 2 messages`,
			],
			resumed: [
				`start | The run started from commit ${HEAD}.`,
				`prompt | Turn 1 → ${MODEL} | 2 tools | 2 messages`,
			],
		});
	});

	test('nothing is labelled with a placeholder: a field the journal lacks is left out, not shown as "?"', () => {
		const labels = [
			{ resumeMeta: { head: HEAD } },
			{ resumeMeta: {} },
			prompt(3, undefined, 'a'),
			prompt(undefined, MODEL, 'b'),
			prompt(undefined, undefined, 'c'),
			undefined,
		].map(shown);
		assert.deepStrictEqual({ labels, placeholders: labels.filter(label => label.includes('?')) }, {
			labels: [
				`start | The run started from commit ${HEAD}.`,
				'start | The run recorded no commit to start from.',
				'prompt | Turn 3 | 2 tools | 2 messages',
				`prompt | Prompt sent to ${MODEL} | 2 tools | 2 messages`,
				'prompt | Prompt snapshot | 2 tools | 2 messages',
				'prompt | Prompt snapshot | 0 tools | 0 messages',
			],
			placeholders: [],
		});
	});
});
