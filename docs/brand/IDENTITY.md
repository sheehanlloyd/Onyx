# Identity: Rockling, pencil then ink

**Rockling** · *Your machine. Your code. Your call.* · A local-first AI code editor.

The descriptor takes the indefinite article: "the" would read as a superlative that nothing on record supports.

This is the product's identity since the rename from Lodvane to Rockling (designed on `rockling-identity`, wired in on `rockling-rename`, 2026-12-04). The four themes are installed in `extensions/theme-touchstone/themes/` and `extensions/theme-onyx/themes/`, the icons under `resources/` and `build/darwin/`, and the glyph in `onyxGem.ts` and the control-plane CSS. Supporting documents:
- [REBRAND-CHECKLIST.md](REBRAND-CHECKLIST.md): what the rename swapped, and what is left.
- [SURFACES.md](SURFACES.md): the markup and CSS changes the design needs.
- [CONTRAST.md](CONTRAST.md): contrast for all four themes.
- `sheet-rockling-dark.png` and `sheet-rockling-light.png`: the review sheets.

**The token file is the single source.** Every colour, and the type, space, radius and motion values, live in [tokens/rockling.json](tokens/rockling.json). The tools in [tools/](tools/) generate everything else from it: the four themes, the mark, the wordmark, the platform icons, the disk image, the installer bitmaps, the social card and the review sheets. Never edit a generated file. Change the token and regenerate ([Regenerating](#regenerating)).

Everything below follows the repository's design philosophy (`.github/skills/design-philosophy/SKILL.md`): a feeling, then the principle that protects it, then the move, in `--vscode-*` design tokens.

## The name

A rockling is a small shore fish that lives under its own rock in a tide pool. It stays on its shore, which is what local-first means, and rock is solid and grounded.

The identity uses the story lightly: a stone and a line. There is no fish drawing, no mascot and no water effect in the product's chrome.

## The one idea that is ours: pencil, then ink

**Model output is a proposal until a person accepts it. Proposals are drawn in pencil: dashed, open, provisional. What a person has accepted is drawn in ink: solid.**

Map makers already use this convention (a planned road is dashed, a built road is solid), so it reads without a legend. Rockling keeps the idea from the Lodvane identity, with the same meaning. It gives it the name's own form: the rockling's lateral line, the row of marks along its side, drawn dash, dash, stroke.

| Where | Proposed (pencil) | Accepted (ink) |
| --- | --- | --- |
| The mark | two gold dashes of the line along the stone | the stroke cut into the stone |
| Changes view | dashed gold rule beside every staged hunk | the rule closes into a solid ink line, holds, fades; the hunk lands in the file |
| Inline edit | dashed gold rule and the faintest gold wash under proposed lines | the lines become ordinary code |
| Ghost text | gold-tinted, translucent | ordinary text once taken |
| Approval prompt | a card with a dashed gold border | a one-line record with a solid ink rule |
| State marks | an open dashed ring | a solid ink disc |

**Accepted is ink, not green.** Accepting a proposal is a decision, not a check: nothing has been verified yet. So the accepted state is drawn in **ink**, the strong neutral (`onyx.ink`, the theme's strongest text colour). **Green (`onyx.ok`) is reserved for results that were actually verified**: diagnostics that arrived after the accept and found nothing new, a test run that passed. Green on an accept would claim a check that never happened, and would collide with git's added-line gutter.

**Assay gold** is the one accent, and it means exactly one thing: *you decide*. Information (running, selected, changed, links, focus) is drawn in **tide**, a quiet steel blue. The code itself is drawn in warm, quiet neutrals and never in gold.

## Feeling

**Calm. Grounded. Answerable.**

- **Calm**: the editor is the quietest surface and the chrome recedes one step. Nothing glows. Nothing pulses unless something is actually running.
- **Grounded**: warm stone neutrals instead of cold grey, and deep tide-pool ink for dark surfaces. Shapes are solid and native to macOS, with no decorative gradients. Numbers line up.
- **Answerable**: anything the model did can be traced to a decision the user made, and the screen shows which decisions are still open.

These sit on top of the repository's four values. Calm and Consistent are unchanged. Focused gets a sharper rule: the accent leads only when a decision is open. Delightful is rationed to one moment, the ink closing.

**What it is not:** sparkles, purple-blue gradients, glowing orbs, robot faces, heavy gradients, or decoration without a job.

## Principles

Each is a question you can hold a screen up against.

1. **Gold means "you decide."** *Is anything gold that is not waiting on the user?* Gold appears on:
   - the decision buttons, the ones that settle a proposal (Accept, Accept All, Run Once, the inline accept), through `onyx.decisionButton.*`;
   - staged hunks;
   - a command waiting for approval;
   - ghost text.

   It never appears on ordinary primary buttons (Commit, Install, OK, Continue, Get Started), which are ink; on a **paused run**, which is muted, because the person paused it and no proposal is waiting; or on badges, selection, focus, running indicators, links, syntax, headings, or the mark in the UI.
2. **Proposals never look finished.** *Could a proposal be mistaken for accepted code?* A proposal is always open or dashed. It never uses the solid fill reserved for acceptance.
3. **Shape before colour.** *Does the state survive greyscale and colour blindness?* Every state has a shape (open ring, solid disc, dotted ring, strike-through) before it has a hue.
4. **Only claim what was checked.** *Does this mark say more than the evidence?* "Not checked" is a real state with its own dotted mark, not the absence of green. Accepting is not checking: an accepted hunk is ink until a check says otherwise.
5. **The code leads.** *Where does the eye land first?* The editor surface is the base. Chrome is recessed one step, widgets are raised one step, and overlays are raised two and carry the only shadow.

## Colour

- **Source**: `tokens/rockling.json` → `themes`.
- **Generated**: `rockling/themes/rockling-{dark,light,hcDark,hcLight}-color-theme.json`.
- **Contrast**: all four themes meet WCAG AA on every text pair and 3:1 on every mark ([CONTRAST.md](CONTRAST.md)).

**Stone and ink** (neutrals). Dark surfaces are tide-pool ink: a very dark blue-green, hue about 200, with warm stone text. Light surfaces are warm paper, hue about 35, with ink text.

| Role | Dark | Light | Theme keys (examples) |
| --- | --- | --- | --- |
| Recessed (chrome) | `#0F1518` | `#F3F0EB` | `sideBar.background`, `activityBar.background`, `titleBar.activeBackground`, `statusBar.background`, `panel.background` |
| Base (the code) | `#131A1D` | `#FBF9F6` | `editor.background`, `tab.activeBackground` |
| Raised (controls, inputs) | `#182024` | `#FFFFFF` | `input.background` |
| Overlay | `#1B2428` | `#FFFFFF` | `menu.background`, `quickInput.background`, `editorWidget.background` |
| Hover / active | `#1F292E` / `#28343A` | `#EAE5DE` / `#DFD8CE` | `list.hoverBackground`, `list.activeSelectionBackground` |
| Hairline / strong line | `#243036` / `#35434A` | `#E0D9CF` / `#C9C0B4` | `widget.border`, `editorGroup.border` |
| Text muted / secondary / primary / strong | `#968F85` / `#BAB3A8` / `#E6E0D7` / `#F6F2EC` | `#6A635A` / `#4B4640` / `#1E2427` / `#101517` | `descriptionForeground`, `sideBar.foreground`, `foreground`, `tab.activeForeground` |

**Ink** (acceptance and the ordinary primary button):

| Role | Dark | Light | Theme keys |
| --- | --- | --- | --- |
| Accepted rule and disc | `#F6F2EC` | `#1E2427` | `onyx.ink` |
| Primary button fill, hover, label | `#F6F2EC`, `#E6E0D7`, `#131A1D` | `#1E2427`, `#363F44`, `#FBF9F6` | `button.background`, `button.hoverBackground`, `button.foreground` |

**Assay gold** (the decision accent). The values are unchanged from Lodvane, so "decide" looks the same across the rename.

| Role | Dark | Light | Theme keys |
| --- | --- | --- | --- |
| Decision button fill | `#E3A93B`, hover `#EDB958` | `#D9972A`, hover `#C98A1F` | `onyx.decisionButton.background`, `.hoverBackground`; `inlineEdit.gutterIndicator.primaryBackground` |
| On fill | `#131A1D` | `#1E2427` | `onyx.decisionButton.foreground` |
| Mark (rules, rings, outlines) | `#E3A93B` | `#A86F0C` | `onyx.accent` |
| Text | `#E8B455` | `#8A5A06` | `onyx.accentForeground`, `chat.editedFileForeground`, ghost text (translucent) |
| Wash (proposed lines) | gold at 15% | gold at 12% | `onyx.accentSoft` |

**Proposal diffs are not git diffs.** In a proposal (the Changes view, inline edit), the added lines sit on the gold proposal wash (`onyx.accentSoft`), never on ok green; the lines a proposal would replace keep the removed background. Git's own diffs (`diffEditor.*`, `editorGutter.addedBackground`) are left alone: there green means "added", which is git's convention, not a claim. `onyx.glow` is removed from every theme.

**Tide** (information and focus) is used for `focusBorder`, `progressBar.background`, `textLink.foreground`, `list.highlightForeground`, `editorGutter.modifiedBackground` and `selection.background` (translucent).

| Tide | Dark | Light |
| --- | --- | --- |
| Mark | `#7EAFD8` | `#2C6396` |
| Text | `#93BDE0` | `#285A88` |

**States**:

| State | Dark | Light |
| --- | --- | --- |
| ok (verdant), verified only | `#5DC08E` | `#1A774C` |
| warn (ember) | `#EE8A4E` | `#A84F15` |
| error (garnet) | `#EF6F78` | `#C22F3F` |

Light ok is a step deeper than Lodvane's: on the warm ground, the old value measured 4.39:1, below the 4.5 minimum. Warn is ember, not gold, so "read closely" never looks like "decide".

**Syntax** is quiet:
- keywords: tide;
- strings: sea-grass;
- numbers: anemone;
- functions: sea-glass;
- types: lilac;
- comments: warm grey italic.

It never uses the gold hue, green-as-ok or red-as-error at full strength.

**High contrast.** Both variants are generated from the same roles. Decisions use the gold family and focus uses tide (steel); there is no purple anywhere, syntax included (types are drawn in the tide family). Ghost text is the full decision text colour with a gold border, so a proposal never relies on transparency. They replace the Lodvane high-contrast themes, which still carry the old violet accent.

| | Rockling Dark High Contrast | Rockling Light High Contrast |
| --- | --- | --- |
| Ground | pure black | white |
| Text | white | ink |
| Border on every surface (`contrastBorder`) | warm stone `#A89F92` | `#5C554C` |
| Focus | tide `#9CCBF0` | `#1F4E7A` |
| Gold | `#F2BC52`, one meaning as always | mark `#8A5A06` |

## The mark: a stone at rest carrying its lateral line

A warm stone lies at rest in tide-pool ink: flat underneath, its left shoulder a little higher and rounder than its right, one flat colour with no shading. One line rises across it at 12 degrees: two gold dashes (proposed), then one stroke cut into the stone (accepted). It is pencil-then-ink drawn as the name. The rise keeps the old streak's direction and stops "dot, dot, bar in a round shape" from reading as a face.

| File | Use |
| --- | --- |
| `rockling/mark/icon.svg` | App icon master: 1024 canvas, macOS grid (824 body, radius 185, soft shadow) |
| `rockling/mark/icon-{16,20,24,32}.svg` | Optical sizes, each drawn for its own pixel grid (below); 40 px uses the 32 drawing |
| `rockling/mark/icon-full.svg` | Full-bleed body for Linux, Windows tiles and the web manifest |
| `rockling/mark/glyph.svg` | One-colour glyph (`currentColor`) drawn on the 16 grid: the stone with the line cut through it in whole pixels, one dash then the stroke a row higher. One path, `fill-rule="evenodd"` |
| `rockling/mark/letterpress-{dark,light,hcDark,hcLight}.svg` | Empty-editor watermark |
| `rockling/mark/theme-preview-rockling-{dark,light}.svg` | First-run theme picker tiles |
| `rockling/mark/png/` | Renders at 16 to 1024 and the platform sizes; the glyph at 16, 32 and 64 on light and dark |
| `rockling/platform/` | `.icns`, `.ico`, `.xpm`, platform PNGs, disk image backgrounds and installer bitmaps, in the same tree as `resources/` |

**Rules:**
- Clear space around the icon is the body's corner radius.
- The glyph is never drawn below 12 px.
- The line never changes direction or order: dashes first, on the left.
- In the icon, the dashes are gold on stone and the stroke is ink. In one colour, the whole line is cut out.
- Do not put the glyph on gold, outline it, animate the dashes, or add a fish.

**Optical sizes.** Below 48 px the master is not scaled down; each size is its own drawing on its own pixel grid. The body and the stone's flat base sit on pixel edges, the line is whole-pixel rectangles, and each piece steps up one row (a 12 degree line cannot be drawn crisply this small; the step carries the rise). The stroke is about three times a dash, so the pieces read as a line and not as eyes.

| Size | Line | Dashes |
| --- | --- | --- |
| 16 | 1 px | one, cut in ink like the stroke (a gold pixel sinks into the stone at this size) |
| 20 | 2 px | one, deeper gold `#93600D` |
| 24 | 2 px | two, deeper gold |
| 32 (and 40) | 2 px | two, deeper gold |

Each was checked enlarged 8 times and at 1x on light and dark: at 16 px it reads as a stone with a line.

Drafts rejected on the way: dashes that rounded into dots, so the stone read as a face; a line run out through the stone's edge, so the glyph read as a letter C; an egg- or bean-shaped stone with a soft gradient (it read as an egg, a bean or a pill); short, thick pieces at small sizes, which read as two eyes.

The three directions, and the comparison with other editors' and AI products' marks, are in [similarity-check.md](similarity-check.md).

## Wordmark, lockup, monogram

- **Wordmark**: lowercase `rockling`, **drawn outlines, not a typeface**: every letter is a stroke path written in `tools/wordmarks.py`, so there is no font file and no licence to track. The skeleton is the Lodvane monoline, tightened: weight 24 on a 100-unit x-height (20 before), bowls drawn as squarer curves, flat (butt) terminals, and tracking of 12 (22 before). One detail carries the signature: the dot of the i is a short pencil dash, rising at the mark's 12 degrees. At 16 px it reads as a dot, which is fine; it is kept because it does not cost legibility.
- **Lockup**: the glyph, then the wordmark. The glyph box is two x-heights, centred on the x-height, with a gap of 0.3 of the box. One colour (`currentColor`).
- **Monogram**: the wordmark's own `r` in warm stone on the ink body, for avatars and places too small for the lockup.
- **Files**: `rockling/wordmarks/rockling-{wordmark,lockup,monogram}.svg`. PNGs on light and dark are in `rockling/wordmarks/png/`.

## Type

- **Product chrome**: the platform font through the workbench (`-apple-system`, `system-ui`). No font is bundled.
  - Sizes: the ramp `--vscode-fontSize-heading1/2/3`, `body1/2`, `label1/2/3`.
  - Weights: `--vscode-fontWeight-regular` and `semiBold` only.
- **Paths, commands, diffs**: `--monaco-monospace-font` (the user's editor font).
- **Counts, timings, sizes**: `font-variant-numeric: tabular-nums`.
- **Section labels**: `label2`, uppercase, 0.04 em tracking, muted.
- **Empty states**: headlines in `heading3` semiBold; bodies in `body2` or `body1`, muted.
- **Wordmark and social card**: drawn outlines (strokes), no typeface. The social card's tagline and descriptor use the same alphabet with more open tracking (24), so the card contains no font.
- **Docs and website**: the reader's system sans. If a typeface is ever bundled for docs, it must be openly licensed (SIL OFL), for example Inter or IBM Plex. No proprietary font is bundled anywhere.

## Space, radius, elevation

**Space**: a 4 px unit on the ramp `--vscode-spacing-size20` to `size400` (2, 4, 6, 8, 10, 12, 16, 20, 24, 28, 32, 36, 40).
- Rows: 4 vertical, 8 horizontal.
- Cards: 8 to 12 inside, 6 to 8 between.
- Empty states: 24 top, 16 sides, 8 between lines.

| Tier | Token | Used for |
| --- | --- | --- |
| Control | `--vscode-cornerRadius-small` (4) | buttons, icon buttons, inline command blocks |
| Inner | `--vscode-cornerRadius-medium` (6) | change-file cards, the approval card, the onboarding hero, the inline-edit row |
| Outer | `--vscode-cornerRadius-large` (8) | menus, hovers, dialogs, the chat input, user message bubbles |
| Pill | `--vscode-cornerRadius-circle` | chips, state marks |

**Elevation**: recessed (chrome) → base (editor) → raised (widgets) → overlay (menus, hovers; the only layer with `widget.shadow`). There are no glows anywhere.

**Stroke**: 1 px (`--vscode-strokeThickness`) for every border. The 2 px state rule beside a hunk is a deliberate exception: it is a mark, not a border.

## Motion

**One signature moment: the ink closes.** When a hunk is accepted, its dashed gold rule closes into one solid **ink** line, holds, then fades, and the lines are ordinary code.
- **Close**: 160 ms, `cubic-bezier(0.2, 0, 0, 1)`. The dashes lengthen until the gaps are gone, and the colour cross-fades from gold to ink.
- **Hold**: 320 ms, solid ink. This is the moment that says "you accepted it".
- **Fade**: 240 ms, `cubic-bezier(0.4, 0, 1, 1)`, the rule's opacity to 0.
- **Ink, not green**: accepting checks nothing. If a check later finds nothing new, the verification mark (not the rule) turns green.
- **Only the rule moves**: no scale, no bounce, no glow, no particles.
- **Reduced motion** (`.monaco-reduce-motion`, or the OS setting): no close, hold or fade; the rule is removed at once and the acceptance is announced.
- The view's own wait is unchanged (it re-renders after the close, 160 ms); the hold and fade play on the rule as it leaves.
- **Implementation**: draw the rule as a repeating-gradient `background-image` on a 2 px pseudo-element, and transition the gradient's gap stop and its colour. SURFACES.md has the CSS.

**Everything else is short and quiet:**
- **Reveal on intent** (hover actions, expanding a file, opening a card): 120 to 200 ms, same easing, opacity plus at most 4 px of travel.
- **Running**: an opacity pulse (1.6 s) on the status dot only, and only under `.monaco-enable-motion`. A paused run does not pulse and is not gold: it is muted, because the person paused it and nothing waits on them.
- **Nothing else**: no looping or decorative animation, no skeleton shimmer in Rockling's own views, no animated logo.

The values are in `tokens/rockling.json` → `motion`.

## Regenerating

From the repository root, with Node 24 and Pillow:

```sh
python3 docs/brand/tools/themes.py docs/brand/tokens/rockling.json --install      # the product's themes
python3 docs/brand/tools/themes.py docs/brand/tokens/rockling.json docs/brand/rockling/themes
node docs/brand/tools/contrast.mts > docs/brand/CONTRAST.md                     # the four installed themes
python3 docs/brand/tools/rockling-marks.py
python3 docs/brand/tools/wordmarks.py docs/brand/rockling/wordmarks rockling
node docs/brand/tools/render-identity.mts rockling
python3 docs/brand/tools/package-icons.py docs/brand/rockling/mark/png icon docs/brand/rockling/platform
python3 docs/brand/tools/dmg-background.py docs/brand/tokens/rockling.json docs/brand/rockling/platform/darwin
python3 docs/brand/tools/inno-bitmaps.py docs/brand/tokens/rockling.json docs/brand/rockling/mark/png/icon-1024.png docs/brand/rockling/platform/win32
node docs/brand/tools/rockling-sheet.mts
```

`package-icons.py` without arguments writes the Rockling platform files straight into `resources/`; `dmg-background.py` and `inno-bitmaps.py` take the token file and a folder (`build/darwin`, `resources/win32`) for the product's files, and draw the retired Touchstone versions only when run without arguments.

## What this replaces

The Lodvane identity (the Streak on graphite, with Touchstone Dark and Light) was retired at the rename on 2026-12-04. Its files stay in `mark/`, `wordmarks/` and `tokens/touchstone.json`, and its description is in this file's history (`git log -- docs/brand/IDENTITY.md`).

| Kept from Lodvane | Changed |
| --- | --- |
| The idea (pencil, then ink) | Neutrals: cold graphite → warm stone and tide-pool ink |
| | Acceptance: ok green → ink; primary buttons: gold → ink (gold only on decision buttons) |
| The gold and its one meaning | Information: steel → tide |
| The state shapes and the tiers | The mark: a streak on a touchstone → a line rising along a stone at rest |
| The wordmark stroke system | High contrast: now follows the same roles |
