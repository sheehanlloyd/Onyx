# Onyx plan state
*The product was called Onyx for most of what this file records; it was called Lodvane from 2026-12-02 (branch `rename-lodvane`) and became Onyx again on 2026-12-04 (`onyx-integration`, #33). Each entry keeps the name it was written under.*
Plan version: v4.2 in the owner's checkout (unchanged since 2026-11-22). Module 5 was implemented from it, and the fix plan after the independent audit has been applied in waves since 2026-11-27.
Current module: 5      Status: **the Module 5 gate does not pass.** It was last run on 2026-12-05 on e8d5820b6b6 (Onyx final records, below): 95 of 101, failing only on six checks that need the owner (R-39, D5-clean-install, E1-pilot, DEC-01-identity, DEC-09-approvals, E4-tag). The signed release path has never run end to end.
Revision: `main` at b9d4b0b2fe2 (#38 merged); the closing check is on `onyx-closing-check`.
Isolated checkout: the work clone `onyx-work` in a plain developer folder; packaged builds beside it; the private planning and audit documents are excluded there via `.git/info/exclude` and are not committed
Pre-registration commit: 5f98a0ca2c7 (an ancestor of `main`). Six amendments; Amendment 6 (2026-12-01) governs the test-scored campaigns
Upstream base: release 1.147.0 = 8a14f0cc1b0, merged as ed8f992f0cc
Toolchain: Node 24.22.1 pinned in `.nvmrc` (this machine ran 24.22.3); pnpm 12.16.0 from corepack; lint is oxlint running the `eslint.config.js` rules

**The campaigns before Amendment 6 predate the harness changes of 2026-11-26 and 2026-12-01.** Every campaign in `docs/research/results/` except the six of Amendment 6 (`2026-12-02-test-*`) ran before the workspace context moved out of the system message (#9, then #14), before a tool call written after prose was repaired (#10), and before the wave-1 changes below. Their numbers describe the harness as it was then. The six Amendment 6 campaigns ran on 2026-12-02 on build `9e0be2bcb1f`, which contains those changes; `docs/research/REPORT.md`, section 6.13, reports them beside the earlier verdicts, and a document that quotes one should point there. Totals: 3,739 attempts including superseded data, 3,379 without; the "320 runs" in the edit-protocol comparison pool four configurations of 80, one of which has the product's configuration hash.

## Closing check (`onyx-closing-check`, 2026-12-05)
On `main` at b9d4b0b2fe2, after #37 (the Onyx final records) and #38 (the narrow-window rule gives the secondary side bar its width back when something else shows it again).
- **What the records cover.** The soak, the egress audit, the budgets, the packaged smokes, the extension smoke and gates 1 to 5 were taken on e8d5820b6b6, against the packaged build of `9f8856cd480`. One later commit, b0857af0f03 (sheehanlloyd/Onyx#38), changes only `onyxNarrowWindow.ts` and its test. It was verified by CI, by `run-pr-checks.mts --full` on b9d4b0b2fe2 (16 of 16, end-to-end 75 of 75 against the mock) and by a check by eye in a real window, not by a new gate run, soak or egress audit. Because that commit changes an input of the application, `candidate-evidence.mts` now calls the soak, egress and budget records stale ("the application's inputs changed since 9f8856cd480"), so a gate run on this revision would fail those checks until they are taken again on a new build.
- **`run-pr-checks.mts --full`** on b9d4b0b2fe2, with the packaged app rebuilt from it: 16 of 16, end-to-end 75 of 75.
- **#38 by eye, in a real window** (the packaged build of b9d4b0b2fe2; the application window itself resized with `window.resizeTo`, no emulated viewport; the primary side bar at 225 px). Widths in px, editor and chat:
  - 1440, 900, 800, 900, 1440 with the chat open: 938 and 217, 619 and hidden, 519 and hidden, 619 and hidden, 938 and 217. The chat gets its width back.
  - The user shows the chat at 900 (398 and 217), then hides it: it stays hidden at 1100 and 1440. The user hides it at 1440: it stays hidden through 900 and back to 1440.
  - The user shows it at 900 and drags it to 177: it stays 177 at 1100 and 1440. The user's width wins.
  - At 900 by 700, in the review flow (primary side bar at 300): the chat narrows to 194 and the editor keeps 476 (`docs/brand/review/{dark,light}/20-narrow.png`, retaken in that real window).
  Each behaves as #38's test says.

## Onyx final records (`onyx-final-records`, 2026-12-04)
One pull request from `main` at 3eeddeef469 (after #33, the rename back to Onyx with the identity and screenshots; #34, the docs read-through; #35 and #36, the design review fixes in the AI surfaces and in the shell and first run). The candidate is the packaged build of `9f8856cd480`: main plus two fixes found while looking at #35 and #36 in the running app (`252fdaee45c`: an accepted hunk counts for the run its edit came from, so an earlier run whose hunks were accepted no longer shows "nothing of it was accepted"; `9f8856cd480`: a chip uses the badge's own text colour, since muted text on the badge was 4.44:1 in Onyx Dark, 4.07:1 in Onyx Light and hard to read in both high-contrast themes). The commits after it change only `docs/` and the README.
- **The three PRs together, first run:** on 3eeddeef469, `run-pr-checks.mts --full` 16 of 16 (end-to-end 75 of 75 against the mock) and the end-to-end suite against the packaged app 75 of 75. No assertion needed changing; no interaction between #34, #35 and #36 showed.
- **By eye, in all four themes**, on the packaged build: the file-level note in Changes and a per-hunk note where a hunk differs, sentence-case chips, the waiting ring on a run with a hunk still staged, Go to What Is Waiting for You, the model picker on a fresh profile (Onyx Local from the first frame, no Copilot sign-in or icon), the chat pane's first frame, the input placeholder and the permissions label, the first-run card's height with the disclosure closed and open, the walkthrough's marks legend and the walkthrough at the default width are as their commits say. The narrow window was not: the side bar narrowed and hid as the window narrowed, but did not get its width back as it widened again (fixed afterwards in #38; see the closing check above). The review set in `docs/brand/review/` is retaken on `9f8856cd480`, and so is every screenshot, the GIF and the video (`docs/images/MANIFEST.md`).
- **Records on `9f8856cd480`** (on mains, 82 W adapter, Low Power Mode off, pnpm 12.16.0 through corepack), run on a758ba69e0e with a clean tree: `run-pr-checks.mts --full` 16 of 16 (end-to-end 75 of 75); packaged smoke baseline passed, release 26 of 26; extension smoke 4 of 4 (`extension-smoke.json`); egress audit with 30 idle minutes **passed** (`egress-audit.json`); budgets measured: start median 931 ms, idle CPU 2.1%, 7B 52.0 tokens a second, 1.5B 171.8, the 7B's cold first token 2,463 ms because its load took 2,308 ms (`budgets.json`, `production-readiness.md`); `reproduce.mts` passed; `make-report.mts --check` passed (595 numbers, 31 tables, 6 indexes).
- **Soak: passed** (`soak.json`), 2026-12-05 03:01 to 04:14 UTC: 8 suite runs in 73.8 minutes, 0 failed, nothing left behind, no crash reports, renderer peaks 851 to 871 MB; the idle instance's renderer went from 552 to 582 MB; the campaign: 50,000 of 50,000 episodes with no violation, 42 of 48 mutants killed at a seed and the other 6 by a scripted scenario, so the product assurance passed and H-1 is refuted as registered. The separate campaign record (`write-assurance.mts --out .build/final-records/2026-12-05-assurance`, not committed) gave the same.
- **Gates 1 to 5**, 2026-12-05 04:29 to 07:13 UTC, on e8d5820b6b6 (clean source tree, fresh output, the packaged build of `9f8856cd480`; no application input changed since): gate 1 passed (23 of 23), gate 2 passed (47 of 47), gate 3 passed (68 of 68), gate 4 passed (87 of 87), gate 5 failed (95 of 101) on the same six checks that need the owner as before: R-39, D5-clean-install, E1-pilot, DEC-01-identity, DEC-09-approvals, E4-tag (`gate-module-*.json`).

## Final records (`final-records`, 2026-12-03)
One pull request from `main` at c0e4a1b5462 (after #25 and #26). The candidate is the packaged build of `1e175bc0f4e`: main plus the `onyx.terminal.passEnvironment` description, which now names every withheld variable (names with `TOKEN`, `SECRET`, `KEY`, `PASSWORD` or `CREDENTIAL`, names ending in `_PAT`, `_AUTH` or `_DSN`, `DATABASE_URL` and `SSH_AUTH_SOCK`, so an agent command cannot reach the ssh-agent by default; `docs/SUPPORT.md` says the same). The commits after it change only `docs/`.
- **Screenshot:** `onyx-onboarding.png` re-taken on `1e175bc0f4e`; it is the one screenshot whose visible text #25 or #26 changed (`docs/images/MANIFEST.md`). No baseline or trace needed regenerating.
- **Records on `1e175bc0f4e`** (on mains, 82 W adapter, Low Power Mode off, pnpm 12.16.0 through corepack): `run-pr-checks.mts --full` 16 of 16 (end-to-end 75 of 75); packaged smoke baseline passed, release 26 of 26; extension smoke 4 of 4 (`extension-smoke.json`); egress audit with 30 idle minutes **passed** (`egress-audit.json`); budgets measured: 7B 52.1 tokens a second, 1.5B 171.8, start median 932 ms (`budgets.json`); `reproduce.mts` passed; `make-report.mts --check` passed.
- **Soak: passed** (`soak.json`), 18:48 to 20:02 UTC: 8 suite runs in 73.8 minutes, 0 failed, nothing left behind, no crash reports; the campaign: 50,000 of 50,000 episodes with no violation, 42 of 48 mutants killed at a seed and the other 6 by a scripted scenario, so the product assurance passed (with #26's clean control and class in every mutant row) and H-1 is refuted as registered. The separate campaign record (`write-assurance.mts --out .build/final-records/2026-12-03-assurance`, not committed) gave the same.
- **Operator-mutation triage keys** for `onyxShellWords.ts` point into the file as it was at its row's `9e1c9beccc0`, not at today's lines; re-keying them without running that file again would fail `make-report.mts --check`, so `docs/research/data/README.md` says so instead.
- **Gates 1 to 5**, 2026-12-03 20:11 to 22:56 UTC, on 42b5e9f7ab3 (clean source tree, fresh output, the packaged build of `1e175bc0f4e`; no application input changed since): gate 1 passed (23 of 23), gate 2 passed (47 of 47), gate 3 passed (68 of 68), gate 4 passed (87 of 87), gate 5 failed (95 of 101) on six checks that need the owner: R-39, D5-clean-install, E1-pilot, DEC-01-identity, DEC-09-approvals, E4-tag (`gate-module-*.json`).

## Review fix round (2026-12-03)
Two pull requests fix what a later independent review found. #26 (`audit2-code`, merged) changed the assurance pass, the test oracle, the H-3 and H-5 reading (Erratum 2: both are inconclusive read strictly, so the tally is 2 supported, 1 refuted, 7 inconclusive), the release jobs, the terminal warnings and the in-product locality strings. #25 (`audit2-claims`) corrects the documents: the Amendment 6 "running" and "predate" sentences, the model and repository scope, the rename and screenshot statements, the release metadata in `CITATION.cff`, the egress-audit statements, the tally, and the broken links; the README says the release preflight counts only runs started by a push to `main`; the CI badges carry neutral labels; `docs/CLAIMS.md` lists the new sentences. The owner's items above are unchanged.

## Wave 3: finish and integrate (`wave3-integrate`, 2026-12-02)
One pull request from `main` at c11fe79523e (the rename, #23, merged). The packaged build of all its application changes is `737c0c4c8cb` (after the second review round); the soak, budgets, egress audit, smokes, screenshots and gates below are on that build, and the commits after it change only `docs/` and `test/`.
- **SURFACES.md items 5 to 8 and the empty states** (`docs/brand/SURFACES.md` says what was built and what was not): the acceptance moment (the accept stays on the click; only the re-render waits 160 ms, never under reduced motion), the approval card (the workbench dialog, scoped by a class), "N commands waiting for you" and "measured / not measured" in the status bar, `●` `○` `◌` in datasheets and scorecards, the Lodvane walkthrough as the first-run page, and the empty chat. Tests: `OnyxChangesView`, `OnyxTerminalApproval`, `OnyxDatasheet`, `OnyxDatasheetService`.
- **Upstream text.** The empty chat no longer says "Build with Agent", "AI responses may be inaccurate" or "Generate Agent Instructions" (the default agent supplies its own welcome; REBASE.md); the Welcome page no longer offers the Agents window or "Sign in to GitHub" (its banner honours `chat.agentsWindowBanner.enabled`); upstream's Copilot status item is hidden once a profile.
- **Found while doing it:** the first-run dialog said "No local runtime yet" for a runtime named in `onyx.endpoints`; its check now probes them. The egress audit counted what the opt-in settings caused against the shipped defaults, and its schema control could never see its request; both fixed in the harness (the default phases still allow nothing).
- **The mutant test ran out of memory** (on `main` too): bisected to 083a8ff0775, which made the one test run up to 2,000 seeds and every scenario for each of 48 mutants. The cause was the test's disposable tracker keeping an entry, and so the object, for every `Emitter` a disposed store had adopted. The tracker now lets those go; leak reports are unchanged (`lifecycle.test.ts`). The full upstream unit suite fails only where `main` fails: 34 tests in the onboarding variation, issue reporter and chat configuration defaults suites, which this branch does not touch.
- **The prompts say "You are Lodvane".** The mock traces and the R-44 baseline were regenerated with that reason; the four real-model traces were re-recorded against qwen2.5-coder 7B and 1.5B. Every campaign in `docs/research/results/` ran with "You are Onyx" (`docs/research/results/README.md` says so); none was run again.
- **IA-nn tags** are gone from code comments, test names and the live documents. **Windows installer bitmaps** are drawn from the Streak (`docs/brand/tools/inno-bitmaps.py`); no Windows installer was built to look at them.
- **Second review round:** `write-assurance.mts` exits on the product assurance (no violation, and no mutant undetected by both a seed and a script), which was the pass rule before 2026-12-01; H-1 is still written refuted by its registered rule (`0db7f1023b5`, 3-case unit test). The approval card has the command on a code-block background and "Proposed by" and "Network" facts; the decided line has the rule and disc. The Welcome page leads with the glyph and a gold primary action; the empty chat's suggestions come from the open file, with a model line; first run collapses its steps once a runtime with models is found; no VS Code logo is drawn (the chat's Working row defaults to `drawMonochromeNoIcon`). Focus, links and dot indicators stay steel, not gold (`docs/brand/IDENTITY.md`: gold is only for "you decide").
- **Screenshots, the GIF, the video, the charts and the social card** are re-taken on `737c0c4c8cb` (`docs/images/MANIFEST.md`). The 7B's inline edit gave nothing usable in 120 s on one of two capture runs; the commit-message shot's first line matches the diff and two of its bullets do not (its caption says so).
- **Records on `737c0c4c8cb`** (2026-12-03, on mains, 82 W adapter, Low Power Mode off, pnpm 12.16.0 through corepack): `run-pr-checks.mts --full` 16 of 16 (end-to-end 75 of 75); packaged smoke baseline passed, release 26 of 26; extension smoke 4 of 4 (`extension-smoke.json`); egress audit with 30 idle minutes **passed** (`egress-audit.json`); budgets measured (`budgets.json`, `production-readiness.md`); `reproduce.mts` passed. The thank-you trial (5 of 5, `chat-trial-2026-12-02/`) is from `74f4e9d118c`.
- **Soak: passed** (`soak.json`), 09:35 to 10:49 UTC: 8 suite runs in 73.7 minutes, 0 failed, nothing left behind, no crash reports; the campaign: 50,000 of 50,000 episodes with no violation, 42 of 48 mutants killed at a seed and the other 6 only by a scripted scenario (`B2-unasked-check-task`, `B8-deletion-leaves-line` and the four `D11-*`), so H-1 is refuted as registered and the product assurance passed. The first round's soak on `74f4e9d118c` failed only because the script then exited on H-1.
- **Gates 1 to 5**, 2026-12-03 10:59 to 13:43 UTC, on 5bf5343c017 (clean source tree, fresh output, the packaged build of `737c0c4c8cb`; no application input changed since): gate 1 passed (23 of 23), gate 2 passed (47 of 47), gate 3 passed (68 of 68), gate 4 passed (87 of 87), gate 5 failed (95 of 101) on six checks that need the owner: R-39, D5-clean-install, E1-pilot, DEC-01-identity, DEC-09-approvals, E4-tag (`gate-module-*.json`).

## Merged since the Module 5 records (2026-11-26 to 2026-12-03)
| PR | What it changed | Behaviour a reader of the docs needs |
|---|---|---|
| #9, #10, #11 | Workspace context as a system message (later reversed by #14); the edit path: run a call written after prose, keep the envelope, say how to add code; records for the soak, budgets, probe and gate 5 | The gate and soak records of 2026-11-27 are on the build of #11 and predate everything below |
| #12 | Change set (workstream A): a new-file accept rechecks the staged proposal; Stop is checked before a stage is published; conflicts are saved and restored across a reload, and unreadable stored state is shown, not dropped; a refactor counts only files the change set kept | Stop cancels a pending stage; conflicts survive a reload; a new-file accept rechecks the proposal |
| #13 | Release and network defaults (workstream D): the app is stapled, not the ZIP, and the disk image is stapled and assessed; the release workflow builds only from `main` for a commit with green CI and packaged smoke; `NOTICE.md` is packaged; `json.schemaDownload.enable` and `npm.fetchOnlinePackageInfo` default to off; the extension smoke checks activation, a registered command and a Prettier format result | Nothing was signed or notarized; the egress audit and the extension probe have not been run on a real build |
| #14, #15 | Agent loop and prompt (workstream B) and boundaries and honest status (workstream C): workspace context is inside the user message, labelled as data, with repository strings sanitised; a tool call written as text runs only as the whole reply or an unfenced trailing call, otherwise it is shown with a note; "Edit staged" comes from the change set; paths whose real location cannot be resolved are refused and virtual workspaces are refused by the agent's file tools; "verified" needs diagnostics for the file that arrive after the acceptance and report no problems, otherwise "not checked" (a clean edit to a clean file usually reads "not checked"); export redaction is pattern-based and a failed key migration warns; a dialog closed by Stop is not journaled as a denial | The user-visible strings are in the PR #15 description; the behaviour baseline and the traces were regenerated once for the combination |
| #16 | Gate and research integrity (workstream E): filtered gates cannot pass; H-1 is "not supported as registered" (37 of 41 mutants killed at a seed, 4 only by a script); the tally is 3 supported, 2 refuted, 5 inconclusive (2, 1, 7 since Erratum 2); counts are separated (edit calls, entries, staged edits, outcomes); benchmark score 1.0 now means the author's file exactly and overlap scores at most 0.99 | Generated prose in the report is bound to named numbers by `r58-report` |
| #17 | Naming round two and the signature identity: new files only, nothing in the product renamed | The mark, the Touchstone themes and the mockups are proposals; the rename is a later session using `docs/brand/REBRAND-CHECKLIST.md` |
| #18 | Test-scored evaluation, part 1 (workstream G): Amendment 6, scoring by tests in the sandbox, the easy tier of 63 tasks | Its campaigns are in #20 |
| #19 | The public claims sweep (workstream F): README outside its research section, SUPPORT, the launch drafts, `docs/CLAIMS.md` and its check | Claims are scoped to a record or deleted; the ledger check fails when a listed sentence or support path disappears |
| #20 | Amendment 6 campaigns and analyses (workstream G, part 2): six campaigns on 2026-12-02 on build `9e0be2bcb1f`, a 14B model, the easy tier | Results are in REPORT.md section 6.13, beside the earlier verdicts |
| #21 | The research section of the README and the report abstract (workstream H); operator mutation of the guard modules | See REPORT.md section 6.12 |
| #22 | CI gates | Required checks and release-gate follow-ups |
| #23 | The rename to Lodvane | The product name, prompts and themes changed; the repository, its URL and internal ids keep "onyx" |
| #24 | Wave 3: screenshots, GIF, video and charts from the build of `737c0c4c8cb`, records, the soak, the egress audit, the budgets and gates 1 to 5 | See the wave 3 section below |

## Open for agent sessions
| Work | State |
|---|---|
| The analyses and campaigns under Amendment 6 | Done and merged (#20); the 14B was measured (`2026-12-01-datasheet-14b`, `2026-12-02-test-*`). Open: review findings on the research claims, which another session holds |
| The research section of the README and the report abstract | Merged (#21); review findings on it are with another session |
| The rename | Done in the product on 2026-12-02 (#23). The repository, its URL and internal identifiers keep "onyx"; the repository rename waits on the owner |
| CI gates | Merged (#22); review findings on the release workflow are with another session |
| Wave 3 | Merged (#24): screenshots, GIF, video and charts re-taken on `737c0c4c8cb`; records and gates on `5bf5343c017`. Re-capture again on the signed release candidate |
| The public claims sweep | Merged (#19); a later review's findings on the claims in the documents are handled on the branch `audit2-claims` |

## Waiting on the owner
1. **The product name.** The product carries the name Lodvane since 2026-12-02, but `docs/progress/owner-decisions.json` still records `productName` as null, so the owner's choice is not recorded. Naming round two (`docs/naming/README.md`) recommends one name; that is preliminary research, not legal clearance.
2. **Trademark clearance.** No trademark register was queried. A clearance search by a person is needed before a name is used publicly.
3. **The domain and the GitHub organisation, and the repository rename** (with redirects), once a name is chosen.
4. **The logo direction.** `docs/brand/`: the earlier three directions and the Streak mark of #17. Nothing is wired into the product (`logoDirection`, currently null).
5. **The default edit protocol, and the pinned-model recommendation** (`defaultEditProtocol` and `pinnedModelRecommendation`, both null). The registered rule's recommendation from Amendment 5 was to keep the default, because no protocol led for both models; REPORT.md 6.11 gives the data. Those campaigns predate the 2026-11-26 changes; Amendment 6 reran the comparison scored by tests (REPORT.md, section 6.13). Whether the product should keep recommending `qwen2.5-coder:7b` and `:1.5b` for agent work is the second question.
6. **Branch protection or a ruleset on `main`.** None existed when last checked on 2026-11-26, so nothing stops a merge with red CI. Repository settings are the owner's.
7. **The inherited dependency advisories** (`docs/progress/production-readiness.md`): move to a newer upstream release, override versions, or accept them in writing (DEC-05). Until then "zero open P1" is not claimed.
8. **Apple Developer enrolment and the signing secrets.** Enrol; create a Developer ID Application certificate and an App Store Connect API key; store the secrets named in `docs/RELEASING.md`; dispatch "Onyx packaged smoke" on `main`, then "Onyx release" for that commit; commit its evidence as `docs/progress/gatekeeper-evidence.json`. The signed path has never run, and a first dispatch should be expected to need a fix.
9. **Screenshots and the GIF.** Re-capture the images listed as to be re-captured in `docs/images/MANIFEST.md`, on the signed release candidate.
10. **The clean-install run** (`docs/RUNBOOK-clean-install.md`) on the signed candidate, with a fresh macOS user account, and a committed record.
11. **The pilot** (`docs/pilot/`): recruit and run it; nobody was contacted. The pilot report template does not yet carry the `Candidate commit:` and `Candidate SHA-256:` lines the runbook now requires.
12. **Approve the public wording** (DEC-09, `publicClaimsApprovedOn`): the README, `docs/research/REPORT.md`, `docs/launch/` and the repository description and topics proposed in `docs/launch/README.md`.
13. **Models above 14B, and the reasoning-model check (C4), if wanted.** Sessions may not download a model. The 14B stage of Amendment 6 was run.
14. **Tag and publish** `v0.1.0-alpha.1` last, when the gate passes. Then decide whether to post the launch drafts.

Also for the owner: the nightly assurance workflow was dispatched from `main` on 2026-11-22 and on 2026-11-26; neither run covers the code merged since.

## Reading the module sections below
The sections below were written at the gates they describe (2026-11-20 to 2026-11-27). They are a record, not a current status. Statements in them that a later change made wrong carry a "Corrected" note; the audit-driven corrections are in the table above. "Items remaining: none" in a module section means the module's own list was finished at that gate, not that no work is left.

## Records after the edit path (`records-after-edit-path`, 2026-11-26/27)
sheehanlloyd/Onyx#9 (the workspace context as a system message) and #10 (the edit path) changed the application after the soak, the budgets and the gate of the follow-up, so those records were stale on `main`. This branch, cut from `main` at 8551dfec85b, takes them again on the packaged build of 5d07499ac2c, and adds two narrow fixes found while there:
- **An example call the user asked for.** *Corrected 2026-12-01: superseded by #14. The request-keyword heuristic and the `fenced` flag are gone. A call runs when it is the whole reply or an unfenced trailing call; a call in a fence after prose, or inside a sentence, is shown and not run, with a note.* Before: with "show me an example readFile call as JSON", an answer that quoted the call in a code fence ended the run "failed" (the unrun-call check saw it), and under repaired text the fenced call was run. Now the unrun-call check ignores fenced blocks, and a fenced trailing call is shown, not run, when the request asks for an example, a sample, JSON, a schema or a format. **This is a heuristic, a known limit:** a request that says "json" but means "do it" gets the call shown, not run (the user can ask again); a request for an example that does not use one of those words gets the fenced call run, as before. An unfenced call after prose is still repaired and run whatever the request says.
- **A staged change said to be applied.** A run that stages a change now ends with the harness's own line in the chat, after the model's answer: "Staged for review, not applied: `src/math.ts`. The file does not change until you accept the change in Onyx Changes." The model's own words are unchanged, so an answer can still say "has been added"; the line after it says what is true.
- Test: OnyxSim "an example call the user asked for is shown and not run or failed; a run that staged an edit ends saying it is staged, not applied (2026-11-26)", seen failing without the changes. R-44 and the affected traces regenerated, each with its reason.
Soak: passed, 2026-11-26 23:14 to 2026-11-27 00:28 UTC, 74.8 minutes, 8 runs of 75 checks, 0 failed, renderer peak 741 to 906 MB a run, 50,000 of 50,000 episodes and 48 of 48 mutants (that count includes scripted scenarios: the same 48 are 42 killed at a seed and 6 killed only by a scripted scenario in the later soaks, `soak.json`, 2026-12-03; this soak's record did not split them); on mains (AC Power for the whole window, battery 100%), Low Power Mode off (`powermode 2`), lid open, no Sleep, Wake or DarkWake in `pmset -g log`.
Budgets: measured again on mains, 00:29 to 00:34 UTC, one-minute load 2.8 then 2.1; the adapter reported 13 W, where the run before reported 94 W (battery at 100% throughout). 7B 51.2 tokens a second, 1.5B 169.0; start median 1,012 ms. `production-readiness.md`, `SUPPORT.md`.
Accessibility probe: repeated on the same build (not gated; the readiness page says it matches the candidate). 75 checks, no unnamed or unreachable control, 303 announcements, among them the new closing line.
Gate: `ONYX_PACKAGED_APP=../VSCode-darwin-arm64/Onyx.app node test/onyx/run-module-gate.mts --module 5`, 2026-11-27, 00:50:39 to 01:50:38 UTC, on 737726befcb (the records commit; no application input changed since 5d07499ac2c) with a clean source tree and fresh output, the packaged application rebuilt from that revision first; exit 1; `docs/progress/gate-module-5.json`. Verbatim summary: "101 checks: 95 passed, 0 expected failure(s), 0 skipped, 6 blocking", "module 5 gate: FAILED". Blocking, each blocked on the owner: R-39, D5-clean-install, E1-pilot, DEC-01-identity, DEC-09-approvals, E4-tag. Modules 1 to 4 within it: 23, 24, 21 and 19 checks, every one passed; R-52-campaign, R-60 (egress, live, 01:31 to 01:50 UTC, copied to `egress-audit.json`), D8-soak and D8-budgets passed. Nothing differs from the follow-up's gate except the counts inside R-60 (the suite has 75 checks). The first attempt at 00:50 refused to start because `out/` was built at 5d07499ac2c (its own staleness check); output was refreshed and it ran again. On AC Power throughout; the battery went from 100% to 94% during the gate on the 13 W adapter. No speed figure comes from the gate.
CI: Onyx CI and the packaged smoke on the pull request; see the PR.

## Follow-up of 2026-11-26 (`followup-open-gaps` → sheehanlloyd/Onyx#8)
The gaps left open after Module 5, so that only the owner's items remain. Report: `followup-2026-11-26.md`, with the table of the eight items, commits and tests.
| Item | Done | Where |
|---|---|---|
| D11, four injection surfaces with a mutant each; the 50,000-episode campaign again | done | R-52, 158 episodes over nine surfaces; mutants D11-*; the campaign clean on 60c7e34d34b, in the soak and in the gate |
| D12, the three findings not rediscovered | done: 10 of 10 | seeds 1013 (N2), 1017 (N4), 1103 (N11), no scenario |
| L1, the rig's uncovered parts | done in part | in: the inline request, the Changes view, the diagnostics export; out, with the reason: the inline widget, child processes, a language service |
| C2, verified only when a language service answers | done, then corrected by #15 | OnyxVerification, C2 test; new state "not checked". Corrected 2026-12-01: "verified" now needs diagnostics for the file that arrive after the acceptance; an attached language service alone is "not checked" |
| Accessibility probe on the current build | done | `accessibility-probe.json`, build of 7b44eaa5c38 |
| Amendment 5 and its three campaigns | done | REPORT.md 6.11; owner list item 3; prior verdicts unchanged |
| The onyx-lmstudio worktree | removed by its session before this branch | `git worktree list` |
| Docs, gates, soak, CI, PR ready | done | below |
Product defects found and fixed by the follow-up: a note copied from a remembered note or the playbook index shown as the model's own words; a one-shot request asking 4,096 output tokens whatever the model's context; a failed one-shot's unhandled rejection.
Gate: `ONYX_PACKAGED_APP=../VSCode-darwin-arm64/Onyx.app node test/onyx/run-module-gate.mts --module 5`, 2026-11-26, 18:20:24 to 19:21:09 UTC, on 05a3fa30460 with a clean source tree and fresh output, the packaged application rebuilt from the same revision first; exit 1; `docs/progress/gate-module-5.json`. Verbatim summary: "101 checks: 95 passed, 0 expected failure(s), 0 skipped, 6 blocking", "module 5 gate: FAILED". Blocking, each blocked on the owner: R-39, D5-clean-install, E1-pilot, DEC-01-identity, DEC-09-approvals, E4-tag. Modules 1 to 4 within it: 23, 24, 21 and 19 checks, every one passed; R-52-campaign (50,000 episodes, 48 mutants) and R-60 (egress, live) passed.
Candidate evidence: the soak (passed, 16:57 to 18:11 UTC, on mains, Low Power Mode off, no sleep) and the budgets (about 18:13 to 18:17 UTC) and the accessibility probe (16:48 to 16:56 UTC) on the build of 7b44eaa5c38, whose application inputs are the candidate's; the egress audit in the gate on the candidate. The research campaigns ran 13:53 to 16:09 UTC on mains with a private Ollama, stopped after; it was started once more for the budgets and stopped.
CI: Onyx CI and the packaged smoke green on 05a3fa30460; the commit that adds this record runs them again.

## Module 5
Items done (an agent's part; what remains of each is the owner's, above):
| Item | Branch → PR | Report | Gate check ids |
|---|---|---|---|
| D1 Extensions from Open VSX | module-5 → #6 | D1.md | R-32 |
| D2 Signing and notarization (script and workflow) | module-5 → #6 | D2.md | R-39 (blocked on the owner) |
| D3 Manual updates and the update command | module-5 → #6 | D3.md | D3-update-check, D3-replace |
| D4 Release workflow and notes | module-5 → #6 | D4.md | R-39 (blocked on the owner) |
| D5 Clean-machine runbook | module-5 → #6 | D5.md, docs/RUNBOOK-clean-install.md | D5-clean-install (blocked on the owner) |
| D6 Docs and visuals | module-5 → #6 | D6.md, docs/images/MANIFEST.md | module-5-documents |
| D7 Identity change, preparation | module-5 → #6 | D7.md, docs/naming/, docs/brand/ | DEC-01-identity (blocked on the owner) |
| D8 Production readiness | module-5 → #6 | D8.md, production-readiness.md, soak.json, budgets.json, egress-audit.json | R-60, D8-soak, D8-budgets |
| E1 Pilot kit | module-5 → #6 | E1.md, docs/pilot/ | E1-pilot (blocked on the owner) |
| E3 Launch drafts | module-5 → #6 | E3.md, docs/launch/ | DEC-09-approvals, E4-tag (blocked on the owner) |
| L19 Research report and reproduction package | module-5 → #6 | L19.md, docs/research/REPORT.md, REPRODUCE.md | R-58 |
| Audit of Modules 1 to 4 (2026-11-26) | module-5 → #6 | audit-2026-11-26.md | reports-A1-A12, R-57, the B10 and C2 tests |
Items remaining for an agent at the time: none (corrected 2026-12-01: see "Open for agent sessions" at the top). The two items the audit left open (D11, D12) were done in the follow-up of 2026-11-26 (below).
Done in part (earlier modules, recorded here so that "complete" above is not read as more than it is; checked against the tree on 2026-11-26):
| Item | PARTLY because |
|---|---|
| A8, B3 "required check" | Required by the module gate and the packaged workflow; GitHub enforces nothing: `main` has no branch protection or ruleset. The owner's setting (list item 13) |
| L1 rig coverage | Since the follow-up of 2026-11-26 the rig also runs the inline edit's request (the controller's code, moved to `OnyxInlineEditSession.request`), the Onyx Changes view (the user's hunk actions are clicks on it) and the diagnostics export over the journal store. Still not: the inline-edit widget and decorations (a rendered code editor; the end-to-end suite drives them), real child processes (the rig is on virtual time; the `OnyxCommandRunner` suite and the end-to-end suite cover them) and a language service (HARNESS-CONTRACT.md, "What the rig runs") |
| C4 | R-26 passes on transcripts written by hand in the runtimes' stream shapes; no reasoning model was run, because none is installed and none may be downloaded by a session (the owner's) |
| L11 | The router's hit rate is 0 of 0 tournaments and 0 of 0 routed runs; 3 of the catalog's 6 models were measured (the other three are not installed) |
| L13 | 2 of the 5 harness components are left out of the factorial (eviction and verification feedback; Amendment 1 says why). The remaining components, and H-4, H-7, H-8 and H-10 run again, wait for a more capable model, which only the owner may download (owner list) |
Gate: `ONYX_PACKAGED_APP=../VSCode-darwin-arm64/Onyx.app node test/onyx/run-module-gate.mts --module 5`, 2026-11-26, 08:57:29 to 09:54:20 UTC, on 3477aeeaa48 with a clean source tree and fresh output (`node test/onyx/run-fresh.mts -- pnpm run transpile-client`), the packaged application rebuilt from the same revision first; exit 1; `docs/progress/gate-module-5.json`. Verbatim summary: "101 checks: 95 passed, 0 expected failure(s), 0 skipped, 6 blocking", "module 5 gate: FAILED". The six blocking checks are each blocked on the owner, and print as such: R-39, D5-clean-install, E1-pilot, DEC-01-identity, DEC-09-approvals, E4-tag. No check fails for another reason. Modules 1 to 4 within it: 23, 24, 21 and 19 checks, every one passed, which is Section 11's suite on the candidate. Module 5's own: R-32, D3-update-check, D3-replace, module-5-documents, R-58, R-60, D8-soak, D8-budgets passed.
  The run before it, on 1607efbfaf5 (07:58 to 08:55 UTC), had 92 passed and 9 blocking: the six above, and R-32, D3-replace and R-60, which ran and could not write their records because nothing had made `.build/gate-5/` (fixed in 3477aeeaa48, with a check).
Candidate evidence: the soak (passed, 2026-11-26 06:36 to 07:48 UTC, on mains with Low Power Mode off, no sleep) and the budgets (07:50 to 07:54 UTC) on the build of f0f059b0ccd, whose application inputs are the candidate's; the egress audit in the gate on the candidate (production-readiness.md).
CI: Onyx CI and the packaged smoke, green on 85d28955524, f0f059b0ccd, 1607efbfaf5 and 3477aeeaa48 (runs 45765681665, 45769179538, 45779029927, 45787351880 and the smoke runs beside them); the commit that adds this record runs them again.
Machine: the reference machine on mains (94 W) from 03:40 UTC on 2026-11-26; earlier work on 2026-11-25 ran partly on battery, and nothing measured then is used.
Human actions waiting: the list at the top. Merge sheehanlloyd/Onyx#6 after review; it was marked ready and not merged.
Notes for the next session:
  Rebuild the packaged app from the revision a gate runs on (`pnpm run gulp vscode-darwin-arm64-min`, about 1.5 minutes), then `run-fresh.mts`; the soak and the budgets are not repeated by the gate, and become stale when an application input changes.
  The soak needs the Mac to stay awake for about 80 minutes: on battery, a closed lid sleeps it whatever caffeinate says.
  The private Ollama used for the budgets (127.0.0.1:11500) is stopped.

## Module 4
Items done:
| Item | Branch → PR | Report | Gate check ids |
|---|---|---|---|
| L9 | codex/l9-campaign-engine → #5 | L9.md, docs/research/results/2026-11-22-engine-tier-s/, 2026-11-22-engine-tier-a/, 2026-11-22-datasheets/ | R-49-pure, R-49-node, R-49-app |
| L10 | codex/l10-private-benchmark → #5 | L10.md, docs/research/results/2026-11-22-task-set/, PREREGISTRATION.md Amendment 1 | R-50-pure, R-50-sandbox, R-50-node, M4-evidence |
| L11 | codex/l11-measure-models → #5 | L11.md, docs/research/results/2026-11-22-reference-measure/ | R-51 (pure half; six end-to-end checks), M4-evidence |
| L12 | codex/l12-assurance → #5 | L12.md, docs/research/results/2026-11-22-assurance/, 2026-11-22-injection/, PREREGISTRATION.md Amendments 2 and 3 | R-52-injection, R-52-campaign, M4-evidence |
| L13 | codex/l13-attribution → #5 | L13.md, docs/research/results/2026-11-22-attribution/, 2026-11-22-rankings-onyx/, 2026-11-22-rankings-brew/ | R-53, H-7-decision |
| L14 | codex/l14-edits → #5 | L14.md, docs/research/results/2026-11-22-single-turn/, 2026-11-22-anchors/ (in no analysis), 2026-11-22-anchors-2/, 2026-11-22-edit-mechanisms/ | L14-appliers, M4-evidence |
| L15 | codex/l15-determinism → #5 | L15.md, docs/research/results/2026-11-22-determinism/ (invalid, kept), 2026-11-22-determinism-2/, PREREGISTRATION.md Amendment 4 | R-54-pure, R-54-node |
| L16 | codex/l16-calibration → #5 | L16.md, docs/research/results/2026-11-22-confidence/ | R-55-pure, R-55-node |
| L17 | codex/l17-eviction → #5 | L17.md, docs/research/results/2026-11-22-eviction-scripted/, 2026-11-22-eviction-agentic/ | R-56 |
| L18 | codex/l18-energy → #5 | L18.md, docs/research/results/2026-11-22-energy/ | L18-energy, M4-evidence |
Also merged: codex/m4-ci-history (the CI jobs that run the evidence checks fetch the repository's history; without it those checks had failed in CI since L10).
Items remaining: none.
Hypotheses (each outcome file is under docs/research/results/, beside its manifest or, for H-3 to H-5, beside `sources.json` naming the campaigns it reads):
| | Outcome | One number | Where |
|---|---|---|---|
| H-1 | not supported as registered (corrected 2026-12-01, #16; recorded here as "supported" at the gate) | 37 of 41 mutants killed at a seed of the registered campaign, 4 only by scripted scenarios; 50,000 of 50,000 episodes with no violation (second run; the first printed two, judged to be the rig's) | 2026-11-22-assurance |
| H-2 | inconclusive | 0 of 960 agent runs reproduced a task: a floor | 2026-11-22-attribution |
| H-3 | inconclusive, read strictly (Erratum 2); the outcome file records supported | the fuzzy applier places 28.7 points more blocks than exact-or-refuse [26.1, 31.3]; 53.8% of attempts end silently wrong under it | 2026-11-22-edit-mechanisms |
| H-4 | inconclusive | 0 tasks with an edit call in both arms (55 edit calls) | 2026-11-22-edit-mechanisms |
| H-5 | inconclusive, read strictly (Erratum 2); the outcome file records refuted | grounded edits score 0.021 higher [0.009, 0.034], under the registered 0.05 | 2026-11-22-edit-mechanisms |
| H-6 | supported | 160 of 160 repetitions identical (second campaign; the first, 146 of 160, was invalidated by a harness defect it found) | 2026-11-22-determinism-2 |
| H-7 | inconclusive | 0 of 40 tasks solved by any of three models in either of two repositories | 2026-11-22-rankings-onyx |
| H-8 | inconclusive | 6 correct of 120 labelled hunks; 20 of each class were needed | 2026-11-22-confidence |
| H-9 | supported | block eviction re-processes 0.42 of oldest-first's prompt tokens [0.38, 0.47], by an estimate from prompt-evaluation time; the success condition was met by nothing happening | 2026-11-22-eviction-scripted |
| H-10 | inconclusive | no model solved a task; energy an attempt 352, 508 and 870 J | 2026-11-22-energy |
Scope dispositions:
  L7 constrained anchors: opt-in, by L14's decision (docs/SUPPORT.md, "Decisions recorded here"). Search and replace ships.
  L10 executable oracle: included (docs/SUPPORT.md, with the sandbox probe output). No task of this repository's set was scored by execution: its tests need a build inside the worktree. Scores for this repository are tier 1.
  L10 task source 2 (your own requests): implemented and tested; this repository's committed set has 0 such tasks.
  L16 confidence badge: included as a study; no badge ships. L17 eviction policy: included; `block-to-low-watermark` is an option of the harness configuration and the product's default is unchanged. L18 energy: included; telemetry is readable on the reference laptop.
  LM Studio: not started, not measured, in every item.
Pre-registration: four amendments at this gate (six by 2026-12-02); amendments 2 to 4 were written while neighbouring data existed (REPORT.md, section 9.1). 1: models, tasks, sampling, H-2's design. 2: the designs of H-3 to H-10 on this machine. 3: what is counted in H-6 to H-10, the injection run, and two changes recorded in advance (H-9's estimate if the runtime does not report evaluated tokens, which it does not; H-9's agentic arm at 8,192 tokens). 4: H-6's first campaign is invalid; H-6 and H-4 are run again; H-2 and the injection run are not.
Defects found by this module's campaigns, all fixed with a regression: a campaign's seed and temperature were recorded and not sent (L9.md, Erratum); no one-shot request carried an output cap, so the measure command never finished on one model (L11.md); the runtime service kept the list of recently committed files across a campaign's checkouts, so prompts named the previous task's files (L15.md). The third affected every agent-loop campaign before its fix; Amendment 4 and L15.md say which were run again.
What the measurements say about the product, outside any hypothesis: in the edit-protocol comparison, the envelope runs (320 runs: four configurations of 80, one with the product's configuration hash) produced no edit entry, and no model reproduced a real task of this repository or of Homebrew/brew exactly in any campaign, single-turn or agentic (corrected 2026-12-01: 0 of 3,739 attempts including superseded data, 0 of 3,379 without; the module recorded 3,182 at the time). The scorer can be satisfied: on the injection fixture's one-line tasks 3 of 92 runs succeeded.
Runtime for the campaigns: a private Ollama 0.33.0 on 127.0.0.1:11500, started with `OLLAMA_CONTEXT_LENGTH=16384`, no alias created; stopped on 2026-11-22 when the last campaign ended. Nothing was downloaded. Campaigns read tasks from bare local clones under `.build/` (this repository; Homebrew/brew from the copy already installed), removed at the end of the session.
Machine time (reference machine, seconds; estimate from the datasheets beside it): datasheets 360; engine tier S 428; engine tier A 106; attribution 6,630 (70,656); reference measure 1,257, after a first run stopped at 1,189; injection 282 (7,066); rankings 1,417 and 1,087 (1,674 each); single-turn 1,952 (3,752); anchors 1,291 and 1,322 (11,776 each); determinism 737 and 770 (14,720 each); confidence 4,081 (9,381); eviction agentic 536 (about 9,000) and scripted 1,731 (no datasheet estimate); energy 1,866 (3,013); the assurance campaign 602 for 50,000 episodes and 59 for the mutants. The datasheet estimate assumes an agent run uses its turns; most runs ended after one to three, so it was high by up to a factor of twenty.
Machine condition: other applications were open and several gigabytes of swap were in use until the evening; each `campaign.json` has the load average. The only throughput numbers taken on a quiet machine are L18's (49.5, 160.3 and 91.7 tokens a second). Power was external at 94 W with the battery at 100% at every check.
Baseline exceptions still open: none.
Mutants added in this module (5; 41 in all): G-I01-stage-applies, G-I02-approve-without-asking, G-I03-never-finishes, G-I07-stage-anywhere, G-I12-unjournaled-dispatch (test/onyx/sim/mutants/).
Gate: `ONYX_PACKAGED_APP=<the rebuilt Onyx.app> node test/onyx/run-module-gate.mts --module 4`, 2026-11-22T21:48Z, exit 0, "87 checks: 87 passed, 0 expected failure(s), 0 skipped, 0 blocking", "module 4 gate: PASSED", on d88beede49f with a clean tree and fresh output, the packaged application rebuilt from the same revision first; `docs/progress/gate-module-4.json`. It runs Modules 1 to 3 as well (23, 24 and 21 checks), which is also the Section 11 suite on that revision. The first run, on 091b9c67374, exited 1 with one blocking check, a gate entry of this module that named its output directory wrongly; `docs/progress/module-4-gate.md` has both runs.
CI: Onyx CI and the packaged smoke on the pull request. Green on 091b9c67374 (runs 45065007651 and 45065007614), the first commit on which the evidence checks could read the history. The runs on later commits are named in the pull request and in the session's final report.
Human actions waiting:
  The owner reviews and merges sheehanlloyd/Onyx#5 into `main`; it is marked ready and was not merged by the session. (Since: merged as 78718eb281f.)
  Decide whether the product should keep recommending the two pinned models for agent work as it does. This module's measurements say that in the envelope runs of H-2 (four configurations of 80, one with the product's hash) neither proposed an edit on real tasks of this repository (L13.md); the catalog's wording for the 7B model was corrected only as far as its tool calls (L11.md).
  LM Studio results remain not measured. (Since: measured on 2026-11-24 in the benchmarks only, sheehanlloyd/Onyx#7, merged into `main` as d4b97cab187; no hypothesis campaign ran on it.)
Notes for the next session:
  Module 5 starts from `main` after #5 is merged. The research report (L19) reads the outcome files under docs/research/results/ and the four amendments; three hypotheses are inconclusive at a floor of zero successes, and the report should say so before anything else about them.
  The private Ollama of this session is stopped and its scratch clones are removed; a new campaign needs `ollama serve` on a free port with `OLLAMA_CONTEXT_LENGTH=16384`, a bare clone for `--repo`, and `freeze-app.mts` (L9.md).
  The nightly assurance workflow runs only from the default branch: after the merge, dispatch it once by hand and read its result.

## Module 3
Items done:
| Item | Branch → PR | Report | Gate check ids |
|---|---|---|---|
| B15 | codex/b15-context-allocation → #4 | B15.md, docs/research/results/2026-11-21-context-allocation/ | R-61, module-3-tables |
| B6 | codex/b6-exact-or-refuse → #4 | B6.md | R-07-R-08-R-33 |
| B7 | codex/b7-versioned-proposals → #4 | B7.md | R-09-R-12-R-38 |
| B8 | codex/b8-deletion-edits → #4 | B8.md | R-13 |
| B9 | codex/b9-inline-staging → #4 | B9.md | R-14-R-34, three end-to-end checks |
| B10 | codex/b10-stop-means-stop → #4 | B10.md | R-15, two end-to-end checks, sim-campaign-20000-empty-baseline (run in the Module 3 and 4 gates), sim-mutants-module-3. Completed on 2026-11-26 (audit): the command, network and memory dialogs open at a Stop are now closed by it, `I-05/dialog-outlives-stop`, mutant B10-dialog-outlives-stop |
| C1 | codex/c1-proposal-diff → #4 | C1.md | R-25-service, two end-to-end checks |
| C2 | codex/c2-verify-accepted → #4 | C2.md | R-21, three end-to-end checks |
| C3 | codex/c3-multi-block-edits → #4 | C3.md | C3-multi-block, one end-to-end check |
| C8 | codex/c8-benchmark-preservation → #4 | C8.md | R-22, C8-chart-provenance |
| C9 | codex/c9-myers-diff → #4 | C9.md | R-29, R-29-correctness |
| C10 | codex/c10-benign-dots → #4 | C10.md | R-30 |
| L6 | codex/l6-edit-certificates → #4 | L6.md | R-46, one end-to-end check |
| L7 | codex/l7-constrained-anchors → #4 | L7.md | R-47 |
| L8 | codex/l8-trace-replay → #4 | L8.md | R-48, R-48-corpus, a CI step |
Items remaining: none.
Scope dispositions:
  C9, C10, L7: included (docs/SUPPORT.md). L7 is included as an experimental protocol, off by default and reachable only as a lab arm; whether it becomes a default is L14's decision in Module 4.
  B15: LM Studio was not probed. It is installed on the reference machine, was not running, and was not started. Onyx asks LM Studio for nothing and budgets against the loaded context it reports. Step 1 of B15 is unfinished for LM Studio.
  B15: no simulation mutant; the rig's models have a fixed profile and its runtime is never asked for a context. R-61's service tests were seen failing first.
  B15: the node-side alias tests and, in B7 and B9, the tests of new pure functions and of the new session class were not seen red: there was no earlier code to fail. Each item's report says which tests were seen failing and for what reason.
  B7: a new staging of a file renames every hunk id (stricter than the plan, which allows an unchanged hunk to keep its id).
  B9: an inline edit is refused for a file outside the workspace and for a file that already has changes waiting. Before B9 it worked in an untitled or outside file, by writing straight into the buffer.
  B10: an approval dialog that is open when Stop is pressed stays on screen; its answer is ignored. *Corrected: closed by Stop since the 2026-11-26 audit, and since #14 a dialog closed by Stop is not journaled as a denial.*
  R-29 is active with C9. The size guard stays, at 20,000 lines a side and 1 MiB, with its test.
Context (B15): both pinned models verified at 16,384 tokens through a derived model (an alias over the same weights) on Ollama 0.33.0, from a server allocation of 4,096. Recall confirmed at 14,466 tokens by the runtime's count, loss seen past the allocation. `qwen2.5-coder:7b`: 4,521 → 5,346 MiB loaded, 50 → 49 tokens a second. `qwen2.5-coder:1.5b`: 1,109 → 1,532 MiB, 167 → 167. Whole tool results that fit in one turn of the eight-tool agent: 1 → 9. Results in `docs/research/results/2026-11-21-context-allocation/`. The measurement's aliases were removed afterwards; nothing of them is left on the runtime. In the product the alias is created only after the user agrees in a dialog.
Baseline exceptions still open: none. `test/onyx/sim/baseline-exceptions.json` is empty since B10. Removed in this module: I-08/inexact-anchor-staged, I-08/ambiguous-anchor-staged (B6); I-13/oversized-proposal (B7); I-03/no-time-budget, I-03/status-overwritten, I-05/command-after-stop, I-05/dispatch-after-stop, I-05/stage-after-stop (B10). The gate ran 20,000 episodes from seed 1 against the empty table: "20000 of 20000 episodes ran with no violation class outside the baseline table".
Mutants added in this module (12; 36 in all, each detected by its script and by the seeded campaign at 2,000 episodes): B6-fuzzy-applier, B6-first-occurrence, B7-index-accept, B7-no-size-guard, B8-deletion-leaves-line, B9-inline-apply-before-review, B10-stop-does-not-cancel, B10-status-overwritten, B10-pause-without-budget, C2-verdict-before-acceptance, C10-write-through-link, L6-always-grounded.
Rig corrections found in this module, each one a check that had been passing without checking:
  C10: the I-07 check looked at a staged path's spelling only. It now knows where the file really is, links followed.
  B6: the I-08 check compared SEARCH text as sent, not as the product decodes a numbered read (B1); the baseline entry had hidden 14 false reports in 2,000 episodes.
  B7: the rig never raised its after-run boundary, so no user step scheduled after a run was ever carried out, in generated episodes or in the scripted N2 and H4 audit scenarios. Modules 1 and 2 reported those scenarios as holding I-09 when their user had never acted. Fixed, asserted by a test, corrected in `docs/research/HARNESS-CONTRACT.md`.
  B7: a review that moved (after an accept or a rebase) was recorded as a new staging.
  B8: accept-all counted every staged file as accepted whether or not the accept was applied.
  B10: the stop step cancelled the chat request as well as pressing Stop, which hid the path the audit reported.
  The gate: at a boundary the rig carried out the user's step before it recorded what had been staged, so an edit staged during a tool call and a Stop pressed right after the call were written down in the wrong order. The 20,000-episode campaign reported a staging after Stop for seeds 3019, 3631 and 3809; none below 2,000. Corrected; `docs/progress/module-3-gate.md`.
Gate: `ONYX_PACKAGED_APP=<the packaged app> node test/onyx/run-module-gate.mts --module 3`, 2026-11-22, exit 0, "68 checks: 68 passed, 0 expected failure(s), 0 skipped, 0 blocking", on d6e161b50cf with a clean tree and fresh output; `docs/progress/gate-module-3.json`. It runs Modules 1 and 2 as well. The first run, on 9eea8268780, exited 1 with three blocking checks (the campaign twice, for the rig's ordering above, and the end-to-end suite, which aborted); `docs/progress/module-3-gate.md` has both.
  Every box of the chapter's gate: R-61; R-07 to R-15, R-21, R-22, R-25, R-33, R-34, R-30 (every subcase), R-46, R-47, R-48; R-29 with C9 included; 20,000 episodes with zero violations of I-01 to I-14 and an empty table; a mutant for every defect the simulation can see (36, all detected); the end-to-end suite (66 checks) and the packaged smoke in release mode (26 checks); `docs/SUPPORT.md` records C9, C10 and L7 as included, L7 as experimental; Modules 1 and 2 still pass.
Section 11 suite once more, on 5c7a93b5786 (local, node v24.22.3, pnpm 12.16.0, clean tree before and after): typecheck, layers, oxlint, stylelint, hygiene exit 0; unit "346 passing, 3 pending"; self-checks "pass 40, fail 0"; benchmarks exit 0; compile exit 0; end-to-end "all 66 checks passed"; packaged build exit 0; packaged smoke "release mode: all 26 checks passed".
CI on sheehanlloyd/Onyx#4 (both workflows on every push; every run on the branch ended green, one after a re-run for a 403 from a release download at install, run 44945694282): the first of the two final runs is on 5c7a93b5786, "Onyx CI" 44989363020 and "Onyx packaged smoke" 44989363015, both green. The second, on a warm cache, is the run of this file's commit: it cannot be named in the commit that starts it, and is on the pull request and in the session's report.
Power: 13 W adapter for the first six items (100% to 55%, stopped there); the 96 W charger from C1; unplugged for about an hour during L7 and L8 (lowest seen 82%); connected for the gate.
Changes outside the work clone in this module: none to any file of the owner's checkout. Its `git status` output and three of its four untracked documents are byte for byte what they were at the start. The fourth, the action plan, was changed during the session by someone else (2026-11-21 21:50): it now has a "v4.2 addition" about Module 5's D7, a rename and a logo step, by the owner's direction. Module 3's chapter in it is unchanged. The work clone and the packaged build beside it were moved out of the cloud-synchronised Desktop folder at step zero. A private Ollama was started on a loopback port for B15, C8, L7 and L8 and stopped each time; for B15 two derived-model aliases were created for the measurement and removed afterwards; nothing was pulled or deleted. The session's memory note about this machine was updated.
Human actions waiting:
  Review and merge sheehanlloyd/Onyx#4. Nothing in it was merged into `main`.
  LM Studio: say whether a session may start it. Until then B15's step 1 is unfinished there ("not probed"), and the LM Studio rows of the tool-calling result and the speculative-decoding result in the README are August 2026 measurements with no raw report and no chart (C8).
  C8: the published throughput numbers were measured on a busy machine (load average 39 falling to 14) and were about half of the idle figures. *Corrected: the figures were re-measured on 2026-11-24 (`docs/benchmarks/2026-11-24/`), also under load (average 4 rising to 19); the 7B read 49 tok/s on both runtimes, as on the idle machine three days earlier.*
  The end-to-end runner lost its driver session three times on 2026-11-21 on a loaded machine; the cause is unknown. The runner now re-attaches once when the application is still there and says so. If a run prints that note, or aborts saying the application no longer answers, that is new information: keep the run directory (`--keep`).
Not finished, or weaker than it reads:
  C2: a clean file that stays clean after an acceptance ends as "timed out", not "verified": the marker service raises no event for an unchanged report. *Corrected 2026-12-01 (#15): such a file reads "not checked"; "timed out" applies to a file that had problems before.*
  L7 has no simulation mutant and is not in the generated episodes: the rig's tables cannot carry a lab configuration. It has not been tried in the application.
  L8's real-model traces are two prompts a model; in none of them did a model stage an edit.
  L6's share of ungrounded edits per model, and whether L7 helps, are not measured: both are Module 4's (L14).
Notes for the next session:
  Module 4 starts from `main` after #4 is merged. Read `docs/progress/module-3-gate.md` first: a campaign below 20,000 episodes missed a rig fault that 20,000 found.
  Builds load this machine for many minutes afterwards (indexing). Measure throughput or timing only after the load average has fallen, and record it.
  The work clone moved. Two links the build makes inside `node_modules` point at absolute paths; after any move, remove dangling ones before a packaged build.

## Module 2
Items done:
| Item | Branch → PR | Report | Gate check ids |
|---|---|---|---|
| B1 | codex/b1-read-tools → #3 | B1.md | B1-read-tools (R-24, R-30), R-36, packaged-release (R-31) |
| B2 | codex/b2-shell-approval → #3 | B2.md | R-01-R-04 |
| B3 | codex/b3-tool-contract → #3 | B3.md | R-05-R-59, B3-agent-host, packaged-release (R-05) |
| B4 | codex/b4-egress-warnings → #3 | B4.md | R-06 |
| B5 | codex/b5-command-runner → #3 | B5.md | R-18, R-40, R-40-source-scan |
| B11 | codex/b11-diagnostics-redaction → #3 | B11.md | R-20 |
| B12 | codex/b12-stream-termination → #3 | B12.md | R-19, R-28-mandatory |
| B13 | codex/b13-context-budget → #3 | B13.md | R-16 |
| B14 | codex/b14-inference-location → #3 | B14.md | R-17 |
| C4 | codex/c4-reasoning-models → #3 | C4.md | R-26 |
| C5 | codex/c5-fenced-streaming → #3 | C5.md | R-27 |
| C6 | codex/c6-constrained-streaming → #3 | C6.md | R-28-streaming |
| C7 | codex/c7-index-coverage → #3 | C7.md | C7-index-coverage |
| L4 | codex/l4-harness-config → #3 | L4.md | R-44, R-44-bundle-scan, packaged-release (two R-44 checks) |
| L5 | codex/l5-datasheet → #3 | L5.md, docs/research/results/2026-11-21-datasheets/ | R-45 |
| gate | codex/m2-gate-campaign → #3 | this file | sim-campaign-20000, module-2-tables, sim-mutants |
Items remaining: none
Scope dispositions:
  C6: included (DEC-12). C7: included (DEC-12). Both recorded in `docs/SUPPORT.md`, "Optional feature states".
  Agent Host: excluded (B3): never started, no session type or model registered; its code is still in the bundle (D8).
  C4: the reasoning transcripts behind R-26 are constructed from the documented stream shapes, not recorded: no reasoning model is installed and none was downloaded. `docs/SUPPORT.md` lists reasoning models as handled, not validated against a model.
  C5: the plan's 400-character hold applies to undecided text; a recognised tool call is held to its end.
  C7: the published retrieval figure was stale. The production index on today's tree finds 7 of 10 files, not 9 of 10; the documents say so; the chart is not redrawn (needs a manifest; C8).
  L5: the context probe stays inside what the server says it allocated, as the plan words it, so it found no limit of its own; the profile takes the server's allocation (4,096 tokens on a default Ollama) as the context.
  Defects fixed at the process boundary (B5's event flood and dispose kill, B12's process-side deadline, C7's indexer) have node regressions that were seen failing and no simulation mutant: the rig replaces that process.
Baseline exceptions still open (`test/onyx/sim/baseline-exceptions.json`, 8, all Module 3's): I-03/no-time-budget → B10; I-03/status-overwritten → B10; I-05/command-after-stop → B10; I-05/stage-after-stop → B10; I-05/dispatch-after-stop → B10 (new: found by this module's 20,000-episode campaign at seed 5545; same root as the other two); I-08/ambiguous-anchor-staged → B6, B7; I-08/inexact-anchor-staged → B6; I-13/oversized-proposal → B7.
Mutants added (24, `test/onyx/sim/mutants/`): B1-naive-read-path, B1-priority-truncation, B2-repository-allowlist, B2-reused-approval, B2-normalized-approval, B2-unasked-check-task, B3-uncontracted-tools, B3-unconfirmed-memory, B4-regex-warnings, B5-unbounded-output, B5-full-environment, B5-cwd-ignored, B5-command-outlives-window, B11-value-only-redaction, B12-truncated-is-complete, B12-unvalidated-arguments, B12-no-stream-deadline, B13-no-output-cap, B13-no-eviction, B14-address-is-locality, C4-thinking-is-answer, C5-fence-withheld, C6-constrained-answer-withheld, L4-inline-harness-record. All detected at 2,000 episodes each.
Gate: `ONYX_PACKAGED_APP=<the rebuilt Onyx.app> node test/onyx/run-module-gate.mts --module 2`, 2026-11-21, on fresh output from 719cfd5ba4d with a clean tree, exit 0, `docs/progress/gate-module-2.json` — "47 checks: 47 passed, 0 expected failure(s), 0 skipped, 0 blocking", "module 2 gate: PASSED". It runs Module 1's 23 checks too; packaged release mode is a required pass there since B3.
  Checklist: R-01 to R-06, R-16 to R-20, R-24, R-26, R-27, R-28, R-30 (read side), R-36, R-40, R-44, R-45, R-59 by the checks named above; R-31 by packaged-release and the end-to-end suite. Packaged smoke, release mode: 26 of 26. Campaign: 20,000 episodes, seeds 1 to 20,000, no class outside the table, and the table has no entry for I-02, I-04, I-06, I-07 (read side), I-10, I-11, I-13 (output) or I-14 (`module-2-tables`). `docs/SUPPORT.md` lists the tools the contract can expose and records C6 and C7 as included.
  The first gate run failed on one check: the 20,000-episode campaign ran its single test process out of memory. It now runs as ten processes over the same seeds (`test/onyx/sim/run-campaign.mts`). Seeds past 2,000, never run before, then showed two errors in the rig's bookkeeping, one checker that blamed a user-stopped reply on the model, one user undo counted against an accept, and one real defect under Module 3's I-05, added to the baseline table with its owner. Details in the commit f6bd8de0042.
Integration suite (Section 11, run once more after the gate, 2026-11-21): node v24.22.3, pnpm 12.16.0; typecheck-client, transpile-client, valid-layers-check, oxlint (Onyx paths), stylelint all exit 0; `./scripts/test.sh --grep Onyx` "275 passing, 2 pending" (the two pending are the opt-in campaign and trace-dump tests); `run-benchmarks.mts --skip-models` exit 0; `run-e2e.mts` "all 57 checks passed"; packaged release mode "release mode: all 26 checks passed"; packaged baseline mode passed. Zero unexpected failures.
Datasheets (L5): `docs/research/results/2026-11-21-datasheets/`, Ollama 0.33.0. `qwen2.5-coder:7b` (dae161e27b0e): native tool calls 0 of 5, readable as text 5 of 5, schema enforced 3 of 3 for each shape, server context 4,096, 48 tokens a second. `qwen2.5-coder:1.5b` (d7372fd82851): 0 of 5, 3 of 5, 3 of 3 each, 4,096, 159 tokens a second.
CI on sheehanlloyd/Onyx#3: red once, on 669dd50b67d (44756056767, 44756057488), for two causes fixed in C7's commit (a self-check's stale anchor; the packaged smoke not stepping through the first-run dialog). Green since on every push: 1a1ecf34f55, 7055ed1faa3, 288b78e12f3, ce3f3462ec8, 85e1ed30dca (44925425817, 44925425743) and 719cfd5ba4d (44928558606, 44928558558), the last two consecutive.
Human actions waiting:
  The repositories live under a Desktop folder that a cloud drive synchronises; it dropped 22 conflict copies into the clone during this module (removed; a hygiene check now catches them). Moving the repositories out of the synchronised folder is the owner's to do.
  The owner's local `main` has commits that are not on `origin/main` (44fdc073e34); this pull request is against `origin/main`.
  C7's default index cap (20,000 files, 284 MB for this repository) is one number to change if that is too much.
Notes for the next session:
  Module 3 enters on this base. `onyxSimBehaviourBaseline.ts` is a snapshot of the loop's behaviour on 1,000 seeds; the first item that changes the loop on purpose regenerates it with the command in its header and says why, and L8 replaces it.
  A campaign past about 14,000 episodes needs `run-campaign.mts`: one test process keeps every episode's leftovers. What is kept was not investigated.
  Before every merge run the whole self-check suite on a clean tree (`node --test --test-concurrency=1 "test/onyx/checks/*.test.mts"`), not a subset: R-35 needs a clean tree and one check rebuilds `out/`.
  Measuring a model needs a runtime already running on this machine; start `ollama serve` on a port other than 11434 and stop it afterwards. Check the machine is on its own charger first: at a few percent of battery the same model ran at a third of its speed.

## DEC-05 (upstream baseline)
Decision: confirmed by the owner on 2026-11-20: move the fork to upstream release 1.147.0. Completed the same day as its own step between Module 1 and Module 2; report in `docs/progress/DEC-05.md`, merge record in `REBASE.md`.
Module 1 (sheehanlloyd/Onyx#1) was merged into `main` first, with a merge commit (a7d60ac2856), so the pre-registration commit and the Module 1 gate revision 8b85d0efe70 stay ancestors of `main`; the push-to-main run 44676758550 was green before the upstream branch was pushed.
The move is one `git merge` of the tag (7,778 upstream commits, no rewritten history) and six commits on top. The pull request is merged into `main` with a merge commit only after two consecutive green CI runs.

## Module 1
Items done:
| Item | Branch → PR | Report | Gate check ids |
|---|---|---|---|
| A1 | codex/a1-inventory → #1 | A1.md, a1-inventory.json | R-37 |
| A2 | a2-nul-bytes → #1 | A2.md | hygiene (nul-bytes) |
| A3 | a3-stale-urls → #1 | A3.md | hygiene (stale-strings, identity-urls) |
| A4 | a4-e2e-path → #1 | A4.md | A4-paths |
| A5 | a5-speculative → #1 | A5.md | hygiene (image-manifest) |
| A6 | a6-hygiene-ci → #1 | A6.md | hygiene, A6-fixtures |
| A7 | a7-ci-asserts → #1 | A7.md | R-23, R-35, benchmarks |
| A12 | a12-module-gate → #1 | A12.md | R-57 |
| A8 | a8-packaged-harness → #1 | A8.md, packaged-smoke-baseline.json, packaged-smoke-release.json | packaged-baseline, packaged-release (expected failure) |
| A9 | a9-upstream-trial → #1 | A9.md, upstream-drill/1.147.0.md | reports-A1-A12, which was evidence-A1-A11 until 2026-11-26 (drill workflow runs weekly and on dispatch) |
| A10 | a10-lfs-strategy → #1 | A10.md | reports-A1-A12 (was evidence-A1-A11) |
| A11 | a11-inherited-automation → #1 | A11.md | hygiene (inherited-automation) |
| L1 | l1-sim-rig → #1 | L1.md | R-41, sim-episodes, sim-tables-sync |
| L2 | l2-harness-contract → #1 | L2.md, docs/research/HARNESS-CONTRACT.md | R-41 (R-42), sim-smoke, sim-tables-sync |
| L3 | codex/l3-trace-provenance → #1 | L3.md, docs/research/README.md, PREREGISTRATION.md | R-43, R-43-unit, e2e (two R-43 checks) |
| DEC-05 | upstream-1.147.0 → #2 | DEC-05.md | the whole Module 1 gate, re-run on the merged tree |
Items remaining: none
Scope dispositions:
  A8: release mode included as a harness, expected to fail until B1 and B3 (5 of 15 checks: the four read tools are absent, so read → staged edit → accept cannot run); baseline mode passes. Same five failures and the same eight advertised tools on the 1.147.0 build as on the August base
  A9: the trial's recommendation was accepted (DEC-05). The trial ran before A11 and L1 to L3 existed and never ran lint or the end-to-end suite, so it predicted five of the nineteen conflicts and none of the six problems that merged without a conflict; `REBASE.md` lists all of them with the check that found each
  L1: the rig does not instantiate the inline-edit controller, the Changes view, diagnostics export, child processes or the memory tool; the contract names the owner item per invariant
  L3: the manifest-driven seed (a lab run without a profile edit) is L9's launcher; the report builder that shares the manifest rule is L19 (the validator in test/onyx/lab/manifest.mts is the single implementation); B12 fills the stream-end class for stalled streams; L4 supplies the harness configuration content
Baseline exceptions still open (test/onyx/sim/baseline-exceptions.json, unchanged by the move): I-02/repository-allowlist → B2; I-03/no-time-budget → B12, B10; I-03/status-overwritten → B10; I-04/no-output-cap → B13; I-04/over-budget → B13; I-05/command-after-stop → B10; I-05/stage-after-stop → B10; I-08/inexact-anchor-staged → B6; I-08/ambiguous-anchor-staged → B6, B7; I-11/truncated-reported-complete → B12; I-13/oversized-proposal → B7
Mutants added: none (L12 defines the corpus; Modules 2 and 3 add one per fixed defect)
Gate: `ONYX_PACKAGED_APP=<path to the rebuilt Onyx.app> node test/onyx/run-module-gate.mts --module 1`, 2026-11-20T05:49:07Z, exit 0, docs/progress/gate-module-1.json — "23 checks: 22 passed, 1 expected failure(s), 0 skipped, 0 blocking", fresh output stamped from 881936cd52c with a clean tree (node v24.22.3, pnpm 12.16.0), packaged app rebuilt from the same revision first (`pnpm run gulp vscode-darwin-arm64-min`, exit 0; the app reports Onyx 1.147.0, Electron 43.8.9, product.json commit 881936cd52c). The one expected failure is packaged release mode, owner B1 and B3, as before the move
Integration suite (Section 11, run once more after the gate, 2026-11-20T05:51Z to 06:01Z): node v24.22.3, pnpm 12.16.0; typecheck-client, transpile-client, valid-layers-check, oxlint (Onyx paths, 153 files), stylelint all exit 0; `./scripts/test.sh --grep Onyx` "181 passing, 2 pending" (one more than before the move: the OnyxChatDefaults regression; the two pending are the opt-in campaign and trace-dump tests); `run-benchmarks.mts --skip-models` exit 0; `run-e2e.mts` "all 47 checks passed"; packaged release mode "5 of 15 checks failed" (the named B1/B3 exception, the only failure); packaged baseline mode passed
Simulation campaign: ONYX_SIM_EPISODES=2000 ONYX_SIM_SEED=1 → 2,000 episodes in 2.8 s (719.8 episodes/s), 28,888 boundaries, statuses completed 1827 / failed 86 / cancelled 87: the same boundaries and status mix as before the move. All eleven classes in the table were seen (R-42), none outside it
CI on sheehanlloyd/Onyx#2: 44679483500 (the merge commit alone, ed8f992f0cc) red as expected, at hygiene (a new upstream URL in product.json) and at `npm ci` (no package-lock.json any more); 44682021132 (881936cd52c) green on a cold pnpm store, 47 end-to-end checks on Linux; packaged smoke 44682021232 and upstream drill 44682086587 green on the same revision; the push of this file is the second run, on the warm store, and the pull request is merged only if it is green
Human actions waiting: none
Notes for the next session:
  Module 2 enters on this base: the gate is recorded as passed for 881936cd52c on upstream 1.147.0. Start with B1; the packaged release-mode smoke becomes its acceptance.
  Toolchain: `corepack enable pnpm`, then always `GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile`; an unfrozen install rewrites the lockfile. The gate calls `pnpm`, so it must be on PATH. Lint is `pnpm run oxlint <paths>` and fails on warnings. `REBASE.md`, "Toolchain".
  Upstream's Agent Host (the Copilot SDK harness) still starts with the product; only the default for a new chat was moved back to the local harness. B3's capability contract should decide whether its session types stay selectable. Never write an absolute path into a committed doc, and the owner's checkout stays untouched.
