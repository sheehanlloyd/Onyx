/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { refineServiceDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { Event } from '../../../../base/common/event.js';
import { Color } from '../../../../base/common/color.js';
import { IColorTheme, IThemeService, IFileIconTheme, IProductIconTheme } from '../../../../platform/theme/common/themeService.js';
import { ConfigurationTarget } from '../../../../platform/configuration/common/configuration.js';
import { isBoolean, isString } from '../../../../base/common/types.js';
import { IconContribution, IconDefinition } from '../../../../platform/theme/common/iconRegistry.js';
import { ColorScheme, ThemeTypeSelector } from '../../../../platform/theme/common/theme.js';
import { IDisposable } from '../../../../base/common/lifecycle.js';

export const IWorkbenchThemeService = refineServiceDecorator<IThemeService, IWorkbenchThemeService>(IThemeService);

export const THEME_SCOPE_OPEN_PAREN = '[';
export const THEME_SCOPE_CLOSE_PAREN = ']';
export const THEME_SCOPE_WILDCARD = '*';

export const themeScopeRegex = /\[(.+?)\]/g;

export enum ThemeSettings {
	COLOR_THEME = 'workbench.colorTheme',
	FILE_ICON_THEME = 'workbench.iconTheme',
	PRODUCT_ICON_THEME = 'workbench.productIconTheme',
	COLOR_CUSTOMIZATIONS = 'workbench.colorCustomizations',
	TOKEN_COLOR_CUSTOMIZATIONS = 'editor.tokenColorCustomizations',
	SEMANTIC_TOKEN_COLOR_CUSTOMIZATIONS = 'editor.semanticTokenColorCustomizations',

	PREFERRED_DARK_THEME = 'workbench.preferredDarkColorTheme',
	PREFERRED_LIGHT_THEME = 'workbench.preferredLightColorTheme',
	PREFERRED_HC_DARK_THEME = 'workbench.preferredHighContrastColorTheme', /* id kept for compatibility reasons */
	PREFERRED_HC_LIGHT_THEME = 'workbench.preferredHighContrastLightColorTheme',
	DETECT_COLOR_SCHEME = 'window.autoDetectColorScheme',
	DETECT_HC = 'window.autoDetectHighContrast',

	SYSTEM_COLOR_THEME = 'window.systemColorTheme'
}

export namespace ThemeSettingDefaults {
	export const COLOR_THEME_DARK = 'Onyx Dark';
	export const COLOR_THEME_LIGHT = 'Onyx Light';
	export const COLOR_THEME_HC_DARK = 'Onyx Dark High Contrast';
	export const COLOR_THEME_HC_LIGHT = 'Onyx Light High Contrast';

	export const FILE_ICON_THEME = 'vs-seti';
	export const PRODUCT_ICON_THEME = 'Default';
}

/**
 * Migrates legacy theme settings IDs to their current equivalents.
 * Theme IDs were simplified: "Default" prefix was removed from built-in themes,
 * and "Experimental" prefix was replaced when VS Code themes became GA.
 */
export function migrateThemeSettingsId(settingsId: string): string {
	switch (settingsId) {
		case 'Default Dark Modern': return 'Dark Modern';
		case 'Default Light Modern': return 'Light Modern';
		case 'Default Dark+': return 'Dark+';
		case 'Default Light+': return 'Light+';
		case 'Experimental Dark':
		case 'VS Code Dark':
			return ThemeSettingDefaults.COLOR_THEME_DARK;
		case 'Experimental Light':
		case 'VS Code Light':
			return ThemeSettingDefaults.COLOR_THEME_LIGHT;
	}
	return settingsId;
}

/**
 * First-paint colours for the default themes, used until the theme file has loaded. They are the values of
 * `extensions/theme-touchstone/themes/onyx-{dark,light}-color-theme.json` for these keys, so the first frame is
 * already Onyx. Keys the theme leaves unset are left out here too, so they take the same registry default.
 */
export const COLOR_THEME_DARK_INITIAL_COLORS = {
	'activityBar.activeBorder': '#E8E2D8',
	'activityBar.background': '#11100F',
	'activityBar.border': '#2C2926',
	'activityBar.foreground': '#E8E2D8',
	'activityBar.inactiveForeground': '#999287',
	'activityBarBadge.background': '#302D2A',
	'activityBarBadge.foreground': '#F6F2EA',
	'badge.background': '#302D2A',
	'badge.foreground': '#F6F2EA',
	'button.background': '#E8E2D8',
	'button.border': '#00000000',
	'button.foreground': '#161514',
	'button.hoverBackground': '#F6F2EA',
	'button.secondaryBackground': '#1C1A18',
	'button.secondaryForeground': '#E8E2D8',
	'button.secondaryHoverBackground': '#302D2A',
	'chat.slashCommandBackground': '#7EAFD826',
	'chat.slashCommandForeground': '#93BDE0',
	'chat.editedFileForeground': '#E8B455',
	'checkbox.background': '#1C1A18',
	'checkbox.border': '#423E39',
	'debugToolBar.background': '#201E1C',
	'descriptionForeground': '#999287',
	'dropdown.background': '#1C1A18',
	'dropdown.border': '#2C2926',
	'dropdown.foreground': '#E8E2D8',
	'dropdown.listBackground': '#201E1C',
	'editor.background': '#161514',
	'editor.findMatchBackground': '#EE8A4E4D',
	'editor.foreground': '#E8E2D8',
	'editor.inactiveSelectionBackground': '#7EAFD821',
	'editor.selectionHighlightBackground': '#7EAFD826',
	'editorGroup.border': '#2C2926',
	'editorGroupHeader.tabsBackground': '#11100F',
	'editorGroupHeader.tabsBorder': '#2C2926',
	'editorGutter.addedBackground': '#5DC08E',
	'editorGutter.deletedBackground': '#EF6F78',
	'editorGutter.modifiedBackground': '#7EAFD8',
	'editorIndentGuide.activeBackground1': '#423E39',
	'editorIndentGuide.background1': '#2C2926',
	'editorLineNumber.activeForeground': '#BDB6AB',
	'editorLineNumber.foreground': '#57524C',
	'editorOverviewRuler.border': '#00000000',
	'editorWidget.background': '#201E1C',
	'errorForeground': '#EF6F78',
	'focusBorder': '#7EAFD8',
	'foreground': '#E8E2D8',
	'icon.foreground': '#BDB6AB',
	'input.background': '#1C1A18',
	'input.border': '#2C2926',
	'input.foreground': '#E8E2D8',
	'input.placeholderForeground': '#999287',
	'inputOption.activeBackground': '#7EAFD826',
	'inputOption.activeBorder': '#7EAFD8',
	'keybindingLabel.foreground': '#BDB6AB',
	'list.activeSelectionIconForeground': '#F6F2EA',
	'list.dropBackground': '#7EAFD821',
	'menu.background': '#201E1C',
	'menu.border': '#2C2926',
	'menu.foreground': '#E8E2D8',
	'menu.selectionBackground': '#302D2A',
	'menu.separatorBackground': '#2C2926',
	'notificationCenterHeader.background': '#1C1A18',
	'notificationCenterHeader.foreground': '#BDB6AB',
	'notifications.background': '#201E1C',
	'notifications.border': '#2C2926',
	'notifications.foreground': '#E8E2D8',
	'panel.background': '#11100F',
	'panel.border': '#2C2926',
	'panelInput.border': '#2C2926',
	'panelTitle.activeBorder': '#E8E2D8',
	'panelTitle.activeForeground': '#E8E2D8',
	'panelTitle.inactiveForeground': '#999287',
	'peekViewEditor.background': '#11100F',
	'peekViewEditor.matchHighlightBackground': '#EE8A4E4D',
	'peekViewResult.background': '#11100F',
	'peekViewResult.matchHighlightBackground': '#EE8A4E4D',
	'pickerGroup.border': '#2C2926',
	'progressBar.background': '#7EAFD8',
	'quickInput.background': '#201E1C',
	'quickInput.foreground': '#E8E2D8',
	'settings.dropdownBackground': '#1C1A18',
	'settings.headerForeground': '#F6F2EA',
	'settings.modifiedItemIndicator': '#7EAFD8',
	'sideBar.background': '#11100F',
	'sideBar.border': '#2C2926',
	'sideBar.foreground': '#BDB6AB',
	'sideBarSectionHeader.background': '#11100F',
	'sideBarSectionHeader.border': '#2C2926',
	'sideBarSectionHeader.foreground': '#BDB6AB',
	'sideBarTitle.foreground': '#BDB6AB',
	'statusBar.background': '#11100F',
	'statusBar.border': '#2C2926',
	'statusBar.debuggingBackground': '#11100F',
	'statusBar.debuggingForeground': '#EE8A4E',
	'statusBar.focusBorder': '#7EAFD8',
	'statusBar.foreground': '#999287',
	'statusBar.noFolderBackground': '#11100F',
	'statusBarItem.focusBorder': '#7EAFD8',
	'statusBarItem.prominentBackground': '#302D2A',
	'statusBarItem.remoteBackground': '#11100F',
	'statusBarItem.remoteForeground': '#999287',
	'tab.activeBackground': '#161514',
	'tab.activeBorder': '#161514',
	'tab.activeBorderTop': '#00000000',
	'tab.activeForeground': '#F6F2EA',
	'tab.border': '#2C2926',
	'tab.hoverBackground': '#262421',
	'tab.inactiveBackground': '#11100F',
	'tab.inactiveForeground': '#999287',
	'tab.lastPinnedBorder': '#423E39',
	'tab.unfocusedActiveBorderTop': '#00000000',
	'terminal.foreground': '#E8E2D8',
	'textBlockQuote.background': '#11100F',
	'textBlockQuote.border': '#423E39',
	'textCodeBlock.background': '#11100F',
	'textLink.activeForeground': '#7EAFD8',
	'textLink.foreground': '#93BDE0',
	'textPreformat.background': '#1C1A18',
	'textPreformat.foreground': '#E8E2D8',
	'textSeparator.foreground': '#2C2926',
	'titleBar.activeBackground': '#11100F',
	'titleBar.activeForeground': '#BDB6AB',
	'titleBar.border': '#2C2926',
	'titleBar.inactiveBackground': '#11100F',
	'titleBar.inactiveForeground': '#999287',
	'welcomePage.progress.foreground': '#7EAFD8',
	'welcomePage.tileBackground': '#1C1A18',
	'widget.border': '#2C2926'
};

export const COLOR_THEME_LIGHT_INITIAL_COLORS = {
	'activityBar.activeBorder': '#1E2427',
	'activityBar.background': '#F0ECE6',
	'activityBar.border': '#E0D9CF',
	'activityBar.foreground': '#1E2427',
	'activityBar.inactiveForeground': '#6A635A',
	'activityBarBadge.background': '#DCD5CA',
	'activityBarBadge.foreground': '#101517',
	'badge.background': '#DCD5CA',
	'badge.foreground': '#101517',
	'button.background': '#1E2427',
	'button.border': '#00000000',
	'button.foreground': '#FBF9F6',
	'button.hoverBackground': '#4B4640',
	'button.secondaryBackground': '#FFFFFF',
	'button.secondaryForeground': '#1E2427',
	'button.secondaryHoverBackground': '#DCD5CA',
	'chat.slashCommandBackground': '#2C63961F',
	'chat.slashCommandForeground': '#285A88',
	'chat.editedFileForeground': '#8A5A06',
	'checkbox.background': '#FFFFFF',
	'checkbox.border': '#C9C0B4',
	'descriptionForeground': '#6A635A',
	'dropdown.background': '#FFFFFF',
	'dropdown.border': '#E0D9CF',
	'dropdown.foreground': '#1E2427',
	'dropdown.listBackground': '#FFFFFF',
	'editor.background': '#FBF9F6',
	'editor.foreground': '#1E2427',
	'editor.inactiveSelectionBackground': '#2C63961A',
	'editor.selectionHighlightBackground': '#2C63961F',
	'editorGroup.border': '#E0D9CF',
	'editorGroupHeader.tabsBackground': '#F0ECE6',
	'editorGroupHeader.tabsBorder': '#E0D9CF',
	'editorGutter.addedBackground': '#1A774C',
	'editorGutter.deletedBackground': '#C22F3F',
	'editorGutter.modifiedBackground': '#2C6396',
	'editorIndentGuide.activeBackground1': '#C9C0B4',
	'editorIndentGuide.background1': '#E0D9CF',
	'editorLineNumber.activeForeground': '#4B4640',
	'editorLineNumber.foreground': '#BDB5AA',
	'editorOverviewRuler.border': '#00000000',
	'editorSuggestWidget.background': '#FFFFFF',
	'editorWidget.background': '#FFFFFF',
	'errorForeground': '#C22F3F',
	'focusBorder': '#2C6396',
	'foreground': '#1E2427',
	'icon.foreground': '#4B4640',
	'input.background': '#FFFFFF',
	'input.border': '#E0D9CF',
	'input.foreground': '#1E2427',
	'input.placeholderForeground': '#6A635A',
	'inputOption.activeBackground': '#2C63961F',
	'inputOption.activeBorder': '#2C6396',
	'inputOption.activeForeground': '#101517',
	'keybindingLabel.foreground': '#4B4640',
	'list.activeSelectionBackground': '#DCD5CA',
	'list.activeSelectionForeground': '#101517',
	'list.activeSelectionIconForeground': '#101517',
	'list.hoverBackground': '#E7E1D8',
	'menu.border': '#E0D9CF',
	'menu.selectionBackground': '#DCD5CA',
	'menu.selectionForeground': '#101517',
	'notificationCenterHeader.background': '#FFFFFF',
	'notificationCenterHeader.foreground': '#4B4640',
	'notifications.background': '#FFFFFF',
	'notifications.border': '#E0D9CF',
	'notifications.foreground': '#1E2427',
	'panel.background': '#F0ECE6',
	'panel.border': '#E0D9CF',
	'panelInput.border': '#E0D9CF',
	'panelTitle.activeBorder': '#1E2427',
	'panelTitle.activeForeground': '#1E2427',
	'panelTitle.inactiveForeground': '#6A635A',
	'peekViewEditor.matchHighlightBackground': '#A84F1540',
	'peekViewResult.background': '#F0ECE6',
	'peekViewResult.matchHighlightBackground': '#A84F1540',
	'pickerGroup.border': '#E0D9CF',
	'pickerGroup.foreground': '#6A635A',
	'progressBar.background': '#2C6396',
	'quickInput.background': '#FFFFFF',
	'quickInput.foreground': '#1E2427',
	'settings.dropdownBackground': '#FFFFFF',
	'settings.headerForeground': '#101517',
	'settings.modifiedItemIndicator': '#2C6396',
	'sideBar.background': '#F0ECE6',
	'sideBar.border': '#E0D9CF',
	'sideBar.foreground': '#4B4640',
	'sideBarSectionHeader.background': '#F0ECE6',
	'sideBarSectionHeader.border': '#E0D9CF',
	'sideBarSectionHeader.foreground': '#4B4640',
	'sideBarTitle.foreground': '#4B4640',
	'statusBar.background': '#F0ECE6',
	'statusBar.border': '#E0D9CF',
	'statusBar.debuggingBackground': '#F0ECE6',
	'statusBar.debuggingForeground': '#A84F15',
	'statusBar.focusBorder': '#2C6396',
	'statusBar.foreground': '#6A635A',
	'statusBar.noFolderBackground': '#F0ECE6',
	'statusBarItem.errorBackground': '#F0ECE6',
	'statusBarItem.focusBorder': '#2C6396',
	'statusBarItem.hoverBackground': '#E7E1D8',
	'statusBarItem.prominentBackground': '#DCD5CA',
	'statusBarItem.remoteBackground': '#F0ECE6',
	'statusBarItem.remoteForeground': '#6A635A',
	'tab.activeBackground': '#FBF9F6',
	'tab.activeBorder': '#FBF9F6',
	'tab.activeBorderTop': '#00000000',
	'tab.activeForeground': '#101517',
	'tab.border': '#E0D9CF',
	'tab.hoverBackground': '#E7E1D8',
	'tab.inactiveBackground': '#F0ECE6',
	'tab.inactiveForeground': '#6A635A',
	'tab.lastPinnedBorder': '#C9C0B4',
	'tab.unfocusedActiveBorderTop': '#00000000',
	'terminal.foreground': '#1E2427',
	'terminalCursor.foreground': '#101517',
	'textBlockQuote.background': '#F0ECE6',
	'textBlockQuote.border': '#C9C0B4',
	'textCodeBlock.background': '#F0ECE6',
	'textLink.activeForeground': '#2C6396',
	'textLink.foreground': '#285A88',
	'textPreformat.background': '#FFFFFF',
	'textPreformat.foreground': '#1E2427',
	'textSeparator.foreground': '#E0D9CF',
	'titleBar.activeBackground': '#F0ECE6',
	'titleBar.activeForeground': '#4B4640',
	'titleBar.border': '#E0D9CF',
	'titleBar.inactiveBackground': '#F0ECE6',
	'titleBar.inactiveForeground': '#6A635A',
	'welcomePage.tileBackground': '#FFFFFF',
	'widget.border': '#E0D9CF'
};

export interface IWorkbenchTheme {
	readonly id: string;
	readonly label: string;
	readonly extensionData?: ExtensionData;
	readonly description?: string;
	readonly settingsId: string | null;
}

export interface IWorkbenchColorTheme extends IWorkbenchTheme, IColorTheme {
	readonly settingsId: string;
	readonly tokenColors: ITextMateThemingRule[];
}

export interface IColorMap {
	[id: string]: Color;
}

export interface IWorkbenchFileIconTheme extends IWorkbenchTheme, IFileIconTheme {
}

export interface IWorkbenchProductIconTheme extends IWorkbenchTheme, IProductIconTheme {
	readonly settingsId: string;

	getIcon(icon: IconContribution): IconDefinition | undefined;
}

export type ThemeSettingTarget = ConfigurationTarget | undefined | 'auto' | 'preview';


export interface IWorkbenchThemeService extends IThemeService {
	readonly _serviceBrand: undefined;
	setColorTheme(themeId: string | undefined | IWorkbenchColorTheme, settingsTarget: ThemeSettingTarget): Promise<IWorkbenchColorTheme | null>;
	getColorTheme(): IWorkbenchColorTheme;
	/** Returns the selected theme and user customizations without window-local overlays. */
	getBaseColorTheme(): IWorkbenchColorTheme;
	getColorThemes(): Promise<IWorkbenchColorTheme[]>;
	getMarketplaceColorThemes(publisher: string, name: string, version: string): Promise<IWorkbenchColorTheme[]>;
	readonly onDidColorThemeChange: Event<IWorkbenchColorTheme>;

	/** Applies window-local colors computed from the base theme, without persisting them or changing the selected theme. */
	registerColorThemeOverlay(getColors: (theme: IWorkbenchColorTheme) => IColorMap): IDisposable;

	getPreferredColorScheme(): ColorScheme | undefined;

	setFileIconTheme(iconThemeId: string | undefined | IWorkbenchFileIconTheme, settingsTarget: ThemeSettingTarget): Promise<IWorkbenchFileIconTheme>;
	getFileIconTheme(): IWorkbenchFileIconTheme;
	getFileIconThemes(): Promise<IWorkbenchFileIconTheme[]>;
	getMarketplaceFileIconThemes(publisher: string, name: string, version: string): Promise<IWorkbenchFileIconTheme[]>;
	readonly onDidFileIconThemeChange: Event<IWorkbenchFileIconTheme>;

	setProductIconTheme(iconThemeId: string | undefined | IWorkbenchProductIconTheme, settingsTarget: ThemeSettingTarget): Promise<IWorkbenchProductIconTheme>;
	getProductIconTheme(): IWorkbenchProductIconTheme;
	getProductIconThemes(): Promise<IWorkbenchProductIconTheme[]>;
	getMarketplaceProductIconThemes(publisher: string, name: string, version: string): Promise<IWorkbenchProductIconTheme[]>;
	readonly onDidProductIconThemeChange: Event<IWorkbenchProductIconTheme>;
}

export interface IThemeScopedColorCustomizations {
	[colorId: string]: string;
}

export interface IColorCustomizations {
	[colorIdOrThemeScope: string]: IThemeScopedColorCustomizations | string;
}

export interface IThemeScopedTokenColorCustomizations {
	[groupId: string]: ITextMateThemingRule[] | ITokenColorizationSetting | boolean | string | undefined;
	comments?: string | ITokenColorizationSetting;
	strings?: string | ITokenColorizationSetting;
	numbers?: string | ITokenColorizationSetting;
	keywords?: string | ITokenColorizationSetting;
	types?: string | ITokenColorizationSetting;
	functions?: string | ITokenColorizationSetting;
	variables?: string | ITokenColorizationSetting;
	textMateRules?: ITextMateThemingRule[];
	semanticHighlighting?: boolean; // deprecated, use ISemanticTokenColorCustomizations.enabled instead
}

export interface ITokenColorCustomizations {
	[groupIdOrThemeScope: string]: IThemeScopedTokenColorCustomizations | ITextMateThemingRule[] | ITokenColorizationSetting | boolean | string | undefined;
	comments?: string | ITokenColorizationSetting;
	strings?: string | ITokenColorizationSetting;
	numbers?: string | ITokenColorizationSetting;
	keywords?: string | ITokenColorizationSetting;
	types?: string | ITokenColorizationSetting;
	functions?: string | ITokenColorizationSetting;
	variables?: string | ITokenColorizationSetting;
	textMateRules?: ITextMateThemingRule[];
	semanticHighlighting?: boolean; // deprecated, use ISemanticTokenColorCustomizations.enabled instead
}

export interface IThemeScopedSemanticTokenColorCustomizations {
	[styleRule: string]: ISemanticTokenRules | boolean | undefined;
	enabled?: boolean;
	rules?: ISemanticTokenRules;
}

export interface ISemanticTokenColorCustomizations {
	[styleRuleOrThemeScope: string]: IThemeScopedSemanticTokenColorCustomizations | ISemanticTokenRules | boolean | undefined;
	enabled?: boolean;
	rules?: ISemanticTokenRules;
}

export interface IThemeScopedExperimentalSemanticTokenColorCustomizations {
	[themeScope: string]: ISemanticTokenRules | undefined;
}

export interface IExperimentalSemanticTokenColorCustomizations {
	[styleRuleOrThemeScope: string]: IThemeScopedExperimentalSemanticTokenColorCustomizations | ISemanticTokenRules | undefined;
}

export type IThemeScopedCustomizations =
	IThemeScopedColorCustomizations
	| IThemeScopedTokenColorCustomizations
	| IThemeScopedExperimentalSemanticTokenColorCustomizations
	| IThemeScopedSemanticTokenColorCustomizations;

export type IThemeScopableCustomizations =
	IColorCustomizations
	| ITokenColorCustomizations
	| IExperimentalSemanticTokenColorCustomizations
	| ISemanticTokenColorCustomizations;

export interface ISemanticTokenRules {
	[selector: string]: string | ISemanticTokenColorizationSetting | undefined;
}

export interface ITextMateThemingRule {
	name?: string;
	scope?: string | string[];
	settings: ITokenColorizationSetting;
}

export interface ITokenColorizationSetting {
	foreground?: string;
	background?: string;
	fontStyle?: string; /* [italic|bold|underline|strikethrough] */
	fontFamily?: string;
	fontSize?: number;
	lineHeight?: number;
}

export interface ISemanticTokenColorizationSetting {
	foreground?: string;
	fontStyle?: string; /* [italic|bold|underline|strikethrough] */
	bold?: boolean;
	underline?: boolean;
	strikethrough?: boolean;
	italic?: boolean;
}

export interface ExtensionData {
	extensionId: string;
	extensionPublisher: string;
	extensionName: string;
	extensionIsBuiltin: boolean;
}

export namespace ExtensionData {
	export function toJSONObject(d: ExtensionData | undefined): any {
		return d && { _extensionId: d.extensionId, _extensionIsBuiltin: d.extensionIsBuiltin, _extensionName: d.extensionName, _extensionPublisher: d.extensionPublisher };
	}
	export function fromJSONObject(o: any): ExtensionData | undefined {
		if (o && isString(o._extensionId) && isBoolean(o._extensionIsBuiltin) && isString(o._extensionName) && isString(o._extensionPublisher)) {
			return { extensionId: o._extensionId, extensionIsBuiltin: o._extensionIsBuiltin, extensionName: o._extensionName, extensionPublisher: o._extensionPublisher };
		}
		return undefined;
	}
	export function fromName(publisher: string, name: string, isBuiltin = false): ExtensionData {
		return { extensionPublisher: publisher, extensionId: `${publisher}.${name}`, extensionName: name, extensionIsBuiltin: isBuiltin };
	}
}

export interface IThemeExtensionPoint {
	id: string;
	label?: string;
	description?: string;
	path: string;
	uiTheme?: ThemeTypeSelector;
	_watch: boolean; // unsupported options to watch location
}
