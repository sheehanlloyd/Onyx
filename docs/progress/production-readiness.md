# Production readiness (D8)

Candidate: the packaged Onyx build of `12c719ce566`, which is `main` after sheehanlloyd/Onyx#56 and #57, built on the reference machine on 2026-12-18 (`records-after-57`). Gates 1 to 5 were not rerun on it: they were last run on 41c6c216e03 against the build of `45e6120dd74`, and the owner deferred the next run to the signed release candidate (STATE.md). The soak, the budgets and the egress audit (2026-12-18, 16:52:06 to 17:33:23 UTC, 30 idle minutes, [egress-audit.json](./egress-audit.json): **passed**) were taken on that build; the later commits change only records and documents (`candidate-evidence.mts` checks this for the soak, the egress audit and the budgets). The accessibility probe below is older: it is from the build of `5d07499ac2c`.

**What the records cover.** The soak, the egress audit, the budgets and the extension smoke were taken against the packaged build of `12c719ce566`, and `run-pr-checks.mts --full` and the end-to-end suite against the packaged app ran on `12c719ce566` itself. The packaged smokes also passed on that build, but their records, like the gate results, are still those of gate 5 on 41c6c216e03 against the build of `45e6120dd74`, because the gates were not rerun. The commits after `12c719ce566` on `records-after-57` change only records, frames and documents.

**Retaken after #57.** The records before these, on the build of `45e6120dd74` (earlier on 2026-12-18), went stale on `main` when sheehanlloyd/Onyx#57 redrew the mark, which changed the application's icon and the glyph it draws in the chat, the first-run card and the walkthrough (#56 changed only documents). Every record on this page except the accessibility probe was taken again on `12c719ce566`, but not the gates (deferred to the signed release candidate), and every frame of `docs/images/` and the review set that shows the mark was retaken (`docs/images/MANIFEST.md`).

**Summary.** The egress audit passed (R-60). The accessibility probe found no unnamed or unreachable control on any Onyx surface the suite opens. The budgets are measured and published as measurements. The open-source files are in place. Gitleaks found nothing. The one-hour soak passed on the candidate; the earlier soaks, and the defects some of them found, are listed in its section. **This is not a clean bill of health:** the dependency audit found high-severity advisories in packages the application ships, all inherited from upstream 1.147.0 and none added by Onyx, and the final sweep therefore lists open P1 candidates that need the owner's decision under DEC-05.

## Egress audit (R-60)

The module gate's R-60, `node test/onyx/run-egress-audit.mts --app <packaged Onyx.app> --json-out <file>`, on the candidate `12c719ce566`, 2026-12-18, 16:52:06 to 17:33:23 UTC, copied to [egress-audit.json](./egress-audit.json): **passed**. Each phase found no direct connection to a non-loopback address. It replaces the audit earlier the same day on the build of `45e6120dd74`, which found the same hosts in the same phases, with the same counts except Open VSX's file host (6 connections then, 4 now). #41 changed `.github/SECURITY.md` (signing in to GitHub is not signing in to Copilot) and emptied the Copilot addresses in `product.json`, but not the allowed set: the runtime, Open VSX and its file host, and api.github.com, which this audit saw once, in the asked phase. The audit records hosts, not paths, so it cannot tell the update check's request to api.github.com from any other request to that host; that no Copilot path is asked for rests on `product.json` no longer naming one.

| Phase | What happened | Hosts reached outside this machine |
|---|---|---|
| workflow | the whole end-to-end suite on the packaged app ("all 84 checks passed"): first launch, the first-run dialog, agent tasks, an inline edit, review, verification, the terminal approval, a measurement run, and the rest | none |
| idle | a fresh first launch, the first-run dialog stepped through, then thirty minutes untouched | none |
| asked | the Extensions view opened and searched, then `Onyx: Check for Updates` | `open-vsx.org` (3 connections), `openvsx.eclipsecontent.org` (4, Open VSX's file host), `api.github.com` (1) |
| schema | a JSON file whose `$schema` names a remote URL, opened with the shipped defaults | none |
| packages | a package name typed in the dependencies of `package.json`, with the shipped defaults | none |
| schemaOptIn | the same file, after `json.schemaDownload.enable` is turned on | the file's own `$schema` host (a reserved test name, 1 request) |
| packagesOptIn | the same typing, after `npm.fetchOnlinePackageInfo` is turned on | `www.schemastore.org` (11), `json.schemastore.org` (8), `registry.npmjs.org` (1) |

Loopback traffic went to the mock runtime (11434, and 11436 and 1234 for the suite's other mocks) and to the application's own local ports. (This audit's idle phase listed 11434 and the application's own ports only, as those of 2026-12-05, 2026-12-07 and the morning of 2026-12-18 did; those of 2026-12-03 and 2026-12-08 also saw the runtime discovery look at loopback 8000 and 8080, the usual vLLM and llama.cpp ports. Both are loopback; why they appear in some idle phases and not others was not looked into.) No direct connection to any non-loopback address was seen in any phase.

**Method.** The application was started with `--proxy-server` pointing at a recording proxy in the audit's process, which logs the host and port of every request and passes the bytes through unread. Beside it, `lsof -nP -i` on every process of the application, about three times a second, catches connections that bypass the proxy. Neither needs privileges or a system-wide change.

**What it cannot see.** A direct connection that opens and closes between two socket samples; DNS lookups, which the system resolver makes; the content of TLS connections (only hosts are recorded); and anything the application would do only outside these phases (a second day, a crash report, an extension the user installs, which can make its own requests). It observes these phases on this build. It does not prove anything about the binary.

**Harness corrections made on the way, each found by a failed or suspect run:** the end-to-end suite was first run synchronously, which froze the proxy and the sampler for the whole phase; the socket sampler itself was synchronous; Open VSX's file host was missing from the allowed set; the Changes-view clicks of the suite took element handles that a re-render detached on a loaded machine. One run (09:23 to 10:46 local) was discarded because the Mac slept for 43 minutes in the middle of it. The run above has no sleep in its window (`pmset -g log`: the last sleep or wake event before it is from the day before).

Two product defaults were set for this rule (D1): extension update checks, auto-update, recommendations and experiments are off, so that the gallery is not asked at startup or on a timer.

## Open-source readiness

| File | State |
|---|---|
| LICENSE.txt | MIT, upstream's, unchanged |
| NOTICE.md, ThirdPartyNotices.txt | NOTICE says who owns what; Onyx adds no third-party dependency (checked: no dependency change against upstream 1.147.0 other than a script name in package.json) |
| .github/CONTRIBUTING.md | the module gate is now the contribution check |
| .github/CODE_OF_CONDUCT.md | present |
| .github/SECURITY.md | rewritten to the shipped model in Module 2; this module added the outbound-request list (now checked by the audit) and that extensions are code with no signature verification |
| Issue and pull-request templates | present (`onyx_bug_report.yml`, `onyx_feature_request.yml`, `pull_request_template.md`) |
| CITATION.cff | added (L19) |
| Shipped identity | the hygiene check's identity scan passes. The built bundle no longer says "Microsoft Corporation" as its company or "All rights reserved" in its copyright string (`build/lib/electron.ts`, found in this pass). `product.json` still carries upstream's `defaultChatAgent` block with `aka.ms` and `api.github.com/copilot_internal` addresses, because core reads it without guards (REBASE.md); the audit saw none of them contacted |

## Stability: one-hour soak

`node test/onyx/run-soak.mts --app ../VSCode-darwin-arm64/Onyx.app`, on the packaged Onyx build of `12c719ce566`, 2026-12-18 17:33:24 to 18:44:38 UTC. Result in [soak.json](./soak.json): **passed**.

- **Power:** on mains for the whole window, battery 100% at the start and at the end, Low Power Mode off (`powermode 0`, automatic, as in the morning's soak; on 2026-12-08 it was `2`, high power).
- **Suite:** 7 runs of the end-to-end suite on the packaged app, back to back, beside a second, idle instance of the app, in 71.2 minutes: all 84 checks passed in every run. Each run took about 529 s, so seven fill the hour, as last time. Nothing was left running after any run; no crash report was written.
- **Memory:** the suite's renderer peaked between 872 and 898 MB a run: 884, 872, 881, 898, 872, 880 and 873 MB, so no climb from the first run to the last (the morning's soak on `45e6120dd74`: 811 MB in the first, 887 MB in the last). The idle instance's renderer went from 536 MB to 519 MB over the hour (372 MB to 345 MB in the morning, 541 MB to 523 MB on 2026-12-08). One hour says nothing about growth either way.
- **Campaign:** the full simulation campaign afterwards: 50,000 of 50,000 episodes with no violation; 42 of 48 mutants killed at a seed and the other 6 by a scripted scenario, so every mutant was detected. `write-assurance.mts` exits on that product assurance, which since #26 also needs the clean control and a class in every mutant row; H-1, as registered (seed kills only), is still written refuted. The separate campaign record (`write-assurance.mts --out .build/launch-records/2026-12-18-assurance-57`, not committed) gave the same.

**The soaks before this one, and what each found.** None of their results is used here.

| Started (UTC) | Build | Result | What it found |
|---|---|---|---|
| 2026-11-24 17:13 | `4eb52add73f` | discarded | the suite's window behind the owner's applications stopped rendering and lost focus; the driver had no time limit (fixed: `15f571a060a`, `17a44401773`; D8.md) |
| 2026-11-25 17:39 | `4eb52add73f` | discarded | the Mac went onto battery four minutes in, which the rule then in force did not allow |
| 2026-11-25 18:40 | `4eb52add73f` | void | the Mac slept with the lid closed, on battery, 37 minutes in |
| 2026-11-26 03:46 | `4eb52add73f` | failed | one of eight runs stopped: F1 left no visible Command Palette while a run streamed (the suite now waits for it, `ab948abdeb2`) |
| 2026-11-26 05:11 | `0a8e3023a19` | failed | the campaign found a dialog that Stop did not close: the memory confirmation, after which a note could still be stored (fixed: `f0f059b0ccd`) |
| 2026-11-26 06:36 | `f0f059b0ccd` | passed, replaced | the soak of the Module 5 candidate (72.6 minutes, 43 of 43 mutants); replaced because the follow-up changed the application |
| 2026-11-26 16:57 | `7b44eaa5c38` | passed, replaced | the soak of the follow-up's candidate (74.3 minutes, 8 runs of 73 checks, 48 of 48 mutants detected at a seed or by a scripted scenario; the split was not recorded then, and H-1 counts seed kills only); replaced because sheehanlloyd/Onyx#9 and #10 changed the application |
| 2026-11-26 23:14 | `5d07499ac2c` | passed, replaced | 74.8 minutes, 8 runs of 75 checks, 48 of 48 mutants detected at a seed or by a scripted scenario (the split was not recorded then; H-1 counts seed kills only); replaced because the Lodvane rename changed the application |
| 2026-12-03 01:56 | `74f4e9d118c` | failed, replaced | 8 runs of 75 checks passed; the campaign script exited 1 because it then exited on H-1 as registered (42 of 48 seed kills, 6 by a script only); replaced because the application changed again |
| 2026-12-03 09:35 | `737c0c4c8cb` | passed, replaced | 73.7 minutes, 8 runs of 75 checks, every mutant detected (42 at a seed, 6 by a script); replaced because #26 changed the application |
| 2026-12-03 18:48 | `1e175bc0f4e` (Lodvane) | passed, replaced | 73.8 minutes, 8 runs of 75 checks, renderer peaks 837 to 854 MB, idle renderer 544 → 541 MB, every mutant detected (42 at a seed, 6 by a script); replaced because the rename to Onyx and the design review fixes changed the application |
| 2026-12-05 03:01 | `9f8856cd480` | passed, replaced | 73.8 minutes, 8 runs of 75 checks, renderer peaks 851 to 871 MB, idle renderer 552 → 582 MB, every mutant detected (42 at a seed, 6 by a script); replaced because #38, #41 and #43 changed the application |
| 2026-12-07 08:33 | `61f83546b0e` | passed, replaced | 68.2 minutes, 7 runs of 81 checks, renderer peaks 858 to 880 MB, idle renderer 540 → 321 MB, every mutant detected (42 at a seed, 6 by a script); replaced because #46, #47 and #48 changed the application |
| 2026-12-08 08:25 | `504b107685f` | passed, replaced | 69.8 minutes, 7 runs of 84 checks, renderer peaks 851 to 883 MB, idle renderer 541 → 523 MB, every mutant detected (42 at a seed, 6 by a script); replaced because #54 changed the application |
| 2026-12-18 08:44 | `45e6120dd74` | passed, replaced | 70.8 minutes, 7 runs of 84 checks, renderer peaks 811 to 887 MB, idle renderer 372 → 345 MB, every mutant detected (42 at a seed, 6 by a script); replaced because #57 changed the application |

## Measured budgets

`node test/onyx/run-budgets.mts --app … --runtime http://127.0.0.1:11500`, 2026-12-18, 19:04:13 to 19:08:59 UTC, on the packaged Onyx build of `12c719ce566`, on mains (the adapter reported 60 W), battery 100% at the start and at the end, Low Power Mode off (`powermode 0`, automatic), one-minute load 1.9 at the start and 1.3 at the end, no sleep in the window; a private Ollama 0.33.0 on that port, started just before. Before the run the GPU showed 37% device utilization with nothing of the run active. [budgets.json](./budgets.json). The owner's other applications were open, and none was closed and no setting changed; swap use was 3.4 GB of 4.1 GB. Copied into `docs/SUPPORT.md` as measurements. It replaces the measurement earlier the same day on the build of `45e6120dd74`, because the application changed.

**The 7B decoded at half the speed of 2026-12-08 again, and that is the machine, not the build.** The 7B made 26.4 tokens a second (rounds 27.3, 26.1, 26.4); on the morning's build of `45e6120dd74`, in the same conditions (60 W, automatic power mode), it made 25.1, and on 2026-12-08, on `504b107685f`, 52.1. A plain Ollama request for the 7B, outside Onyx, straight after the budgets made 24.4 to 26.1 tokens a second, so Onyx adds nothing to the drop. Two conditions differ from 2026-12-08: the adapter was 60 W, not 82 W, and the Mac was in automatic power mode (`powermode 0`), not High Power (`powermode 2`, recorded by that day's soak). Which of them, if either, halves the 7B was not tested; no system setting was changed to find out. The 1.5B made 163.8 (rounds 171.2, 163.8, 154.4), against 165.6 in the morning and 172.0 on 2026-12-08; plain Ollama gave it between 52.6 and 130.5 in three requests straight after, so that figure moves a great deal on a busy machine. **52.1 and 172.0 are the last measurement on a quiet machine with an 82 W adapter in High Power mode, on `504b107685f`; 26.4 is what this machine did on the evening of 2026-12-18, not the speed to expect.**

**Against the morning's build:** start median 961 ms (973), idle CPU mean 2.0% (2.0), idle memory median 1,382 MB (1,371), renderer 630 MB (626), the one agent request 11 s (10), with no proposal either time. The cold first tokens are 2,753 ms for the 7B (2,467), of which the load took 2,584 ms (2,311), and 837 ms for the 1.5B (1,123), load 795 ms (1,065).

**Why the 7B's cold first token moves between about 1 and 2.7 seconds: whether its files are in the disk cache.** The runtime's load is mostly reading the model's weights, and a read from the disk cache is much faster than one from the SSD. The share of each weight file held in the disk cache was measured just before the budgets, with `mincore` on a private mapping of the file, which needs no privileges, writes nothing and does not read the file: **0.0%** for the 7B (4.68 GB) and 0.0% for the 1.5B, so both cold loads read their files from the SSD (0.0% and 0.0% in the morning and on 2026-12-08 too). Straight after the budgets, the 7B was unloaded and loaded cold twice more, 4 seconds apart, with the file 99.9% and then 100.0% in the cache: loads of 798 ms and 797 ms, first tokens at 890 ms both times (a one-token request, so a little under the budgets' figure); in the morning the same two loads took 798 ms and 797 ms. So a cold load of the 7B costs about 0.8 s with its files cached and about 2.3 to 2.6 s when they come from the SSD. The 1.5B's load from the SSD took 795 ms this time, 1,065 ms in the morning and 794 ms on 2026-12-08; why it varies that much was not measured. How long the files stay cached depends on memory pressure on the day. None of this is the application: the application sends the same request either way.

| | `qwen2.5-coder:7b` | `qwen2.5-coder:1.5b` |
|---|---|---|
| First token, cold (model not loaded, files read from disk) | 2,753 ms (load 2,584 ms) | 837 ms (load 795 ms) |
| Load with the files already in the disk cache | 798 ms and 797 ms, two loads in a row | not measured |
| First token, warm | 42 ms | 10 ms |
| Tokens a second (median of 3) | 26.4 (52.1 on 2026-12-08; see above) | 163.8 |
| Model process resident memory | 4,732 MB | 1,105 MB |

The warm first-token figure is for the same prompt sent again, whose prefix the runtime has cached; a new prompt of the same length waits for its evaluation. It is the floor, not the typical case.

| Application | Measured |
|---|---|
| Start to a workbench with an editor area (fresh profile, files in the disk cache) | median 961 ms over 5 starts (946 to 1,367; the first is the slow one) |
| Idle, two minutes after the first run, CPU (all processes, % of one core) | mean 2.0, highest sample 3.8 |
| Idle, resident memory, all processes | median 1,382 MB (renderer 630 MB) |
| One agent request with the 7B model ("add a multiplyNumbers function") | completed in 11 s with no proposal; application peak 1,412 MB, model process peak 4,747 MB |

Resident memory of an Electron application's processes moves a great deal on macOS (compression, the GPU process), so read those figures as a range on this machine, not a bound. An earlier attempt of this measurement had a filter that missed Ollama's runner process and reported 0 MB for it; the filter was fixed and the measurement taken again.

## Accessibility and keyboard

The end-to-end suite drives every Onyx surface of the supported workflow by keyboard and by accessible names (Command Palette, the inline-edit widget, hunk keep and reject with Cmd+Enter and Cmd+Backspace, F7, the approval dialog, the Changes view, the diff editor). On top of that, an accessibility probe (`ONYX_E2E_A11Y_OUT`, in `test/onyx/run-e2e.mts`) ran during an end-to-end run of all 75 checks on the packaged build of `5d07499ac2c` (2026-11-27, 00:36 to 00:44 UTC; it was first taken on `4eb52add73f`, then on `7b44eaa5c38`) and recorded ([accessibility-probe.json](./accessibility-probe.json)):

- the surfaces it looked at: the first-run dialog, 61 dialog appearances, the quick input, 17 inline proposals, the Onyx views (7,101 samples), and the title bar;
- **no interactive element without an accessible name, and none unreachable by keyboard**, after two false positives were taught to the probe (a toolbar separator with `role=presentation`; a radio group in upstream's onboarding that keeps one radio in the tab order, the standard pattern);
- 303 announcements to the screen-reader live region, including the run status, "Staging an edit to src/math.ts", "Onyx staged edits to 1 file, pending your review", the closing line "Staged for review, not applied: src/math.ts. …", "Proposed, not yet in the file: hunk 1 of 1, Cmd+Enter keep, Cmd+Backspace reject", "Proposing command: …", "Command denied by the user", and "All staged edits discarded. No file was changed".

What it does not establish: that the announcements are clear to a screen-reader user, that focus order is sensible everywhere, or that colour contrast meets a standard. Nobody has used Onyx with VoiceOver. That needs a person.

## Dependency and secret scan

**Secrets.** Gitleaks 8.30.1, default rules, over the 206 commits that touch Onyx-owned paths since upstream 1.147.0: **no finding** ([secret-scan.json](./secret-scan.json)).

**Dependencies.** `pnpm audit --prod`, 2026-11-22 ([dependency-audit.json](./dependency-audit.json)): 47 advisories across 885 dependencies, **none in a dependency Onyx added** (it added none). By where they are:

| Where | In the packaged app? | High or critical advisories |
|---|---|---|
| root (`undici`, `zod`, `follow-redirects` through dev tunnels) | **yes**, in `node_modules.asar` | undici: four high (a TLS certificate-validation bypass, cache poisoning, two denials of service); zod: one high; follow-redirects: one high |
| `extensions/emmet` (`image-size`) | yes | one high (denial of service on a crafted image) |
| `extensions/markdown-language-features` (`markdown-it`) | yes | one high (quadratic rendering) |
| `extensions/microsoft-authentication` (`@azure/msal-node`) | yes | one high |
| `extensions/copilot` (MCP SDK, express, proxy-addr) | no, excluded from the bundle (B3, L4) | one critical, six high |
| test and repository tooling | no | none high |

`undici` from npm is used by upstream's extension-host proxy resolver and its MCP client; Onyx's own requests go through Electron's network stack. Whether the TLS finding is reachable in this product was not established. These are inherited-base findings under DEC-05. Fixing them means moving to an upstream release that bumps them or overriding versions in the lockfile, which this session did not do (frozen installs only).

## Final sweep

| Question | Answer |
|---|---|
| Open P0 | none known |
| Open P1 | **candidates, for the owner:** the shipped `undici` TLS certificate-validation advisory and the other high-severity advisories above (inherited; DEC-05). Extension signatures are not verified (documented; D1). Neither is labelled fixed |
| Formerly optional items | every one has its DEC-12 disposition in `docs/SUPPORT.md`; nothing is "planned" (checked by `module5-docs.test.mts`) |
| Studies | H-1 to H-10 each have an outcome (L19) |
| Gates 1 to 5 on the candidate | not rerun on `12c719ce566`; last run on 41c6c216e03 against the build of `45e6120dd74`, deferred to the signed release candidate (`docs/progress/STATE.md`) |
