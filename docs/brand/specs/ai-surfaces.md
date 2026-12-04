# AI surfaces: audit and target design

> **Written for the Rockling rebrand (2026-12-04).** The product was renamed Onyx again the same day and kept this identity ([naming history](../../naming/README.md)). This spec is kept as written: where it says Rockling, the product now says Onyx; theme ids are `Onyx Dark`, `Onyx Light` and the two high-contrast themes, and the settings node is `onyx`.

Owner: the AI-surfaces session, branch `rockling-ai-surfaces`. Phase 1 of the Rockling rebrand: this document only; no product code changed. Approved by the coordinator on 2026-12-04 with the decisions recorded at the end.

Scope: every place the model's output, a proposal, or a person's decision appears. That covers the chat and empty chat, inline edit, ghost text, Changes view and staged hunks, background and explicit review, the command approval card and the line a decided command leaves behind, the agent timeline, run status and "waiting for you", verification marks, the model library and datasheet, the status bar items that report proposals, and the control plane.

Method: I read the code and CSS, and looked at the committed screenshots in `docs/images/` (`MANIFEST.md`: packaged build of 737c0c4c8cb, 2026-12-03). The app was not launched. Paths are relative to `src/vs/workbench/contrib/onyx/browser/` unless they start with `common/`, `extensions/` or `docs/`. Internal names keep `onyx`. Product names in this document mean the product, whichever name it ships under.

Read with [IDENTITY.md](../IDENTITY.md) and [SURFACES.md](../SURFACES.md). Hex values belong to the identity session's palette. This spec names **roles and tokens** only, so it holds whatever values the warm-stone, tide-pool-ink palette settles on.

---

## a. Weaknesses found

Ranked by how much each one damages the product's core promise ("AI proposes, you decide").

### The three biggest

1. **"Waiting for you" is invisible where you watch the run.** When a command waits for approval, the run in Agent Activity keeps pulsing steel as "running". `_waitForDecision` only raises a counter (`terminal/onyxTerminalTool.ts:453-460`) and never touches the run's state.
   - A run that ends with staged, unreviewed edits gets the solid **ok** disc (`media/onyxControlPlane.css:159`), which claims a verified result although nothing was decided or checked.
   - The status bar's "N commands waiting for you" has no command, so clicking it does nothing (`onyxStatusBar.ts:117-127`).
   - *Breaks:* Answerable, plus IDENTITY principles 1 (gold means you decide) and 2 (proposals never look finished). The product's defining state is missing from its own timeline.
2. **Proposals and existing code share one look, and outcomes share the success mark.**
   - **Inline edit:** the lines about to be replaced get the same gold wash and dashed gold rule as the proposed lines (`media/onyxInlineEdit.css:59-62` vs `70-73`, class `onyx-inline-hunk` from `editor/onyxInlineEditController.ts:214`). In `docs/images/onyx-inline-edit.png` the old line 5 looks like part of the proposal. Nothing shows which hunk ⌘⏎ will settle.
   - **Command line:** a command you allowed that then failed, timed out or was stopped still gets the ok disc and the solid ok rule (`terminal/onyxTerminalTool.ts:128-139`, `media/onyxChanges.css:318-327`). "You allowed it" and "it succeeded" are fused into one mark.
   - **Explicit review:** a model's "no problems found" and its low-severity findings are marked `ok: true` (`review/onyxReviewChanges.ts:155-165`). A model's opinion is drawn as a pass.
   - *Breaks:* principles 2 and 4 (only claim what was checked), and Exact.
3. **Gold and the generic-AI look leak out of the decision role.**
   - **Theme:** `button.background` is the accent, so every primary button in the workbench is gold: Commit, Save dialogs, "Clear" in Clear Legacy Grants (`extensions/theme-touchstone/themes/touchstone-dark-color-theme.json:209`). So is `charts.yellow` (`:330`).
   - **Context Budget:** the bar paints the system-prompt slice in `--vscode-onyx-accent` and the history slice in an accent mix, and uses ok, warn and error as plain category colours (`controlPlane/onyxContextBudgetView.ts:32-39`, visible in `onyx-control-plane.png`).
   - **Glow:** `onyx.glow` is still registered as an accent-derived "glow for live activity" (`onyxColors.ts:27-31`).
   - **High contrast:** the accent is violet and warn is pale yellow (`onyxColors.ts:11,41`), so meanings swap hue.
   - **Sparkle:** the chat agent's avatar and the inline edit row both use `Codicon.sparkle` (`agent/onyxChatAgent.ts:48`, `editor/onyxInlineEditController.ts:362`), and so does Generate Commit Message (`common/onyxHub.ts:95`). The sparkle is the most generic AI sign there is.
   - *Breaks:* principle 1, Consistent, and the direction's "not generic AI".

### Per surface

| # | Surface | Weakness | Where | Principle broken |
| --- | --- | --- | --- | --- |
| 1 | Inline edit | Deletion-only hunks are drawn with a dashed **warn** (ember) top border: "read closely" used for "proposed removal" | `media/onyxInlineEdit.css:64-66` | Gold means decide; Consistent |
| 2 | Inline edit | Proposed lines are a plain-text view zone at `opacity: .85`, with no syntax colour and a non-focusable `aria-label` div that screen readers cannot read | `editor/onyxInlineEditController.ts:221-233`, css `:75` | Code leads; accessibility |
| 3 | Inline edit | Accept and reject leave no trace: no ink moment, no announcement on the last decision | controller `:196-200` | Answerable; Delightful (a confirmation is missing) |
| 4 | Inline edit | Key hints (⌘⏎ ⌘⌫ ⌥D esc) are baked into localised strings instead of read from the keybinding service | controller `:236`, `:365`; `editor/onyxInlineEditSession.ts:208` | Consistent; wrong on other keymaps |
| 5 | Inline edit | Escape discards every remaining hunk with no undo message | controller `:304-312`, `:494` | Answerable |
| 6 | Inline edit, diff | ⌥D opens the upstream diff editor, which draws the proposal in `diffEditor.inserted*`; Touchstone sets that to the **ok** green | `touchstone-dark-color-theme.json:147-154` | Proposals never look finished |
| 7 | Changes view | Diff lines take their *text* colour from `gitDecoration.added/deletedResourceForeground`, a file-name token; code reads in green or red | `media/onyxChanges.css:211-219` | Code leads; Consistent (wrong role) |
| 8 | Changes view | No keyboard path through hunks: no next/previous hunk command, accept and reject per hunk only by tabbing to icon buttons; Accept All and Reject All have no keybinding | `changes/onyxChangesView.ts:221-231`, `:315-345` | Focused; accessibility |
| 9 | Changes view | The "read closely" certificate line and an uppercase "MODERATE RISK" chip, both ember, are louder than the code; the verification sentences above the file run to two lines each | `onyx-changes.png`; `changes/onyxChangesView.ts:126-133`, `:183-188` | One thing leads; Calm |
| 10 | Changes view | Reject All's tooltip says "Discard every staged edit" and the empty state says "the agent", while elsewhere the actor is the product or "the model" | `changes/onyxChangesView.ts:140`, `:156` | Calm (plain-spoken, one voice) |
| 11 | Approval | The network and project-check approvals do not use `onyx-approval-card`; they render as the plain upstream dialog. Two decisions, two looks | `terminal/onyxTerminalTool.ts:335-355` | Consistent |
| 12 | Approval | The card is achieved with `!important` and `::first-line` over the core dialog; the decided-line rule hangs on the global selector `.progress-step:has(.codicon-circle-large-filled)` and restyles any chat row using that codicon | `media/onyxChanges.css:276-339` | Consistent (leaks beyond its owner) |
| 13 | Approval | Copy drifts: "Deny" button, "you refused it" line, "Command denied by the user" in the timeline; "The agent wants to use the network" vs "Lodvane wants to run a project check" | `terminal/onyxTerminalTool.ts:134`, `:274`, `:340-341` | Calm (one vocabulary) |
| 14 | Agent timeline | Run headers are click-only `div`s (no tabIndex, role or aria-expanded); Pause, Resume, Stop and Redirect exist only as buttons, with no commands | `controlPlane/onyxActivityView.ts:250-280`, `:262-270`; `controlPlane/onyxInspectorView.ts:107-140` | Accessibility; Focused |
| 15 | Agent timeline | Every status change rebuilds the view with `DOM.clearNode`, which destroys the focused button and replays the slide-in on up to 150 steps | `controlPlane/onyxActivityView.ts:152`; css `:250-251` | Calm; motion without purpose |
| 16 | Agent timeline | Step marks are colour-only: same 6 px disc in grey, ok or error. A successful tool result uses the "accepted" disc | `media/onyxControlPlane.css:255-272` | Shape before colour; principle 4 |
| 17 | Agent timeline | Failed and Cancelled (stopped by you) share the error disc; a turn-limit end is a solid ember disc although the identity draws "timed out" as a dotted ring | css `:163-169` | Exact |
| 18 | Agent timeline | Activity labels and reasons are hard-coded English (`Model turn ${n}`, "User redirected the agent", "denied by the user", …); the virtual timeline prints the raw kind `toolCall` | `agent/onyxAgentLoop.ts:174-843` (about 40 sites); `controlPlane/onyxVirtualTimeline.ts:92` | Localisation rule; Calm |
| 19 | Control plane | Every run, stat, ledger row and snapshot is an equal bordered `editorWidget` card; about nine uppercase micro-label styles with mixed tracking (0.04, 0.05 and 0.06 em) and mixed sizes; a chip at the control tier and a segmented control at the pill tier | `media/onyxControlPlane.css:104-106`, `:397-401`, `:454-461`, `:492-499`, `:671` | One thing leads; Consistent (tiers) |
| 20 | Control plane | Debug codicons for run control; `Codicon.pulse` as the container icon and `$(pulse)` leading the idle model status item | `controlPlane/onyxActivityView.ts:263-269`; `controlPlane/onyxControlPlane.contribution.ts:25`; `onyxStatusBar.ts:136` | Upstream look; "nothing pulses unless running" |
| 21 | Control plane | Transitions on `.onyx-run`, `.onyx-budget-slice` and `.onyx-stat` run by default and are only switched off under `.monaco-reduce-motion`; `.onyx-run` still transitions a `box-shadow` nothing sets | css `:108-111`, `:360-363`, `:402-405` | Motion only with a job |
| 22 | Verification | "Not applied", "running", "timed out", "stale" and "not checked" all collapse to `ok: undefined` on the timeline; "verified" is `ok: true` even when problems remain | `verification/onyxVerificationService.ts:178`; `common/onyxVerification.ts:180-182` | Exact; principle 4 |
| 23 | Verification | Unlocalised: `Task: ${label}`, "Checks not run / Running checks / Checks passed / Checks failed", "Checks not run: … unsaved changes" | `verification/onyxTaskVerification.ts:71-87`; `verification/onyxVerificationService.ts:245` | Localisation |
| 24 | Review | Background findings become ordinary Warning or Info markers with `source: 'onyx'`, indistinguishable from compiler diagnostics; a failed idle review only logs | `review/onyxIdleReview.ts:165`, `:186-196` | Proposals never look finished; Exact |
| 25 | Ghost text | Upstream look and keys, tinted gold only by theme; the high-contrast themes define no `editorGhostText.*`, so in HC a suggestion is plain grey | `extensions/theme-onyx/themes/onyx-*-hc-color-theme.json` | Consistent; contrast |
| 26 | Datasheet | Plain-text marks are `●` passed, `○` measured and failed, `◌` not measured. The open ring means *proposed* in the identity, so a failure reads as "pending" | `common/onyxDatasheet.ts:239-245` | Shape before colour (shape reused) |
| 27 | Model library | Its own marks (`$(check)` installed, `$(star-full)` recommended), words for measured state, sentence-case titles, "measured on this Mac" | `models/onyxModelLibrary.ts:60-63`, `:139-152`, `:215`, `:230` | Consistent |
| 28 | Colours | `onyx.accentSoft`, `ok`, `warn` and `error` are described as "control plane" colours; nothing says "decision" | `onyxColors.ts:21-48` | Consistent (the token's meaning is the contract) |
| 29 | Empty chat | The upstream chat input chrome is unchanged: "Describe what to build", "Agent", "Auto", "Default permissions" | `onyx-inline-edit.png`, `onyx-light.png` | Upstream look |
| 30 | Accessibility | The accessible view prints raw enums (`run.status`, `entry.kind`, `risk.level`); inline-edit help leaves out ⌥D; there is no help for the approval card or the decision marks | `onyxAccessibility.ts:76-125` | Accessibility |
| 31 | Record | Rejections leave no record. Accept writes an `acceptance` journal event (`changes/onyxChangeSetService.ts:539`), but `rejectFile`, `rejectHunk` and `rejectAll` write and fire nothing (`:549-600`). The person's "no" is lost | — | Answerable |

Not counted as weaknesses: the approval card's facts and keys line (`onyx-terminal-approval.png`), the status bar's gold "N files to review" and "N commands waiting for you" text, and the Changes view's acceptance moment. All of these are right and are kept.

---

## b. Target design

### b.0 The shared grammar

Every surface below uses only these pieces.

**Roles (colour tokens).** The identity session sets the values; this spec fixes the meaning.

| Role | Token | Means | Never used for |
| --- | --- | --- | --- |
| Decision mark | `--vscode-onyx-accent` | a proposal or a question waiting on the person | categories, charts, running, focus, links, buttons that do not settle a proposal |
| Decision text | `--vscode-onyx-accentForeground` | text that names an open decision ("3 hunks to review") | anything else |
| Proposal wash | `--vscode-onyx-accentSoft` | background behind **proposed** lines only | the lines a proposal would replace |
| Ink, accepted | `--vscode-onyx-ink` (new; the strong neutral) | a decision the person made: accepted, allowed | anything checked; ink claims nothing about correctness |
| Verified ok | `--vscode-onyx-ok` | a result that was actually checked and found ok: a check with no new problems, a command that exited 0 | accepting, allowing, a model's opinion, a tool call that merely returned |
| Decision button | `--vscode-onyx-decisionButton-background`, `-foreground`, `-hoverBackground` (new) | the fill of a button that settles a proposal | any other button |
| Refused or failed | `--vscode-onyx-error` | rejected, denied, conflict, a command that exited non-zero, a failed run | categories |
| Read closely | `--vscode-onyx-warn` | a fact that asks for a closer look | removal, proposals |
| Information | `--vscode-focusBorder`, `--vscode-progressBar-background`, `--vscode-textLink-foreground` | running, selected, focus, links | decisions |
| Neutral | `--vscode-descriptionForeground`, `--vscode-foreground` | finished with no claim, categories, metadata | — |

**Acceptance is ink, not green** (coordinator decision, 2026-12-04). Accepting checks nothing, so it never borrows the colour of a check. Green appears only on results that were verified.

`onyxColors.ts` (owned by this session):
- registers `onyx.ink` (default: the theme's strong text, `tab.activeForeground` role) and `onyx.decisionButton.background`, `.foreground`, `.hoverBackground` (defaults: `onyx.accent`, the identity's on-fill colour, the fill hover);
- removes `onyx.glow` (its one theme key goes with it in the identity session's theme source);
- rewrites the descriptions of `onyx.accentSoft`, `onyx.ok`, `onyx.warn` and `onyx.error` to name the roles above.

The hex defaults come from the identity session's merged token source.

In high contrast, the accent must stay in the gold family and warn must be ember, never the reverse. The dashed shape carries the meaning even if hue is lost. Values come from the identity session.

**Marks (shape first).** One 8 px mark size for states, at the pill tier `--vscode-cornerRadius-circle`. One rule width, defined once as `--onyx-rule-width: calc(var(--vscode-strokeThickness) * 2)` on `.monaco-workbench`; the identity's single 2 px exception is a mark, not a border.

| State | Mark | Rule beside content | Text |
| --- | --- | --- | --- |
| Proposed / waiting for you | open **dashed** ring, accent | dashed, accent | normal; the label in `accentForeground` |
| Accepted / allowed | solid disc, ink | solid, ink (then fades, b.1) | normal |
| Verified ok | solid disc, ok | none | ok, only for the result's words |
| Rejected / denied | solid disc, error | none (the item leaves) or solid error on the record | muted, struck |
| Failed / conflict | solid disc, error | solid, error | error |
| Not checked / stopped / timed out / stale | dotted ring, muted | none | muted |
| Running | solid disc, progress; opacity pulse only under `.monaco-enable-motion` | none | normal |
| Finished, no claim | solid disc, `descriptionForeground` | none | normal |

**Vocabulary.**
- Edits: **Accept / Reject**, everywhere. Inline edit's "keep" becomes "accept".
- Commands and network: **Run Once / Deny**, then "Ran … · you allowed it" and "Denied … · you denied it".
- The actor is **the model**: "the model proposed", "the model wants to run". The product name is used for the product, never as the speaker.
- A model's review is a **finding**, never a pass.

**Keyboard and announcement rules.**
- Every decision reachable by mouse is a command with a keybinding or an `f1` entry.
- Hints are rendered from `IKeybindingService.lookupKeybinding(id)?.getLabel()`, never typed into a string.
- Every decision is announced with `aria.status` once it lands: "Accepted 1 hunk in invoice.js", "Rejected …", "Denied …".

**Tooltips.** Through `IHoverService` (`managedHoverDelegate`), not native `title`.

### b.1 The acceptance moment: one reusable piece

**What.** Three beats:
1. **Close:** the dashed accent rule beside a proposal closes into a solid **ink** line (`--vscode-onyx-ink`), drawn down over the dashes from top to bottom.
2. **Hold:** the ink line holds briefly.
3. **Fade:** the line fades out, leaving the lines as ordinary code; then the item leaves its list.

Never green: accepting checks nothing.

**Timing.** Close 160 ms (`ease-out`), hold 240 ms, fade 160 ms (`ease-in`). Total `ONYX_INK_MS = 560`, replacing `ACCEPTANCE_MOMENT_MS` (160). The phase 3 PR states the longer wait. The view takes no clicks only during close and hold (400 ms); the fade does not block.

**How.**
- New `media/onyxInk.css` defines:
  - `.onyx-pencil`: a positioned element with `border-inline-start: var(--onyx-rule-width) dashed var(--vscode-onyx-accent)`.
  - `.onyx-pencil::after`: the ink line, `--vscode-onyx-ink`, `transform: scaleY(0)`, `transform-origin: top`, `opacity: 1`.
  - `.onyx-pencil.inked::after { transform: scaleY(1) }`; `.onyx-pencil.inked` also drops the dashed border colour to transparent so only ink shows.
  - `.onyx-pencil.inked.faded::after { opacity: 0 }`.
- Motion gating:
  - Under `.monaco-enable-motion` there is a `transform 160ms ease-out, opacity 160ms ease-in` transition.
  - Under `.monaco-reduce-motion` the line is solid ink at once and the item leaves without hold or fade. The announcement is the confirmation.
- A dashed border cannot interpolate to solid; an overlay line that grows can. That is why the piece is built this way.
- New `onyxInk.ts` exports:
  - `ONYX_INK_CLOSE_MS`, `ONYX_INK_HOLD_MS`, `ONYX_INK_FADE_MS`, `ONYX_INK_MS`.
  - `inkThen(elements: readonly HTMLElement[], container: HTMLElement, reducedMotion: boolean, then: () => void): IDisposable`. It adds `inked` and `container.classList.add('settling')` (no pointer events). After close plus hold it adds `faded` and removes `settling`. After the fade it calls `then`.
  - When `reducedMotion` is true or `elements` is empty, it calls `then` synchronously.
  - Disposing cancels every timer and runs nothing.
  - The caller passes `IAccessibilityService.isMotionReduced()`, so the helper has no service dependency and is unit-testable with a fake clock.
- The accept itself always happens on the click, before the moment. Only the re-render waits. This keeps today's behaviour (SURFACES item 5).
- The first accepted hunk in a window also sets the context key `onyxHasAcceptedProposal` (requested by the shell session for onboarding). It is set by `IOnyxChangeSetService` on `onDidApply` and by inline edit's accept, not by the animation.

**Where it is used.**
- Accepting a hunk, a file, or Accept All in the Changes view, on the hunks on show.
- Accepting a hunk in inline edit, on the proposal view zone's rule (the zone carries `.onyx-pencil`).

**Where it is not used.**
- **Reject, deny, dismiss:** the item simply leaves and an announcement confirms it. A "no" should not perform.
- **Ghost text:** Tab must be instant and the upstream widget owns it.
- **Run Once:** the modal closes; the decided line is already ink.
- **The control plane and the timeline:** they are records, not decisions.
- **Undo, and an accept that fails to land:** the hunk stays dashed and the reason is shown.
- **More than about 20 hunks at once (Accept All on a large set):** only the hunks on screen ink. Nothing animates off-screen.

### b.2 Inline edit

**Role.** A raised widget (`editorWidget`) at the Inner tier, under the selection.

| State | What shows |
| --- | --- |
| Idle | Nothing. |
| Prompting | Input row: the product glyph (`renderOnyxGem(16)` replacing `codicon-sparkle`), muted. Placeholder "Describe the change". Hint line from the keybinding service: "{acceptKey} to send · {escKey} to close". |
| Streaming | Status "Writing a proposal on this Mac… {n} characters", `aria-live=polite`. The row border is `--vscode-progressBar-background` (information, not gold). |
| Waiting for you | Covered in the list after this table. |
| Accepted (per hunk) | The ink moment (b.1) on the view zone's rule. The decoration is removed, then "Accepted hunk {n} of {m}" is announced. After the last hunk: "All hunks decided: {a} accepted, {r} rejected." |
| Rejected | The zone and decorations leave; "Rejected hunk {n} of {m}" is announced. |
| Stale (file changed underneath) | The rule turns dotted and muted. Status "The file changed under this proposal; it was not applied." Accept is disabled for that hunk. |
| Error | Status in `--vscode-errorForeground` with an error mark; announced assertively. The widget stays open with the instruction kept for retry. |

In the **Waiting for you** state:
- **Lines to be replaced:** new class `onyx-inline-replaced`. No wash. A muted dashed rule in `--vscode-descriptionForeground` and `text-decoration: line-through` with `--vscode-diffEditor-removedTextBackground` at the editor's own strength. They read as "would go", and are never drawn in gold.
- **Proposed lines:** the view zone, class `onyx-inline-proposal onyx-pencil`, with `onyx.accentSoft` wash and the dashed accent rule.
  - Text is `--vscode-editor-foreground` at full opacity; the dashed rule and wash carry "not yet", not lowered contrast.
  - Lines are tokenised with the model's language through `tokenizeLineToHTML` (already used by upstream hover rendering), so the code leads.
- **Current hunk:** an accent gutter marker (`glyphMarginClassName: 'onyx-inline-current codicon codicon-arrow-small-right'` in `onyx.accent`) and an overview-ruler mark in `onyx.accent` for every open hunk.
- **Deletion-only hunk:** the struck lines alone, plus a one-line zone "Remove {n} lines" with the pencil rule. No ember.
- **Status:** "Proposal, not in the file yet · hunk {n} of {m} · {acceptKey} accept · {rejectKey} reject · {nextKey} next · {diffKey} compare · {escKey} reject the rest".

**Keyboard path:** Cmd+I opens (existing `onyx.inlineEdit`); Enter sends; then the existing accept, reject, next, previous, diff and cancel commands. Rename the titles to "Accept Hunk" and "Reject Hunk".

Escape keeps its meaning but announces "Rejected {n} remaining hunks", and adds an undo entry. The existing `onyxInlineEditActive` context gates it, and it gives way to `suggestWidgetVisible` (`when` adds `!suggestWidgetVisible`).

**Focus order:** input, then the editor. During review, focus stays in the input. Shift+Tab moves to the editor and the review keys still work there, because they are bound on `onyxInlineEditReview`.

**Screen reader:**
- The proposal zone gets `role="region"` and `aria-label="Proposed lines {n} to {m}, not in the file yet"`.
- A new `onyx.inlineEdit.readProposal` command (Alt+F2, the accessible-view gesture) opens the proposal text in the accessible view.
- Accessibility help lists ⌥D.

**Contrast:** proposal text is foreground on base plus 15% gold wash. The identity's contrast tool must add this pair, and the replaced-line pair: foreground on `diffEditor.removedTextBackground`.

**Motion:** only the ink moment.

**Diff (⌥D):** the proposal diff editor (`ONYX_PROPOSAL_SCHEME`) gets an editor-scoped class `onyx-proposal-diff`. Under that class the inserted-line background becomes `onyx.proposalInsertedBackground` with a dashed accent gutter rule, so a proposal never shows in ok green. Ordinary git diffs are untouched.

### b.3 Ghost text

**Role:** a proposal at the lowest weight.
- `editorGhostText.foreground` stays the translucent decision text.
- The HC themes gain `editorGhostText.foreground` set to the HC accent and `editorGhostText.border` dashed. This is a theme file and belongs to the identity or shell session; see d.

There is no ink moment on Tab.

When the energy policy turns completions off, the model status item says "suggestions paused (battery)" in neutral text. The keys are upstream's and stay so.

### b.4 Changes view (staged hunks)

**Role:** a list of proposals on the base surface. File cards are at the Inner tier with a `widget.border` hairline; hunks are rows inside them.

**Hierarchy, top to bottom:**
1. The summary line: "{n} files · +a −r" in `label2` muted, with **Accept All** (the one decision fill, b.8) and **Reject All** (secondary) on the right.
2. The session record (c.1) as one `label2` muted line.
3. Files.
4. Verification, collapsed to one line per state count ("2 not checked · 1 not applied"), expandable; full sentences go to the hover. Verification only matters after an accept, so it no longer sits above the proposals.

**File header:**
- Path in mono `label2`, then the stat in tabular numerals.
- Risk as a pill chip (`--vscode-cornerRadius-circle`) in sentence case ("Moderate risk"), in warn text with no fill. The uppercase fill is dropped, so the chip stops outshouting the code.
- Actions: open, accept, reject.

**Hunk:**
- `.onyx-change-hunk.onyx-pencil` (dashed accent rule).
- A header with "Line {n}" and actions.
- The certificate line, muted. Only `read-closely` adds a warn mark (a small `codicon-eye` in warn) and keeps its text muted. The fact stays; the volume drops.
- Diff lines:
  - Text is `--vscode-editor-foreground` on `--vscode-onyx-proposalInsertedBackground` (added) / `--vscode-diffEditor-removedLineBackground` (removed), with `+`/`−` in `descriptionForeground`.
  - This replaces the `gitDecoration.*` text colours. In this view every line is a proposal, so the inserted background is `onyx.proposalInsertedBackground`, distinct from ok green; git diffs keep theirs (coordinator decision 3).

**States:**

| State | Look |
| --- | --- |
| Idle / empty | Glyph 40 px muted, "No proposed changes", body "When the model proposes edits, they wait here. Nothing changes in your files until you accept." No accent. |
| Proposed | As above. |
| Accepted | The ink moment, then the hunk leaves; announced. |
| Rejected | Leaves; announced; recorded (c.1). |
| Stale (rebased) | Dotted muted rule; "Moved: the file changed; this hunk was re-placed at line {n}". |
| Conflict | Solid error rule, struck lines, Dismiss only (as today). |
| Error (accept failed to land) | Stays dashed; an inline error line with the reason. |

**Keyboard path.** New commands, all gated on `focusedView == OnyxChangesViewPane.ID`:

| Command | Key |
| --- | --- |
| `onyx.changes.nextHunk` | J / ↓ |
| `onyx.changes.previousHunk` | K / ↑ |
| `onyx.changes.acceptFocused` | ⌘⏎, the same key as inline edit |
| `onyx.changes.rejectFocused` | ⌘⌫ |
| `onyx.changes.openFocused` | ⏎ on a hunk opens its diff; on a file header it toggles, as today |

Hunks become focusable (`tabIndex=-1`, roving focus; the first file header is `0`), with `role="listitem"` inside a `role="list"` per file. After accept or reject, focus moves to the next open hunk, or to Accept All when none remain.

**Screen reader:**
- Hunk `aria-label`: "Proposed hunk at line {n}, {a} added, {r} removed, {certificate}".
- Buttons keep their labels.
- The existing polite "staged edits" announcement stays.

**Motion:** the ink moment only.

### b.5 Command approval card and decided line

**Role:** a question, so an overlay with the only shadow, the dashed accent border, Inner tier (as today).

**Change:** one helper builds every approval dialog's `custom` options (`approvalCard()` already exists), used for:
- commands (`onyx-approval-card`)
- network access (`onyx-approval-card network`, icon `codicon-globe`)
- project checks (`onyx-approval-card check`, icon `codicon-beaker`)

Titles:
- "Run this command?"
- "Allow network access for this run?"
- "Run this project check?"

All facts in `label2`. The keys line is built from the dialog's buttons ("Enter runs it once · Escape denies"). The dangerous-command warning stays as the warning codicon *inside* the same dashed card. Danger is a fact to read closely (ember icon), and the decision is still gold.

**Decided line:**
- Lodvane-owned classes replace the global `:has(.codicon-circle-large-filled)` selector. The line is emitted as `MarkdownString` with `supportHtml` restricted to a `<span class="onyx-decided allowed|denied">`. If the chat renderer strips classes, a dedicated chat content part is the fallback; restyling the core widget globally is not.
- The decision and the result become two marks:
  - "● Ran `cmd` · you allowed it · ● exit 0": first disc ink (decision), second disc ok (a real result: the exit code was checked).
  - "● Ran `cmd` · you allowed it · ● exit 2": second disc error.
  - "● Ran `cmd` · you allowed it · ◌ stopped before it finished": second mark a dotted ring.
  - "● Denied ~~`cmd`~~ · you denied it": error disc, struck, no result.
  - The rule beside the line follows the decision (ink for allowed, error for denied), never the exit code. Only the result mark may be green.

**Keyboard:** Enter = Run Once, Escape = Deny (today's dialog defaults). The status item "N commands waiting for you" gets `command: 'onyx.focusWaiting'` (c.2).

**Screen reader:**
- The dialog's message is announced by the dialog.
- The decided line is plain text with the marks as words ("allowed", "exit 2").
- Accessibility help gains an "Approvals" section: what the card is, the keys, that there is no "always allow".

**Motion:** none.

### b.6 Agent timeline, run status and "waiting for you"

**Run states**, from the run's status plus what it left (derived in the view, see c.2):

| State | Mark | Label (localised) |
| --- | --- | --- |
| Running | solid progress disc, pulse under motion only | "Running" |
| Waiting for you: a command or network question is open | open dashed accent ring | "Waiting for you: 1 command" in `accentForeground` |
| Waiting for you: finished, proposals staged and open | open dashed accent ring | "Waiting for you: 3 hunks to review" |
| Paused by you | open solid ring, muted | "Paused" |
| Finished, all proposals decided, at least one accepted | solid ink disc | "Finished · 2 accepted, 1 rejected" |
| Finished, nothing proposed or all rejected | solid muted disc | "Finished" |
| Stopped by you | dotted ring | "Stopped" |
| Turn or time limit | dotted ring, warn text | "Stopped at its turn limit" |
| Failed | solid error disc | "Failed" |
| Journaled run with no outcome (window closed) | dotted ring | "Ended without a record" |

Paused moves from gold to muted. A person-initiated pause is not a proposal; gold is kept for what the model hands back. This is a deliberate deviation from IDENTITY's "paused run" row, reported to the coordinator.

**Step marks:**

| Step | Mark |
| --- | --- |
| Tool call or result | small muted disc. Neutral: returning is not accepting |
| Tool error | error disc and the word "failed" |
| Proposal staged / command proposed | dashed accent ring |
| Decision accepted / allowed | ink disc |
| Check that found nothing new | ok disc |
| Decision rejected / denied | error disc, struck label |
| Note | none |

The rail is `--vscode-strokeThickness` (not 1px literal).

**Hierarchy.**
- The run is a row, not a card. The card treatment (Inner tier, `editorWidget` background) is kept only for the **selected** run.
- Other runs are rows on the recessed panel with a hairline divider.
- Header: mark, title (`body2` semiBold), state label (`label2`), with actions revealed on hover or focus.
- The task-kind chip drops to `label2` muted text after the title; there is no chip.
- One section-label style for the whole control plane: `label2`, uppercase, 0.04 em, muted. The other eight are folded into it.

**Keyboard path:**
- Run headers become `role="button"`, `tabIndex=0`, `aria-expanded`; Enter and Space toggle and select.
- New commands, each `f1` and shown in the run's context menu: `onyx.run.pause`, `onyx.run.resume`, `onyx.run.stop`, `onyx.run.redirect`. They act on the selected run, or the only running one.
- Re-render by run (`DisposableMap<runId, …>`) instead of `clearNode` on the whole view, and restore focus to the same action after a status change.
- Slide-in only on steps appended since the last render.

**Screen reader:**
- Status changes are announced politely: "Run '{title}' is waiting for you", "… finished", "… failed".
- The status mark gets `role="img"` and its label.
- The Inspector's mark gets one too.

**Copy:**
- Every activity label in `agent/onyxAgentLoop.ts` is localised through `vs/nls`. Strings only; no logic changes.
- "{0} earlier steps" gets a singular form.
- "Model turn {0}" stays as the term, with "turn" used consistently. "Steer" is displayed as "Redirect".

**Motion:** the pulse under `.monaco-enable-motion` only. All other transitions move under `.monaco-enable-motion` (instead of on by default and off under reduce). The dead `box-shadow` transition is removed.

### b.7 Control plane (Context Budget, Compute, Inspector)

**Context Budget:**
- Categories get a neutral and information ramp, never the state colours: `charts.blue`, `charts.purple` and `textLink`, plus `descriptionForeground` at three strengths.
- The theme's `charts.yellow` stays gold only if the identity session keeps it; this view stops using it.
- Each slice is also told apart by a 1 px `editor.background` separator and the legend's order, so it survives greyscale.

**Compute:** "{0}% kept" becomes "{0}% accepted". "req" becomes "requests".

**Inspector:**
- Role labels are capitalised and localised.
- ⚙ is replaced by `codicon-settings-gear` in muted.

**Tiers:** chips at the pill tier; the ledger toggle at the control tier; hard-coded 8/6/12/20 px values replaced by `--vscode-spacing-*` and `--vscode-codiconFontSize-*` where a token exists, the rest named as local custom properties at the top of the file.

**Icons:**
- The container icon becomes the product glyph, if it can be registered as a product icon; otherwise `codicon-history`.
- Run control drops the debug codicons for `codicon-primitive-square` (stop), `codicon-debug-pause` (kept: it is the platform's pause) and `codicon-arrow-right` (redirect).

### b.8 Primary buttons and the decision fill

Gold fill belongs to buttons that settle a proposal: Accept All, the approval card's Run Once, and an inline Accept if one is added.

**Decided (coordinator, 2026-12-04):** the theme's `button.background` becomes the neutral fill, so upstream primary buttons stop speaking gold. The decision buttons take the new decision tokens explicitly:
- `.onyx-text-button.primary` (Accept All) uses `--vscode-onyx-decisionButton-background`, `-foreground` and `-hoverBackground`.
- The approval card's default button (Run Once) uses the same tokens, scoped with `.monaco-dialog-box:has(.onyx-approval-card) .monaco-button.default`.
- Nothing else in the product uses them.

### b.9 Verification marks

Five marks, one per meaning, from a single function `verificationMark(state)` in `verification/onyxVerificationService.ts`. The timeline and the Changes view both consume it.

| State | Mark |
| --- | --- |
| Running | progress disc |
| No new problems | ok disc. Text: "No new problems ({1} already there)" instead of "verified" when problems remain |
| New problems | error disc |
| Not checked / not applied / timed out | dotted ring with its own word |
| Stale | dotted ring, "Out of date: the file changed after the check" |

The unlocalised strings in `onyxTaskVerification.ts` are localised.

### b.10 Review findings

- Background (idle) findings are proposals of attention, not diagnostics:
  - `severity: Info` for all levels.
  - `source` set to the product's display name (from `productService.nameShort`, not the literal `'onyx'`).
  - Each message starts "Model review:".
  - `tags` are left empty, so the editor does not grey them.
- A failed idle review sets the badge's tooltip to "Background review failed: {reason}" and logs as now.
- Explicit review:
  - "No problems found" becomes "The model flagged nothing. This is the model's reading, not a check." with a muted solid disc, never ok.
  - Low-severity findings use the neutral mark, not ok.

### b.11 Models: library and datasheet

- **Datasheet marks:** `●` passed, `✕` failed, `◌` not measured. The key line changes with them. The open ring `○` is retired from text, because it means proposed.
- **Model library:**
  - Picks are labelled with the same three marks for measured state.
  - Installed keeps `$(check)`.
  - Recommended loses `$(star-full)` (a star reads as a rating, which this is not) and says "Recommended for this Mac's memory" in the description.
  - Titles take title case: "Model Library", "Measure a Model".
- The datasheet's editor: phase 3 only changes its marks. Opening it as a read-only resource instead of a dirty untitled buffer is listed as a follow-up, not in this scope.

### b.12 Chat and empty chat

- The agent's avatar becomes the product glyph:
  - `IChatAgentMetadata` takes `icon` and `iconDark` URIs (`src/vs/workbench/contrib/chat/common/participants/chatAgents.ts:131-132`), so `onyxChatAgent.ts` passes `FileAccess.asBrowserUri` of `media/streak-glyph.svg` (already in the tree) and drops `themeIcon: Codicon.sparkle`.
  - If the SVG cannot follow the theme's foreground there, ship a dark and a light variant beside it.
  - Generate Commit Message drops `$(sparkle)` for `$(git-commit)`.
- The empty chat keeps its SURFACES design. Copy change: "Ask the model on this Mac" (the machine is the point; Mac matches the platform).
- The upstream input chrome ("Describe what to build", "Agent", "Auto", "Default permissions") belongs to the core chat widget. Replacing its strings is a shell or chat-defaults question, listed in d.

### b.13 Status bar

- "N files to review" and "N commands waiting for you" stay, in `onyx.accentForeground`, both with `command: 'onyx.focusWaiting'`.
- The model item loses `$(pulse)` when idle (no icon; `$(loading~spin)` while generating, which upstream already gates on reduced motion).
- "tok/s" is localised.

### b.14 Contrast, all themes

Pairs the identity's contrast tool must add, each in dark, light, HC dark and HC light:

| Pair | Minimum |
| --- | --- |
| `editor.foreground` on `editor.background` + `onyx.accentSoft` (proposed lines) | 4.5 |
| `editor.foreground` on `diffEditor.removedTextBackground` (replaced lines) | 4.5 |
| `editor.foreground` on `onyx.proposalInsertedBackground` (Changes view, proposal diff) | 4.5 |
| `onyx.accent` dashed rule on `editor.background`, `sideBar.background`, `panel.background` | 3.0 |
| `onyx.ink` rule on the same three | 3.0 |
| `onyx.ok` disc on the same three | 3.0 |
| `onyx.decisionButton.foreground` on `onyx.decisionButton.background` and its hover | 4.5 |
| `button.foreground` on the new neutral `button.background` | 4.5 |
| `descriptionForeground` dotted ring on the same three | 3.0 |
| `onyx.accentForeground` on `statusBar.background` and `panel.background` | 4.5 |
| Context Budget category fills against each other | 3.0, adjacent slices |

Nothing uses opacity on text: the `.85` and `.7` opacities go. Conflict lines use `descriptionForeground` with strike-through.

### b.15 Reduced motion, all surfaces

| Motion | Without reduced motion | Under `.monaco-reduce-motion` |
| --- | --- | --- |
| Ink moment | 160 ms | instant, and no wait before the re-render |
| Running pulse | 1.6 s opacity | static |
| Timeline slide-in | new steps only | none |
| All other transitions | only under `.monaco-enable-motion` | none |

Nothing else moves.

---

## c. Three small improvements

All three are presentation or record keeping. None changes who may do what: every edit still needs an accept, every command still needs Run Once, nothing is auto-approved.

### c.1 A per-session decision record: proposed, accepted, rejected

**Why.** Engineers want to know what the tool did. Researchers want the denominator: acceptance rates mean nothing without the rejections. Today rejections leave no trace (weakness 31).

**What:**
- `changes/onyxChangeSetService.ts` gains `onDidReject: Event<{ path; hunk: string | 'all'; runId?: string; lines: number }>`, fired by `rejectHunk`, `rejectFile` and `rejectAll`. It also writes a `rejection` journal record through a new `IOnyxControlPlaneService.recordRejection(runId, { path, hunk })` mirroring `recordAcceptance`. That needs `common/onyxTrace.ts` to gain `IOnyxTraceRejection` and `readTrace` to collect `rejections` (additive; old journals simply have none).
- A pure function in a new `common/onyxDecisionRecord.ts`: `tallyDecisions(events): { proposed; accepted; rejected; open; commandsAllowed; commandsDenied }`, counted in hunks. It is fed from `onDidAttemptStage` (proposed), `onDidApply` / acceptance events (accepted), `onDidReject`, and approval events. Since window open; in memory.
- Shown as:
  - one muted line under the Changes summary: "This session: 9 hunks proposed · 5 accepted · 3 rejected · 1 open · 2 commands allowed, 1 denied"
  - the same sentence in the control plane's accessible view
  - per run in the run's finished label (b.6)

**Tests:**
- `tallyDecisions` table tests.
- `onyxChangeSetService.test.ts`: reject fires `onDidReject` and records once per hunk, `rejectAll` once per file, and nothing fires when the hunk is already gone.
- `onyxTrace.test.ts`: a journal with `rejection` records parses, and one without still parses.

### c.2 "Waiting for you" as a first-class state, with a way to get there

**Why.** The product's promise is that the person decides. The screen should always answer "what is waiting for me?" in one keystroke (weakness 1, the biggest).

**What:**
- A pure `common/onyxWaiting.ts`: `whatIsWaiting(input: { approvalsOpen: number; stagedByRun: Map<runId, hunks>; runs }): { runId?; kind: 'approval' | 'proposals' | 'none'; count }`. Approvals come first (they block a run), then the oldest run's proposals.
- The Activity view uses it to draw the "Waiting for you" mark and label (b.6). The terminal tool's waiting observable gains the `runId` of each open question; read-only, nothing about how a question is asked or answered changes.
- New command `onyx.focusWaiting`, "Go to What Is Waiting for You":
  - With an approval open, it focuses the dialog.
  - With proposals, it opens and focuses the Changes view on the first open hunk.
  - With nothing waiting, it announces "Nothing is waiting for you".
- Both status items run it. It gets a default keybinding only if one is free. The candidate is `⌘⇧⏎`; phase 3 checks it against upstream and `onyx.*` defaults before binding it.

**Tests:** `whatIsWaiting` table tests, and a status-entry test that both entries carry the command.

### c.3 Honest outcome marks for decided commands

**Why.** Today "you allowed it" and "it succeeded" share one green mark (weakness 2). Engineers distrust a tool that paints a failed command green.

**What:**
- `decidedLine(command, exitCode)` returns the two-mark line from b.5, and a pure `decidedMarks(exitCode)` returns `{ decision: 'allowed' | 'denied'; result: 'ok' | 'failed' | 'stopped' | undefined }`.
- The network and project-check dialogs go through `approvalCard()`.
- The decided line's styling moves to `.onyx-decided` classes, and the global `:has(.codicon-circle-large-filled)` rules are deleted.

**Tests:**
- `onyxTerminalApproval.test.ts`: `decidedMarks(0)`, `(2)`, `(null)` and `(undefined)`.
- `decidedLine` text for each.
- All three dialogs carry `onyx-approval-card`; that it is a modal with Run Once as the primary button is unchanged and still asserted.

---

## d. Files

### Phase 3: files this session intends to change

**Product code** (`src/vs/workbench/contrib/onyx/`):

- `browser/onyxColors.ts` (sole editor): register `onyx.ink`, `onyx.decisionButton.*` and `onyx.proposalInsertedBackground`, remove `onyx.glow`, rewrite descriptions, and set every default (dark, light, HC) from the identity session's merged token source.
- `browser/onyxInk.ts`: **new**, the acceptance moment helper.
- `browser/media/onyxInk.css`: **new**.
- `browser/media/onyxInlineEdit.css`
- `browser/media/onyxChanges.css`
- `browser/media/onyxControlPlane.css`
- `browser/editor/onyxInlineEditController.ts`
- `browser/editor/onyxInlineEditSession.ts`: strings only.
- `browser/changes/onyxChangesView.ts`
- `browser/changes/onyxChangeSetService.ts`: `onDidReject`, the record, and the `onyxHasAcceptedProposal` context key on the first accepted hunk (shell session's request; onboarding reads it). No change to accept or reject semantics.
- `browser/changes/onyxProposalDiff.ts`: the `onyx-proposal-diff` editor class.
- `browser/terminal/onyxTerminalTool.ts`: presentation, `decidedMarks`, the waiting runId. Approval logic unchanged.
- `browser/controlPlane/onyxActivityView.ts`
- `browser/controlPlane/onyxInspectorView.ts`
- `browser/controlPlane/onyxContextBudgetView.ts`
- `browser/controlPlane/onyxVirtualTimeline.ts`
- `browser/controlPlane/onyxComputeView.ts`: strings.
- `browser/controlPlane/onyxControlPlane.contribution.ts`: container icon and run commands.
- `browser/controlPlane/onyxControlPlaneService.ts`: `recordRejection`.
- `browser/agent/onyxAgentLoop.ts`: localise activity strings only.
- `browser/agent/onyxChatAgent.ts` (sole editor): glyph avatar instead of `Codicon.sparkle`, description.
- `browser/onyxChatWelcome.ts` (sole editor): empty-chat copy (b.12).
- `electron-browser/onyx.contribution.ts` (sole editor): chat defaults and the chat input strings the product sets. The core strings themselves ("Describe what to build" in `chat/common/chatModes.ts`) are upstream; phase 3 overrides them only where the product already configures chat, and lists any it cannot reach.
- `browser/review/onyxIdleReview.ts`
- `browser/review/onyxReviewChanges.ts`
- `browser/verification/onyxVerificationService.ts`
- `browser/verification/onyxTaskVerification.ts`
- `browser/models/onyxModelLibrary.ts`
- `browser/models/onyxMeasureModel.ts`
- `browser/onyxStatusBar.ts` (sole editor): accent text only while a decision is waiting; the waiting and review entries run `onyx.focusWaiting`; no idle pulse icon; "tok/s" localised.
- `browser/onyxAccessibility.ts`
- `common/onyxTrace.ts`: the additive `rejection` record.
- `common/onyxDatasheet.ts`: marks.
- `common/onyxVerification.ts`: "verified" wording when problems remain.
- `common/onyxHub.ts`: Generate Commit Message uses `Codicon.gitCommit` instead of `Codicon.sparkle` (shell session's request).
- `common/onyxDecisionRecord.ts`: **new**.
- `common/onyxWaiting.ts`: **new**.

**Tests** (`src/vs/workbench/contrib/onyx/test/browser/`):

- `onyxChangesView.test.ts`
- `onyxChangeSetService.test.ts`
- `onyxInlineEdit.test.ts`
- `onyxInlineEditSession.test.ts`
- `onyxTerminalApproval.test.ts`
- `onyxTrace.test.ts`
- `onyxVerification.test.ts`
- `onyxDatasheet.test.ts`
- `onyxDecisionRecord.test.ts`: **new**.
- `onyxWaiting.test.ts`: **new**.
- `onyxInk.test.ts`: **new**.

Any e2e assertion text that the copy changes touch (for example `test/onyx/` checks reading "keep", "Deny", "refused" or "verified") is listed in the phase 3 PR. Those runs wait for phase 4.

**Docs:** `docs/brand/SURFACES.md`, where the status notes for items 5 to 8 change.

### Ownership (settled by the coordinator, 2026-12-04)

Not this session's; requests go through the coordinator:

| File | What this spec needs from it | Owner |
| --- | --- | --- |
| `extensions/theme-touchstone/themes/*.json`, `docs/brand/tools/themes.py` | the theme keys below | identity |
| `extensions/theme-onyx/themes/onyx-*-hc-color-theme.json` | the HC keys below | identity |
| `browser/onyxGem.ts` | the glyph used by inline edit, chat welcome and empty states | identity |
| `docs/brand/IDENTITY.md` | paused run muted; acceptance is ink; "Waiting for you" and "Finished, no claim" rows | identity |
| `docs/brand/CONTRAST.md`, `docs/brand/tools/contrast.mts` | the pairs in b.14 | identity |
| `browser/media/onyxOnboarding.css`, `browser/media/onyxArchitecture.css` | reduced-motion guards on "breathe" (`:65`) and the flash (`:120`) | shell |

### Theme keys this spec needs (for the identity session)

Dark, light, HC dark and HC light each:

1. `button.background`, `button.hoverBackground`, `button.foreground`: the neutral fill (b.8).
2. `onyx.ink`: the strong neutral for accepted (b.0, b.1).
3. `onyx.decisionButton.background`, `.hoverBackground`, `.foreground`: the gold fill and its on-fill text (b.8).
4. `onyx.accent`, `onyx.accentForeground`, `onyx.accentSoft`, `onyx.ok`, `onyx.warn`, `onyx.error`: HC accent in the gold family and HC warn ember, never the reverse (b.0).
5. Remove `onyx.glow`.
6. `editorGhostText.foreground` (and `editorGhostText.border` dashed) in both HC themes (b.3).
7. `onyx.proposalInsertedBackground`: the proposal-diff added-line colour, distinct from `onyx.ok`. Registered in `onyxColors.ts` with a default of `onyx.accentSoft`; the theme may override it. `diffEditor.*` for git diffs stay as they are (b.2, b.4).
8. `charts.yellow`: the Context Budget stops using it, so its value is the identity's call (b.7).
9. Contrast pairs to add: b.14.

---

## Decisions (coordinator, 2026-12-04)

1. Paused runs are muted, not gold (b.6). The identity session updates IDENTITY.md.
2. `button.background` is neutral; gold fill is scoped to decision buttons through `onyx.decisionButton.*`, registered here (b.8).
3. Proposal diffs get an added-line background distinct from ok green; git diffs are unchanged (b.2, b.4).
4. Acceptance is ink, not green: close, hold, fade (b.1). Green is only for verified results (b.0, b.5, b.9).
5. All three improvements (c.1, c.2, c.3) are approved. `⌘⇧⏎` for `onyx.focusWaiting` only if it is free in upstream and product defaults.

## Phase 3: what was implemented, and where it differs

Built on the Rockling identity (`IDENTITY.md`, the generated themes). Each item below is in this branch with unit tests unless it says otherwise.

**Implemented**
- Colours (`onyxColors.ts`): `onyx.ink`, `onyx.decisionButton.background`, `.hoverBackground` and `.foreground`, and `onyx.proposalInsertedBackground` are registered with defaults from the four Rockling themes. `onyx.glow` is removed. The high-contrast accent is gold and warn is ember.
- The acceptance moment (`onyxInk.ts`, `media/onyxInk.css`): `inkThen` and the `.onyx-pencil` rule, drawn as in SURFACES.md item 3. It is used by the Changes view (hunk, file, Accept All) and by inline edit's accept.
- Changes view:
  - proposal diff colours: editor text on the proposal wash or the removed-line background
  - risk in sentence case, in ember (warn), never in error
  - Accept All as the decision button
  - a keyboard path: `onyx.changes.nextHunk` and `previousHunk` (↓ ↑), `acceptFocused` (⌘⏎), `rejectFocused` (⌘⌫), `openFocused` (⏎ on a hunk); the hunk the keyboard is on keeps focus through a re-render
  - an accessible name for each hunk
- Inline edit:
  - replaced lines are struck through on the removed-line background
  - the proposal zone is in pencil at full strength, with an accessible name
  - the current hunk is outlined and marked in the overview ruler
  - key hints come from the keybinding service
  - "Accept" instead of "Keep"
  - Escape announces what it discarded and does not fire while the suggest widget is open
  - `onyx.inlineEdit.readProposal` (⌥F2)
  - the glyph instead of a sparkle
- Approvals:
  - one card (`approvalCard`) for commands, network calls and project checks
  - Run Once as the decision button
  - the decided line carries two marks (c.3, `decidedMarks`): an ink disc for allowed or a slashed circle for denied, then an error mark for a failed exit or an open ring for stopped. Exit 0 gets no mark.
- Runs and the control plane:
  - run marks by shape (c.2, `runMark`); paused is muted; finishing is never green
  - step marks by shape
  - transitions run only under `.monaco-enable-motion`
  - Context Budget is drawn in information colours
- Review: the model's findings are Info markers. Their source is the product name and each message begins "Model review:". "No problems found" is no longer a success mark.
- Datasheet: ✕ for measured and failed.
- c.1 decision record: the change set service counts accepted and rejected hunks and fires `onDidReject`. The Changes view shows "This session: … proposed · … accepted · … rejected · … open · … commands allowed, … denied".
- c.2 waiting state:
  - `whatIsWaiting` and `runMark`
  - the terminal service's `waitingRuns`
  - `onyx.focusWaiting`, "Go to What Is Waiting for You", run by both status bar decision items
- Shell requests:
  - no sparkles: the chat agent uses `codicon-vscode`, which the identity draws as the glyph; the commit action uses `$(git-commit)`
  - `onyxHasAcceptedProposal` is set on the first accepted hunk from either surface
  - the status bar uses the accent only while a decision waits, has no idle icon and no pulse, and localises "tok/s"

**Different from the plan**
- Timing follows `IDENTITY.md`: close 160 ms, hold 320 ms, fade 240 ms (720 ms in all).
  - The view takes no clicks during the close (160 ms), as SURFACES.md asks.
  - An inked hunk takes no clicks at all.
  - The re-render waits for the fade, so the hold and fade are seen.
  - With reduced motion nothing waits.
- `onyx.focusWaiting` has no default key: ⌘⇧⏎ is upstream's Insert Line Above.
- Rejections are counted for the session and fired as an event. They are not written to the run journal: a new trace record kind would change trace conformance, so that is left for a separate change.
- The chat agent's avatar uses the glyph codicon, not an image URI, so it follows the text colour in every theme.

**Done after the first hand-over**
- The agent loop's activity strings are localised; the English is unchanged, so the simulation baselines and trace replay still pass.
- Run-control commands: `onyx.run.pause`, `onyx.run.resume`, `onyx.run.stop` and `onyx.run.redirect` (Command Palette), acting on the selected run when it can take the control, otherwise the latest run that can (`common/onyxRunControl.ts`).

**Not done in this branch (follow-ups)**
- Replacing the debug codicons on the run header: the e2e suite selects `.codicon-debug-stop`, so the icons change together with that suite in phase 4.
- Per-run re-rendering in Agent Activity; raw enum values in the accessible view.

## Design review of the packaged Onyx build: fixes

From the review set in `docs/brand/review/` (dark 03, 07, 12, 14, 19, 22). One commit each.

1. **Hunk notes in Changes.**
   - A note every hunk shares is said once, under the file, in secondary text and plain words: "Placed by exact match. The model was not shown these lines this turn, so read them closely."
   - A hunk carries its own note only where it differs from the file's. Only such a hunk, when it is the one to read closely, is drawn in ember.
   - Each hunk is described (`aria-describedby`) by the note that covers it.
   - The six wordings are in `docs/SUPPORT.md`.
2. **Chips.** Agent Activity and the Inspector say "Chat" and "Quick edit", localised. No chip is uppercased any more, so the risk chip needs no override.
3. **Run marks.** Each staged edit records the run that staged it, and a hunk waits on that run. Before, a file remembered only the last run, so an earlier run with an open hunk in the same file showed the "nothing accepted" disc.
4. **Go to What Is Waiting for You.** Expands Changes and folds the other views of its container to their headers.
5. **Model picker.**
   - Onyx asks for its models as soon as its provider registers. Each model, Auto included, is drawn with the glyph.
   - `product.json` `defaultChatModelVendor: "onyx"` stops the picker asking to sign in to Copilot. While it has no model, it shows Onyx Local, not Copilot.
   - The upstream lines are in `REBASE.md`.
6. **First frame of the chat pane.** The Onyx agent registers before the views restore, so the first frame is the Onyx empty state, not "Build with Agent".
7. **Chat input.** The placeholder in Agent mode is "Ask, or describe a change to propose". The permissions chip says "Every command asks", and its entry in the list says "Every command asks; edits are proposals". Only the words change. This closes item 29 above and the shell spec's flag.
