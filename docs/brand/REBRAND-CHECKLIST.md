# Rebrand checklist: Lodvane to the stone identity (Onyx), every asset and colour to swap

**Applied on 2026-12-04** (branch `rockling-rename`, under the interim name Rockling; the product returned to the name Onyx the same day on `onyx-integration`, [naming history](../naming/README.md)): sections 1 to 6, with these choices. The theme ids are `Onyx Dark`, `Onyx Light`, `Onyx Dark High Contrast` and `Onyx Light High Contrast`; the theme folders kept their names. `onyxColors.ts` was not changed: its registered defaults, the registration of `onyx.ink`, `onyx.decisionButton.*` and `onyx.proposalInsertedBackground`, and the removal of `onyx.glow` are the AI-surfaces session's, in phase 3. The walkthrough's media (`marks.svg`, still in Touchstone colours) and copy are the shell session's, in phase 3. The screenshots, GIF, video and social preview are retaken in phase 4. The packaged smokes ran on the rename's own build; section 7's look at the packaged app by eye (Dock, Finder, picker, watermark, high contrast, the acceptance moment) was not done and is left for phase 4, with the screenshots. The text below is the checklist as it was written for that change.

**Status on 2026-12-04, at the end of `onyx-final-records` (the packaged build of `9f8856cd480`).** Sections 1 to 6 are done (sheehanlloyd/Onyx#33): the icons, the mark inside the workbench, the four themes and their defaults, the walkthrough legend (#36 redrew it with five marks), the colours of the product's own surfaces, the wordmark, the social preview and the paths. Section 7:
- `run-hygiene.mts` and `stylelint` pass; `contrast.mts` was rerun for the onyx palette ([CONTRAST.md](CONTRAST.md)). One pair it does not cover was wrong and is fixed: the control plane's chips drew muted text on the badge (4.44:1 in Onyx Dark, 4.07:1 in Onyx Light, unreadable in high contrast); they now use the badge's own pair, which CONTRAST.md audits.
- Looked at by eye on the packaged app, in all four themes, in #33 and again here ([review/](review/), both contact sheets): the first-run dialog and its theme page with the four Onyx tiles, the high-contrast borders of Changes and of the approval card, and the acceptance moment, recorded frame by frame with motion on. Reduced motion was checked in #33. The empty-editor watermark (the letterpress mark and its shortcuts) was looked at in all four themes on this build.
- **Not looked at by eye in either pass:** the Dock, Finder and the app switcher, and the icon on a light and a dark wallpaper (the icon files were checked as rendered images at each size, not where macOS draws them). These need a person at the Mac, or a capture of the screen, which these sessions did not take.

This checklist was for the rename sweep (Phase 2), which follows `docs/naming/RENAME-PROCEDURE.md`. Paths are from the repository root. The design is in [IDENTITY.md](IDENTITY.md); the markup and CSS changes are in [SURFACES.md](SURFACES.md).

The Lodvane rename (2026-12-02, branch `rename-lodvane`) used the previous version of this file; it is in git history. Two decisions carried over from it:
- The sessions-window icons and `vscodeLogoPath.ts` are left alone, because that window cannot be opened in this product (`windowsMainService.ts`).
- The installer bitmaps are made even though Windows is not a shipped platform.

**Order:**
1. Do sections 1 to 6.
2. Rebuild.
3. Look at a packaged build on light and dark: the Dock, Finder, the app switcher, the menu bar, the first-run dialog and theme picker, and the empty-editor watermark.

Nothing below has been tested in a packaged build.

## 1. Application icons

`docs/brand/identity/platform/` mirrors `resources/` and `build/darwin/`. Copy each file over the file of the same name; the file names stay, so the build scripts are untouched.

| Copy from `docs/brand/identity/platform/` | Over | Used by |
| --- | --- | --- |
| `darwin/code.icns` (16 to 1024, 1x and 2x; 16 and 32 px are the optical drawings) | `resources/darwin/code.icns` | `build/lib/electron.ts`, `build/darwin/create-dmg.ts` (disk icon) |
| `darwin/dmg-background-{stable,insider,exploration}.tiff` | `build/darwin/` (same names) | `build/darwin/create-dmg.ts` |
| `linux/code.png` (1024, full bleed) | `resources/linux/code.png` | `build/gulpfile.vscode.linux.ts`, `build/gulpfile.vscode.ts` |
| `linux/rpm/code.xpm` (48-colour palette) | `resources/linux/rpm/code.xpm` | RPM packaging |
| `win32/code.ico`, `win32/sessions.ico` (16, 20, 24, 32, 40, 48, 64, 256; PNG frames) | `resources/win32/` (same names) | `build/lib/electron.ts`, `build/gulpfile.vscode.win32.ts`, `build/gulpfile.vscode.ts` |
| `win32/code_70x70.png`, `code_150x150.png` | `resources/win32/` | `VisualElementsManifest.xml` tiles |
| `win32/inno-big-{100..250}.bmp`, `inno-small-{100..250}.bmp` | `resources/win32/` | Windows installer |
| `server/code-192.png`, `code-512.png`, `favicon.ico` | `resources/server/` | `resources/server/manifest.json`, the web and server builds |

To regenerate these, see "Regenerating" in IDENTITY.md (`package-icons.py`, `dmg-background.py`, `inno-bitmaps.py` with the identity's arguments).

## 2. The mark inside the workbench

| Current file | Replace with | Notes |
| --- | --- | --- |
| `src/vs/workbench/browser/media/code-icon.svg` | `docs/brand/identity/mark/icon-full.svg` | Used by the title bar, banner, update tooltip, getting started and onboarding |
| `src/vs/workbench/browser/parts/editor/media/letterpress-{dark,light,hcDark,hcLight}.svg` | `docs/brand/identity/mark/letterpress-{dark,light,hcDark,hcLight}.svg` | |
| `src/vs/workbench/contrib/onyx/browser/media/streak-glyph.svg` (chat agent icon, `onyxChatAgent.ts`) and `extensions/theme-onyx/media/streak-glyph.svg` (walkthrough icon) | `docs/brand/identity/mark/glyph.svg`, renamed `onyx-glyph.svg` | Update the two references |
| `src/vs/workbench/contrib/onyx/browser/onyxGem.ts` (draws the Streak's two rectangles) | the glyph's single path (`d` and `transform` from `glyph.svg`, `fill-rule="evenodd"`) | One path, no ids, so it can be inlined any number of times |
| `onyxControlPlane.css`: the `codicon-vscode*` rule's inline `mask` data URI | the URL-encoded `glyph.svg` | The same rule draws the glyph wherever upstream shows the VS Code logo |
| `extensions/theme-onyx/media/marks.svg` (the four-marks legend) | Regenerate in the identity's colours | Same shapes, the identity's values |
| `src/vs/workbench/contrib/welcomeOnboarding/browser/media/theme-preview-touchstone-{dark,light}.svg`, `theme-preview-onyx-{dark,light}-hc.svg` | `docs/brand/identity/mark/theme-preview-onyx-{dark,light,hcDark,hcLight}.svg` | |
| `extensions/github-authentication/media/code-icon.svg`, `favicon.ico`; `extensions/microsoft-authentication/media/favicon.ico` | `icon-full.svg`, `platform/server/favicon.ico` | Look at them first; they were found by name only |

## 3. Themes

| What | Where | Change |
| --- | --- | --- |
| The four themes | theme JSON under `extensions/theme-touchstone/themes/` and `extensions/theme-onyx/themes/` (identity session); the manifests, labels, walkthrough and media of those two extensions (shell session) | The identity session writes the four themes straight from the token file: `themes.py docs/brand/tokens/identity.json <themes folder>`, and owns the key-to-role mapping in `themes.py`. The shell session contributes them as `Onyx Dark` (vs-dark), `Onyx Light` (vs), `Onyx Dark High Contrast` (hc-black) and `Onyx Light High Contrast` (hc-light), and decides whether the folders are renamed. |
| Defaults | `workbenchThemeService.ts`: `COLOR_THEME_DARK`, `COLOR_THEME_LIGHT`, `COLOR_THEME_HC_DARK`, `COLOR_THEME_HC_LIGHT` | The four Onyx ids |
| First-run theme picker | `product.json` `onboardingThemes`: the `touchstone-*` and `onyx-*-hc` entries | `onyx-dark`, `onyx-light`, `onyx-dark-hc`, `onyx-light-hc`, with the new tiles |
| Old themes | `extensions/theme-touchstone/` (Touchstone, labelled Lodvane); the two high-contrast themes in `extensions/theme-onyx/themes/` | Remove them once the new themes are the default. The HC themes still use violet. Keep `extensions/theme-onyx` for the walkthrough, or move the walkthrough into a new theme folder. |
| Registered colour defaults (AI-surfaces session owns this file) | `src/vs/workbench/contrib/onyx/browser/onyxColors.ts` | Register `onyx.ink` and `onyx.decisionButton.background`, `.hoverBackground`, `.foreground` (the themes already set them), unregister `onyx.glow`, and set `onyx.accent`, `onyx.accentForeground`, `onyx.ok`, `onyx.warn`, `onyx.error` and the new colours to the the identity's values for dark, light, hcDark and hcLight (all in `tokens/identity.json`). The HC defaults are violet today (`#B79CFF`, `#4A2FBF`), so any third-party HC theme draws decisions in violet. Keep the `onyx.*` colour ids: renaming them would break user `workbench.colorCustomizations`. |
| Mockup tokens | `docs/brand/tools/mockup-tokens.py` reads `extensions/theme-touchstone` | Point it at a new theme folder, rerun it, and re-render `docs/brand/mockups/png/` |

## 4. Colours in the product's own surfaces

The CSS in `src/vs/workbench/contrib/onyx/browser/media/*.css` uses only `--vscode-*` theme variables, so it follows the theme with no edits, with one exception: the glyph data URI (section 2).

What does need changing is in SURFACES.md:
- the acceptance motion (the dash closing into a line);
- the high-contrast checks.

## 5. Name, wordmark, screenshots

| What | Where |
| --- | --- |
| Wordmark, lockup, monogram | `docs/brand/identity/wordmarks/onyx-{wordmark,lockup,monogram}.svg` and `png/`. Anything that shows the Lodvane lockup takes the Onyx one. |
| Social preview | `docs/brand/identity/social-card.png`, made from `social-card.svg` (the template: edit `TAGLINE` and `DESCRIPTOR` in `wordmarks.py`). Copy it over `docs/images/onyx-social-preview.png`, or rename the file and update `docs/images/MANIFEST.md`. Setting it as the GitHub social preview is an owner repository setting. |
| README icon | `docs/images/onyx-icon.png` → `docs/brand/identity/mark/png/icon-512.png` |
| README screenshots, GIF, video | Retake every one after the swap (`test/onyx/run-captures.mts`) and update `docs/images/MANIFEST.md`. The hygiene check requires every image to be listed there. |
| Walkthrough images | `extensions/theme-onyx/media/control-plane-{dark,light}.png`, `models-{dark,light}.png`: retake |
| Repository URL in theme manifests | the new `extensions/theme-<new name>/package.json` |

## 6. Paths that list the brand folders

When the theme extension changes, add `extensions/theme-<new name>` wherever `extensions/theme-touchstone` is listed, and remove the old entry:
- `test/onyx/run-hygiene.mts` (scoped paths, `IDENTITY_FILES`, `SYNC_DUPLICATE_SCOPE`);
- `test/onyx/release/rename-product.mts`;
- `REBASE.md`, `NOTICE.md`, `README.md`;
- `.github/pull_request_template.md`.

## 7. After the swap

- `node test/onyx/run-hygiene.mts` (stale strings, image manifest) and `pnpm run stylelint`.
- `node docs/brand/tools/contrast.mts extensions/theme-<new name>/themes/*.json` if any theme colour changed. It exits non-zero on a failing pair.
- Look at the packaged app:
  - the Dock and Finder at every size;
  - the app switcher;
  - a light and a dark wallpaper;
  - the first-run theme picker with all four Onyx tiles;
  - the empty-editor watermark in all four themes;
  - the high-contrast themes' borders;
  - the acceptance moment, with motion on and with reduced motion.
