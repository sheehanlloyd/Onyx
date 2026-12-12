/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { planWorkspaceEdits } from '../../common/onyxRefactor.js';

suite('OnyxRefactor planWorkspaceEdits', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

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
});
