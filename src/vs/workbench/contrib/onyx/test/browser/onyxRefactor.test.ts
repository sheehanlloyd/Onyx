/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { stageRefactorEdits } from '../../browser/refactor/onyxRefactorEngine.js';
import { applyTextEdits, buildNameSuggestionPrompt, parseNameSuggestions, planWorkspaceEdits, renamePlaceholder } from '../../common/onyxRefactor.js';
import { OnyxSimRig } from './sim/onyxSimRig.js';

const CONTENT = ['function old(a) {', '\treturn old2(a) + old(a - 1);', '}'].join('\n');

suite('OnyxRefactor', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	suite('applyTextEdits', () => {

		test('multiple edits in one file apply back-to-front without drift', () => {
			const result = applyTextEdits(CONTENT, [
				{ startLineNumber: 1, startColumn: 10, endLineNumber: 1, endColumn: 13, text: 'renamed' },
				{ startLineNumber: 2, startColumn: 19, endLineNumber: 2, endColumn: 22, text: 'renamed' },
			]);
			assert.deepStrictEqual(result, { kind: 'applied', content: ['function renamed(a) {', '\treturn old2(a) + renamed(a - 1);', '}'].join('\n') });
		});

		test('overlapping and out-of-range edits are rejected, never guessed', () => {
			assert.deepStrictEqual(applyTextEdits(CONTENT, [
				{ startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 10, text: 'x' },
				{ startLineNumber: 1, startColumn: 5, endLineNumber: 1, endColumn: 12, text: 'y' },
			]), { kind: 'error', error: 'the language service produced overlapping edits' });
			assert.deepStrictEqual(applyTextEdits('short', [
				{ startLineNumber: 9, startColumn: 1, endLineNumber: 9, endColumn: 99, text: 'x' },
			]), { kind: 'error', error: 'the language service produced an out-of-range edit' });
		});

		test('property: single-token replacements at random positions round-trip', () => {
			let seed = 7;
			const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
			for (let i = 0; i < 100; i++) {
				const lines = Array.from({ length: 1 + Math.floor(random() * 8) }, (_, l) => `line${l} token${l} end${l}`);
				const content = lines.join('\n');
				const line = 1 + Math.floor(random() * lines.length);
				const col = 1 + Math.floor(random() * lines[line - 1].length);
				const result = applyTextEdits(content, [{ startLineNumber: line, startColumn: col, endLineNumber: line, endColumn: col, text: '#' }]);
				assert.strictEqual(result.kind, 'applied', `iteration ${i}`);
				const applied = result as { kind: 'applied'; content: string };
				assert.strictEqual(applied.content.length, content.length + 1, `iteration ${i}: one char inserted`);
				assert.strictEqual(applied.content.replace('#', ''), content, `iteration ${i}: rest untouched`);
			}
		});
	});

	test('name suggestions parse from messy replies; invalid identifiers and echoes are dropped', () => {
		const reply = [
			'1. `applyDiscount` — says what it does',
			'- computeTotal: shorter',
			'not a suggestion line!',
			'2. bad-name — dashes are not identifiers',
			'oldName — the current name, echoed',
			'extra — beyond the cap',
		].join('\n');
		assert.deepStrictEqual(parseNameSuggestions(reply, 'oldName', 3), [
			{ name: 'applyDiscount', reason: 'says what it does' },
			{ name: 'computeTotal', reason: 'shorter' },
			{ name: 'extra', reason: 'beyond the cap' },
		]);
		assert.strictEqual(parseNameSuggestions('total\ntotal\ntotal', 'x', 3).length, 1);
	});

	test('the naming prompt asks for names, never edits', () => {
		const prompt = buildNameSuggestionPrompt('rename', 'foo', 'typescript', 'const foo = 1;');
		assert.ok(prompt.includes('Suggest 3 better names'));
		assert.ok(prompt.includes('name — short reason'));
	});

	test('a WorkspaceEdit with text edits plus a create still keeps both; rename and delete are listed and never treated as text', () => {
		assert.deepStrictEqual(planWorkspaceEdits([
			{ resource: 'file:///ws/src/a.ts', textEdit: { range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 2 }, text: 'x' } },
			{ newResource: 'file:///ws/src/b.ts' },
			{ oldResource: 'file:///ws/src/c.ts', newResource: 'file:///ws/src/d.ts' },
			{ oldResource: 'file:///ws/src/e.ts' },
			{ oldResource: 'file:///ws/src/f.ts', newResource: 'file:///ws/src/g.ts', options: { copy: true } },
		]), {
			text: [{ resource: 'file:///ws/src/a.ts', textEdit: { range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 2 }, text: 'x' } }],
			creates: [{ newResource: 'file:///ws/src/b.ts' }],
			unsupported: [
				{ entry: { oldResource: 'file:///ws/src/c.ts', newResource: 'file:///ws/src/d.ts' }, kind: 'rename' },
				{ entry: { oldResource: 'file:///ws/src/e.ts' }, kind: 'delete' },
				{ entry: { oldResource: 'file:///ws/src/f.ts', newResource: 'file:///ws/src/g.ts', options: { copy: true } }, kind: 'copy' },
			],
		});
	});

	test('placeholder rename is word-bounded and rejects invalid names', () => {
		const extracted = 'function newFunction() {}\nconst x = newFunction(); // newFunctionOther stays';
		assert.strictEqual(renamePlaceholder(extracted, 'newFunction', 'computeSum'),
			'function computeSum() {}\nconst x = computeSum(); // newFunctionOther stays');
		assert.strictEqual(renamePlaceholder(extracted, 'newFunction', 'not valid!'), extracted);
	});

	test('a refactoring counts only the files the change set kept and says why each other one was not staged; a file with CRLF line endings is staged as the lines that changed, not as every line', () => runWithFakedTimers({ useFakeTimers: true, maxTaskCount: 200_000 }, async () => {
		const files = {
			'src/crlf.ts': ['function old(a) {', '\treturn old(a - 1);', '}', ''].join('\r\n'),
			'src/same.ts': 'const same = 1;\n',
			'src/big.ts': 'const big = 1;\n',
		};
		const rig = new OnyxSimRig({ name: 'refactor-staging', seed: 0, persona: 'well-behaved', prompt: 'not run', files, target: 'src/crlf.ts', turns: [], dialogDefault: 'allow-once', userSteps: [], faults: [] });
		try {
			await rig.prepare();
			const model = async (path: string) => {
				// Opens the file in the editor without changing it.
				await rig.typeInto(path, 1, '');
				return rig.textModel(path)!;
			};
			const staging = await stageRefactorEdits([
				// A rename in a CRLF file: two words on two lines.
				{ path: 'src/crlf.ts', model: await model('src/crlf.ts'), edits: [{ startLineNumber: 1, startColumn: 10, endLineNumber: 1, endColumn: 13, text: 'renamed' }, { startLineNumber: 2, startColumn: 9, endLineNumber: 2, endColumn: 12, text: 'renamed' }] },
				// A rename to the same name: the change set keeps nothing.
				{ path: 'src/same.ts', model: await model('src/same.ts'), edits: [{ startLineNumber: 1, startColumn: 7, endLineNumber: 1, endColumn: 11, text: 'same' }] },
				// An edit too large to review: the change set refuses it.
				{ path: 'src/big.ts', model: await model('src/big.ts'), edits: [{ startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1, text: 'x\n'.repeat(20_001) }] },
			], undefined, rig.changeSet);
			const kept = rig.changeSet.files.get().map(file => `${file.proposal.path}: ${file.hunks.map(hunk => `line ${hunk.originalStart + 1} -${hunk.originalLength} +${hunk.newLines.join('|')}`).join(', ')}`);
			assert.deepStrictEqual({ staging, kept }, {
				staging: {
					kind: 'done',
					staged: ['src/crlf.ts'],
					notStaged: [
						{ path: 'src/same.ts', reason: 'No change for src/same.ts.' },
						{ path: 'src/big.ts', reason: 'Proposal refused for src/big.ts: the file has 2 lines and the proposed content 20003; a proposal is reviewed up to 20000 lines a side. Nothing was staged, and anything already staged for the file is unchanged.' },
					],
				},
				kept: ['src/crlf.ts: line 1 -2 +function renamed(a) {|\treturn renamed(a - 1);'],
			});
		} finally {
			await rig.dispose();
		}
	}));
});
