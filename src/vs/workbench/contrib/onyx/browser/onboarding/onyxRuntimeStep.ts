/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import '../media/onyxOnboarding.css';
import { $, addDisposableListener, append, clearNode, EventType } from '../../../../../base/browser/dom.js';
import { renderIcon } from '../../../../../base/browser/ui/iconLabel/iconLabels.js';
import { Codicon } from '../../../../../base/common/codicons.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { localize } from '../../../../../nls.js';
import { IClipboardService } from '../../../../../platform/clipboard/common/clipboardService.js';
import { CommandsRegistry, ICommandService } from '../../../../../platform/commands/common/commands.js';
import { renderOnyxGem } from '../onyxGem.js';
import './onyxFirstProposal.js';

/** Command Onyx registers to report reachable local runtimes to onboarding. */
export const ONYX_DETECT_RUNTIMES_COMMAND_ID = 'onyx.detectRuntimes';

/** One reachable local inference runtime, as reported by {@link ONYX_DETECT_RUNTIMES_COMMAND_ID}. */
export interface IOnyxDetectedRuntime {
	readonly displayName: string;
	readonly host: string;
	readonly modelCount: number;
}

interface IOnboardingCommand {
	readonly ordinal: string;
	readonly title: string;
	readonly command?: string;
	readonly detail?: string;
}

/**
 * Onboarding's first step. Onyx has no account to sign into — the one thing a
 * new user must do is point it at a model running on their own machine — so
 * this step teaches that in three commands and confirms it live.
 */
export function renderOnyxRuntimeOnboardingStep(
	container: HTMLElement,
	commandService: ICommandService,
	clipboardService: IClipboardService,
	disposables: DisposableStore,
): void {
	const wrapper = append(container, $('.onyx-onboarding'));

	// The status card: what is on this Mac, as a checked result. The mark gives way to the text in a narrow card.
	const hero = append(wrapper, $('.onyx-onboarding-hero'));
	append(hero, renderOnyxGem(40));

	const status = append(hero, $('.onyx-onboarding-status'));

	const steps: IOnboardingCommand[] = [
		{
			ordinal: '1',
			title: localize('onyx.onboarding.install', "Install a local runtime"),
			command: 'brew install ollama',
			detail: localize('onyx.onboarding.install.detail', "Ollama is the quickest way in. LM Studio, llama.cpp and vLLM work too."),
		},
		{
			ordinal: '2',
			title: localize('onyx.onboarding.serve', "Start it"),
			command: 'ollama serve',
		},
		{
			ordinal: '3',
			title: localize('onyx.onboarding.pull', "Pull a coding model"),
			command: 'ollama pull qwen2.5-coder:7b',
			detail: localize('onyx.onboarding.pull.detail', "Rockling picks the right model per request and measures how each one performs on this Mac."),
		},
	];

	// Shown in place of the three steps once a runtime with models answers: there is nothing to install, start or pull.
	append(wrapper, $('p.onyx-onboarding-done')).textContent = localize('onyx.onboarding.alreadySetUp', "Already set up: a runtime is running and has models, so there is nothing to install, start or pull.");
	const list = append(wrapper, $('ol.onyx-onboarding-steps'));
	for (const step of steps) {
		renderStep(list, step, clipboardService, disposables);
	}

	// The facts behind "on this Mac", one click away rather than in front of the two that matter.
	const disclosure = renderDisclosure(wrapper, disposables);
	const note = append(disclosure, $('p.onyx-onboarding-note'));
	note.textContent = localize('onyx.onboarding.note', "By default, prompts go only to a runtime on this machine, and Rockling has no account. Rockling also contacts the endpoints you add, the extension gallery (open-vsx.org) when you open Extensions, and api.github.com when you check for updates; settings such as onyx.inference.allowLan send prompts further.");
	const contextHint = append(disclosure, $('p.onyx-onboarding-note.onyx-onboarding-context-hint'));
	contextHint.textContent = runtimeContextHint();

	renderStatus(status, 'probing', []);

	// Live confirmation: the step is only really done when a runtime answers.
	if (CommandsRegistry.getCommand(ONYX_DETECT_RUNTIMES_COMMAND_ID)) {
		detect(status, commandService, disposables);
	} else {
		renderStatus(status, 'none', []);
	}
}

function detect(status: HTMLElement, commandService: ICommandService, disposables: DisposableStore): void {
	let disposed = false;
	disposables.add({ dispose: () => { disposed = true; } });

	const probe = async () => {
		let runtimes: readonly IOnyxDetectedRuntime[] = [];
		try {
			runtimes = await commandService.executeCommand<readonly IOnyxDetectedRuntime[]>(ONYX_DETECT_RUNTIMES_COMMAND_ID) ?? [];
		} catch {
			runtimes = [];
		}
		if (disposed) {
			return;
		}
		renderStatus(status, runtimes.length ? 'found' : 'none', runtimes);
	};
	probe();
}

/**
 * The "we found something" headline. More than one runtime can answer at once —
 * Ollama on :11434 and LM Studio on :1234 is an ordinary setup — and naming
 * only the first while summing every runtime's models credits LM Studio's
 * models to Ollama. Pure so it can be tested without a DOM.
 */
export function runtimesFoundHeadline(runtimes: readonly IOnyxDetectedRuntime[]): string {
	const models = runtimes.reduce((sum, runtime) => sum + runtime.modelCount, 0);
	if (runtimes.length === 1) {
		return models === 1
			? localize('onyx.onboarding.found.one.dot', "{0} · 1 model ready", runtimes[0].displayName)
			: localize('onyx.onboarding.found.dot', "{0} · {1} models ready", runtimes[0].displayName, models);
	}
	if (runtimes.length === 2) {
		return localize('onyx.onboarding.found.two.dot', "{0} and {1} · {2} models ready", runtimes[0].displayName, runtimes[1].displayName, models);
	}
	return localize('onyx.onboarding.found.many.dot', "{0} local runtimes · {1} models ready", runtimes.length, models);
}

/** What a first-time user is told about context: the server's default is small, and how to ask for more. Pure, for tests. */
export function runtimeContextHint(): string {
	return localize('onyx.onboarding.contextHint', "A runtime gives each model a context of its own choosing, often far less than the model can use. Rockling budgets against what the runtime reports. To ask for more, run \"Rockling: Request a Larger Model Context\": it asks before it changes anything and checks the result.");
}

function renderStatus(status: HTMLElement, state: 'probing' | 'found' | 'none', runtimes: readonly IOnyxDetectedRuntime[]): void {
	clearNode(status);
	status.classList.toggle('found', state === 'found');
	// With a runtime found, the step leads with what is there, and the three commands give way to one line saying so.
	status.closest('.onyx-onboarding')?.classList.toggle('runtime-found', state === 'found');

	// The context hint only applies once there is a runtime to give a model its context.
	const contextHint = status.closest('.onyx-onboarding')?.querySelector<HTMLElement>('.onyx-onboarding-context-hint');
	if (contextHint) {
		contextHint.hidden = state !== 'found';
	}

	const headline = append(status, $('.onyx-onboarding-status-headline'));
	// Shape first (B3): a solid disc only for a runtime that answered, a dotted ring while looking or when nothing did.
	const mark = append(headline, $('span.onyx-onboarding-dot'));
	mark.classList.add(state);
	mark.setAttribute('role', 'img');
	mark.setAttribute('aria-label', runtimeStateLabel(state));
	const text = append(headline, $('span'));

	const detail = append(status, $('.onyx-onboarding-status-detail'));
	switch (state) {
		case 'probing':
			text.textContent = localize('onyx.onboarding.probing', "Looking for a local runtime…");
			detail.textContent = localize('onyx.onboarding.probing.detail', "Rockling checks the ports Ollama, LM Studio, llama.cpp and vLLM listen on.");
			break;
		case 'found':
			text.textContent = runtimesFoundHeadline(runtimes);
			detail.textContent = runtimes.map(runtime => runtime.host).join(' · ');
			detail.classList.add('onyx-onboarding-hosts');
			break;
		case 'none':
			text.textContent = localize('onyx.onboarding.none.found', "No runtime found");
			detail.textContent = localize('onyx.onboarding.none.detail.dot', "Run the three commands below, then reopen Rockling. Models appear on their own.");
			break;
	}
}

/** The word a state mark stands for, so the state is never colour or shape alone. Pure, for tests. */
export function runtimeStateLabel(state: 'probing' | 'found' | 'none'): string {
	switch (state) {
		case 'probing': return localize('onyx.onboarding.state.probing', "Looking");
		case 'found': return localize('onyx.onboarding.state.found', "Ready");
		case 'none': return localize('onyx.onboarding.state.none', "Not found");
	}
}

/** A collapsed "What leaves this Mac" section; returns the panel to fill. */
function renderDisclosure(container: HTMLElement, disposables: DisposableStore): HTMLElement {
	const section = append(container, $('.onyx-onboarding-disclosure'));
	const toggle = append(section, $<HTMLButtonElement>('button.onyx-onboarding-disclosure-toggle'));
	toggle.type = 'button';
	toggle.setAttribute('aria-expanded', 'false');
	const chevron = append(toggle, renderIcon(Codicon.chevronRight));
	append(toggle, $('span')).textContent = localize('onyx.onboarding.whatLeaves', "What Leaves This Mac");

	const panel = append(section, $('.onyx-onboarding-disclosure-panel'));
	panel.id = 'onyx-onboarding-disclosure-panel';
	panel.hidden = true;
	toggle.setAttribute('aria-controls', panel.id);

	disposables.add(addDisposableListener(toggle, EventType.CLICK, () => {
		const expanded = toggle.getAttribute('aria-expanded') !== 'true';
		toggle.setAttribute('aria-expanded', String(expanded));
		panel.hidden = !expanded;
		chevron.classList.toggle('expanded', expanded);
	}));
	return panel;
}

function renderStep(list: HTMLElement, step: IOnboardingCommand, clipboardService: IClipboardService, disposables: DisposableStore): void {
	const item = append(list, $('li.onyx-onboarding-step'));
	const ordinal = append(item, $('span.onyx-onboarding-ordinal'));
	ordinal.textContent = step.ordinal;

	const body = append(item, $('.onyx-onboarding-step-body'));
	const title = append(body, $('.onyx-onboarding-step-title'));
	title.textContent = step.title;

	if (step.command) {
		const row = append(body, $('.onyx-onboarding-command'));
		const code = append(row, $('code'));
		code.textContent = step.command;

		const copy = append(row, $<HTMLButtonElement>('button.onyx-onboarding-copy'));
		copy.type = 'button';
		const setLabel = (copied: boolean) => {
			clearNode(copy);
			append(copy, renderIcon(copied ? Codicon.check : Codicon.copy));
			const label = append(copy, $('span'));
			label.textContent = copied ? localize('onyx.onboarding.copied', "Copied") : localize('onyx.onboarding.copy', "Copy");
			copy.setAttribute('aria-label', localize('onyx.onboarding.copyAria', "Copy the command {0}", step.command!));
		};
		setLabel(false);
		disposables.add(addDisposableListener(copy, EventType.CLICK, async () => {
			await clipboardService.writeText(step.command!);
			setLabel(true);
		}));
	}

	if (step.detail) {
		const detail = append(body, $('.onyx-onboarding-step-detail'));
		detail.textContent = step.detail;
	}
}
