/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { TestInstantiationService } from '../../../../../platform/instantiation/test/common/instantiationServiceMock.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { TestNotificationService } from '../../../../../platform/notification/test/common/testNotificationService.js';
import { IOnyxRuntimeService } from '../../../../../platform/onyxRuntime/common/onyxRuntime.js';
import { IProgressService } from '../../../../../platform/progress/common/progress.js';
import { IQuickInputService } from '../../../../../platform/quickinput/common/quickInput.js';
import { IOnyxSpeculativeService } from '../../browser/compute/onyxSpeculativeService.js';
import { IOnyxModelService } from '../../browser/model/onyxLanguageModelProvider.js';
import { IOnyxDatasheetService } from '../../browser/models/onyxDatasheetService.js';
import { OnyxModelLibrary } from '../../browser/models/onyxModelLibrary.js';

suite('OnyxModelLibrary', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	test('opening the library discovers with the configured endpoints, so it does not make one vanish from discovery', async () => {
		const discoveredWith: (readonly string[])[] = [];
		const instantiationService = store.add(new TestInstantiationService());
		instantiationService.stub(IConfigurationService, new TestConfigurationService({ onyx: { endpoints: [{ baseUrl: 'http://127.0.0.1:11434/v1' }, { baseUrl: 'http://10.0.0.5:8000' }] } }));
		instantiationService.stub(IOnyxRuntimeService, {
			_serviceBrand: undefined,
			getMachineProfile: async () => ({ totalMemoryBytes: 34_359_738_368, freeMemoryBytes: 1_000_000, cpuModel: 'Apple M3 Max', cpuCount: 14, arch: 'arm64', platform: 'darwin' }),
			discoverRuntimes: async (extraBaseUrls: readonly string[]) => {
				discoveredWith.push(extraBaseUrls);
				return [];
			},
		} as Partial<IOnyxRuntimeService> as IOnyxRuntimeService);
		instantiationService.stub(IOnyxModelService, { _serviceBrand: undefined, getKnownModels: () => [] } as Partial<IOnyxModelService> as IOnyxModelService);
		instantiationService.stub(IQuickInputService, { pick: async () => undefined } as Partial<IQuickInputService> as IQuickInputService);
		instantiationService.stub(IProgressService, {} as IProgressService);
		instantiationService.stub(INotificationService, new TestNotificationService());
		instantiationService.stub(IOnyxSpeculativeService, {} as IOnyxSpeculativeService);
		instantiationService.stub(IOnyxDatasheetService, {} as IOnyxDatasheetService);

		await instantiationService.createInstance(OnyxModelLibrary).show();

		assert.deepStrictEqual(discoveredWith, [['http://127.0.0.1:11434/v1', 'http://10.0.0.5:8000']]);
	});
});
