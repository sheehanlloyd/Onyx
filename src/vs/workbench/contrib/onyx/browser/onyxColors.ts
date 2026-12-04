/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { registerColor, transparent } from '../../../../platform/theme/common/colorRegistry.js';

export const onyxAccent = registerColor(
	'onyx.accent',
	{ dark: '#E3A93B', light: '#A86F0C', hcDark: '#F2BC52', hcLight: '#8A5A06' },
	localize('onyxAccent', "Accent color for marks (dashed rules, open rings, outlines) on whatever waits for the user's decision: proposals, a command to approve. Used for nothing else."),
);

export const onyxAccentForeground = registerColor(
	'onyx.accentForeground',
	{ dark: '#E8B455', light: '#8A5A06', hcDark: '#F5C463', hcLight: '#6E4700' },
	localize('onyxAccentForeground', "Accent color for text that waits for the user's decision, such as the status bar item while a decision is open."),
);

export const onyxAccentSoft = registerColor(
	'onyx.accentSoft',
	{ dark: transparent(onyxAccent, 0.15), light: transparent(onyxAccent, 0.12), hcDark: null, hcLight: null },
	localize('onyxAccentSoft', "Soft accent background behind proposed lines that wait for the user's decision."),
);

export const onyxInk = registerColor(
	'onyx.ink',
	{ dark: '#F6F2EC', light: '#1E2427', hcDark: '#FFFFFF', hcLight: '#000000' },
	localize('onyxInk', "Strong neutral for what the user has accepted or allowed: the solid rule and the solid disc. Accepting is a decision, not a check, so it is never drawn in the success color."),
);

export const onyxDecisionButtonBackground = registerColor(
	'onyx.decisionButton.background',
	{ dark: '#E3A93B', light: '#D9972A', hcDark: '#F2BC52', hcLight: '#8A5A06' },
	localize('onyxDecisionButtonBackground', "Background of the buttons that settle a proposal, such as Accept All and Run Once."),
);

export const onyxDecisionButtonHoverBackground = registerColor(
	'onyx.decisionButton.hoverBackground',
	{ dark: '#EDB958', light: '#C98A1F', hcDark: '#F7CB72', hcLight: '#6E4700' },
	localize('onyxDecisionButtonHoverBackground', "Background of the buttons that settle a proposal, when hovered."),
);

export const onyxDecisionButtonForeground = registerColor(
	'onyx.decisionButton.foreground',
	{ dark: '#131A1D', light: '#1E2427', hcDark: '#000000', hcLight: '#FFFFFF' },
	localize('onyxDecisionButtonForeground', "Text of the buttons that settle a proposal."),
);

export const onyxProposalInsertedBackground = registerColor(
	'onyx.proposalInsertedBackground',
	{ dark: onyxAccentSoft, light: onyxAccentSoft, hcDark: transparent(onyxAccent, 0.2), hcLight: transparent(onyxAccent, 0.2) },
	localize('onyxProposalInsertedBackground', "Background of the lines a proposal would add, in the Changes view and inline edit. Git diffs keep their own colors."),
);

export const onyxOk = registerColor(
	'onyx.ok',
	{ dark: '#5DC08E', light: '#1A774C', hcDark: '#7FDCA8', hcLight: '#0E6040' },
	localize('onyxOk', "Color for results that were actually checked and passed, such as a verification that found nothing new. Not used for accepting or allowing."),
);

export const onyxWarn = registerColor(
	'onyx.warn',
	{ dark: '#EE8A4E', light: '#A84F15', hcDark: '#FF9A6E', hcLight: '#8F3414' },
	localize('onyxWarn', "Color for things to read closely, such as a risky change or a stale proposal."),
);

export const onyxError = registerColor(
	'onyx.error',
	{ dark: '#EF6F78', light: '#C22F3F', hcDark: '#FF8C94', hcLight: '#A11F30' },
	localize('onyxError', "Color for what was refused or failed: a denied command, a failed step, a rejected proposal."),
);
