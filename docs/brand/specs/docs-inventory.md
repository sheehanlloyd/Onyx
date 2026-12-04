# Docs inventory: where the product's name appears

> **Written for the Rockling rebrand (2026-12-04).** The product was renamed Onyx again the same day and kept this identity ([naming history](../../naming/README.md)). This spec is kept as written: where it says Rockling, the product now says Onyx; theme ids are `Onyx Dark`, `Onyx Light` and the two high-contrast themes, and the settings node is `onyx`.

Phase 1, 2026-12-04, from `origin/main` at 185ef76. Every user-facing document, template, workflow name, badge, image and asset that names the product as "Lodvane" or "Onyx". The counts are occurrences of each word in the file (L = Lodvane, O = Onyx, case-insensitive), so a high O count in a file is usually identifiers (`onyx.inference.*`, `test/onyx/`, `.onyx/`), which this inventory does not treat as names.

## How to read the table

- **Phase 2 owns** means the rename sweep touches it (product strings and identifiers), and phase 3 only reviews the result.
- **Phase 3 action** is what the docs session does after the rename merges: **rewrite** (apply the messaging), **rename** (replace the name, no new copy), **keep** (a historical record: leave the name and add a note where stated), **delete** or **decide** (owner or coordinator).
- **Ledger** means a sentence in the file is pinned by `docs/CLAIMS.md`. A rename that changes the sentence changes the ledger entry in the same commit, and a person re-reads the support. Run `node --test test/onyx/checks/claims-ledger.test.mts` (or the repository's usual runner for `.mts` checks) after.
- **Identifiers kept** are internal and not renamed by phase 3: `onyx.*` settings, `.onyx/`, `onyxRuntime`, `src/vs/workbench/contrib/onyx/`, `test/onyx/`, `theme-onyx` folder, `onyx-*` CSS classes, the repository URL `sheehanlloyd/Onyx` (the owner's, not a docs change).

## 1. Front door

| File | L / O | What it is | Phase 3 action |
|---|---|---|---|
| `README.md` | 74 / 74 | The hero, title, alt text, badges, release URL, 100 occurrences | **Rewrite** to the structure in `docs/brand/MESSAGING.md` section 4. Ledger: C-01 to C-25, C-48 to C-51. Check `module5-docs.test.mts` (first 45 lines, banned words) |
| `ROADMAP.md` | 1 / 3 | Status page; the rename row says "the name is Lodvane" | **Rename**, rewrite the rename row to say Rockling and where "formerly" notes live. Ledger: C-44, C-52 (C-52 quotes "(the name is Lodvane)") |
| `ONYX.md` | 49 / 49 | A top-level description, 86 mentions. Its status section was replaced by ROADMAP.md | **Decide.** If it is still read, rename it (file name too: `ROCKLING.md`) and cut it to what README and ROADMAP do not say; if it only repeats them, delete it and fix links. Needs the coordinator's call because the file name is itself the old name |
| `LAUNCH.md` | 32 / 11 | "Shipping Lodvane on macOS": notarisation and build instructions | **Rename**; the app bundle name comes from `product.json` and is phase 2's. Check the DEC-08 test (no Gatekeeper workarounds) still passes |
| `TRADEMARK.md` | 17 / 0 | Name and logo policy | **Rename** and **keep the disclaimer**: no clearance search or registration exists for Rockling. Do not add a rights claim. Owner decision on the maintainer contact line |
| `CITATION.cff` | 1 / 1 | `title: "Lodvane: a local-model code editor ..."`, repository URL | **Rename** title; keep "no version or release date" (C-46). `repository-code` stays until the owner renames the repository |
| `NOTICE.md` | 15 / 8 | Fork notice, shipped in the packaged licence files | **Rename**, keep the structure (a test requires the file). Ledger: C-23 support. Legal wording: change the name only |
| `REBASE.md` | 103 / 66 | Upstream rebase procedure, internal-facing | **Rename** in prose; leave identifiers. Ledger: C-23, C-24 support |
| `.github/README.md` | 8 / 5 | Describes the `.github` directory and each workflow by file name | **Rename** the prose; file names in the table follow phase 2's decision on workflow file names |
| `.github/SECURITY.md` | 26 / 11 | Threat model, hosts contacted, reporting | **Rename**; the content is the best document in the repository and should keep its voice. Ledger: C-37 to C-41, C-47. The advisory link keeps the `Onyx` repository path |
| `.github/CONTRIBUTING.md` | 15 / 17 | Contribution guide | **Rename**; check the first paragraph against the voice rules |
| `.github/pull_request_template.md` | 1 / 9 | Checklist; mostly command names | **Rename** the one prose mention; commands (`--grep Onyx`) are identifiers |
| `.github/ISSUE_TEMPLATE/onyx_bug_report.yml` | 8 / 2 | Form `name: Lodvane bug report`, label `onyx` | **Rename** name and description; label is an identifier, and the file name `onyx_bug_report.yml` is phase 2's. GitHub shows `name` in the "new issue" chooser |
| `.github/ISSUE_TEMPLATE/onyx_feature_request.yml` | 6 / 1 | Same | **Rename** name and description |
| `.github/ISSUE_TEMPLATE/config.yml` | 2 / 2 | Contact links; `about:` lines name the product and link to `Onyx` README anchors | **Rename** the `about:` text. Links keep the repository path. Anchor `#local-inference-by-design` must exist after the README rewrite: either keep the heading or update the link |

## 2. Reference and operations

| File | L / O | What it is | Phase 3 action |
|---|---|---|---|
| `docs/SUPPORT.md` | 67 / 80 | Support matrix and tool contract; 93 KB | **Rename.** Ledger: C-26 to C-36, C-56 (C-56 quotes "on the packaged Lodvane build"). The heading `tool-capability-contract-b3-dec-03` is linked from README and the issue templates; rename it only with every link |
| `docs/UPDATING.md` | 38 / 15 | Manual update, rollback, uninstall; paths `Library/Application Support/...` | **Rename** prose. Paths and the data folder name follow phase 2 (the rename changed the data folder and bundle id; `NOTES-TEMPLATE.md` documents it). Ledger: C-42, C-43 |
| `docs/RELEASING.md` | 3 / 6 | What the owner does for a release | **Rename.** Add one line pointing to the ROADMAP "no download" row |
| `docs/RUNBOOK-clean-install.md` | 5 / 2 | Clean-machine install run | **Rename.** Test requires its structure (`module5-docs.test.mts`) |
| `docs/BENCHMARKS.md` | 15 / 23 | What each measurement means | **Rename** prose; **keep** "Onyx" where it names the build that was measured (see section 5, historical) |
| `docs/benchmarks/README.md` | 0 / 3 | Index of the raw benchmark folder | **Rename** if prose, else keep |
| `docs/DESIGN.md` | 0 / 2 | Design premises and the costs of being a fork | **Rename** |
| `docs/COMPARISON.md` | 0 / 0 | Comparison table sources | No product name. **Re-read sources** and update the date before the README table ships (read 2026-11-22) |
| `docs/scorecards/README.md` | n/a | Scorecard format | Check; not counted above because it has no product name |
| `docs/release/NOTES-TEMPLATE.md` | 3 / 5 | Release notes template with `{{PRODUCT}}` and a "Formerly Onyx" section | **Rewrite** the "Formerly" section to the chosen history of names: Onyx, then Lodvane, then Rockling, nothing published under the first two |
| `docs/pilot/PROTOCOL.md`, `RECORDING-SHEET.md` | 2 / 0, 1 / 0 | Pilot with outside developers; sheet participants fill in | **Rename.** Participant-facing: check they do not promise results |
| `docs/pilot/` other files | 0 / 0 | README, RECRUITMENT, REPOSITORIES, TASKS | No name found; **read once** for "the editor" wording |
| `.onyx/playbooks/*.md` | 11 / 12 | The repository's own checked-in playbooks | **Rename** prose only; the folder is the product's config path (identifier, kept) |
| `test/onyx/README.md` | 15 / 73 | Test harness readme | **Rename** prose; paths kept |

## 3. Research documents

The report describes what was run under the name it was run under. Rewriting that would falsify the record.

| File | L / O | Phase 3 action |
|---|---|---|
| `docs/research/REPORT.md` | 1 / 48 | **Keep** "Onyx" where it describes campaigns that ran under it. Change the note on line 3 to the full history ("called Onyx when these campaigns ran, renamed Lodvane on 2026-12-02, then Rockling"). The generated blocks are produced by `make-report.mts`; do not edit them by hand. Run `--check` after |
| `docs/research/PREREGISTRATION.md` | 0 / 8 | **Keep** (a registration is a dated record). Add one line at the top about the name |
| `docs/research/HARNESS-CONTRACT.md` | 4 / 29 | **Keep** the contract text; **rename** the introductory prose. Identifiers kept |
| `docs/research/README.md` | 2 / 16 | **Rename** prose |
| `docs/research/REPRODUCE.md` | 0 / 94 | **Keep**: the commands are identifiers (`test/onyx/...`). One prose line at the top |
| `docs/research/data/README.md` | 0 / 14 | **Keep** |
| `docs/research/results/**`, `docs/progress/**` | many | **Keep.** Dated measurement records and progress notes; they name the build as it was. Do not sweep. Exclude from the rename's stale-string check, or add one allowlist entry for the folders |

## 4. Brand, launch, naming

| File | L / O | Phase 3 action |
|---|---|---|
| `docs/brand/IDENTITY.md` | 3 / 10 | Owned by the identity session. Ledger: C-48 support. **Coordinate**: it says "applied in the rename to Lodvane" |
| `docs/brand/README.md`, `CONTRAST.md`, `REBRAND-CHECKLIST.md`, `SURFACES.md` | 2 / 2, 0 / 18, 3 / 34, 3 / 39 | Owned by the identity and UI sessions. Not mine to edit. `SURFACES.md` and the mockups mention `onyx-approval-card` classes (identifiers) |
| `docs/brand/wordmarks/lodvane-{lockup,monogram,wordmark}.svg` | 1 / 0 each | The old wordmarks, with the name as text. **Replace** by the identity session's Rockling set; **keep** the Lodvane files in a `retired/` folder or delete, owner's choice |
| `docs/brand/tools/social-card.py` | | Writes `docs/images/onyx-social-preview.png`. The identity session redraws it; I supply the text in `MESSAGING.md` section 5 |
| `docs/launch/README.md` | 2 / 5 | **Rewrite**: the rules list stays, the repository description and social card proposal table is replaced by `MESSAGING.md` section 5, and "Drafted on 2026-11-22" is updated |
| `docs/launch/SHOW-HN.md` | 2 / 1 | **Rewrite** to the Rockling post. Remove the stale placeholder. Ledger: C-53. Numbers re-checked against `docs/research/data/numbers.json` |
| `docs/launch/THREAD.md` | 0 / 0 | The ledger entry C-54 names it, and its text says "Lodvane" nowhere; the thread opens "I built a local-model code editor". **Rewrite** with the new name and post 8 filled from REPORT 6.13 |
| `docs/launch/VIDEO-SCRIPT.md` | 1 / 0 | **Rewrite** the one mention; check it against the captions in `docs/images/MANIFEST.md` |
| `docs/launch/*notes*.md`, `*handover*.md`, `dec-05-*`, `rename-lodvane-notes.md`, `rebrand-part1-naming.md` | | Session notes and gate outputs. **Keep**, do not sweep |
| `docs/naming/**` (23 candidate files, README, RENAME-PROCEDURE) | | The naming history, including lodvane.md. **Keep.** Add a one-line pointer in `docs/naming/README.md` that the final name is Rockling, and in `RENAME-PROCEDURE.md` the status. Private proposal files named `NameProposal` exist only in the Desktop checkout and are not touched |

## 5. Images, badges, captions, extension text

| Asset | L / O | What it is | Phase 3 action |
|---|---|---|---|
| `docs/images/onyx-*.png`, `onyx-demo.gif`, `onyx-demo.mp4`, `onyx-icon.png`, `onyx-social-preview.png` | file names | Screenshots, demo, icon, social card, all showing the old name or old branding | **Retake and rename** (`rockling-*`) after the UI work merges (phase 4). Captions and alt text in the README change with them. Every file is listed in `docs/images/MANIFEST.md` and the hygiene check fails otherwise |
| `docs/images/MANIFEST.md` | 18 / 46 | One row per image: source, date, caption | **Rewrite** rows when images are retaken; keep dates honest (a retake is a new date) |
| `docs/images/chart-retrieval.svg`, `chart-scale.svg`, `chart-tests.svg`, `chart-toolcalls.svg` | 1, 1, 1, 2 | Chart titles contain the name as text | **Regenerate** with `test/onyx/make-charts.mts` after the rename; do not hand-edit (the check compares the comment text, not the values) |
| `docs/images/chart-parsers.svg`, `chart-repobench.svg`, `chart-speculative.svg`, `chart-speed.svg`, `chart-terminal.svg` | 0 | No name in text | Re-run with the others for consistency |
| `docs/images/research-glance-{light,dark}.svg` | 0 | The research figure | Check the legend wording against the voice rules; owned by `make-report.mts` |
| `docs/images/badges.svg` | 0 / 0 | A badge strip: "MIT licensed ... **No telemetry**. 168 unit tests and 45 end-to-end checks." Not used in the README (the D6 test forbids it on the first screen) | **Delete.** "No telemetry" has no ledger record (the closest is C-47, a non-loopback audit on one machine), and the test counts are stale. If kept, it needs both |
| CI badges in the README | | Three shields.io badges pointing at `.../Onyx/actions/workflows/onyx-*.yml` | **Keep** URLs until the repository and workflow files are renamed (owner and phase 2). Change `label=` text only if it names the product (it does not) |
| `extensions/theme-onyx/package.nls.json` | 12 / 6 | `displayName`, theme labels, the walkthrough text the user reads. Ledger: C-68 | **Phase 2 owns** (product strings). Phase 3 **reviews** the walkthrough copy against the voice rules |
| `extensions/theme-onyx/media/{auto,measure,review,runtime,verification}.md` | 1 / 0, 1 / 0, 3 / 0, 2 / 1, 2 / 1 | The first-run walkthrough pages | **Phase 2 owns** the rename; **phase 3 reviews** copy. Strings with ledger entries: none in these files, but check C-60 to C-63 in the sources |
| `extensions/theme-onyx/media/marks.svg` | 0 / 3 | The four marks legend; `onyx` appears in class names | Identifier. Kept |
| `extensions/theme-onyx/package.json` | 2 / 18 | Theme ids and contributions | Identifiers. Kept; **phase 2** |
| `product.json` | 22 / 11 | `nameShort`, `nameLong`, `applicationName`, Windows names, theme labels | **Phase 2 owns.** `dataFolderName` (`.onyx`) is an identifier and the rename decides whether to keep it |

## 6. Workflow names

GitHub shows the workflow `name:` in the Actions tab, on pull requests, and as the alt text of badges. The file names are in README badge URLs and in `.github/README.md`.

| File | `name:` today | Proposed `name:` | Note |
|---|---|---|---|
| `.github/workflows/onyx-ci.yml` | Onyx CI | Rockling CI | The README badge points at the file name. Renaming the file changes the badge URL: phase 2's call |
| `.github/workflows/onyx-packaged.yml` | Onyx packaged smoke | Rockling packaged smoke | |
| `.github/workflows/onyx-nightly.yml` | Onyx nightly assurance | Rockling nightly assurance | |
| `.github/workflows/onyx-release.yml` | Onyx release | Rockling release | Not run with signing credentials; check the release asset name in the README ("Rockling-0.1.0-alpha.1-darwin-arm64.dmg") against the workflow when it is renamed |
| `.github/workflows/onyx-upstream-drill.yml` | Onyx upstream drill | Rockling upstream drill | |

A rename of the `name:` field alone is safe. A rename of the file touches branch protection and badge URLs, and is the owner's.

## 7. Ledger entries that name the product

`docs/CLAIMS.md` has 17 occurrences of "Lodvane" and 121 of "Onyx" (the paths). Entries whose pinned sentence contains the product name, and so change when the files they quote change: C-03, C-05, C-08, C-11, C-23, C-24, C-28, C-37, C-38, C-48, C-51, C-52, C-56, C-60 to C-64, C-66, C-68. Entries C-60 to C-68 quote source files (`onyxRuntimeStep.ts`, `onyxEmptyState.ts`, `onboardingTypes.ts`, `gettingStarted.ts`, `onyxChatAgent.ts`, `onyxConfiguration.ts`, `onyxDiagnosticsExport.ts`, `onyxMeasureModel.ts`, `package.nls.json`): the rename session changes those strings, so it must change the ledger in the same commit or the check fails. Phase 3 should re-run the check after the rename merges and fix what is left.

C-48's sentence ("Lodvane Dark and Lodvane Light use graphite and one gold accent that marks what waits for your decision") also names two themes, whose names the identity session may change.

## 8. Sentences pinned elsewhere than the ledger

- `test/onyx/checks/module5-docs.test.mts`: README first-screen rules, banned words, Research findings at most four, no Gatekeeper workaround, no novelty words (DEC-09), links between public documents resolve.
- The hygiene job's "stale identity strings" check (`test/onyx/run-hygiene.mts`) will, after the rename, flag "Lodvane" in public text unless its allowlist is updated. Phase 2 owns it; phase 3 needs to know which folders it exempts (section 3 asks for the research and progress records to be exempt).
- `docs/images/MANIFEST.md` is checked against `docs/images/`: a renamed image without a row fails CI.

## 9. Order for phase 3

1. Rebase on `origin/main` after the rename merges. Run the ledger check and the module-5 docs test before editing, to see what the rename left.
2. README and ledger together, in one commit.
3. SUPPORT, SECURITY, ROADMAP, UPDATING, RELEASING, RUNBOOK: names only, ledger entries with them.
4. Launch documents, release notes template.
5. Research documents: notes at the top only; run `make-report.mts --check`.
6. Images and charts last, after the UI work: `make-charts.mts`, retakes, MANIFEST rows.
