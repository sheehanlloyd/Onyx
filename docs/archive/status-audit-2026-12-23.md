# Status audit, 2026-12-23

A dated record of a page-by-page audit of every status statement in the live documents against the records. Baseline: `origin/main` at `11f5765fc2f`. Line numbers are for that commit and have since moved. Where a record states a fact it wins: `docs/progress/STATE.md` ("S"), `docs/progress/production-readiness.md` ("PR") and the committed JSON records.

Every page named below was read against those records. Findings 1, 2 (the 168 and 73 counts), 3 (the 42 of 48 soak figure), 4 (the audit date and the missing README section), 6 and 7 were re-checked against the files a second time. The others are quotations from the first reading and were not re-checked. Most findings were corrected in the commits of pull request 59; what stays open is listed at the end.

## Proposal: one status page

**`docs/ROADMAP.md` is the one public status page.** It already says what is done, what waits on someone and what is not planned, and README and ARCHITECTURE already point to it. `docs/progress/STATE.md` stays as the dated record behind it, and ROADMAP cites STATE instead of repeating figures from it. Every other page that carries status either links to ROADMAP or states a fact with its own date.

Concretely:

- ROADMAP keeps the status table, takes its test, mutant and gate figures from STATE by reference, and carries one date, the date it was last checked against STATE.
- README keeps one sentence ("experimental alpha, not yet released") and the Download paragraph, and links to ROADMAP for the rest.
- Pages that describe a dated measurement (BENCHMARK-RESULTS, BENCHMARKS, COMPARISON, launch drafts) say so in their first paragraph.
- Pages that give a procedure (RELEASING, RUNBOOK, UPDATING, BUILDING, CONTRIBUTING) do not carry a "state on <date>" section; they point to STATE.

## Contradictions and stale statements, ranked by how likely a reader is to be misled

### 1. Release notes template says the opposite of the product on "verified" (HIGH, ships in every release's notes)
- `docs/release/NOTES-TEMPLATE.md:61`: "A clean file that stays clean after you accept a change is reported as "timed out", not "verified"."
- `README.md:102`: "A clean edit to a clean file usually reads "not checked"." Same in `docs/ROADMAP.md:43` and `docs/FEATURES.md:149-150`.
- `docs/SUPPORT.md:597` (not checked: "most clean edits to a clean file read this way") and `:599` (timed out: "for a file that had problems before").
- Records: SUPPORT's C2 table is the contract. Nothing in S or PR says "timed out".
- Fix: change the template line to "usually reads 'not checked', not 'verified'".

### 2. Test counts in four places, none of them current (HIGH)
Records: S:15 says the end-to-end suite passed 84 of 84, unit 516 passing and 3 pending, harness self-checks 140 of 140. `soak.json` and `egress-audit.json` ("all 84 checks passed") agree.
- `test/onyx/README.md:10`: "covered by the normal suite — 168 tests"
- `test/onyx/README.md:111`: "(73 checks)"
- `docs/images/chart-tests.svg`: end-to-end "72", unit "331". It is embedded at `docs/BENCHMARK-RESULTS.md:154` with the alt text "Test surface" and no date. MANIFEST:26 says "numbers are unchanged" since 2026-11-24.
- `docs/images/badges.svg`: "tests 168 + 45" and "telemetry none". It is unused in README, FEATURES and docs/README. MANIFEST:18 still says "README badge strip" (README stopped using it).
- PR:108 says "all 75 checks" but labels it the older accessibility-probe build `5d07499ac2c`. That one is fine.
- TESTING.md:8 avoids the problem ("it prints its own count"). Do the same.
- Fix: test/onyx/README should drop the numbers or point to S. The chart needs a date in its caption or a regeneration. Delete `badges.svg` and its MANIFEST row ("telemetry none" has no record).

### 3. ROADMAP's simulation row and "Done" rows disagree with the records (HIGH)
- `docs/ROADMAP.md:13`: "37 of 41 mutants killed at a seed of the registered campaign and 4 only by scripted scenarios ... 7 later mutants have no committed campaign evidence".
- S:17 and `soak.json` `campaign.tail`: "mutants: 42 of 48 killed at a seed, 6 more only by a scripted scenario", 50,000 of 50,000, "every mutant detected". The identical figure is in every soak since 2026-12-03 (PR:70-75), and `docs/research/REPRODUCE.md:151` says "all 48 mutants".
- So "no committed campaign evidence" for 7 mutants is false. 37/41 is the registered 2026-11-22 campaign and is true as H-1 history, but it is the only figure ROADMAP gives for the corpus.
- The same stale 41-mutant figure, unlabelled as the registered campaign, is in `docs/launch/SHOW-HN.md:29`, `docs/launch/THREAD.md:17` and `docs/CLAIMS.md:446`.
- `docs/ROADMAP.md:5` is headed "Where the alpha stands (2026-12-01)". The newest record is 2026-12-18.
- `docs/ROADMAP.md:18`: "Production readiness pass | Done, with what it could not cover stated". PR:9: "**This is not a clean bill of health:** ... open P1 candidates". S:4: "the Module 5 gate does not pass ... 95 of 101". ROADMAP never says the Module 5 gate fails or that gates were not rerun on `12c719ce566` (S:4, PR:141).
- Fix: update the ROADMAP row to 42/48 and 6 by script, with 37/41 as the registered-campaign history. Retitle the date. Change "Done" to "Done; open P1 candidates, Module 5 gate not passing (STATE.md)".

### 4. SECURITY.md audit statement is stale, points at a section that does not exist, and the host list is short (HIGH, it is the privacy page)
- `.github/SECURITY.md:37-38`: "The audit was last run on 2026-12-07, on the packaged Onyx build of `61f83546b0e`". Record: `egress-audit.json` and PR:13 say 2026-12-18 on `12c719ce566`, passed.
- `.github/SECURITY.md:89`: "The README's "Where inference happens" lists exactly which fields are read." README has no such section (`grep` finds it only in SUPPORT.md:214 and FEATURES.md:47). The README was shortened in 7d9e9a0c11b.
- Host list: SECURITY.md:30-33 names open-vsx.org and api.github.com. PR:19 records the asked phase also reaching `openvsx.eclipsecontent.org` (4 connections, "Open VSX's file host"). The same short list is in `docs/SUPPORT.md:58` ("fetched over HTTPS from open-vsx.org and nothing else"), `docs/release/NOTES-TEMPLATE.md:57`, and `docs/CLAIMS.md:577`. Only PR and `run-egress-audit.mts:25` name the file host.
- Wording trap: SECURITY.md:38-39 and PR:13 say "no direct connection to a non-loopback address in any phase". PR:19-23 shows hosts reached via the proxy in three phases. Readers will read "none" as "no hosts".
- `docs/ARCHITECTURE.md:3`: "Onyx has no telemetry of its own. Its other outbound requests go to Open VSX ... and to GitHub". That omits the user-chosen opt-in hosts (LAN, remote endpoint, network tools, `json.schemaDownload.enable`, `npm.fetchOnlinePackageInfo`) that SECURITY.md:41-45 and :55-64 list. "No telemetry of its own" has no entry in CLAIMS.md (`grep -i telemetry` finds nothing there).
- `README.md` says nothing about hosts. It only says "By default, models run on this Mac" (README:9) and "Extensions come from Open VSX" (README:40).
- Fix: update SECURITY.md:37-38 to 2026-12-18 and `12c719ce566`, or drop the date and build and point to `egress-audit.json`. Replace README with SUPPORT.md in :89. Add the file host everywhere Open VSX is named. Reword "no direct connection" as "no connection that bypassed the proxy, and no host outside this list".

### 5. FEATURES.md captions and alt text contradict MANIFEST (MEDIUM-HIGH)
Manifest rows were retaken 2026-12-18 on `12c719ce566` (MANIFEST:11, :28, :31, :34, :39-45).
- `docs/FEATURES.md:207` "qwen2.5-coder:7b, 2026-12-04" (inline edit). MANIFEST:39: 2026-12-18, and that run got no usable proposal in 2 of 3 attempts.
- `docs/FEATURES.md:239` commit message "2026-12-04", `:246` debug "2026-12-04", `:296` onboarding, workbench and light "2026-12-04". MANIFEST:31, :34, :40-42, :45 say 2026-12-18. The commit-message and debug captions describe specific model text ("one of the two bullets says `invoiceTotal` now uses `discount`"; "names the null in the array") that may not match the retaken frames. The retaken frames were not compared with these captions in this audit, so the captions could not be verified.
- `docs/FEATURES.md:87` is one caption for `onyx-changes.png` (2026-12-04, correct) and `onyx-terminal-approval.png` (MANIFEST:44: 12c719ce566, 2026-12-18).
- Alt text `docs/FEATURES.md:287-289`: "Connect a Local Runtime, with live runtime detection". The image `onyx-onboarding.png` (viewed) is titled "Onyx Runs on This Mac" and shows "Ollama · 4 models ready", 127.0.0.1:11500. MANIFEST:42 agrees with the image.
- Model-real vs mock labelling otherwise matches MANIFEST: architecture, compute, control-plane, terminal-approval and changes are "scripted mock" in both. README:27 caption on `onyx-changes.png` matches MANIFEST:30. The README and FEATURES alt texts for it (two proposed and one accepted hunk) match MANIFEST.
- Fix: drop dates from the captions, or write 2026-12-18 and "build of 12c719ce566". Fix the onboarding alt text to the dialog's real title.

### 6. SUPPORT.md "Observed inventory" date, and the smoke record's commit vs STATE (MEDIUM)
- `docs/SUPPORT.md:1012`: "`docs/progress/packaged-smoke-release.json` holds the run recorded on 2026-11-27, which passed." The JSON has `ranAt 2026-12-18T13:16:54Z`, 31 checks, passed.
- That JSON's `observed.product.commit` is `45e6120dd74`. S:16 says "Records on `12c719ce566`: packaged smoke baseline passed, release 31 of 31". The committed records name the older build. Either the smoke was not recommitted after #57 or S:16 is wrong. (Resolved afterwards: the smoke records are on `45e6120dd74`, and S:16 was corrected.)
- Fix: say "recorded on 2026-12-18" (or drop the date), and reconcile S:16 with the JSON.

### 7. KNOWN-FAILURES omits the newest failure run (MEDIUM)
- `docs/KNOWN-FAILURES.md:21-25` lists runs "on 2026-11-24, 2026-12-02, 2026-12-03 and 2026-12-04" and says the screenshot "is from the latest run".
- MANIFEST:28 and :39, and S:19: on 2026-12-18 the agent ended "with no proposal" again, and the inline edit "got no usable proposal in 120 s on the first two capture runs", so 1 of 3 succeeded.
- Fix: add 2026-12-18 and the 1-in-3 inline-edit result. The page is the "what fails" page and should carry the newest data.

### 8. `docs/BENCHMARKS.md` talks about a README that no longer has the charts (MEDIUM-LOW)
- `docs/BENCHMARKS.md:13` "into the SVGs in the README", `:30` "the charts in the README today come from", `:196` "The chart in the README was drawn before this change", `:144` "Until C8 the README showed 9 of 10", `:454` "so the README compares on structure".
- Current README has no charts and no comparison. The charts are in `docs/BENCHMARK-RESULTS.md`, and the comparison is `docs/COMPARISON.md`. The README was cut on 2026-12-18 (7d9e9a0c11b).
- Fix: replace "README" with BENCHMARK-RESULTS.md and COMPARISON.md.

### 9. PR contradicts itself and the code on Copilot addresses (MEDIUM, record error)
- PR:46: "`product.json` still carries upstream's `defaultChatAgent` block with `aka.ms` and `api.github.com/copilot_internal` addresses".
- PR:13: #41 "emptied the Copilot addresses in `product.json`". `product.json` today: `entitlementUrl`, `entitlementSignupLimitedUrl`, `tokenEntitlementUrl`, `mcpRegistryDataUrl` and `managedSettingsUrl` are all `""`. Only `aka.ms` documentation links and extension ids remain. SECURITY.md:48-53 agrees with PR:13.
- Fix: correct PR:46 to "aka.ms documentation links only".

### 10. How to run the end-to-end suite: a prerequisite is missing from the contributor pages (MEDIUM)
- S:15 and :33: `pnpm run gulp compile-extensions` is needed "before any end-to-end run". S:33 records two failed runs without it ("repoSymbols returned a call graph", then a harness abort).
- `.github/CONTRIBUTING.md:13` and `:40-41`, `docs/TESTING.md:5-11` and `test/onyx/README.md:104` tell the reader `pnpm run compile` then run the suite. `package.json` `compile` is `compile-client`, which does not compile extensions.
- Fix: add the step to CONTRIBUTING, TESTING and test/onyx/README.

### 11. FORK.md at the baseline referred to a list that was not there (MEDIUM-LOW, fixed in pull request 59)
- `git show HEAD:docs/FORK.md` line 8: "plus the documents listed above", but lines 2-5 are blank. `docs/BUILDING.md:2-4` has the same stripped-intro blank lines.
- `docs/FORK.md` was rewritten in pull request 59. `docs/BUILDING.md` still has the blank lines at the top.

### 12. Records that are internally stale (STATE.md; flag, do not copy into public pages)
- S "Waiting on the owner" item 1 (~line 131): "The product carries the name Lodvane since 2026-12-02". The same file's header (S:2) says Onyx again since 2026-12-04. Item 9: "Re-capture the images listed as to be re-captured in `docs/images/MANIFEST.md`". The manifest has no such list. The "Open for agent sessions" table (Wave 3, #24) is from 2026-12-03.
- ROADMAP:20 paraphrases item 1 correctly ("the name Onyx ... clearance search"). It did not inherit the Lodvane error.

### 13. Smaller items
- `docs/RELEASING.md:3` and `:61` "State on 2026-11-22": rehearsal "2 of 6 requirements met". No matching record was found in S, so it cannot be verified. It is also the oldest dated status in the release docs. Rename it "as of 2026-11-22" and point to S:4 ("The signed release path has never run end to end").
- `docs/BENCHMARK-RESULTS.md:33` macOS 26.5, vs `docs/SUPPORT.md:20` and `budgets.json` 26.5.1. The 2026-11-24 report may legitimately differ, but the page says nothing about it.
- `docs/BENCHMARK-RESULTS.md:38` and `:88-89`: the 7B at 49 tok/s on 2026-11-24, vs `docs/SUPPORT.md:88` 26.4 (2026-12-18) and 52.1 (2026-12-08). Dated, but a reader sees three speeds.
- `docs/FEATURES.md:38`: "the energy figure is a proxy (`B·s`), not a power measurement". `docs/SUPPORT.md:1052`: "so energy was measured, at a resolution of about a minute". These are different things (in-product ledger vs the H-10 study), and nothing says so.
- `docs/SUPPORT.md:1017` network opt-in inventory lists `openBrowserPage` and `readPage` only. The contract (`:128-132`) has three network tools including `vscode_fetchWebPage_internal`. The smoke JSON `networkOptInTools` also lists two.
- `docs/ARCHITECTURE.md:80` hardcodes "pnpm 12.16.0". README:50, BUILDING:6 and CONTRIBUTING:7 say "the pnpm that package.json pins". Same value today (`package.json`: `pnpm@12.16.0`), so only a drift risk.
- `docs/COMPARISON.md:3` links to itself ("The sources ... are in `docs/COMPARISON.md`"), copied from the README. The page is also dated 2026-11-22 throughout (labelled).
- `docs/images/MANIFEST.md:11`: "seven from `run-captures.mts` ... the GIF and the video with them, `onyx-light.png` ..." then "The nine images `run-captures.mts` took". The counts are not reconciled (7 + light + gif + video).
- Images: every file in `docs/images/` has a MANIFEST row, and every MANIFEST row has a file. Not referenced from README, FEATURES or docs index: `badges.svg`, `onyx-demo.gif`, `onyx-demo.mp4`, `onyx-social-preview.png`. Only brand specs reference them. The MANIFEST:12 "sixteen rows are packaged" count is correct (counted: 16).
- `docs/launch/README.md:35`: "The current description and card say that every model runs on your machine." This cannot be verified from the repository (it is a GitHub setting).
- `docs/pilot/README.md:5` "Prepared on 2026-11-22" and `pilot/PROTOCOL.md:3` "Version 1, 2026-11-22": still true per S (pilot not started).

---

## Checked and consistent
- **Release / download status.** "No download", unsigned never published and signing never run: README:31, :46, :105, ROADMAP:7, :19, :23, SUPPORT:5, RELEASING:3, RUNBOOK-clean-install:3, pilot/README:5, launch/README:22 and S:4 all agree.
- **Shell approval and tools.** "Every shell command asks, Run Once or Deny, no always allow": README:29, :38, FEATURES:107-109, SECURITY:94-101, SUPPORT:118 and :157, NOTES-TEMPLATE:41, launch drafts. Tool list and gates agree between SUPPORT:114-121, NOTES-TEMPLATE:37-45 and the smoke JSON (8 advertised tools). Network tools are opt-in, user scope, three tools, each call asks: SUPPORT:123-132, SECURITY:44, NOTES-TEMPLATE:45.
- **Toolchain.** Node 24.22.1 and pnpm are consistent across README, BUILDING, CONTRIBUTING and ARCHITECTURE. Ollama 0.33.0 and the two model digests are consistent across SUPPORT, BENCHMARK-RESULTS, MANIFEST and `budgets.json`. macOS 14 and 16 GB targets, and M4 Pro 24 GB, are consistent across SUPPORT, NOTES-TEMPLATE, RUNBOOK and README.
- **Research counts.** 10 hypotheses (2 supported, 1 refuted, 7 inconclusive), 0 of 3,739 (0 of 3,379), 33 held-out tasks, 0/10/13 and 14/16/13, "four models 1.5B to 14B, three repositories": consistent across README, ROADMAP, launch drafts, FINDINGS and CLAIMS. Four themes: consistent. Update check is manual, with no `updateUrl` (`product.json` is null): UPDATING:3, SUPPORT:1047, ROADMAP:35 and :17.
- **Extensions.** SUPPORT:47-53 matches `extension-smoke.json` and S:16. Extension update checks off by default: SUPPORT:62, NOTES-TEMPLATE:60 and PR:33 agree.

---

## Table: pages that carry status

| Page | What status it carries | Recommendation |
|---|---|---|
| `docs/progress/STATE.md` | The record: gates, builds, dated rounds. Its internal stale sections are listed in finding 12. | **Keep as the record.** Fix finding 12 and the S:16 vs smoke JSON conflict. Never quote figures from it into other pages. |
| `docs/ROADMAP.md` | What is done, waiting and not planned; the 2026-12-01 table; carries test, mutant and gate numbers. | **Keep as the single public status page.** It has the stale figures in finding 3, so reduce its numbers to pointers to S. Re-date it and drop duplicated tallies. |
| `README.md` | "Status: experimental alpha, not yet released", Download, Limits, research tallies (generated). | **Reduce to a pointer** for status. Keep one status sentence and the Download paragraph (they agree with everything). Keep the generated tally. |
| `docs/progress/production-readiness.md` | Egress, soak, budgets, accessibility, audits, final sweep. | **Keep as a record.** Fix PR:46. It is a dated report, so keep the dates and let other pages link to it rather than restate it. |
| `docs/SUPPORT.md` | "Target contract" vs "Observed inventory", extension versions, budgets, optional feature states. | **Keep as the contract page, not a status page.** Fix :1012. The budgets and extension tables duplicate PR, so consider pointers with the date. |
| `docs/RELEASING.md` | Process, plus "State on 2026-11-22". | **Keep the process. Reduce the state section to a pointer** to S:4 or label it historical. |
| `docs/RUNBOOK-clean-install.md` | "It has **not been run**". | **Keep.** Status sentence is accurate. Say "see STATE.md" so it is not a second status page. |
| `docs/UPDATING.md` | "What has been checked so far" (rollback untested). | **Keep.** Accurate, specific and self-contained. |
| `docs/KNOWN-FAILURES.md` | Dated failure runs. | **Keep, and update** (finding 7). |
| `docs/FEATURES.md` | Dated captions, "not measured yet" caveats. | **Keep. Remove or refresh the dates** (finding 5). Do not add status here. |
| `.github/SECURITY.md` | Audit date and build. | **Keep as policy. Remove the audit date and build** and point to `egress-audit.json` and PR (finding 4). |
| `docs/ARCHITECTURE.md` | "Status" section already points to ROADMAP. | **Keep as is.** This is the model for the others. Add the opt-in hosts note (finding 4). |
| `docs/COMPARISON.md` | Dated 2026-11-22 reading of other products; Onyx cells "Experimental alpha, unreleased". | **Label as historical** ("read 2026-11-22") in the first paragraph, which is already dated. Needs re-reading before launch. |
| `docs/BENCHMARK-RESULTS.md`, `docs/BENCHMARKS.md` | Measurements from 2026-11-24 and README references. | **Label as historical.** Fix the README references (finding 8). |
| `docs/TESTING.md`, `test/onyx/README.md` | What CI runs, plus stale counts (168, 73). | **Keep. Remove the counts** (finding 2). |
| `docs/pilot/*` | "Pilot has not started", dated 2026-11-22. | **Keep as the kit.** Status line is accurate. Point it at S for state. |
| `docs/launch/*` | Drafts with dated figures (41 mutants, 2026-12-01). | **Label as draft/historical** (already labelled). Re-check figures before use (finding 3). |
| `docs/release/NOTES-TEMPLATE.md` | Template with embedded claims. | **Keep. Fix line 61**, and the Open VSX host (finding 4). |
| `docs/images/MANIFEST.md` | Per-image provenance and a changelog of dated rounds. | **Keep as the record for images.** Trim the dated-round bullets (:7-11) to the current state; delete the `badges.svg` row. |
| `docs/archive/*` | Already labelled historical. | **Archive, as is.** |
| `docs/README.md`, `docs/progress/README.md`, `docs/brand/*`, `docs/naming/*` | Index pages and brand records. | **Keep.** No status statements found. |
| `docs/FORK.md`, `docs/BUILDING.md`, `.github/CONTRIBUTING.md` | Procedures only. | **Keep.** Fix finding 10 and finding 11. |
| `docs/CLAIMS.md` (not on the audit's page list) | Contains the 37-of-41 text (:446) and the open-vsx.org-only host list (:577). | **Keep as the ledger.** Update with findings 3 and 4. Its checks fail when claim and file disagree, so change both together. |

## What stays open after pull request 59

- `docs/CLAIMS.md` C-60 quotes a string in `src/vs/workbench/contrib/onyx/browser/onboarding/onyxRuntimeStep.ts` that names open-vsx.org only; changing it is a code change.
- `docs/RELEASING.md` "2 of 6 requirements met" (2026-11-22) has no record in S or PR.
- The GitHub repository description (`docs/launch/README.md:35`) is a setting and was not checked.
- The smaller items of finding 13 that were not corrected: macOS version and throughput figures on `docs/BENCHMARK-RESULTS.md`, the energy wording, the network opt-in inventory's tool list, the pnpm version in `docs/ARCHITECTURE.md`, and the image-count sentence in `docs/images/MANIFEST.md`.
