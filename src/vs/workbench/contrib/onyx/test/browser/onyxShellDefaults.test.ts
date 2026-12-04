/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { isMacintosh } from '../../../../../base/common/platform.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { isAccountsActionVisible } from '../../../../browser/parts/globalCompositeBar.js';
import { StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';
import { TestStorageService } from '../../../../test/common/workbenchTestServices.js';
import { Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../../platform/configuration/common/configurationRegistry.js';
import { Registry } from '../../../../../platform/registry/common/platform.js';
import { ITOCEntry, tocData } from '../../../preferences/browser/settingsLayout.js';
import { settingKeyToDisplayFormat } from '../../../preferences/browser/settingsTreeModels.js';
import product from '../../../../../platform/product/common/product.js';
import { OnyxSettingId, ROCKLING_MAC_EDITOR_FONT_FAMILY } from '../../common/onyxConfiguration.js';

/**
 * The shell's defaults (docs/brand/specs/shell.md, d1, d2 and b1) and where
 * the product's own settings appear. Read from the registries, so these fail
 * the moment a merge drops an override or a new setting has no section.
 */
suite('OnyxShellDefaults', () => {

	const store = ensureNoDisposablesAreLeakedInTestSuite();

	const registry = Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration);

	function shippedDefault(key: string): unknown {
		return registry.getConfigurationDefaultsOverrides().get(key)?.value;
	}

	test('the window follows the system appearance, menus are solid, and macOS code is set in the system monospace', () => {
		assert.deepStrictEqual({
			autoDetectColorScheme: shippedDefault('window.autoDetectColorScheme'),
			frostedGlass: shippedDefault('workbench.modernUIFrostedGlass'),
			editorFontFamily: shippedDefault('editor.fontFamily'),
		}, {
			autoDetectColorScheme: true,
			frostedGlass: false,
			// Only on macOS: elsewhere upstream's per-platform default stands.
			editorFontFamily: isMacintosh ? ROCKLING_MAC_EDITOR_FONT_FAMILY : undefined,
		});
		assert.ok(ROCKLING_MAC_EDITOR_FONT_FAMILY.startsWith('ui-monospace, Menlo'));
	});

	test('a Rockling setting is labelled with the product\'s name, not the id\'s first word', () => {
		assert.deepStrictEqual({
			strictLocal: settingKeyToDisplayFormat('onyx.inference.strictLocal'),
			endpoints: settingKeyToDisplayFormat('onyx.endpoints'),
		}, {
			strictLocal: { category: `${product.nameShort} \u203A Inference`, label: 'Strict Local' },
			endpoints: { category: product.nameShort, label: 'Endpoints' },
		});
	});

	test('every Rockling setting is in exactly one section of the Rockling settings page, safest first', () => {
		const rockling = tocData.children!.find(entry => entry.id === 'rockling')!;
		const properties = registry.getConfigurationProperties();
		const productSettings = Object.keys(properties).filter(key => key.startsWith('onyx.'));

		const matches = (pattern: string, key: string) => pattern.endsWith('*') ? key.startsWith(pattern.slice(0, -1)) : key === pattern;
		const sectionsOf = (key: string) => rockling.children!.filter((section: ITOCEntry<string>) => section.settings!.some(pattern => matches(pattern, key))).map(section => section.id);
		const bySection: Record<string, string[]> = {};
		for (const key of productSettings) {
			const sections = sectionsOf(key);
			assert.strictEqual(sections.length, 1, `${key} is in ${sections.length} sections`);
			(bySection[sections[0]] ??= []).push(key);
		}
		for (const keys of Object.values(bySection)) {
			keys.sort((a, b) => (properties[a].order ?? Infinity) - (properties[b].order ?? Infinity));
		}

		assert.deepStrictEqual({
			position: tocData.children!.indexOf(rockling),
			ownNode: Object.keys(registry.getConfigurations().find(node => node.id === 'rockling')?.properties ?? {}).sort(),
			privacyFirst: bySection['rockling/privacy'].slice(0, 3),
			approvals: bySection['rockling/approvals'],
		}, {
			position: 0,
			ownNode: [...productSettings].sort(),
			privacyFirst: [OnyxSettingId.InferenceStrictLocal, OnyxSettingId.InferenceAllowLan, OnyxSettingId.NetworkTools],
			approvals: [OnyxSettingId.TerminalPassEnvironment, OnyxSettingId.VerificationTask],
		});
	});

	test('the Accounts entry starts hidden in this product, upstream keeps it shown, and the user can still show it', () => {
		const untouched = store.add(new TestStorageService());
		const shownByUser = store.add(new TestStorageService());
		shownByUser.store('workbench.activity.showAccounts', true, StorageScope.PROFILE, StorageTarget.USER);
		assert.deepStrictEqual({
			product: isAccountsActionVisible(untouched),
			withoutTheFlag: isAccountsActionVisible(untouched, true),
			shownByUser: isAccountsActionVisible(shownByUser),
		}, {
			product: false,
			withoutTheFlag: true,
			shownByUser: true,
		});
	});
});
