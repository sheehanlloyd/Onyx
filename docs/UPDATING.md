# Updating, rolling back and uninstalling

Lodvane has no background updater: `product.json` sets no `updateUrl`, and `Lodvane: Check for Updates` is the only update check. You replace the application by hand, and this page is the procedure.

`Lodvane: Check for Updates` (Command Palette) asks the project's public release list on GitHub whether a newer release exists, once, when you run it. It tells you one of three things: a newer release exists (with links to the disk image, its checksum and the notes), no newer release exists, or it could not find out. It downloads nothing and installs nothing (the `D3-update-check` gate check).

## Where your data is

Replacing or deleting the application never touches any of this. It is all outside the application bundle.

| What | Where |
|---|---|
| Settings, keybindings, snippets, UI state | `~/Library/Application Support/Lodvane/User/` |
| Run journals, terminal approval history, per-workspace state | `~/Library/Application Support/Lodvane/User/workspaceStorage/<workspace id>/` (journals under `onyx/journal/`) |
| Capability profiles and datasheets measured on this machine, other global state | `~/Library/Application Support/Lodvane/User/globalStorage/` |
| Logs, caches, crash reports | `~/Library/Application Support/Lodvane/logs/`, `…/Cache*/`, `…/Crashpad/` |
| Installed extensions | `~/.onyx/extensions/` |
| Endpoint API keys, if you stored any | the macOS login keychain, under "Lodvane Safe Storage" |
| Per-repository files | `.onyx/` inside each repository (`config.json`, playbooks, saved scorecards). These are yours and travel with the repository |
| Model weights | Not Lodvane's. They belong to your runtime (for Ollama, `~/.ollama/models`) |

## Coming from a build named Onyx

The product was called Onyx until December 2026. The rename changed the application's name, its data folder and its bundle identifier, and no release was ever published under the old name, so there is no migration code: a renamed build starts with fresh settings. If you ran a build named Onyx and want its settings, journals and profiles, quit both applications and copy the old data folder once, before the first launch of Lodvane:

```bash
cp -R ~/Library/Application\ Support/Onyx ~/Library/Application\ Support/Lodvane
```

What does not carry over:

- **Endpoint API keys.** They were stored in the keychain under "Onyx Safe Storage", which Lodvane does not read. Enter them again with `Lodvane: Set Endpoint API Key`.
- **macOS state tied to the bundle identifier** (`com.onyx.editor` became `com.lodvane.editor`): saved window positions, and any privacy permission you granted the old application. macOS asks again.

Installed extensions (`~/.onyx/extensions/`) and each repository's `.onyx/` folder keep their names and need nothing.

## Updating

1. Download the new disk image and its `.sha256` file from the release page.
2. Check the download. Both files in the same folder:
   ```bash
   shasum -a 256 -c Lodvane-<version>-darwin-arm64.dmg.sha256
   ```
   It must print `OK`. If it does not, delete the download.
3. Quit Lodvane (Cmd+Q). Accept or reject any proposals you care about first: a proposal that is still waiting is restored after a reload (that path is tested; a crash is not), but finishing the review before you swap the application is the safer habit.
4. Optional, and what makes rolling back possible: rename the current application instead of deleting it, for example `Lodvane.app` to `Lodvane-previous.app`, in `/Applications`.
5. Open the disk image and drag Lodvane to Applications. If Finder asks, choose Replace.
6. Open Lodvane. The first launch of a downloaded application shows macOS's standard confirmation, once. If macOS shows any other warning, stop and report it; do not bypass it. It can mean the file is damaged or is not the release.

Your settings, journals, profiles and extensions are where they were.

## Rolling back

1. Quit Lodvane.
2. Move the newer `Lodvane.app` to the Trash and rename `Lodvane-previous.app` back to `Lodvane.app`, or drag the older release's application out of its disk image again.
3. Open Lodvane.

**What has been checked so far.** Only a replacement and a rollback between two copies of the same build: `run-replace-check.mts` uses the same application on both sides unless it is given a second one, and no run so far has been given one. Nothing has shown that an older release reads the state a newer release wrote, because no two different releases exist yet. A rollback across versions is therefore untested. Checking one needs two real builds with different commits (the older one the previous release, signed or not), a task run in the newer one so that its journal and settings exist, the older one started on that data, and the same byte-for-byte comparison and a task in the older one afterwards; pass the older build as the check's replacement argument and read what it prints about the two commits.

The data folder is shared between versions and is not rolled back with the application. A newer version may have written state that an older one ignores or reads as missing. During the alpha, treat a rollback as "the older application on the current data", and keep a copy of the data folder if that worries you:

```bash
cp -R ~/Library/Application\ Support/Lodvane ~/Lodvane-data-backup
```

## Uninstalling

Moving `Lodvane.app` to the Trash removes the application. The data in the table above stays on disk until you remove it, which is deliberate: deleting an application should not delete your work history.

To remove the data as well, quit Lodvane and delete what you no longer want:

```bash
rm -rf ~/Library/Application\ Support/Lodvane      # settings, journals, profiles, logs, caches
rm -rf ~/.onyx                                   # installed extensions
rm -rf ~/Library/Caches/com.lodvane.editor ~/Library/Caches/com.lodvane.editor.ShipIt
rm -f  ~/Library/Preferences/com.lodvane.editor.plist
rm -rf ~/Library/Saved\ Application\ State/com.lodvane.editor.savedState
```

If you stored an endpoint API key, remove "Lodvane Safe Storage" in Keychain Access (and "Onyx Safe Storage", if a build from before the rename stored one). The `.onyx/` folder inside a repository is part of that repository; delete it there if you want it gone. Lodvane does not remove models from your runtime; `ollama rm <model>` does.

## What is tested

`node test/onyx/run-replace-check.mts --app <Lodvane.app>` runs an agent task in the packaged application so that a journal and settings exist, deletes the application bundle, puts another copy in its place, starts it on the same data, and compares every settings and journal file byte for byte; then it does the same in the other direction (rollback), and finally carries out the uninstall list above against the test's own folders and checks what is left. It uses a throwaway data folder, not `~/Library/Application Support/Lodvane`. The module gate runs it.
