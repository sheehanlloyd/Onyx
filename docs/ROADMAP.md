# Roadmap

This page says what has evidence, what is waiting on someone, and what is not planned. The record behind it is [progress/STATE.md](./progress/STATE.md). The August 2026 status page that this one replaced is kept in [archive/status-2026-08.md](./archive/status-2026-08.md); it called code "shipped" when it had run once in a development build.

## Where the alpha stands

This is the one page that states the project's status. [progress/STATE.md](./progress/STATE.md) is the dated record behind it, and every figure below is taken from a record named in its row. Last checked against those records on 2026-12-23.

Not released. There is no download. `v0.1.0-alpha.1` is defined in [SUPPORT.md](./SUPPORT.md); these are the parts of it.

| Part | State | Evidence |
|---|---|---|
| Authority: shell commands ask before each run, repository content grants no approval, tools meet a reviewed contract | Done at the Module 2 gate | Module 2 gate (2026-11-21); `docs/progress/B2.md`, `B3.md`; tests R-01 to R-06 |
| Edit integrity: exact-or-refuse matching, versioned proposals, review per hunk, Stop, verification of what was accepted | Done at the Module 3 gate, corrected since by #12, #14 and #15 (Stop cancels a pending stage, conflicts survive a reload, "verified" needs fresh diagnostics) | Module 3 gate (2026-11-22); `docs/progress/B6.md` to `B10.md`, `C1.md`, `C2.md` |
| Simulation rig, harness contract, mutation corpus | Done | 50,000 episodes with no violation on the second run; 37 of 41 mutants killed at a seed of the registered campaign and 4 only by scripted scenarios, so H-1 is not supported as registered (`docs/research/PREREGISTRATION.md`, Erratum 1). The soak of 2026-12-18 ran the corpus as it now stands: 42 of 48 mutants killed at a seed and 6 more by a scripted scenario, and 50,000 of 50,000 episodes with no violation (`docs/research/results/2026-11-22-assurance/`, `docs/progress/soak.json`) |
| Measurement: model datasheets, a private benchmark from your history, Measure Models for This Repository | Done | Module 4 gate; `docs/progress/L5.md`, `L10.md`, `L11.md` |
| Studies H-1 to H-10 | Each has an outcome: two supported, one refuted, seven inconclusive (H-1, H-3 and H-5 read strictly; Errata 1 and 2 of the pre-registration). The six Amendment 6 campaigns ran on 2026-12-02; the reruns are reported beside the earlier verdicts, not in place of them | [docs/research/REPORT.md](./research/REPORT.md) |
| Extensions from Open VSX | Done for the named set | `docs/progress/D1.md` |
| Manual update, rollback, uninstall; update check command | Done | `docs/progress/D3.md` |
| Production readiness pass | **Run, and not a clean bill of health.** Its own summary says so, and the Module 5 gate does not pass: it failed on six checks that need the owner (`docs/progress/STATE.md`). The gates were not rerun on the build of `12c719ce566` | `docs/progress/production-readiness.md`, `docs/progress/STATE.md` |
| Records on the current `main` | **Stale.** The soak, the egress audit and the budgets were taken on `12c719ce566`, and non-test code under `src/` has changed since in #61, #63, #65 and #66. They are retaken at the signed release candidate, not before | `docs/progress/STATE.md` |
| Signed, notarized download | **Blocked on the owner**: needs Apple Developer enrolment, a certificate and a notary key. The workflow exists, builds only from `main` for a commit with green CI and packaged smoke, and staples the app and the disk image; its signed path has never run | `docs/RELEASING.md` |
| Name and logo | **Waiting on the owner**: a clearance search by a person for the name Onyx (none has been done; other software already uses the name, among it an open-source AI platform and a macOS maintenance utility, and no rights in the name are claimed), the domain and organisation, and the repository rename | `docs/naming/`, `docs/brand/` |
| Clean-machine install run | **Waiting**: needs the signed download and a person | `docs/RUNBOOK-clean-install.md` |
| Pilot with outside developers | **Not started**: the kit is prepared, nobody has been contacted | `docs/pilot/` |
| Tag and publish | **Not done**, and not before everything above | |

## What the measurements say about usefulness

The safety machinery has tests, listed in [SUPPORT.md](./SUPPORT.md). The usefulness of the two pinned models as agents is not established, and the evidence so far is against it: no attempt reproduced a real task exactly in any campaign on real commits, and in H-2's edit-protocol comparison the constrained-envelope runs produced no edit entry (the run counts and the configurations they pool are in [REPORT.md](./research/REPORT.md)). Those campaigns predate the harness changes of 2026-11-26 and 2026-12-01. Amendment 6 scored original easy-tier tasks by running tests, after those changes: the 7B solved far fewer under the product's protocol than under two alternatives, and the 1.5B solved at most one task under any protocol (REPORT.md, section 6.13). The default protocol is unchanged, and for one request at a time the 7B can be run with edit-first through Try Edit-First for This Request ([docs/SUPPORT.md](./SUPPORT.md)). The bug-fix study of 2026-12-23 then tested the 7B on 26 held-out real bug-fix tasks: it solved none under the default protocol or edit-first and six of 78 runs under a single request with no tools, with every comparison inconclusive ([results](./research/2026-12-23-bugfix-study/held-out/README.md)). Its registered rubric keeps the default, does not recommend the 7B for agent edits and names the 14B under the same protocol as the next measurement. That covers one model on one machine; whether the product should keep recommending these two models for agent work is still an open decision. Single-turn features (inline edit, commit message, autocomplete, review) do not depend on an agent loop and were not the subject of those campaigns.

## After the alpha, in order

1. **Fix what the pilot finds.** Every P0 and P1 from the pilot gets a regression test before the candidate is rebuilt.
2. **Larger local models.** Everything measured so far is 14B or smaller on a 24 GB machine. On the held-out half of the easy tier the 14B passed the tests on 14, 16 and 13 of 33 tasks under the three protocols. The lab can measure a 32B model on a machine that holds one; nobody has.
3. **LM Studio in the studies.** It is now benchmarked (tool calling, speed and speculative decoding, 2026-11-24), but none of the hypothesis campaigns ran on it, and it is not in the supported matrix.
4. **Windows** (milestone M2): the command runner already refuses there instead of guessing; a signed installer and the platform seam's Windows side are the work.
5. **A compatible automatic update service.** Today updating is manual by design.

## Not planned

Mac App Store distribution (the App Sandbox blocks shells, arbitrary folders and extensions), a cloud model fallback, telemetry or any automatic upload of measurements, MCP tools until one can be classified and gated, universal binaries, a Homebrew cask before a notarized release exists.

## Known gaps, kept visible

- A clean edit to a clean file usually reads "not checked", because the marker service sends nothing when an empty set stays empty; "verified" needs diagnostics for the file that arrive after the acceptance.
- Reasoning models are handled by code tested on constructed transcripts only.
- H-9's token counts are estimates from timing, and its success condition was met with no eviction occurring.
- H-2 and the injection run were made with a campaign-engine defect (a stale list of recent files) that was found afterwards; they were not run again, and the campaigns before Amendment 6 predate the 2026-11-26 and 2026-12-01 changes.
- Extension signatures are not verified.
- The published throughput charts (2026-11-24) were measured with the one-minute load average at 4 rising to 19 on 14 cores, and no variance is reported.
