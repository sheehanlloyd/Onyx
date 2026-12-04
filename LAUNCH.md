# Shipping Rockling on macOS

> **Superseded.** This is the August 2026 checklist. The release procedure, the workflow that carries it out and what the owner must do are in [docs/RELEASING.md](./docs/RELEASING.md). Nothing has been released.

How to go from this repo to a distributable, signed macOS app.

## Channel

Rockling ships as a **notarized DMG outside the Mac App Store**. The Mac App
Store requires App Sandbox entitlements that VS Code-derived Electron apps
cannot satisfy (spawning language servers, ptys, JIT, arbitrary workspace
file access) — upstream VS Code is not on MAS for the same reason. Direct
distribution with Developer ID signing + notarization gives the same
Gatekeeper-clean install experience.

## 1. Build the app

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"   # Node 24.22.1 or a newer 24.x
corepack enable pnpm                                # pnpm 12.16.0, pinned in package.json
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run gulp vscode-darwin-arm64-min     # minified production build
# → emits ../VSCode-darwin-arm64/Rockling.app (name comes from product.json)
```

For Intel Macs use `vscode-darwin-x64-min`; universal builds combine both
with `vscode-darwin-universal`.

What makes the build Rockling (all checked in):

- `product.json` — nameShort/nameLong `Rockling`, bundle id `com.rockling.editor`,
  `.onyx` data folder, `rockling` URL protocol, telemetry removed
- `resources/darwin/code.icns` — the Rockling app icon (the Streak; `docs/brand/`)
- `extensions/theme-touchstone/` — the Rockling Dark and Rockling Light themes;
  `extensions/theme-onyx/` — the high-contrast themes and the featured Get
  Started walkthrough; the defaults are pinned in `workbenchThemeService.ts`
- everything under `src/vs/platform/onyxRuntime/` and
  `src/vs/workbench/contrib/onyx/`

## 2. Sign (requires your Developer ID certificate)

```bash
export APP=../VSCode-darwin-arm64/Rockling.app
codesign --force --deep --options runtime \
  --entitlements build/azure-pipelines/darwin/app-entitlements.plist \
  --sign "Developer ID Application: YOUR NAME (TEAMID)" "$APP"
codesign --verify --deep --strict "$APP"
```

The hardened-runtime entitlements VS Code uses (JIT, unsigned executable
memory, library validation disable — required by Electron/Node) are in
`build/azure-pipelines/darwin/`.

## 3. Notarize

```bash
ditto -c -k --keepParent "$APP" Rockling.zip
xcrun notarytool submit Rockling.zip --apple-id you@example.com \
  --team-id TEAMID --password <app-specific-password> --wait
xcrun stapler staple "$APP"
```

## 4. Package the DMG

```bash
mkdir -p dmg-root && cp -R "$APP" dmg-root/ && ln -s /Applications dmg-root/Applications
hdiutil create -volname "Rockling" -srcfolder dmg-root -ov -format UDZO Rockling.dmg
```

## Pre-flight checklist

- [ ] `pnpm run typecheck-client`, `pnpm run valid-layers-check`,
      `pnpm run oxlint src/vs/platform/onyxRuntime src/vs/workbench/contrib/onyx test/onyx`,
      `pnpm run stylelint`, and `./scripts/test.sh --grep Onyx` all green
- [ ] `node test/onyx/run-e2e.mts` passes against the mock runtimes (57 checks;
      stop a real Ollama/LM Studio on :11434/:1234 first — it refuses otherwise)
- [ ] The full unit suite (`./scripts/test.sh`) is at zero failures
- [ ] Fresh-profile launch: onboarding opens on **Connect a Local Runtime**
      (not a sign-in), Rockling Dark preselected, Rockling icon in the Dock,
      "Get Started with Rockling" featured on the Welcome page
- [ ] Nothing on a fresh profile mentions another vendor's assistant: no
      "Sign In" pill, and **no GitHub Copilot entry under Extensions →
      Built-in** (the packaged build excludes it; a dev launch still shows it)
- [ ] With a local runtime up: models in the picker, streaming chat, control
      plane live, ghost-text autocomplete, ⌘I inline edit applies reviewable
      hunks, `Rockling: Manage Models` shows this machine's memory tier
- [ ] The Rockling Hub (⌘⌃H) opens and every row shows live state
- [ ] Agent edits STAGE into Rockling Changes (nothing touches a buffer until
      accepted), per-hunk accept/reject works, and staged edits survive a
      forced quit
- [ ] The terminal tool asks before every command, names dangerous ones,
      persists "always allow" into `.onyx/config.json`, and
      `Rockling: Kill Running Terminal Command` ends a running one
- [ ] The `docs` tool answers from the offline mirror and the control plane
      names the documents used
- [ ] `Rockling: Run a Playbook` lists `.onyx/playbooks/*.md` and a broken
      playbook shows markers, not a broken picker
- [ ] `Rockling: Resume an Interrupted Run` rebuilds a stopped run with its
      caveats (model gone / HEAD moved / staged edits) spelled out
- [ ] `Rockling: Explain This Failure` sends the visible paused-debugger snapshot;
      with no session it says so instead
- [ ] `Rockling: Rename Symbol` offers model names and stages the
      language-service edit for review; accepting reports the marker verdict
- [ ] `Rockling: Benchmark on This Repo` produces scored tasks from real commits
      and the scores appear in later routing reasons
- [ ] The Architecture Map renders this repository's modules in a few seconds
      with hot spots and local-model summaries
- [ ] With LM Studio running: only its chat models appear (never the embedding
      model), and `Rockling: Measure Speculative Decoding` measures a baseline
      then shows the exact `lms load --speculative-draft-model …` command
- [ ] `Rockling: Run in Parallel` races models in worktrees and leaves none behind
      (`git worktree list` shows only the repository itself afterwards)
- [ ] `Rockling: Export Diagnostics` writes a readable zip, the content
      checkbox is unchecked by default, and the bundle's `README.txt` says
      which kind of bundle it is
- [ ] With no runtime: the designed "No local model yet" state in chat and the
      control plane, no errors in the console; killing the runtime mid-answer
      shows a plain-language message, never `terminated`
- [ ] All four themes — Rockling Dark, Rockling Light, and both high-contrast variants —
      render the control plane, chat, inline edit and the empty states correctly
- [ ] `REBASE.md` still lists every upstream file touched, and its merge-drill
      section names the last upstream commit tested
