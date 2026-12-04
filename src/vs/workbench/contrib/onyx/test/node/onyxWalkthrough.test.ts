/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { readFileSync } from 'fs';
import { FileAccess } from '../../../../../base/common/network.js';
import { join } from '../../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';

/**
 * The Onyx walkthrough (extensions/theme-onyx): its marks legend and its steps,
 * read from the files the extension ships.
 */
suite('OnyxWalkthrough', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	const repoRoot = join(FileAccess.asFileUri('').fsPath, '..');
	const read = (path: string) => readFileSync(join(repoRoot, path), 'utf8');

	/** The narrowest an SVG step medium is drawn (`min-width` in gettingStartedDetailsRenderer.ts's renderSVG). */
	const narrowestSvgWidth = 350;

	test('the marks legend is drawn at reading size, with the marks and words the product uses', () => {
		const svg = read('extensions/theme-onyx/media/marks.svg');
		const viewBoxWidth = Number(/viewBox="0 0 (?<width>[\d.]+) /.exec(svg)?.groups?.width);
		const fontSizes = [...svg.matchAll(/font-size="(?<size>[\d.]+)"/g)].map(match => Number(match.groups!.size));
		const smallestTextPx = Math.min(...fontSizes) * narrowestSvgWidth / viewBoxWidth;
		assert.deepStrictEqual({
			smallestTextIsReadable: smallestTextPx >= 11.5,
			names: [...svg.matchAll(/font-weight="600"[^>]*>(?<name>[^<]+)</g)].map(match => match.groups!.name),
			saysRefused: /refused/i.test(svg),
			proposedIsADashedAccentRing: /<circle[^>]*stroke="var\(--vscode-onyx-accent\)"[^>]*stroke-dasharray/.test(svg),
			acceptedIsInk: /<circle[^>]*fill="var\(--vscode-onyx-ink/.test(svg),
			deniedIsASlashedCircle: /<circle[^>]*fill="none"[^>]*stroke="var\(--vscode-onyx-error\)"[^>]*\/><line[^>]*stroke="var\(--vscode-onyx-error\)"/.test(svg),
			solidErrorDisc: /<circle[^>]*fill="var\(--vscode-onyx-error\)"/.test(svg),
		}, {
			smallestTextIsReadable: true,
			names: ['Proposed', 'Accepted', 'Verified', 'Denied', 'Not checked'],
			saysRefused: false,
			proposedIsADashedAccentRing: true,
			acceptedIsInk: true,
			deniedIsASlashedCircle: true,
			solidErrorDisc: false,
		});
	});

	test('every step says what it needs in its own description, so a narrow editor that hides the media loses nothing', () => {
		// The walkthrough hides step media when the editor is 950 px wide or less (gettingStarted.ts, width-semi-constrained),
		// which is the default editor width with the chat open.
		const nls: Record<string, string> = JSON.parse(read('extensions/theme-onyx/package.nls.json'));
		const manifest = JSON.parse(read('extensions/theme-onyx/package.json'));
		const steps: { id: string; description: string }[] = manifest.contributes.walkthroughs[0].steps;
		const description = (id: string) => nls[steps.find(step => step.id === id)!.description.replace(/%/g, '')];
		const says = (id: string, phrases: string[]) => phrases.filter(phrase => !description(id).includes(phrase));
		assert.deepStrictEqual({
			marks: says('onyx.marks', ['Proposed', 'dashed', 'Accepted', 'ink', 'Verified', 'Denied', 'slash', 'Not checked', 'dotted']),
			firstProposal: says('onyx.firstProposal', ['⌘I', 'dashed', 'Accept', '(command:onyx.openSampleProposal)']),
			runtime: says('onyx.runtime', ['Ollama', '(command:onyx.showLocalRuntimes)']),
			measure: says('onyx.measure', ['(command:onyx.measureModel)', '(command:onyx.manageModels)']),
		}, { marks: [], firstProposal: [], runtime: [], measure: [] });
	});
});
