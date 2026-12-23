# What is upstream and what is Onyx

Onyx is a fork of [Code - OSS](https://github.com/microsoft/vscode) with the upstream history preserved. The editor, the extension host, the language features and nearly all of the code in this repository are the work of Microsoft and the upstream contributors, under the MIT licence. Onyx adds an agent, a review surface for what the agent proposes, a harness that checks its behaviour, and a research lab. This page says where each of those lives, so that a reader can tell upstream's code from Onyx's.

[REBASE.md](../REBASE.md) is the source for everything below about upstream files. It lists every upstream file Onyx touches, and `node test/onyx/run-upstream-drill.mts` rehearses a merge from upstream. Onyx added no third-party dependency to the upstream set.

## Project map

| Path | Whose | What it holds |
|---|---|---|
| `src/vs/workbench/contrib/onyx/` | Onyx | The product surface: the agent, the review surface (Onyx Changes), terminal approval, the control plane, models and onboarding. Pure decisions are in `common/`, views in `browser/` |
| `src/vs/platform/onyxRuntime/` | Onyx | Shared-process services: model runtime discovery and inference, the repository index, worktrees, command execution |
| `extensions/theme-onyx/`, `extensions/theme-touchstone/` | Onyx | The four themes (`Onyx Dark`, `Onyx Light` and the two high-contrast ones) and the first-run walkthrough. `theme-touchstone` keeps its earlier folder name |
| `test/onyx/` | Onyx | Mock runtimes, the end-to-end harness, the simulation rig and its mutants (`sim/`), the evaluation lab (`lab/`), the benchmarks, the gates and the repository checks |
| `docs/` | Onyx | The documentation, the research report and its raw results, the brand files and the records of what was run ([docs/README.md](./README.md)) |
| `.onyx/playbooks/` | Onyx | Playbooks the product ships |
| `.github/workflows/onyx-*.yml`, `.github/CONTRIBUTING.md`, `.github/SECURITY.md`, `.github/ISSUE_TEMPLATE/onyx_*.yml` | Onyx | CI, the release workflow and the community files. They sit beside upstream's, which are left unmodified where they exist |
| `build/darwin/onyx-release.ts` | Onyx | The signing, notarization and disk-image script, never run with a certificate |
| everything else under `src/`, `extensions/`, `build/`, `cli/`, `remote/`, `scripts/`, `resources/` | Upstream | The editor. Onyx edits a few of these files, listed next |

## Upstream files Onyx edits

Onyx keeps edits to upstream files small, and each is listed in REBASE.md with what changed and why. They fall into these groups.

- **Registration.** One import in `src/vs/workbench/workbench.desktop.main.ts` loads the Onyx contribution, and `sharedProcessMain.ts` registers the runtime service and its channel.
- **Product identity.** `product.json` carries the name, the bundle identifier, the Open VSX gallery and no `updateUrl`. The icons under `resources/`, the disk-image backgrounds under `build/darwin/` and a few media files are replaced.
- **Theme defaults.** `workbenchThemeService.ts` and `themeMainServiceImpl.ts` set the default themes and the native window colour.
- **First run and settings layout.** The onboarding step list, the Welcome page text and the order of the settings table of contents.
- **Chat.** A few optional fields and their readers in the chat code, so that the empty chat can show Onyx's welcome and a button can be secondary.
- **No bundled Copilot.** `build/gulpfile.vscode.ts`, `build/lib/extensions.ts`, `package.json` and `scripts/code.sh` leave out the Copilot extension, and `windowsMainService.ts` stops the Agents window from opening.
- **Extension signatures.** `extensionManagementService.ts` treats an unset `extensions.verifySignature` as off, because the gallery is Open VSX and this build cannot verify its signatures.
- **Accessibility and lint plumbing.** Additive enum members, `eslint.config.js` and `vscode-known-variables.json`.
- **Documents.** The root `README.md` and the issue and pull-request templates are replaced; on a merge conflict the Onyx side wins.

REBASE.md is authoritative where this summary and the table disagree.

## Where the Onyx work stands in the licence

Onyx's own new files carry the upstream MIT header, because the repository's inherited lint rule requires one. The header is a build requirement, not a statement of authorship; [NOTICE.md](../NOTICE.md) records ownership and attribution. The Onyx code is contributed under the same MIT licence ([LICENSE.txt](../LICENSE.txt)). The name, the word mark and the logo are not licensed with the code ([TRADEMARK.md](./TRADEMARK.md)).

## How the Onyx code was written

Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). The maintainer set the direction and requirements, reviewed and accepted the changes, and is responsible for every claim made here. Which lines were written by a person and which by a tool is not recorded.

What that leaves for a reader to check is how each claim is backed: [CLAIMS.md](./CLAIMS.md) ties each strong public sentence to a record, and the gates in [CONTRIBUTING](../.github/CONTRIBUTING.md) run on every pull request. [drafts/ownership-section.md](./drafts/ownership-section.md) is a draft of the maintainer's own contribution in specific terms, written for the maintainer to confirm or replace.

## Community files

The repository root still carries upstream's `CONTRIBUTING.md` and `SECURITY.md`, so Onyx's own are in `.github/`, which GitHub reads first.
