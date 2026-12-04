# Surfaces: what changed in CSS, and the markup changes still wanted

Part of the identity ([IDENTITY.md](IDENTITY.md)).

## Rockling (2026-12-04): what the rename sweep changes in the surfaces

The surfaces keep everything below: the gold-means-decide rule, the state marks, the approval card, the status items and the empty states. Rockling changes four things in them.

1. **Colours.** Every Onyx stylesheet uses `--vscode-*` theme variables, so the Rockling themes recolour the views with no CSS edits. The colour ids stay `onyx.*`. What changes in meaning, and is now in the themes:
   - **Primary buttons are ink.** `button.background` is the ink fill, so upstream's primary buttons (Commit, Install, OK, Get Started) stop speaking gold. The buttons that settle a proposal (Accept, Accept All, Run Once, an inline accept) take `onyx.decisionButton.background`, `.hoverBackground` and `.foreground`, which the themes set to the gold fill. The AI-surfaces session registers those three colours in `onyxColors.ts` and applies them with a class (`.monaco-button.onyx-decision`, and the approval card's default button). The theme change and the registration land in the same merge, so Run Once never loses its gold.
   - **Accepted is ink.** The themes set `onyx.ink` (the strong neutral) for the accepted rule and disc; it also needs registering in `onyxColors.ts`. `onyx.ok` (green) is kept for verified results only: a verification line that found nothing new, a passing check. A decided command's line ("Ran `cmd` · you allowed it") takes the ink rule and disc, not green: allowing is a decision, and exit 0 is not a verification.
   - **A paused run is muted**, not gold: the person paused it and nothing is waiting on them. Gold returns only if the run stops to ask.
   - **Proposal diffs use the proposal wash.** In the Changes view and inline edit, added lines sit on `onyx.accentSoft`; replaced lines keep `diffEditor.removedTextBackground`. Git diffs keep `diffEditor.*` green. Code on each of these backgrounds is checked at 4.5:1 in all four themes (CONTRAST.md).
   - **`onyx.glow` is gone** from the themes; the AI-surfaces session unregisters it.

2. **The glyph.** Wherever the Streak glyph is drawn, the Rockling glyph is drawn instead (REBRAND-CHECKLIST.md, section 2): the onboarding hero, the chat welcome, the empty Changes view, the inline-edit row, the chat agent's icon and the `codicon-vscode` replacement. `glyph.svg` is drawn on the 16 grid with the line in whole pixels and is one even-odd path, so it can be inlined any number of times and used as a CSS mask. It is wider than tall (15 by 8 on the 16 grid) and sits on a flat base: align that base with the text baseline, not the cap height. It is never drawn in gold.

3. **The acceptance moment becomes the signature motion: the ink closes.** Today an accepted hunk shows a solid ok rule for 160 ms (`ACCEPTANCE_MOMENT_MS` in `onyxChangesView.ts`). Under Rockling, the dashed gold rule closes into a solid **ink** line (160 ms), holds (320 ms), then fades (240 ms), and the lines are ordinary code. The view still re-renders after the close (160 ms), so its timing does not change; the hold and fade play on the rule as it leaves. The rule moves from `border-left` to a pseudo-element so its gap, colour and opacity can animate (values from `tokens/rockling.json` → `motion.signature`):

   ```css
   @property --onyx-rule-gap { syntax: '<length>'; inherits: false; initial-value: 3px; }
   @property --onyx-rule-colour { syntax: '<color>'; inherits: false; initial-value: transparent; }

   .onyx-change-hunk { position: relative; border-left: none; padding-left: calc(var(--vscode-spacing-size80) + 2px); }
   .onyx-change-hunk::before {
   	content: '';
   	position: absolute;
   	inset-block: 0;
   	inset-inline-start: 0;
   	width: 2px;
   	--onyx-rule-colour: var(--vscode-onyx-accent);
   	background-image: repeating-linear-gradient(to bottom,
   		var(--onyx-rule-colour) 0 4px,
   		transparent 4px calc(4px + var(--onyx-rule-gap)));
   }
   .onyx-change-hunk.accepted::before { --onyx-rule-gap: 0px; --onyx-rule-colour: var(--vscode-onyx-ink); }
   .monaco-enable-motion .onyx-change-hunk.accepted::before {
   	transition: --onyx-rule-gap 160ms cubic-bezier(0.2, 0, 0, 1), --onyx-rule-colour 160ms cubic-bezier(0.2, 0, 0, 1);
   	animation: onyx-ink-fade 240ms cubic-bezier(0.4, 0, 1, 1) 480ms forwards; /* close 160 + hold 320, then fade */
   }
   .monaco-reduce-motion .onyx-change-hunk.accepted::before { display: none; }
   @keyframes onyx-ink-fade { to { opacity: 0; } }
   ```

   With reduced motion there is no close, hold or fade: the rule is removed and the acceptance is announced, and the view does not wait (as today). The AI-surfaces spec's reusable piece (`onyxInk.css`, `.onyx-pencil` / `.inked`) should take this drawing: ink, not ok, for the line that grows over the dashes, followed by the hold and fade. The conflict rule (solid error) and the stale rule (dotted, muted) do not animate.

4. **High contrast.** The Rockling high-contrast themes give every surface a `contrastBorder` and outline focus with `contrastActiveBorder` in tide (steel). Decisions stay in the gold family; there is no purple anywhere. Ghost text is the full decision text colour with a gold border. The dashed gold rule stays dashed in high contrast: shape carries the state before colour does. Check the approval card, the Changes view and the empty states in both high-contrast themes on the packaged build.

The mockups in `mockups/` still load the Touchstone colours. They are regenerated from the Rockling theme in the rename (REBRAND-CHECKLIST.md, section 3, "Mockup tokens"). Until then, the review sheets `sheet-rockling-dark.png` and `sheet-rockling-light.png` show a proposed and an accepted hunk in the Rockling colours, with the five frames of the motion.

## Lodvane-era record

The rest of this file is the surface spec as it stood after wave 3, under the Lodvane identity. It still describes what is implemented. Where it says "ok" for an accepted or allowed item, Rockling draws ink (item 1 above).

Part of the signature identity ([IDENTITY.md](IDENTITY.md)). The design branch changed CSS only and wrote the markup changes below as a spec.

**Status after wave 3 (2026-12-02, branch `wave3-integrate`).** Implemented: items 1 to 4 (at the rename), and now:
- item 5: an accepted hunk shows a solid ok rule for 160 ms (`ACCEPTANCE_MOMENT_MS`) before Lodvane Changes re-renders. The accept still happens on the click; only the re-render waits, the view takes no clicks meanwhile, and nothing waits under reduced motion (the simulation rig runs with reduced motion, so the recorded corpus is unaffected). A file accepted while collapsed has no hunk on show and no moment;
- item 6, as the workbench dialog rather than chat content: every command approval is drawn in the window, marked `onyx-approval-card` (dashed accent border, Inner tier, the terminal icon in the accent, "Run this command?", the command as the first line of the detail in the monospace font, the facts that were already there, and "Enter runs it once · Escape denies"). Run Once is the dialog's primary button, which the Lodvane themes draw in the accent. A decided command leaves one line in the chat ("Ran `cmd` · you allowed it · exit N", "Denied `cmd` · you refused it"). **Not done:** the command block's own background (the detail is plain text, which the end-to-end and packaged smoke checks read), the "Proposed by" and "Network" facts (the service does not know the model; nothing limits a command's network, so "off" would be false), and the ok/error rule and disc on the decided line (that row is the core chat widget's);
- item 7: "N commands waiting for you" in `onyx.accentForeground` while an approval is open; the model item says "measured", "not measured" or "N of M measured";
- item 8: datasheet and scorecard lines lead with `●` / `○` / `◌`. One deviation: the datasheet and the scorecard print the key in one line, because a plain-text document shows the marks without colour;
- first-run welcome, as the Lodvane walkthrough: its description is the lede, its first step "Learn the four marks" shows the legend (four cards drawn in theme colours, `extensions/theme-onyx/media/marks.svg`), and its steps are the get-ready list, counted done from real events (a runtime found, a model measured). **Not done:** a single gold primary action and the glyph lead, which the walkthrough page does not offer per step;
- empty chat: the glyph (40 px), "Ask the model on this machine", the proposal sentence and three suggestions that fill the input, through the default agent's `welcome` metadata. **Not done:** suggestions built from the open file's contents (they name "the open file"), and the model pill with "measured" in the input.

All pictures are **static mockups**: HTML pages in `mockups/` that load the product's real Onyx CSS files and the Touchstone theme colours, rendered by headless Chromium (`node docs/brand/tools/render-identity.mts mockups`). They are not screenshots of a running build. The chat panel, approval card and welcome page in them are mockups of the specs below (classes `mk-*`), not existing UI.

| Mockup | Dark | Light |
| --- | --- | --- |
| Editor chrome with an inline proposal | `mockups/png/editor-chrome-dark.png` | `mockups/png/editor-chrome-light.png` |
| Review (Changes view and proposal diff) | `mockups/png/review-dark.png` | `mockups/png/review-light.png` |
| Approval prompt | `mockups/png/approval-dark.png` | `mockups/png/approval-light.png` |
| First-run welcome | `mockups/png/welcome-dark.png` | `mockups/png/welcome-light.png` |
| Empty chat | `mockups/png/empty-chat-dark.png` | `mockups/png/empty-chat-light.png` |
| Empty Changes view | `mockups/png/empty-changes-dark.png` | `mockups/png/empty-changes-light.png` |

### Done in CSS on this branch

Files: `src/vs/workbench/contrib/onyx/browser/media/*.css`.

- **The accent means "decide".** `--vscode-onyx-accent` now appears only on staged hunks (dashed rule), inline proposals (dashed rule, soft wash), a paused run (open ring), and the controls that accept (Accept All fill, the accept icon on hover and focus). Running, selection, changed rows, links, pinned files, chips, the timeline and the onboarding hero moved to focus, progress, link, input-option or neutral colours.
- **No glows.** Removed the box-shadow glows on running runs, live stats and the focused inline-edit row; the pulse animation now changes opacity only.
- **State marks by shape.** Verification lines in the Changes view lead with a mark: dotted ring (not checked, timed out, not applied), solid progress dot (running), solid ok disc (verified), solid error disc (new problems). Conflict hunks get a solid error rule and struck-through lines.
- **Undefined tokens fixed.** `--vscode-fontSize-caption1` (not on the type ramp, so it silently inherited) is now `label2`; `--vscode-fontWeight-semibold` (misspelt, so it silently fell back to regular) is now `semiBold`. All 1 px borders and outlines use `--vscode-strokeThickness`.
- **Tiers.** The onboarding hero moved from the Outer to the Inner radius tier (it is a container inside a view, not an overlay) and lost its accent wash.
- `pnpm run stylelint` reports no design-token suggestions for these files. Every `--vscode-*` variable they use is in `build/lib/stylelint/vscode-known-variables.json`.

### Markup changes wanted (spec)

Ordered by how much they matter. File paths are where the change goes.

1. **A text-safe accent colour.** `src/vs/workbench/contrib/onyx/browser/onyxColors.ts`: register `onyx.accentForeground` for accent *text* (dark `#E8B455`, light `#8A5A06`, both AA on every surface), and keep `onyx.accent` for marks (rules, rings, fills). Today accent text in the mockups borrows `chat.editedFileForeground`. Also change the registered defaults of `onyx.accent`, `onyx.ok`, `onyx.warn`, `onyx.error` to the Touchstone values in IDENTITY.md so that other themes inherit the same meaning (gold for decide, ember for warn).
2. **Accept All as a real primary.** `browser/changes/onyxChangesView.ts` `_textButton`: give the Accept All button the class `primary` and change the CSS selector `.onyx-changes-summary .onyx-run-actions .onyx-text-button:first-child` to `.onyx-text-button.primary`. The current selector works only because Accept All is created first.
3. **Replace the gem with the Streak glyph.** `browser/onyxGem.ts` `renderOnyxGem()` draws a three-facet gem. Replace its paths with the two rectangles of `docs/brand/mark/glyph.svg` (viewBox 16, `rotate(-36 8 8)`), keeping the function's signature and the `onyx-gem` class so every caller (onboarding hero, chat welcome, empty states, inline-edit row) changes at once. Rename the function in the rename sweep.
4. **A mark in the empty Changes view.** `onyxChangesView.ts`, the `files.length === 0` branch: prepend `.onyx-empty-mark` holding the glyph at 40 px, as in `empty-changes-*.png`. The CSS already styles it (muted, not accent).
5. **Hunk acceptance moment.** `onyxChangesView.ts`: when a hunk or file is accepted, add the class `accepted` to its `.onyx-change-hunk` for 160 ms before re-rendering. CSS to add then: `.onyx-change-hunk.accepted { border-left-style: solid; border-left-color: var(--vscode-onyx-ok); }` with a 160 ms `border-color` transition under `.monaco-enable-motion` only. This is the identity's one delight: the dash closing into ink.
6. **The approval card.** The per-command approval (`browser/terminal/onyxTerminalTool.ts`, rendered by the core chat confirmation widget) should read as a proposal, as in `approval-*.png`:
   - Container: Inner tier, `--vscode-editorWidget-background`, 1 px **dashed** `--vscode-onyx-accent` border, 12 px padding, 10 px gaps.
   - Title: `codicon-terminal` in the accent, "Run this command?", `body1` semiBold.
   - The command in a `textCodeBlock` block, monospace, wrapping.
   - A facts grid in `label2`: Proposed by (model, turn), Runs in (folder), Network (on/off for this command).
   - Buttons: **Run Once** primary (gold), **Deny** secondary; keyboard hint at the right (Enter runs, Escape denies). No "always allow" control.
   - After the decision the card collapses to one line: "Ran `cmd` · you allowed it · exit N" with a solid ok rule and disc, or "Denied `cmd` · you refused it" with a solid error rule, disc and struck command.
   If the core widget cannot take a class, contribute the card as Onyx chat content instead; do not restyle the core widget globally.
7. **Status bar items.** `browser/onyxStatusBar.ts`: when proposals are staged or a command waits, show "N proposals to review" / "1 command waiting for you" with `color: new ThemeColor('onyx.accentForeground')` and no background; otherwise no accent. The model item stays neutral and says whether the model has a datasheet ("measured" / "not measured").
8. **Datasheet and scorecard.** These open as Markdown and plain-text untitled editors (`browser/models/onyxMeasureModel.ts`, `browser/lab/onyxMeasureRepository.ts`), so the theme's Markdown token colours style them (headings strong, tables in punctuation grey). To carry the state language in text, prefix each measured line with its mark: `●` measured and passed, `○` measured and failed, `◌` not measured. A rendered view is a larger change and is out of scope.

### Welcome and empty states (spec)

#### First-run welcome (`welcome-*.png`)

Replaces the content of the Onyx walkthrough page for a first launch (`extensions/theme-onyx` walkthrough, or the getting-started page if that is where it lands).

- **Lead:** the glyph (40 px, muted) and "Welcome" in `heading1`. One lede line in `body1` muted, at most 560 px wide: the model proposes, you decide, proposals stay dashed, models are measured.
- **Legend:** four equal cards on the Inner tier teach the state language once: Proposed (dashed ring), Accepted (solid ok disc), Refused (solid error disc), Not checked (dotted ring), each with one plain sentence. This is the only place the legend appears; everywhere else the marks speak for themselves.
- **Get ready:** one bordered list (Inner tier), one row per step, each with its state mark, a semiBold title, a muted detail line and one action. Exactly one action is primary (gold): the next undone step that needs a decision (here, Measure). Done steps show the ok disc; undone steps the dotted ring.
- The status bar shows the model and "not measured" until a datasheet exists.

#### Empty chat (`empty-chat-*.png`)

- Centred in the chat panel: glyph (40 px, muted), headline "Ask the model on this Mac" (`heading3` semiBold), one body sentence: answers, edits and commands come back as proposals, drawn dashed; nothing changes or runs until you accept it.
- Three suggestions as quiet bordered rows (Control tier), built from the open file; no accent.
- The input (Outer tier) shows the model as a neutral pill with "measured" when a datasheet exists.

#### Empty Changes view (`empty-changes-*.png`)

- The existing `.onyx-empty` block (headline "No proposed changes" and its body text), plus the glyph as `.onyx-empty-mark` (spec item 4). No accent: there is nothing to decide.
