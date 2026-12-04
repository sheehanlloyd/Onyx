/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { describeTaskKind } from '../../browser/controlPlane/onyxActivityView.js';

/** The chip on a run's row in Agent Activity and the Inspector: what the run was for, in sentence case, never the raw kind. */
suite('OnyxActivityView', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('a run\'s chip names its task in sentence case', () => {
		assert.deepStrictEqual((['chat', 'quick-edit', 'implement', 'debug', 'plan', 'review'] as const).map(describeTaskKind), ['Chat', 'Quick edit', 'Implement', 'Debug', 'Plan', 'Review']);
	});
});
