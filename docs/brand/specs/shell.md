# Shell spec: the window around the code

Phase 1 of the Rockling rebrand. Owner: the shell session (branch `rockling-shell`). Scope: everything that is not an AI interaction surface. That means the default themes and how they are chosen, the window chrome (title bar, activity bar, side bar, status bar, tabs, panels, Command Palette, notifications, menus), the product's own settings, first run and onboarding, empty states, the update dialog, and product icons. Chat, inline edit, the Changes view, the approval card, agent status and the model picker belong to the AI-surfaces session. The identity session owns palette and token **values**. This spec owns which **role** each chrome key takes and applies the values once they merge.

The audit used the code at `origin/main` 185ef76cfa0 and the packaged screenshots in `docs/images/` (see `MANIFEST.md`). Nothing was launched. Where a screenshot is cited, it is the 2026-12-03 capture of the Lodvane build.

Vocabulary follows `.github/skills/design-philosophy/SKILL.md`: a feeling, the principle it breaks, the move that restores it. Brand principles are numbered as in `docs/brand/IDENTITY.md` (B1 "Gold means you decide", B2 "Proposals never look finished", B3 "Shape before colour", B4 "Only claim what was checked", B5 "The code leads").

---

## a. Weaknesses found

Ordered by how much each one makes the product read as "a reskinned VS Code fork". The three that matter most are first.

### W1. Gold is the colour of every primary button, so it does not mean "decide" (breaks B1, *One thing leads*)

`extensions/theme-touchstone/themes/touchstone-dark-color-theme.json:209-211` sets `button.background` to assay gold (`#E3A93B`, hover `#EDB958`). The light theme does the same with `#D9972A`. `button.background` is the workbench-wide primary button. So gold also fills:
- the onboarding "Continue" and "Get Started" buttons (`docs/images/onyx-onboarding.png`), where nothing is waiting on a decision;
- Source Control's Commit, Extensions' Install, Settings' and dialogs' OK, notification primary actions, "Open Download" in the update dialog (`browser/update/onyxUpdateCheck.ts`), Debug's start, Git's Publish Branch, and so on.

The result: in the chrome, gold reads as "the default button", which is exactly how stock VS Code uses its blue. The one idea that is ours dilutes into a colour swap. `onyx.glow` (`#E3A93B40`, dark theme line 359, registered in `browser/onyxColors.ts:28`) is a glow token in a system that bans glows. It is unused in CSS, but it is still an invitation.

### W2. First run never reaches a first proposal (breaks *One thing leads*, *The interface explains itself*)

The path today:
1. The upstream onboarding overlay (`contrib/welcomeOnboarding/browser/onboardingVariationA.ts`) runs two steps, `LocalRuntime` then `Personalize` (`common/onboardingTypes.ts:55-58`).
2. Then the "Welcome to Lodvane" walkthrough (`extensions/theme-onyx/package.json`) offers **eight** steps: marks, runtime, measure, Auto routing, control plane, models, review, verification.
3. None of these steps makes a proposal or accepts one. The thing the product is *for* (a dashed proposal you accept into ink) is the ninth thing a new user would find, and only by knowing `⌘I`.

Along the way:
- The overlay's accessible name is "Welcome to Visual Studio Code" (`onboardingVariationA.ts:188`). A screen-reader user hears the upstream product first.
- The theme step offers upstream's "Dark 2026" and "Light 2026" and Solarized next to ours (`product.json` `onboardingThemes`). The keymap list's first entry is labelled "VS Code" (`onboardingKeymaps`).
- The runtime step stacks a bordered hero, a status line, a 2-line context lecture and a 3-line egress paragraph in `body2` muted text (`browser/onboarding/onyxRuntimeStep.ts:77-78, 125-127`). The two facts that matter (a runtime is here; nothing leaves this Mac by default) have the same weight as the footnotes. Strings use em dashes ("Ollama is running — 4 models ready") where the house style elsewhere uses a middle dot.
- The overlay blurs the whole window (`variationA.css:18-19`, `backdrop-filter: blur(8px)` on `inset: 0`). It draws hand-written shadows (`rgba(0,0,0,0.4)`, line 39) and a 12 px literal radius rather than the Outer tier. Its progress dots fall back to VS Code blue (`#007acc`, lines 104/113/119/627). It honours only `prefers-reduced-motion`, not the workbench's `.monaco-reduce-motion` (line 957).

### W3. Upstream VS Code still paints the first frame, and several bits of its chrome stay on screen (breaks *Sameness signals sameness*, the "not a reskin" goal)

- **First paint is VS Code.** `services/themes/common/workbenchThemeService.ts:73-215`: `COLOR_THEME_DARK_INITIAL_COLORS` and `..._LIGHT_...` are still upstream's Dark/Light Modern palette (`button.background #0078D4`, `focusBorder #0078D4`, `editor.background #1F1F1F`). They are keyed to our theme ids (line 159), so the first window before the theme file loads flashes VS Code grey and blue. `platform/theme/electron-main/themeMainServiceImpl.ts:23-26` opens the native window on `#1F1F1F` / `#FFFFFF`, not our base.
- **The floating-card "Modern UI" is upstream's look, not ours.** `workbench.experimental.modernUI` defaults to `true` (`browser/workbench.contribution.ts:849-853`). The side bar, editor and auxiliary bar sit as separate rounded cards with gaps on a recessed ground (`onyx-workbench.png`, `onyx-light.png`). In the light theme the recessed ground (`#F3F4F6`) and the base (`#FBFBFC`) are so close that the cards read as five white boxes with grey hairlines, with no hierarchy. This is the most recognisable "VS Code 2026" silhouette in the window.
- **Frosted glass on overlays.** `workbench.modernUIFrostedGlass` defaults to `true` (`workbench.contribution.ts:861-866`, `contrib/modernUI/browser/media/frostedGlass.css`). That puts a blur behind menus and the Command Palette. IDENTITY's overlay tier is a solid surface whose only extra is the shadow, and blur costs GPU on every palette open.
- **An Accounts button in a product with no account.** The activity bar shows the Accounts icon (`browser/parts/globalCompositeBar.ts:277`, storage key `workbench.activity.showAccounts`, default visible). It is visible in every screenshot, bottom left above the gear. It opens a menu whose only useful entries are upstream sign-ins that `onyxConfiguration.ts:71-108` already switches off elsewhere.
- **Sparkle icons.** The empty-editor watermark's "Open Chat" uses `Codicon.chatSparkle` (`browser/parts/editor/editorGroupWatermark.ts:48`). The agent's `themeIcon` is `Codicon.sparkle` (`contrib/onyx/browser/agent/onyxChatAgent.ts:48`, AI session's file). "Generate Commit Message" uses `Codicon.sparkle` (`contrib/onyx/electron-browser/onyx.contribution.ts:396`). The creative direction rules sparkles out.
- **The default icon theme is Seti** (`ThemeSettingDefaults.FILE_ICON_THEME = 'vs-seti'`, `workbenchThemeService.ts:48`). Its saturated per-language glyphs (orange JS, yellow JSON, the blue "i" for README) are the loudest colour in the side bar. The yellow and orange ones sit right next to our gold (`onyx-workbench.png`, explorer).

### W4. High-contrast themes use purple as the decision accent and make focus look like a decision (breaks B1, B3)

`extensions/theme-onyx/themes/onyx-dark-hc-color-theme.json:9,55,86`: `focusBorder`, `button.background` and `onyx.accent` are all `#B79CFF` (lavender). `onyx.warn` is `#FFD68A`, a yellow that reads as gold. The light HC has `#4A2FBF` for all three, and `onyx.warn` is `#8A5E14`, a gold-brown. So in HC:
- the accent is purple, the one hue family the direction rules out;
- focus and "decide" are the same colour, so a focused row looks like a pending proposal;
- warning looks like the decision accent.

`docs/brand/CONTRAST.md` covers only Touchstone Dark and Light, so none of this is checked.

### W5. The product's own settings are filed under "Workbench" and have no place of their own (breaks *The interface explains itself*, B5)

`contrib/onyx/common/onyxConfiguration.ts:110` registers every `onyx.*` setting with `...workbenchConfigurationNodeBase` (id `workbench`, title "Workbench", `common/configuration.ts:28-33`). `contrib/preferences/browser/settingsLayout.ts` `tocData` has no entry for them. In Settings, the local-first and approval defaults that define the product are scattered among a thousand workbench settings with no order:
- `onyx.inference.strictLocal` (on),
- `onyx.inference.allowLan` (off),
- `onyx.agent.networkTools` (off),
- `onyx.terminal.passEnvironment` (off),
- `onyx.discovery.enabled` (on).

The fact that every command and every edit asks first is not a setting at all (there is no "always allow"). So it is nowhere in Settings, and a user looking for "what can this do without asking me" finds nothing.

Copy problems in the same file:
- "an Lodvane agent run" (line 184);
- "under the \"onyx\" source" (line 242) leaks the internal name;
- several descriptions run past 80 words in one sentence chain (`onyx.index.maxFiles`, `onyx.context.requestTokens`).

### W6. The walkthrough reads as a feature tour, not a path (breaks *Room to breathe*, *One thing leads*)

`extensions/theme-onyx/package.nls.json`:
- Eight steps, several of them paragraphs with two or three command links each.
- Two steps are screenshots of the product (`media/control-plane-*.png`, `media/models-*.png`). Those go stale at every restyle and are captured with the old name.
- The `altText` of both image steps is hard-coded English with the product name in it (`package.json` walkthrough `altText`), not `%…%`-localised.
- The marks legend (`media/marks.svg`) is good and should stay first.

### W7. Cool graphite, not warm stone; chrome and editor too close in light (breaks *Elevation is encoded*)

The neutrals are hue ~220 (IDENTITY "Graphite"), which the direction replaces with warm stone. In light, recessed `#F3F4F6` against base `#FBFBFC` is a 1.06:1 step: the chrome does not recede, and Modern UI's card borders do all the work (W3). In dark the step `#111316` to `#15171B` is right in spirit. Values belong to the identity session. This spec fixes the *steps* the chrome must keep (section b).

### W8. Smaller things

- **Title bar.** "Experimental Alpha" is a text action in `TitleBarLeadingActionsGroup` (`onyx.contribution.ts:610-626`). It is honest and must stay. But it is drawn at the same weight as the layout controls and is the only text in the top right. It should read as a label, not as a button that competes.
- **Status bar.** The bottom-left remote indicator (`><`) shows in a product with no remote story (`onyx-workbench.png`). `statusBarItem.remoteBackground` equals the bar, which is right. Hiding it is not a setting today, so leave it and do not fill it.
- **Tabs.** `tab.activeBorderTop` is muted grey (`#8C939F`) on the active tab. That is a second "selected" signal beside the base-coloured background. Under Modern UI tabs it is redundant.
- **Update dialog** (`browser/update/onyxUpdateCheck.ts`). The copy is honest. Three equal link buttons plus Close, with the first ("Open Download") drawn gold, is W1 again. "Could Not Check for Updates" is a Warning severity, which draws ember. That is right.
- **Product icon.** The bundled Accounts and sparkle glyphs aside, the codicon set is fine. The Streak glyph (`browser/onyxGem.ts`, `browser/media/streak-glyph.svg`) is the only product mark in chrome, and it stays muted, which is right.
- **Empty editor.** `browser/parts/editor/media/letterpress-*.svg` is already the Streak at 10% opacity. Good, keep it.

---

## b. Target design

### The feeling

**Calm, exact, native.** Open the window and the code is the brightest, quietest thing. The chrome is warm stone one step behind it, with nothing coloured unless it is information (steel) or a decision (gold). It looks like a Mac app with an opinion, not a theme on someone else's app.

### b1. Surfaces: roles, tiers and ramps for the chrome

Rule: **chrome is Recessed, the code is Base, widgets are Raised, overlays are Overlay.** Every key below takes a *role*; the identity session supplies the stone value for each role in dark, light and both HC themes. The step between Recessed and Base must be at least **1.10:1** in light (today 1.06) and stay about 1.04 to 1.08 in dark. Separation comes from tone first and hairlines second.

| Area | Role | Keys |
| --- | --- | --- |
| Title bar | Recessed; text Secondary, inactive Muted | `titleBar.activeBackground`, `titleBar.inactiveBackground`, `titleBar.activeForeground`, `titleBar.inactiveForeground`, `titleBar.border` = Hairline |
| Command Center | transparent at rest; Raised on hover; text Secondary | `commandCenter.background` = Recessed (reads as transparent), `commandCenter.activeBackground` = Hover, `commandCenter.border` = Hairline, `commandCenter.inactiveBorder` = transparent |
| Activity bar | Recessed; icons Primary active, Muted inactive; active mark is a **2 px Primary-text bar**, no background, never gold | `activityBar.background`, `activityBar.foreground`, `activityBar.inactiveForeground`, `activityBar.activeBorder`, `activityBar.activeBackground` = transparent, `activityBarBadge.background` = Active, `activityBarBadge.foreground` = Strong |
| Side bar | Recessed; text Secondary; section headers `label2` uppercase muted (IDENTITY Type) | `sideBar.background`, `sideBar.foreground`, `sideBarSectionHeader.background` = Recessed, `sideBarSectionHeader.foreground` = Secondary, `sideBar.border` = Hairline |
| Tabs | inactive Recessed; active Base with Strong text; **no top border** | `tab.inactiveBackground`, `tab.activeBackground`, `tab.activeForeground`, `tab.activeBorderTop` = transparent, `tab.unfocusedActiveBorderTop` = transparent, `tab.border` = Hairline, `editorGroupHeader.tabsBackground` = Recessed |
| Editor | Base | `editor.background`, `editorGutter.background`, `breadcrumb.background` |
| Panel | Recessed; title active Primary, inactive Muted; active tab mark 1 px Primary | `panel.background`, `panel.border`, `panelTitle.activeForeground`, `panelTitle.inactiveForeground`, `panelTitle.activeBorder` |
| Status bar | Recessed; text Muted; items **never filled**; hover Hover | `statusBar.background`, `statusBar.foreground`, `statusBar.noFolderBackground`, `statusBar.debuggingBackground` = Recessed (debugging is shown by `statusBar.debuggingBorder` = warn, not a fill), `statusBarItem.prominentBackground` = Active, `statusBarItem.remoteBackground` = Recessed, `statusBarItem.remoteForeground` = Muted |
| Command Palette, Quick Open | Overlay, Outer tier, `widget.shadow`; selected row Active | `quickInput.background`, `quickInputList.focusBackground`, `quickInputTitle.background` = Raised, `pickerGroup.foreground` = Muted |
| Menus, context menus | Overlay, Outer tier, shadow; separator Hairline | `menu.background`, `menu.selectionBackground` = Active, `menu.separatorBackground`, `menu.border` = Hairline |
| Notifications, toasts | Overlay, Outer tier, shadow; icons by state (error garnet, warn ember, info steel) | `notifications.background`, `notificationCenterHeader.background` = Raised, `notificationsInfoIcon.foreground` = steel |
| Inputs, dropdowns, checkboxes | Raised; checked state steel (information, not decision) | `input.background`, `dropdown.background`, `checkbox.selectBorder` = steel, `inputOption.activeBorder` = steel |
| Scrollbars | Muted at 20/33/47% | `scrollbarSlider.*`, `scrollbar.shadow` = transparent |
| Focus | steel, 1 px, everywhere | `focusBorder`, `statusBar.focusBorder`, `statusBarItem.focusBorder`, `list.focusOutline` |

**Modern UI.** Keep `workbench.experimental.modernUI` on, because it is the architecture upstream now maintains. Restyle it so the cards are **one plane, not five boxes**:
- the side bar, panel and auxiliary bar cards take Recessed with no border (`sideBar.border`, `panel.border` = transparent under `.modern-ui`);
- only the editor card is Base;
- the gap between cards is the Recessed ground itself.

The editor then reads as the one raised sheet on a stone desk, and the silhouette stops being upstream's. If the stone values give a Recessed-to-ground step under 1.03, the cards fall back to a Hairline border in light only. This is a CSS-free change: it is theme keys plus one default override (below).

### b2. Where gold may appear in chrome

**Gold appears in chrome only while a decision is waiting on the user, and goes away when nothing is.**

Allowed:
- the status bar items "N proposals to review" and "N commands waiting for you", in `onyx.accentForeground` text, no fill (`browser/onyxStatusBar.ts`, AI session);
- the badge on the Changes view container while hunks are staged: `activityBarBadge` stays neutral, and the view contributes a gold-text count through its own badge colour if the AI session wants one;
- the primary button **inside a decision surface**: Accept / Accept All, Run Once, the inline-edit accept. These are drawn by a scoped class, not by `button.background` (below);
- ghost text, staged-hunk rules, inline-edit washes (theme keys already set; AI session).

Never gold:
- any workbench primary button outside a decision surface (Commit, Install, OK, Continue, Get Started, Open Download);
- focus, selection, badges, progress, links, the activity-bar active mark, `tab.activeBorderTop`, `charts.yellow` in product charts, syntax, the title-bar alpha label, the Streak in UI, onboarding progress.

The move, which **restores B1**:
1. `button.background` becomes the **ink** primary: Strong text fill on Base (dark: light ink on dark text; light: near-black fill, white text). `button.hoverBackground` is one Hover step, `button.foreground` is Base. That makes the default primary button quiet and solid ("ink"), not coloured.
2. Register `onyx.decisionButton.background`, `.hoverBackground` and `.foreground` in `browser/onyxColors.ts`, defaulting to the gold fill / on-fill of IDENTITY. This is a registration only; the values are identity's.
3. Decision surfaces apply them with a class (`.monaco-button.onyx-decision`). The workbench approval dialog already carries `onyx-approval-card`, so a single rule `.onyx-approval-card .monaco-button.default { background: var(--vscode-onyx-decisionButton-background) }` keeps Run Once gold. The AI-surfaces session owns where the class goes. This spec only provides the tokens and the theme change, and they must land in the same merge so Run Once never goes un-gold. See section e.
4. Delete the `onyx.glow` key from all four themes and unregister it.

### b3. First run: launch to a first accepted proposal

Goal: **five honest steps, one of them a decision.** An engineer with Ollama already running reaches an accepted proposal in under a minute without reading a paragraph. An engineer without a runtime is told exactly what to install, and the product does not pretend to work.

**The overlay (two pages, down from two plus the walkthrough).**

Page 1, "Your Machine". Title `heading1`: "Rockling runs on this Mac". One lede line in `body1` muted: "Models run on your own machine. Nothing leaves it unless you add somewhere for it to go."
- Live status card (Inner tier, Raised, no wash):
  - Found: a solid ok disc, then "Ollama · 4 models ready", then the host in `label2` monospace muted.
  - Probing: a dotted ring (B3, B4), not a progress-blue pulse. Pulse only under `.monaco-enable-motion`.
  - None: a dotted ring and "No runtime found", then the three copyable commands (as today).
- The context-size hint and the egress paragraph move behind one disclosure, "What leaves this Mac", collapsed by default. Its content is today's two strings, shortened and unchanged in claim. This is *Quiet at rest, present on intent*: the facts are one click away, not removed.
- Primary button: **ink**, "Continue". Not gold: no decision is waiting.

Page 2, "Make It Yours". Theme grid: Rockling Dark, Rockling Light, Rockling HC Dark, Rockling HC Light, plus "Match macOS" as the first, selected tile (see d1). Drop "Dark 2026" and "Light 2026" from `product.json` `onboardingThemes`; keep Solarized as the one non-Rockling pair. Keymap list: first entry relabelled "Default". Primary "Get Started", ink.

Fixes that ride along:
- the overlay's accessible name becomes "Welcome to {0}" with `productService.nameLong`;
- the em dashes in `runtimesFoundHeadline` become " · ";
- the overlay loses `backdrop-filter`, and its scrim becomes `widget.shadow` at full opacity, solid;
- the card takes the Outer tier (`--vscode-cornerRadius-large`) and `widget.shadow`;
- progress dots use Muted (inactive), Primary (active) and Secondary (completed), with no `#007acc` fallback;
- motion is gated on `.monaco-enable-motion` / `.monaco-reduce-motion` (b5).

**After the overlay: a "First Proposal" walkthrough step, first in line.** The walkthrough shrinks from eight steps to four, in this order:

1. **Learn the four marks** (kept; the legend, `media/marks.svg`).
2. **Make your first proposal** (new). Media: a small markdown page with three lines and one button.
   - Lines: "Open any file. Put the cursor on a function. Press ⌘I and say what to change." The model's answer appears dashed and gold: a proposal, nothing changed yet. Press **Accept** and the dash closes into ink.
   - Button: "Open a Sample File" (`onyx.openSampleProposal`, a new command that opens a small untitled JavaScript buffer with one obvious bug, no workspace needed).
   - Completion: `onContext:onyxHasAcceptedProposal`, a context key the change-set service sets the first time any hunk is accepted. The AI session owns the service; this spec asks for the key.
   - If no runtime is found, the step's description says so and links back to the runtime step instead. No fake success.
3. **Connect a local runtime** (kept; completes on `onyxHasLocalRuntime`). It sits third because the overlay already handled it for most people.
4. **Measure and tune** (merges measure, models, Auto routing and verification into one step with one primary link, "Measure This Model", and a muted line of the other three commands).

Control Plane and Review move out of the walkthrough. They are reachable from the Hub (`⌃⌘H`) and the Command Palette. The two product screenshots in the walkthrough go, so nothing in it goes stale at a restyle.

That is: launch, Continue, Get Started, open sample (or own file), ⌘I + type, Accept. Five actions to ink. The only gold on the way is the Accept, the first real decision.

### b4. Settings: make local-first and approval defaults obvious

- Register the product's settings under their own node: `id: 'rockling'`, `title: "Rockling"` (localised), `order: 1`. Then split into four sub-nodes in this order, each with a one-sentence `description` stating the default plainly:

| Section | Leads with | Settings |
| --- | --- | --- |
| **Privacy and Network** | "By default nothing leaves this Mac. Each setting here is off until you turn it on, and says where data goes when it is." | `onyx.inference.strictLocal`, `onyx.inference.allowLan`, `onyx.agent.networkTools`, `onyx.discovery.enabled`, `onyx.endpoints` |
| **Approvals** | "Every edit is a proposal and every command asks first. There is no setting that turns this off." | `onyx.terminal.passEnvironment`, `onyx.verification.task` |
| **Models and Routing** | | `onyx.routing.mode`, `onyx.energy.policy`, `onyx.autocomplete.*`, `onyx.speculative.pairs`, `onyx.context.requestTokens` |
| **Workspace and Lab** | | `onyx.index.maxFiles`, `onyx.lab.requestTasks`, `onyx.review.background`, `onyx.controlPlane.animations` |

- Each setting gets an `order` so the safest-first ordering is stable.
- Add a `rockling` entry to `settingsLayout.ts` `tocData`, placed directly after "Commonly Used", with the four children matching the sub-nodes. Add `onyx.inference.strictLocal`, `onyx.inference.allowLan` and `onyx.agent.networkTools` to the Commonly Used list, so the first page of Settings shows them.
- The "Approvals" section's description is the setting-less statement: it answers "what can this do without asking me" where a user looks. It claims only what `docs/CLAIMS.md` already records about approvals. If CLAIMS has no record for it, the line is cut to "Every command asks first." Check before writing.
- Copy fixes: "an Lodvane" becomes "a Rockling"; the `"onyx"` Problems source is named by the product (the source string itself is the AI session's, so this is just the description); descriptions over about 60 words are split into a first sentence that states the default and what it does, then the detail.

### b5. Motion and microinteractions

One delight (the dash closing into ink, owned by the AI session at 160 ms). Everything in the shell is short and quiet.

| Moment | Duration | Easing | Property |
| --- | --- | --- | --- |
| Hover / press colour on chrome controls | 80 ms | linear | `background-color`, `color` |
| Small reveal (disclosure, toast in) | 120 ms | `cubic-bezier(0.2, 0, 0, 1)` | `opacity`, `transform: translateY(4px → 0)` |
| Overlay in (onboarding card, dialogs) | 160 ms | `cubic-bezier(0.2, 0, 0, 1)` | `opacity`, `translateY(8px → 0)`; **no scale** |
| Overlay out | 120 ms | `cubic-bezier(0.4, 0, 1, 1)` | `opacity` |
| Onboarding page change | 120 ms | as small reveal | `opacity` on the content only; the card does not move |
| Progress dot to active | 120 ms | linear | `width`, `background-color` |
| Runtime probing | 1.6 s loop | ease-in-out | `opacity` of the dotted ring only |

Rules:
- Only `opacity`, `transform` and colours animate. Never `width`/`height` of layout boxes. The one exception is the 24 px progress dot, which is inside a fixed-height row.
- Never `all`.
- Every transition and animation is wrapped in `.monaco-enable-motion`, or zeroed under `.monaco-reduce-motion`. Both follow `workbench.reduceMotion` (default `auto`, which follows macOS Reduce Motion). Under reduced motion states change instantly, and nothing loops.
- No motion at startup. The first window paints the final state.

---

## c. Accessibility, responsiveness, performance

### Contrast

- Every chrome text pair in b1 meets WCAG AA (4.5:1) in Rockling Dark and Light. Every non-text mark (activity-bar active bar, focus ring, state marks, scrollbar thumb on hover) meets 3:1.
- Extend `docs/brand/tools/contrast.mts` and `docs/brand/CONTRAST.md` to **all four** themes, so HC is checked too.
- HC themes: Rockling HC Dark and HC Light take gold as the decision accent, at whatever tone meets 7:1 for text and 4.5:1 for marks on their backgrounds. Focus moves to steel, so focus and decision differ in hue. Warn moves to an ember tone that is not gold. `contrastBorder` and `contrastActiveBorder` stay, as HC requires. Values from identity; this spec requires `focusBorder ≠ onyx.accent` and `onyx.warn` hue ≥ 20° from `onyx.accent` in every theme.
- A check, testable in phase 3: a unit test reads the four theme JSONs and asserts that
  - gold (any key whose value equals that theme's `onyx.accent` or `onyx.decisionButton.background`) appears only on an allow-list of keys (b2);
  - `focusBorder` differs from `onyx.accent`;
  - `button.background` is not the accent.

  This keeps W1 from coming back.

### Focus and keyboard

- One focus ring everywhere: 1 px `focusBorder` (`--vscode-strokeThickness`), offset −1 px inside lists, +2 px around buttons. Ink buttons use `button.border` = transparent and rely on the focus ring, as gold buttons do today.
- The onboarding overlay keeps its existing focus trap and Escape (`onboardingVariationA.ts`). The new disclosure is a `<button aria-expanded>`. The new walkthrough step's button is a normal command link.
- `onyx.openSampleProposal` is in the Command Palette, so the first proposal is reachable with no mouse.
- The state marks in onboarding carry text ("Ready", "Looking", "Not found"), never colour alone (B3).

### Text scaling and zoom

- Shell CSS uses the type ramp only (`--vscode-fontSize-*`) and no pixel font sizes. Check at `window.zoomLevel` −1, 0, +2 and +3.
- The onboarding card is `min(960px, 92vw)` × `min(570px, 85vh)`. At +3 the content scrolls inside the card body and the footer stays pinned (existing). Verify the runtime card wraps the host list.

### Narrow windows and splits

- At 800 px window width:
  - the onboarding theme grid drops from four columns to two;
  - the runtime card's mark hides below 520 px card width (`@container` query), so the text gets the room.
- Under Modern UI at narrow widths the gaps between cards stay on the spacing ramp (`size40`) and never collapse to 0 with a border left behind.
- Three split editors at 1280 px: active-tab marking must still be visible without the top border. Active is Base plus Strong text; inactive is Recessed plus Muted, so it is.

### Performance guardrails

- No `backdrop-filter` and no `filter: blur()` on any surface larger than a menu. Concretely: remove the one in `variationA.css`, and default `workbench.modernUIFrostedGlass` to `false` (b1).
- No `box-shadow` animation, no glow, no animated gradients.
- Nothing in the shell adds work at startup:
  - the theme ids, initial colours and window background are constants;
  - the runtime probe on page 1 already runs only when the overlay is shown;
  - the new walkthrough step's context key is set by an existing service on an existing event.
- No layout reads in loops. The onboarding disclosure toggles a class, and progress dots are rebuilt once per page change, as today.

---

## d. Three small improvements: native to macOS, distinct from stock VS Code

Each is a default or a one-file change, reversible by the user, and testable as data.

### d1. Follow macOS appearance by default

Feeling: the app behaves like a Mac app when the system switches to dark at sunset.

Move: default `window.autoDetectColorScheme` to `true`, with `workbench.preferredDarkColorTheme` / `preferredLightColorTheme` set to Rockling Dark / Light, and `window.autoDetectHighContrast` left at its upstream `true`. Do this in a Rockling-owned `registerDefaultConfigurations` block (`onyxConfiguration.ts`, beside the existing overrides). The onboarding's first theme tile, "Match macOS", sets exactly this.

Test: a unit test in `contrib/onyx/test/browser/onyxShellDefaults.test.ts` reads the default configuration registry and asserts the three values.

Preserves: an explicit `workbench.colorTheme` choice still wins once auto-detect is turned off.

### d2. The system monospace on macOS

Feeling: code set in the same type as Terminal and Xcode, not Menlo.

Move: on macOS only, default `editor.fontFamily` to `ui-monospace, Menlo, Monaco, 'Courier New', monospace`, via the same defaults block. Chromium resolves `ui-monospace` to SF Mono. That is the system's font: not bundled, not shipped, nothing to license. Menlo stays as the fallback. `terminal.integrated.fontFamily` is unset upstream and inherits it. Do not touch `fontInfo.ts` (upstream constant, and its tests).

Test: the same test file asserts the default on macOS and its absence elsewhere.

Preserves: a user-set font wins; metrics are measured at runtime by the editor as for any font.

### d3. No Accounts button in a product with no account

Feeling: nothing in the chrome invites the user to something the product does not have.

Move: hide the Accounts entry of the activity bar by default. In `browser/parts/globalCompositeBar.ts`, the read of `ACCOUNTS_VISIBILITY_PREFERENCE_KEY` (`workbench.activity.showAccounts`) defaults to `false` when `product.defaultChatAgent` names no provider the product uses. Simpler and enough for us: when a product flag `hideAccountsByDefault: true` is set in `product.json`. The user can still show it from the activity bar's context menu ("Accounts"), as today.

Test: a unit test on the visibility helper with and without the flag. The e2e suite's activity-bar expectations, if any, are checked in phase 4 (no e2e in phase 1/3 without a slot).

Preserves: extensions that register auth providers still work, and their sign-in prompts still appear where they are invoked.

---

## e. Files for phase 3

### Files this session will change

Theme and defaults:
- `extensions/theme-touchstone/themes/touchstone-dark-color-theme.json`, `touchstone-light-color-theme.json`: chrome keys per b1; `button.*` to ink; remove `onyx.glow`. **Generated by `docs/brand/tools/themes.py`**: see shared files.
- `extensions/theme-onyx/themes/onyx-dark-hc-color-theme.json`, `onyx-light-hc-color-theme.json`: gold accent, steel focus, ember warn, ink buttons; remove purple.
- `extensions/theme-onyx/package.json`, `package.nls.json`, `media/*.md`: walkthrough to four steps; localise the alt texts; drop `media/control-plane-*.png` and `media/models-*.png`.
- `src/vs/workbench/services/themes/common/workbenchThemeService.ts`: `COLOR_THEME_*_INITIAL_COLORS` to the Rockling values for the keys listed there; the HC theme ids if the rename changes them.
- `src/vs/platform/theme/electron-main/themeMainServiceImpl.ts`: `DEFAULT_BG_DARK` / `DEFAULT_BG_LIGHT` to Rockling Base.

Onboarding:
- `src/vs/workbench/contrib/welcomeOnboarding/browser/onboardingVariationA.ts`: accessible name, theme tiles ("Match macOS"), disclosure host, motion classes.
- `src/vs/workbench/contrib/welcomeOnboarding/common/onboardingTypes.ts`: step titles and subtitles.
- `src/vs/workbench/contrib/welcomeOnboarding/browser/media/variationA.css`: no blur, tiers, tokens, motion.
- `src/vs/workbench/contrib/welcomeOnboarding/browser/media/theme-preview-*.svg`: Rockling tiles; drop the 2026 ones if unused.
- `src/vs/workbench/contrib/onyx/browser/onboarding/onyxRuntimeStep.ts`, `src/vs/workbench/contrib/onyx/browser/media/onyxOnboarding.css`: status marks, disclosure, copy.
- `product.json`: `onboardingThemes`, `onboardingKeymaps` label, `hideAccountsByDefault` (d3). Only after the rename sweep has landed its `product.json` edits.

Settings and chrome:
- `src/vs/workbench/contrib/onyx/common/onyxConfiguration.ts`: own node and sub-sections, `order`, copy, and the shell defaults block (d1, d2, `workbench.modernUIFrostedGlass: false`).
- `src/vs/workbench/contrib/preferences/browser/settingsLayout.ts`: `rockling` TOC entry; Commonly Used additions.
- `src/vs/workbench/browser/parts/editor/editorGroupWatermark.ts`: the chat entry's icon from `chatSparkle` to `Codicon.commentDiscussion`.
- `src/vs/workbench/browser/parts/globalCompositeBar.ts`, `src/vs/base/common/product.ts`: d3.
- `src/vs/workbench/contrib/onyx/browser/update/onyxUpdateCheck.ts`: copy only, if the rename leaves anything; the button colour follows from b2.

Tooling, docs and tests:
- `docs/brand/tools/contrast.mts`, `docs/brand/CONTRAST.md`: all four themes.
- New `src/vs/workbench/contrib/onyx/test/browser/onyxShellDefaults.test.ts`: d1, d2 and the frosted-glass default.
- New `src/vs/workbench/contrib/onyx/test/browser/onyxThemeRoles.test.ts`: the gold allow-list, focus ≠ accent, button ≠ accent, for all four themes.
- `src/vs/workbench/contrib/onyx/test/browser/onyxOnboarding.test.ts`: headline separator, status marks.

### Shared or adjacent files: the coordinator should sequence these

| File | Other owner | What each side needs |
| --- | --- | --- |
| `docs/brand/tools/themes.py` (generates the Touchstone JSON) | identity (values) | Identity sets the stone/gold/steel values; shell edits only the key-to-role mapping for chrome keys and `button.*`. **Identity lands first**; shell rebases. |
| `src/vs/workbench/contrib/onyx/browser/onyxColors.ts` | identity (defaults), AI surfaces | Shell registers `onyx.decisionButton.*` and removes `onyx.glow`. Identity may change the other defaults. |
| `src/vs/workbench/contrib/onyx/browser/media/onyxChanges.css`: Accept All (`.onyx-changes .onyx-text-button.primary`, lines 47-55, filled with `--vscode-button-background`) and the approval-card rules (around line 272; Run Once is the dialog's default button, gold only because `button.background` is). Also the inline-edit accept in `onyxInlineEdit.css`. | AI surfaces | Must switch those fills to `--vscode-onyx-decisionButton-*` **in the same merge window** as the `button.background` change, or Run Once and Accept All lose their gold. Proposal: whichever PR lands second carries the swap. If the AI session has not done it, shell's PR adds exactly those two selectors and nothing else in that file. |
| `src/vs/workbench/contrib/onyx/browser/onyxStatusBar.ts` | AI surfaces | Shell does not edit. Rule for it: accent text only while a decision waits (b2). |
| `src/vs/workbench/contrib/onyx/browser/onyxChatWelcome.ts`, `browser/agent/onyxChatAgent.ts` (`Codicon.sparkle`), the chat input ("Describe what to build", "Agent", "Default permissions" pills) | AI surfaces | Not shell. Flagged: the sparkle `themeIcon` breaks the direction, and the upstream "Default permissions" label says nothing about what the default is. |
| `src/vs/workbench/contrib/onyx/electron-browser/onyx.contribution.ts` | AI surfaces, rename | Shell touches only the "Generate Commit Message" icon (line 396, `Codicon.sparkle` → `Codicon.gitCommit`) and, if needed, the registration of `onyx.openSampleProposal`. Prefer putting that command in `onyxRuntimeStep.ts`'s module to avoid this file. |
| Change-set service (context key `onyxHasAcceptedProposal`) | AI surfaces | Shell needs the key; AI session sets it on the first accepted hunk. |
| `product.json` | rename | Rename first; shell edits three keys afterwards. |

### Not changed, on purpose

- Modern UI stays on (b1): restyled by keys, not disabled.
- The remote indicator stays, unfilled. Hiding it needs an upstream setting that does not exist.
- The Experimental Alpha label stays; release honesty requires it.
- `fontInfo.ts`: upstream constants are left alone.
