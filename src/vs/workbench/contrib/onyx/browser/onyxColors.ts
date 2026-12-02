/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { registerColor, transparent } from '../../../../platform/theme/common/colorRegistry.js';

export const onyxAccent = registerColor(
	'onyx.accent',
	{ dark: '#E3A93B', light: '#A86F0C', hcDark: '#B79CFF', hcLight: '#4A2FBF' },
	localize('onyxAccent', "Accent color for marks (rules, rings, fills) on whatever waits for the user's decision: proposals, a paused run, a command to approve."),
);

export const onyxAccentForeground = registerColor(
	'onyx.accentForeground',
	{ dark: '#E8B455', light: '#8A5A06', hcDark: onyxAccent, hcLight: onyxAccent },
	localize('onyxAccentForeground', "Accent color for text that waits for the user's decision, such as the status bar item for proposals to review."),
);

export const onyxAccentSoft = registerColor(
	'onyx.accentSoft',
	{ dark: transparent(onyxAccent, 0.15), light: transparent(onyxAccent, 0.12), hcDark: null, hcLight: null },
	localize('onyxAccentSoft', "Soft accent background used across the Lodvane control plane."),
);

export const onyxGlow = registerColor(
	'onyx.glow',
	{ dark: transparent(onyxAccent, 0.4), light: transparent(onyxAccent, 0.3), hcDark: null, hcLight: null },
	localize('onyxGlow', "Glow color for live activity indicators in the Lodvane control plane."),
);

export const onyxOk = registerColor(
	'onyx.ok',
	{ dark: '#5DC08E', light: '#1E7F52', hcDark: '#89D185', hcLight: '#0F6B3F' },
	localize('onyxOk', "Color for successful steps in the Lodvane control plane."),
);

export const onyxWarn = registerColor(
	'onyx.warn',
	{ dark: '#EE8A4E', light: '#A84F15', hcDark: '#FFD68A', hcLight: '#8A5E14' },
	localize('onyxWarn', "Color for attention states in the Lodvane control plane."),
);

export const onyxError = registerColor(
	'onyx.error',
	{ dark: '#EF6F78', light: '#C22F3F', hcDark: '#FF9C9C', hcLight: '#A11835' },
	localize('onyxError', "Color for failed steps in the Lodvane control plane."),
);
