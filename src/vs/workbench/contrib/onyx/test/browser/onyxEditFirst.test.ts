/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { applyEditFirstForOneRun, asksForEditFirst, editFirstOfferText, editFirstRequestMetadata, editFirstUnavailable, IOnyxEditFirstFacts, isExplicitEditRequest, ONYX_EDIT_FIRST_MEASURED_MODEL, ONYX_ONE_RUN_PROTOCOL_KEY } from '../../common/onyxEditFirst.js';
import { deriveHarnessConfig, describeHarnessRecord, harnessConfigHash, IOnyxHarnessConfig, resolveHarnessConfig } from '../../common/onyxHarnessConfig.js';
import { IOnyxModelProfile } from '../../common/onyxTypes.js';

const PROFILE = { promptStyle: 'compact', contextLength: 16_384, maxTools: 8, toolCallQuality: 0.2 } as IOnyxModelProfile;
const DEFAULT: IOnyxHarnessConfig = deriveHarnessConfig(PROFILE, { runtimeEnforcesSchema: true });
const OFFERED: IOnyxEditFirstFacts = { request: 'Fix the off-by-one in src/range.ts', model: { ...ONYX_EDIT_FIRST_MEASURED_MODEL }, runtimeEnforcesSchema: true };

/**
 * "Try Edit-First for This Request" (`onyxEditFirst.ts`): when it is
 * offered, what one run gets, and that a packaged build can reach this one
 * configuration through it and no other.
 */
suite('OnyxEditFirst', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('offered only for a change asked for, on the measured 7B, on a runtime that enforces a schema: each condition false in turn withdraws it', () => {
		const model = OFFERED.model!;
		const cases: Record<string, IOnyxEditFirstFacts> = {
			allHold: OFFERED,
			aQuestion: { ...OFFERED, request: 'Why does range() skip the last value?' },
			anotherModel: { ...OFFERED, model: { ...model, id: 'qwen2.5-coder:14b' } },
			otherWeights: { ...OFFERED, model: { ...model, digest: '9ec8897f747e246e970bc5cfdda85d22f1123dc2e3d34978a010a75968716849' } },
			noDigest: { ...OFFERED, model: { ...model, digest: undefined } },
			otherRuntime: { ...OFFERED, model: { ...model, runtime: 'lmstudio' } },
			otherRuntimeVersion: { ...OFFERED, model: { ...model, runtimeVersion: '0.34.0' } },
			auto: { ...OFFERED, model: undefined },
			noSchema: { ...OFFERED, runtimeEnforcesSchema: false },
		};
		assert.deepStrictEqual(Object.fromEntries(Object.entries(cases).map(([name, facts]) => [name, editFirstUnavailable(facts) ?? 'offered'])), {
			allHold: 'offered',
			aQuestion: 'the request does not ask for a change',
			anotherModel: 'edit-first was measured on qwen2.5-coder:7b (dae161e27b0e, ollama 0.33.0) only, and this is not that model',
			otherWeights: 'edit-first was measured on qwen2.5-coder:7b (dae161e27b0e, ollama 0.33.0) only, and this is not that model',
			noDigest: 'edit-first was measured on qwen2.5-coder:7b (dae161e27b0e, ollama 0.33.0) only, and this is not that model',
			otherRuntime: 'edit-first was measured on qwen2.5-coder:7b (dae161e27b0e, ollama 0.33.0) only, and this is not that model',
			otherRuntimeVersion: 'edit-first was measured on qwen2.5-coder:7b (dae161e27b0e, ollama 0.33.0) only, and this is not that model',
			auto: 'edit-first was measured on qwen2.5-coder:7b (dae161e27b0e, ollama 0.33.0) only, and this is not that model',
			noSchema: 'the model\'s runtime does not enforce the schema edit-first decodes against',
		});
	});

	test('an explicit edit request opens with a verb that asks for a change; a question about code is not one', () => {
		const requests = ['Fix the off-by-one in range()', 'add a test for clamp', 'Please rename total to sum', 'Can you update the README?', 'Implement parseArgs', 'What does fix() do?', 'Why does this fail?', 'Explain the change set', 'fixture data looks wrong', ''];
		assert.deepStrictEqual(requests.map(request => isExplicitEditRequest(request)), [true, true, true, true, true, false, false, false, false, false]);
	});

	test('only the one metadata value asks for it; nothing else a request carries does', () => {
		assert.deepStrictEqual([
			editFirstRequestMetadata(),
			asksForEditFirst(editFirstRequestMetadata()),
			asksForEditFirst(undefined),
			asksForEditFirst({}),
			asksForEditFirst({ [ONYX_ONE_RUN_PROTOCOL_KEY]: 'native' }),
			asksForEditFirst({ [ONYX_ONE_RUN_PROTOCOL_KEY]: 'constrained-envelope' }),
			asksForEditFirst({ [ONYX_ONE_RUN_PROTOCOL_KEY]: true }),
			asksForEditFirst({ toolCallProtocol: 'constrained-edit-first' }),
		], [{ onyxOneRunProtocol: 'constrained-edit-first' }, true, false, false, false, false, false, false]);
	});

	test('a packaged build reaches this one configuration through it and no other: only the tool-call protocol changes, a lab manifest stays refused, and what was refused is still recorded', () => {
		const labRequest = { manifest: '2026-11-21-packaged-smoke', name: 'one-turn', configuration: { turnCap: 1, toolCallProtocol: 'native', maxTools: 2 } };
		const packaged = applyEditFirstForOneRun(resolveHarnessConfig(DEFAULT, labRequest, 'packaged'), undefined);
		const plainPackaged = applyEditFirstForOneRun(resolveHarnessConfig(DEFAULT, undefined, 'packaged'), undefined);
		const changed = (configuration: IOnyxHarnessConfig) => Object.fromEntries(Object.entries(configuration).filter(([key, value]) => DEFAULT[key as keyof IOnyxHarnessConfig] !== value));
		assert.deepStrictEqual({
			packaged: { changed: changed(packaged.configuration), source: packaged.source, hash: packaged.hash === harnessConfigHash(packaged.configuration), refused: packaged.refused, requested: packaged.requested, oneRun: packaged.oneRun },
			plainPackaged: { changed: changed(plainPackaged.configuration), source: plainPackaged.source, oneRun: plainPackaged.oneRun },
		}, {
			packaged: {
				changed: { toolCallProtocol: 'constrained-edit-first' }, source: 'one-run', hash: true,
				refused: 'a lab configuration is accepted only by a development build; this is a packaged build', requested: { manifest: '2026-11-21-packaged-smoke', name: 'one-turn' },
				oneRun: { protocol: 'constrained-edit-first', defaultHash: harnessConfigHash(DEFAULT), applied: true },
			},
			plainPackaged: { changed: { toolCallProtocol: 'constrained-edit-first' }, source: 'one-run', oneRun: { protocol: 'constrained-edit-first', defaultHash: harnessConfigHash(DEFAULT), applied: true } },
		});
	});

	test('not applied, the run keeps what it would have had and says why; a lab configuration in force is left as it is', () => {
		const lab = resolveHarnessConfig(DEFAULT, { manifest: 'm', name: 'arm', configuration: { turnCap: 3 } }, 'development');
		const unavailable = applyEditFirstForOneRun(resolveHarnessConfig(DEFAULT, undefined, 'development'), 'the request does not ask for a change');
		const underLab = applyEditFirstForOneRun(lab, undefined);
		assert.deepStrictEqual({
			unavailable: { same: unavailable.configuration === DEFAULT, source: unavailable.source, oneRun: unavailable.oneRun },
			underLab: { same: underLab.configuration === lab.configuration, source: underLab.source, oneRun: underLab.oneRun },
		}, {
			unavailable: { same: true, source: 'default', oneRun: { protocol: 'constrained-edit-first', defaultHash: harnessConfigHash(DEFAULT), applied: false, reason: 'the request does not ask for a change' } },
			underLab: { same: true, source: 'lab', oneRun: { protocol: 'constrained-edit-first', defaultHash: lab.hash, applied: false, reason: 'a lab configuration is in force in this window' } },
		});
	});

	test('the Inspector says which configuration a run used, from its trace header', () => {
		const applied = applyEditFirstForOneRun(resolveHarnessConfig(DEFAULT, undefined, 'packaged'), undefined);
		const record = (harness: typeof applied) => ({ configurationHash: harness.hash, configuration: { ...harness.configuration }, source: harness.source, ...(harness.oneRun ? { oneRun: harness.oneRun } : {}) });
		assert.deepStrictEqual({
			oneRun: describeHarnessRecord(record(applied)),
			standard: describeHarnessRecord(record(resolveHarnessConfig(DEFAULT, undefined, 'packaged'))),
			notUsed: describeHarnessRecord(record(applyEditFirstForOneRun(resolveHarnessConfig(DEFAULT, undefined, 'packaged'), 'a retry runs with the default protocol'))),
		}, {
			oneRun: [`Configuration: edit-first for this request only. Tool-call protocol constrained-edit-first, hash ${applied.hash}; the default's hash is ${harnessConfigHash(DEFAULT)}.`],
			standard: [`Configuration: default. Tool-call protocol constrained-envelope, hash ${harnessConfigHash(DEFAULT)}.`],
			notUsed: [`Configuration: default. Tool-call protocol constrained-envelope, hash ${harnessConfigHash(DEFAULT)}.`, 'Edit-first was asked for and not used: a retry runs with the default protocol.'],
		});
	});

	test('the offer says what was measured and promises nothing', () => {
		const text = editFirstOfferText();
		assert.deepStrictEqual({
			measured: text.includes('On this project\'s 33 held-out tasks, qwen2.5-coder:7b solved 0 with the default protocol and 13 with edit-first, on one machine.'),
			stillAProposal: text.includes('the edit is still a proposal for you to review'),
			oneRequest: text.includes('The next request uses the default protocol again.'),
			promises: /\b(better|recommended|faster|best|improve)/i.test(text),
		}, { measured: true, stillAProposal: true, oneRequest: true, promises: false });
	});
});
