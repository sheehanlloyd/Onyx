/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { isMacintosh } from '../../../../../base/common/platform.js';
import { localize, localize2 } from '../../../../../nls.js';
import { Action2, registerAction2 } from '../../../../../platform/actions/common/actions.js';
import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';

/** Opens a small untitled file to make a first proposal on; the walkthrough's "Make Your First Proposal" step runs it. */
export const ONYX_OPEN_SAMPLE_PROPOSAL_COMMAND_ID = 'onyx.openSampleProposal';

/** The line of the sample the cursor is put on: inside the function with the bug. */
export const SAMPLE_PROPOSAL_CURSOR_LINE = 5;

/**
 * A short JavaScript file with one obvious bug (the loop reads one past the
 * end, so the average is NaN), and two comment lines saying what to do. It is
 * untitled: nothing is written to disk unless the user saves it. Pure, for tests.
 */
export function sampleProposalContents(): string {
	const shortcut = isMacintosh ? '⌘I' : 'Ctrl+I';
	return [
		`// ${localize('onyx.sample.line1', "A small file to make a first proposal on. Nothing here is saved unless you save it.")}`,
		`// ${localize('onyx.sample.line2', "With the cursor in average, press {0} and ask: fix the bug. Then accept the proposal.", shortcut)}`,
		'',
		'function average(numbers) {',
		'\tlet total = 0;',
		'\tfor (let i = 0; i <= numbers.length; i++) {',
		'\t\ttotal += numbers[i];',
		'\t}',
		'\treturn total / numbers.length;',
		'}',
		'',
		`console.log(average([2, 4, 6])); // ${localize('onyx.sample.expected', "should print 4")}`,
		'',
	].join('\n');
}

registerAction2(class OpenSampleProposalAction extends Action2 {
	constructor() {
		super({
			id: ONYX_OPEN_SAMPLE_PROPOSAL_COMMAND_ID,
			title: localize2('onyx.openSampleProposal', "Rockling: Open a Sample File to Make a First Proposal"),
			f1: true,
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		await accessor.get(IEditorService).openEditor({
			resource: undefined,
			contents: sampleProposalContents(),
			languageId: 'javascript',
			options: {
				pinned: true,
				selection: { startLineNumber: SAMPLE_PROPOSAL_CURSOR_LINE, startColumn: 2, endLineNumber: SAMPLE_PROPOSAL_CURSOR_LINE, endColumn: 2 },
			},
		});
	}
});
