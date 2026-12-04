# Updating, rolling back and uninstalling

Rockling has no background updater: `product.json` sets no `updateUrl`, and `Rockling: Check for Updates` is the only update check. You replace the application by hand, and this page is the procedure.

`Rockling: Check for Updates` (Command Palette) asks the project's public release list on GitHub whether a newer release exists, once, when you run it. It tells you one of three things: a newer release exists (with links to the disk image, its checksum and the notes), no newer release exists, or it could not find out. It downloads nothing and installs nothing (the `D3-update-check` gate check).

## Where your data is

Replacing or deleting the application never touches any of this. It is all outside the application bundle.

| What | Where |
|---|---|
| Settings, keybindings, snippets, UI state | `~/Library/Application Support/Rockling/User/` |
| Run journals, terminal approval history, per-workspace state | `~/Library/Application Support/Rockling/User/workspaceStorage/<workspace id>/` (journals under `onyx/journal/`) |
| Capability profiles and datasheets measured on this machine, other global state | `~/Library/Application Support/Rockling/User/globalStorage/` |
| Logs, caches, crash reports | `~/Library/Application Support/Rockling/logs/`, `…/Cache*/`, `…/Crashpad/` |
| Installed extensions | `~/.onyx/extensions/` |
| Endpoint API keys, if you stored any | the macOS login keychain, under "Rockling Safe Storage" |
| Per-repository files | `.onyx/` inside each repository (`config.json`, playbooks, saved scorecards). These are yours and travel with the repository |
| Model weights | Not Rockling's. They belong to your runtime (for Ollama, `~/.ollama/models`) |

## Coming from a build named Onyx or Lodvane

The product was called Onyx until 2026-12-02 and Lodvane until 2026-12-04. Each rename changed the application's name, its data folder and its bundle identifier, and no release was ever published under either old name, so there is no migration code: a renamed build starts with fresh settings. If you ran a build named Lodvane (or Onyx) and want its settings, journals and profiles, quit both applications and copy the old data folder once, before the first launch of Rockling:

```bash
cp -R ~/Library/Application\ Support/Lodvane ~/Library/Application\ Support/Rockling   # or …/Onyx for a build named Onyx
```

What does not carry over:

- **Endpoint API keys.** They were stored in the keychain under "Lodvane Safe Storage" (or "Onyx Safe Storage"), which Rockling does not read. Enter them again with `Rockling: Set Endpoint API Key`.
- **macOS state tied to the bundle identifier** (`com.onyx.editor`, then `com.lodvane.editor`, became `com.rockling.editor`): saved window positions, and any privacy permission you granted the old application. macOS asks again.

Installed extensions (`~/.onyx/extensions/`) and each repository's `.onyx/` folder keep their names and need nothing.

## Updating

1. Download the new disk image and its `.sha256` file from the release page.
2. Check the download. Both files in the same folder:
   ```bash
   shasum -a 256 -c Rockling-<version>-darwin-arm64.dmg.sha256
   ```
   It must print `OK`. If it does not, delete the download.
3. Quit Rockling (Cmd+Q). Accept or reject any proposals you care about first: a proposal that is still waiting is restored after a reload (that path is tested; a crash is not), but finishing the review before you swap the application is the safer habit.
4. Optional, and what makes rolling back possible: rename the current application instead of deleting it, for example `Rockling.app` to `Rockling-previous.app`, in `/Applications`.
5. Open the disk image and drag Rockling to Applications. If Finder asks, choose Replace.
6. Open Rockling. The first launch of a downloaded application shows macOS's standard confirmation, once. If macOS shows any other warning, stop and report it; do not bypass it. It can mean the file is damaged or is not the release.

Your settings, journals, profiles and extensions are where they were.

## Rolling back

1. Quit Rockling.
2. Move the newer `Rockling.app` to the Trash and rename `Rockling-previous.app` back to `Rockling.app`, or drag the older release's application out of its disk image again.
3. Open Rockling.

**What has been checked so far.** Only a replacement and a rollback between two copies of the same build: `run-replace-check.mts` uses the same application on both sides unless it is given a second one, and no run so far has been given one. Nothing has shown that an older release reads the state a newer release wrote, because no two different releases exist yet. A rollback across versions is therefore untested. Checking one needs two real builds with different commits (the older one the previous release, signed or not), a task run in the newer one so that its journal and settings exist, the older one started on that data, and the same byte-for-byte comparison and a task in the older one afterwards; pass the older build as the check's replacement argument and read what it prints about the two commits.

The data folder is shared between versions and is not rolled back with the application. A newer version may have written state that an older one ignores or reads as missing. During the alpha, treat a rollback as "the older application on the current data", and keep a copy of the data folder if that worries you:

```bash
cp -R ~/Library/Application\ Support/Rockling ~/Rockling-data-backup
```

## Uninstalling

Moving `Rockling.app` to the Trash removes the application. The data in the table above stays on disk until you remove it, which is deliberate: deleting an application should not delete your work history.

To remove the data as well, quit Rockling and delete what you no longer want:

```bash
rm -rf ~/Library/Application\ Support/Rockling      # settings, journals, profiles, logs, caches
rm -rf ~/.onyx                                   # installed extensions
rm -rf ~/Library/Caches/com.rockling.editor ~/Library/Caches/com.rockling.editor.ShipIt
rm -f  ~/Library/Preferences/com.rockling.editor.plist
rm -rf ~/Library/Saved\ Application\ State/com.rockling.editor.savedState
```

If you stored an endpoint API key, remove "Rockling Safe Storage" in Keychain Access (and "Lodvane Safe Storage" or "Onyx Safe Storage", if a build from before a rename stored one). The `.onyx/` folder inside a repository is part of that repository; delete it there if you want it gone. Rockling does not remove models from your runtime; `ollama rm <model>` does.

## What is tested

`node test/onyx/run-replace-check.mts --app <Rockling.app>` runs an agent task in the packaged application so that a journal and settings exist, deletes the application bundle, puts another copy in its place, starts it on the same data, and compares every settings and journal file byte for byte; then it does the same in the other direction (rollback), and finally carries out the uninstall list above against the test's own folders and checks what is left. It uses a throwaway data folder, not `~/Library/Application Support/Rockling`. The module gate runs it.
