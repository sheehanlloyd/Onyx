# Rebrand checklist: every asset and colour to swap

**Applied on 2026-12-02 in the rename to Lodvane** (branch `rename-lodvane`): sections 1 to 6, with these differences from the rows below. The icons were written over the existing file names and the `streak*` copies under `resources/` were removed (`package-icons.py` now writes the upstream names). The DMG background was made (`tools/dmg-background.py`); the Windows installer bitmaps were not (Windows is not a shipped platform). The sessions-window icons and `vscodeLogoPath.ts` were left: that window cannot be opened in this product (`windowsMainService.ts`). The old violet Onyx Dark and Onyx Light themes were removed; the high-contrast themes stayed and were relabelled. Section 7's packaged-app look was done on the rename's own build. The text below is the checklist as it was written for that change.

For the rename session. The design branch added new files only. Paths are from the repository root. Markup changes are specified in [SURFACES.md](SURFACES.md); the design is in [IDENTITY.md](IDENTITY.md).

Order: pick the name first (wordmark), then do sections 1 to 7, then rebuild and look at a packaged build on light and dark (Dock, Finder, app switcher, menu bar, first-run dialog). Nothing below has been tested in a packaged build.

## 1. Application icons

The new files are ready under new names. Replace the old file's contents with the new file (keep the old file name, so the build scripts keep working), or point the build at the new name. Do not do both.

| Current file | Replace with | Used by |
| --- | --- | --- |
| `resources/darwin/code.icns` | `resources/darwin/streak.icns` (16 to 1024, 1x and 2x; the 16 and 32 slots use the small drawing) | `build/lib/electron.ts`, `build/darwin/create-dmg.ts` (disk icon) |
| `resources/linux/code.png` | `resources/linux/streak.png` (1024, full-bleed body) | `build/gulpfile.vscode.linux.ts`, `build/gulpfile.vscode.ts` |
| `resources/linux/rpm/code.xpm` | `resources/linux/rpm/streak.xpm` (1024, 48-colour palette) | RPM packaging |
| `resources/win32/code.ico` | `resources/win32/streak.ico` (16, 20, 24, 32, 40, 48, 64, 256; PNG frames) | `build/lib/electron.ts`, `build/gulpfile.vscode.win32.ts`, `build/gulpfile.vscode.ts` |
| `resources/win32/sessions.ico` | `resources/win32/streak.ico` | `build/gulpfile.vscode.ts` |
| `resources/win32/code_70x70.png`, `code_150x150.png` | `resources/win32/streak_70x70.png`, `streak_150x150.png` | `VisualElementsManifest.xml` tiles |
| `resources/server/code-192.png`, `code-512.png` | `resources/server/streak-192.png`, `streak-512.png` | `resources/server/manifest.json`, `build/gulpfile.reh.ts`, `build/gulpfile.vscode.web.ts` |
| `resources/server/favicon.ico` | `resources/server/streak-favicon.ico` (16, 24, 32, 48, 64) | web and server builds |
| `resources/win32/inno-big-{100..250}.bmp`, `inno-small-{100..250}.bmp` | **not made.** Installer panels need their own layout: graphite `#111316` ground, the glyph in gold at the top, no text. `inno-small` can be `mark/png/streak-48.png` and `streak-64.png` flattened onto `#111316` and saved as 24-bit BMP. | Windows installer |
| `build/darwin/dmg-background-*.tiff` | **not made.** Graphite ground with the glyph; check what the current file shows first. | `build/darwin/create-dmg.ts` |

Regenerate all of the above with:

```sh
node docs/brand/tools/render-identity.mts mark/png
python3 docs/brand/tools/package-icons.py
```

## 2. Icons inside the workbench

| Current file | Replace with |
| --- | --- |
| `src/vs/workbench/browser/media/code-icon.svg` (title bar, banner, update tooltip, getting started, walkthrough, onboarding) | `docs/brand/mark/streak-full.svg` |
| `src/vs/workbench/browser/parts/editor/media/letterpress-dark.svg`, `-light.svg`, `-hcDark.svg`, `-hcLight.svg` | `docs/brand/mark/letterpress-dark.svg`, `-light.svg`, `-hcDark.svg`, `-hcLight.svg` |
| `src/vs/sessions/browser/media/vscode-icon.svg`, `sessions-icon.svg`, `sessions-logo-dark.svg`, `sessions-logo-light.svg` | `streak-full.svg` for the icons; the chosen lockup (`docs/brand/wordmarks/<name>-lockup.svg`, `currentColor`) for the logos |
| `src/vs/sessions/contrib/chat/browser/media/letterpress-sessions-dark.svg`, `-light.svg` | `docs/brand/mark/letterpress-dark.svg`, `-light.svg` |
| `src/vs/sessions/contrib/aquarium/browser/vscodeLogoPath.ts` (a path extracted from `vscode-icon.svg`) | the glyph's two rectangles |
| `extensions/github-authentication/media/code-icon.svg`, `favicon.ico`; `extensions/microsoft-authentication/media/favicon.ico` | `streak-full.svg`, `resources/server/streak-favicon.ico`. Look at them first; they were found by name only. |
| `src/vs/workbench/contrib/onyx/browser/onyxGem.ts` (the gem drawn in onboarding, chat welcome and empty states) | the glyph; see SURFACES.md item 3 |

## 3. Themes

| What | Where | Change |
| --- | --- | --- |
| Default dark theme | `src/vs/workbench/services/themes/common/workbenchThemeService.ts`, `ThemeSettingDefaults.COLOR_THEME_DARK` (`'Onyx Dark'`) | `'Touchstone Dark'` (or `'<Name> Dark'` after relabelling) |
| Default light theme | same file, `COLOR_THEME_LIGHT` (upstream value today) | `'Touchstone Light'` |
| First-run theme picker | `product.json` `onboardingThemes`: the `onyx-dark` and `onyx-light` entries | `themeId` `Touchstone Dark` / `Touchstone Light`; tile SVGs `docs/brand/mark/theme-preview-touchstone-{dark,light}.svg` copied to `src/vs/workbench/contrib/welcomeOnboarding/browser/media/` |
| Theme labels | `extensions/theme-touchstone/package.nls.json` | Optional: relabel "Touchstone Dark/Light" to "<Name> Dark/Light". Keep the ids stable once shipped. |
| High-contrast themes | `extensions/theme-onyx/themes/onyx-*-hc-color-theme.json`, `COLOR_THEME_HC_DARK/LIGHT`, the two HC `onboardingThemes` tiles | **Not made on this branch.** Derive from Touchstone: same hues, borders on every surface (`contrastBorder`), accent at the HC values. Until then keep the Onyx HC themes. |
| Old themes | `extensions/theme-onyx/` (Onyx Dark and Light, purple accent; also holds the walkthrough) | Keep the walkthrough; drop or rename the two non-HC themes once Touchstone is the default. Update `REBASE.md`, `NOTICE.md`, `LAUNCH.md` and `.onyx/playbooks/release-preflight.md`, which name "Onyx Dark". |
| Registered colour defaults | `src/vs/workbench/contrib/onyx/browser/onyxColors.ts` (`onyx.accent` violet `#8A63F5`, `onyx.warn` amber, ...) | Touchstone values, plus a new `onyx.accentForeground`; see SURFACES.md item 1. Otherwise any non-Touchstone theme draws decisions in violet. |

## 4. Colours in the product's own surfaces

Already done in CSS on this branch (`src/vs/workbench/contrib/onyx/browser/media/*.css`). Remaining markup work: SURFACES.md items 2 to 8. The approval card, status items and datasheet mark glyphs are not implemented.

## 5. Name, wordmark, screenshots

| What | Where |
| --- | --- |
| Wordmark, lockup, monogram | `docs/brand/wordmarks/{lodvane,lydstone}-{wordmark,lockup,monogram}.svg` and `png/`. For another name, extend `docs/brand/tools/wordmarks.py` (letters are drawn as strokes; add any missing letter there). |
| README screenshots and social preview | `docs/images/onyx-*.png`, `onyx-demo.gif`, `onyx-demo.mp4`, `onyx-icon.png`, `onyx-social-preview.png`; each listed in `docs/images/MANIFEST.md` (the hygiene check requires every image there). Retake after the swap; the mockups in `docs/brand/mockups/png/` are not product screenshots. |
| Walkthrough images | `extensions/theme-onyx/media/control-plane-{dark,light}.png`, `models-{dark,light}.png` |
| Repository URL in theme manifests | `extensions/theme-touchstone/package.json` and `extensions/theme-onyx/package.json` `repository.url` |

## 6. Onyx-owned path lists that do not yet include the new folders

This branch could not edit `test/` or the top-level documents, so these still list only `extensions/theme-onyx`:

- `test/onyx/run-hygiene.mts`: the scoped paths (line 46), `IDENTITY_FILES` (line 80, the theme manifest's repository URL) and `SYNC_DUPLICATE_SCOPE` (line 321). Add `extensions/theme-touchstone`.
- `test/onyx/release/rename-product.mts` (line 117): counts name occurrences in the theme manifest; add the new one.
- `REBASE.md`, `NOTICE.md`, `README.md`: the lists of Onyx-owned paths; add `extensions/theme-touchstone/`, `docs/brand/` and the `resources/*/streak*` files.
- `.github/pull_request_template.md` (line 22) names the Onyx-owned paths too.

## 7. After the swap

- `node test/onyx/run-hygiene.mts` (stale strings, image manifest) and `pnpm run stylelint`.
- `node docs/brand/tools/contrast.mts` if any theme colour changed; it exits non-zero on a failing pair.
- Look at the packaged app: Dock and Finder at every size, the app switcher, a light and a dark wallpaper, the first-run theme picker, the empty editor watermark.
