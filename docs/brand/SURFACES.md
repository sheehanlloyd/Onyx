# Surfaces: what changed in CSS, and the markup changes still wanted

Part of the signature identity ([IDENTITY.md](IDENTITY.md)). The design branch changed CSS only and wrote the markup changes below as a spec.

**Status after the rename (2026-12-02).** Implemented: items 1 (`onyx.accentForeground` and the Touchstone defaults in `onyxColors.ts`), 2 (Accept All carries `primary`), 3 (`renderOnyxGem()` draws the Streak glyph), 4 (the empty Changes view leads with the glyph) and the first half of 7 (a status item "N files to review" in `onyx.accentForeground`, shown only while edits are staged). Not implemented:
- item 5, the acceptance moment: holding the accept for 160 ms changes when the accept happens, and the simulation rig and the recorded trace corpus depend on it happening on the click. Doing it means re-recording the corpus with a reason (R-48);
- item 6, the approval card;
- the second half of item 7 ("1 command waiting for you"; the terminal tool has no observable for a pending approval) and the "measured / not measured" model item;
- item 8, the datasheet marks;
- the first-run welcome page and the empty chat panel below, beyond the glyph the shared empty state now draws.

All pictures are **static mockups**: HTML pages in `mockups/` that load the product's real Onyx CSS files and the Touchstone theme colours, rendered by headless Chromium (`node docs/brand/tools/render-identity.mts mockups`). They are not screenshots of a running build. The chat panel, approval card and welcome page in them are mockups of the specs below (classes `mk-*`), not existing UI.

| Mockup | Dark | Light |
| --- | --- | --- |
| Editor chrome with an inline proposal | `mockups/png/editor-chrome-dark.png` | `mockups/png/editor-chrome-light.png` |
| Review (Changes view and proposal diff) | `mockups/png/review-dark.png` | `mockups/png/review-light.png` |
| Approval prompt | `mockups/png/approval-dark.png` | `mockups/png/approval-light.png` |
| First-run welcome | `mockups/png/welcome-dark.png` | `mockups/png/welcome-light.png` |
| Empty chat | `mockups/png/empty-chat-dark.png` | `mockups/png/empty-chat-light.png` |
| Empty Changes view | `mockups/png/empty-changes-dark.png` | `mockups/png/empty-changes-light.png` |

## Done in CSS on this branch

Files: `src/vs/workbench/contrib/onyx/browser/media/*.css`.

- **The accent means "decide".** `--vscode-onyx-accent` now appears only on staged hunks (dashed rule), inline proposals (dashed rule, soft wash), a paused run (open ring), and the controls that accept (Accept All fill, the accept icon on hover and focus). Running, selection, changed rows, links, pinned files, chips, the timeline and the onboarding hero moved to focus, progress, link, input-option or neutral colours.
- **No glows.** Removed the box-shadow glows on running runs, live stats and the focused inline-edit row; the pulse animation now changes opacity only.
- **State marks by shape.** Verification lines in the Changes view lead with a mark: dotted ring (not checked, timed out, not applied), solid progress dot (running), solid ok disc (verified), solid error disc (new problems). Conflict hunks get a solid error rule and struck-through lines.
- **Undefined tokens fixed.** `--vscode-fontSize-caption1` (not on the type ramp, so it silently inherited) is now `label2`; `--vscode-fontWeight-semibold` (misspelt, so it silently fell back to regular) is now `semiBold`. All 1 px borders and outlines use `--vscode-strokeThickness`.
- **Tiers.** The onboarding hero moved from the Outer to the Inner radius tier (it is a container inside a view, not an overlay) and lost its accent wash.
- `pnpm run stylelint` reports no design-token suggestions for these files. Every `--vscode-*` variable they use is in `build/lib/stylelint/vscode-known-variables.json`.

## Markup changes wanted (spec)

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

## Welcome and empty states (spec)

### First-run welcome (`welcome-*.png`)

Replaces the content of the Onyx walkthrough page for a first launch (`extensions/theme-onyx` walkthrough, or the getting-started page if that is where it lands).

- **Lead:** the glyph (40 px, muted) and "Welcome" in `heading1`. One lede line in `body1` muted, at most 560 px wide: the model proposes, you decide, proposals stay dashed, models are measured.
- **Legend:** four equal cards on the Inner tier teach the state language once: Proposed (dashed ring), Accepted (solid ok disc), Refused (solid error disc), Not checked (dotted ring), each with one plain sentence. This is the only place the legend appears; everywhere else the marks speak for themselves.
- **Get ready:** one bordered list (Inner tier), one row per step, each with its state mark, a semiBold title, a muted detail line and one action. Exactly one action is primary (gold): the next undone step that needs a decision (here, Measure). Done steps show the ok disc; undone steps the dotted ring.
- The status bar shows the model and "not measured" until a datasheet exists.

### Empty chat (`empty-chat-*.png`)

- Centred in the chat panel: glyph (40 px, muted), headline "Ask the model on this Mac" (`heading3` semiBold), one body sentence: answers, edits and commands come back as proposals, drawn dashed; nothing changes or runs until you accept it.
- Three suggestions as quiet bordered rows (Control tier), built from the open file; no accent.
- The input (Outer tier) shows the model as a neutral pill with "measured" when a datasheet exists.

### Empty Changes view (`empty-changes-*.png`)

- The existing `.onyx-empty` block (headline "No proposed changes" and its body text), plus the glyph as `.onyx-empty-mark` (spec item 4). No accent: there is nothing to decide.
