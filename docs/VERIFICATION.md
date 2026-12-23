# Verification evidence

What has been verified about Onyx, where the evidence is, and whether it used a real model or a mock. Written on 2026-12-23 against `main` at `11f5765fc2f`. Nothing has been released, and the signed path has never run ([RELEASING.md](./RELEASING.md)).

"Mock" means `test/onyx/mock-ollama.mts`, a scripted runtime on loopback that answers like Ollama. It makes a run repeatable, and it says nothing about what a real model does.

## The evidence, one link each

| What | Evidence | Build or commit | Model | Result |
|---|---|---|---|---|
| Required CI at an exact commit | [Onyx CI run 50408922354](https://github.com/sheehanlloyd/Onyx/actions/runs/50408922354), a push to `main` | `11f5765fc2f` | mock | passed: commit and tree policy, hygiene, and the job that does the work (type check, layers, lint, compile, unit tests, a 2,000-episode simulation campaign, trace replay, the end-to-end suite, benchmarks of pure logic, harness self-checks, reproduction of the research numbers). The manual module-gate job was skipped, as it is on every push |
| Packaged smoke | [Onyx packaged smoke run 50408922326](https://github.com/sheehanlloyd/Onyx/actions/runs/50408922326), a push to `main`, on a hosted macOS 15 runner; and the reference machine's record [`packaged-smoke-release.json`](./progress/packaged-smoke-release.json) | `11f5765fc2f` (CI); the packaged build of `45e6120dd74` (record, 2026-12-18) | mock | passed: both modes in CI; 31 of 31 in the record |
| Clean install | none: [RUNBOOK-clean-install.md](./RUNBOOK-clean-install.md) has never been carried out | none | real (when run) | **not run. BLOCKED on the owner**: it needs a signed candidate and a fresh macOS account |
| Soak | [`soak.json`](./progress/soak.json), 2026-12-18, 71.2 minutes | the packaged build of `12c719ce566` | mock | passed: 7 runs of 84 checks, 0 failed, and the full simulation campaign (50,000 episodes, every mutant detected) |
| Egress | [`egress-audit.json`](./progress/egress-audit.json), 2026-12-18 | the packaged build of `12c719ce566` | mock | passed (R-60); what it covers is in [SUPPORT.md](./SUPPORT.md#what-local-covers-and-what-it-does-not) |
| Build provenance | none for a release: no release has been built. A packaged build records its commit in `product.json` (for example `budgets.json`, `product.commit`). The release workflow now attests the disk image's provenance ([RELEASING.md](./RELEASING.md)) | none | not applicable | **not run**: the first dispatch of `Onyx release` produces it, and that needs the owner's secrets |
| Nightly assurance | [Onyx nightly assurance run 51031744301](https://github.com/sheehanlloyd/Onyx/actions/runs/51031744301), 2026-12-22 | `11f5765fc2f` | mock (simulation) | passed: the full simulation campaign and the mutation score |
| Module gates 1 to 5 | [`STATE.md`](./progress/STATE.md) | 41c6c216e03 against the packaged build of `45e6120dd74` | mock | gates 1 to 4 passed; gate 5 does not pass: 95 of 101, failing only on six checks that need the owner |

`test/onyx/checks/candidate-evidence.mts --require soak` (and `egress`, `budgets`) reports on 2026-12-23 that each record passed at `12c719ce566` and that the application's inputs have not changed since, so those records describe the application at `11f5765fc2f`.

## With a real local model

Every row above used the mock. These are the records with a real model, Ollama 0.33.0 and `qwen2.5-coder:7b` at digest `dae161e27b0e…`, on the reference machine:

| What | Record | Build | What happened |
|---|---|---|---|
| Inline edit | [`captures.json`](./progress/captures.json), `onyx-inline-edit.png` | the packaged build of `12c719ce566`, 2026-12-18 | the proposal was staged as hunks under the lines it would replace, 5 s after the request; the file was unchanged. The first two capture runs got no usable proposal in 120 s |
| Commit message | `captures.json`, `onyx-commit-message.png` | the same | a commit message written from the staged diff |
| One agent request | `captures.json`, `onyx-agent-attempt.png`; [`budgets.json`](./progress/budgets.json), `agentRun` | the same | ended without proposing an edit, both times |
| Keeping a proposed hunk | the review set of 2026-12-08 (commit `231d56359ba`) | the packaged build of `504b107685f` | the 7B proposed two hunks, and keeping the first applied it |
| An edit proposed, accepted, and the task's test passing after it | [`accept-verify.json`](./progress/accept-verify.json), [`onyx-accept-verify.gif`](./images/onyx-accept-verify.gif), from `test/onyx/release/run-accept-verify.mts` at `be450a3c69d` | the packaged build of `96e37c88b26`, 2026-12-23, 14:57 to 15:06 UTC | three attempts, the limit set in the script before the first run. Attempts 1 and 3: no usable edit in 120 s ("The model's reply was not a usable edit. Nothing was changed"). Attempt 2: one hunk proposed 5 s after the request (`if (item.quantity > 0) { … }`), accepted with ⌘Enter, saved. `node --test` exited 1 before the edit and 0 after it |
| The same, rerun with the project check | [`accept-verify-b0de540a4c3/accept-verify.json`](./progress/accept-verify-b0de540a4c3/accept-verify.json) and that attempt's journal, [`onyx-accept-verify.gif`](./images/onyx-accept-verify.gif), from `run-accept-verify.mts` at `da66f6d3d90` | the packaged build of `b0de540a4c3`, 2026-12-23, 17:51 to 17:52 UTC | the same limit of three attempts; attempt 1 succeeded, so 2 and 3 were not run. One hunk proposed 7 s after the request (`if (item.quantity > 0) { … }`), accepted with ⌘Enter, saved; the project check's dialog answered with Run Once; the timeline said "Checks passed: test (0.9s)". `node --test` exited 1 before the edit (1 of 2 passed) and 0 after it (2 of 2) |

**On the packaged build of `b0de540a4c3`, an inline edit by the real 7B was accepted and Onyx's own project check passed on it, at the first of three attempts.** The first run, on `96e37c88b26`, had the test pass after an accepted edit once in three attempts, but Onyx's own verification never ran. Its record keeps the outcome `failed`, because the rule fixed in advance also required "Checks passed" from `onyx.verification.task` on the run's timeline.

The cause, reproduced with the mock runtime: `OnyxVerificationService`, which listens for acceptances, was a delayed singleton created only when the agent loop or the Onyx Changes view first needed it. A window that had used only ⌘I had created neither, so an inline edit's acceptance was never verified. #71 starts the service with the window, through a workbench contribution, and adds a unit test and an end-to-end step for an inline edit accepted before anything else.

The rerun used the same script and the same protocol, with three defects of the script fixed and committed (`da66f6d3d90`) before its first attempt: it records `node --test`'s TAP summary, it keeps each attempt's journal, and it refuses a runtime that lists any model but the 7B. The journal of the successful attempt has, in order and timed from the request: the hunk staged at 3.9 s; the acceptance at 12.3 s; "Verification: not checked", because no diagnostics for `src/invoice.js` arrived after the acceptance, though a language service is attached to the file, at 27.3 s; the approval of `Task: test` (allow once, from the dialog) at 28.6 s; and "Checks passed: test (0.9s)" at 29.5 s.

What this shows and what it does not:

- It shows Onyx's project check running and passing on an accepted real-model inline edit, on a packaged build, in a window that used nothing else. It is one attempt, not a rate: the first run got a usable proposal in one attempt of three.
- The diagnostics half of verification said "not checked" on this JavaScript file. Nothing here shows diagnostics verification examining an accepted edit.
- The model's name comes from the runtime, which listed only `qwen2.5-coder:7b` (`runtimeModels` in the record), and from the Compute view in the last frame. The journal names only `onyx:auto`.
- It was taken with the script's driver and a fresh profile. The clean install's steps 4 and 5 ([RUNBOOK-clean-install.md](./RUNBOOK-clean-install.md)) on the signed candidate have not been run.

## Advisories

### Upstream VS Code security advisories

Onyx is on upstream 1.147.0 (DEC-05) and has merged no upstream release since. Upstream published these advisories, fixed in 1.149.1, whose affected range includes 1.147.0 (`gh api repos/microsoft/vscode/security-advisories`, read on 2026-12-23). No upstream fix has been backported. The details are in each public advisory; none is repeated here.

| Advisory | Area | Disposition |
|---|---|---|
| [GHSA-r9cv-jv78-67q5](https://github.com/microsoft/vscode/security/advisories/GHSA-r9cv-jv78-67q5) | Markdown preview | **open blocker**: the markdown extension ships |
| [GHSA-x468-fqwv-r2vp](https://github.com/microsoft/vscode/security/advisories/GHSA-x468-fqwv-r2vp) | terminal suggestions | **open blocker**: `terminal-suggest` ships |
| [GHSA-69r7-f49h-xw5p](https://github.com/microsoft/vscode/security/advisories/GHSA-69r7-f49h-xw5p) | terminal suggestions | **open blocker**: `terminal-suggest` ships |
| [GHSA-79rc-jp25-34c5](https://github.com/microsoft/vscode/security/advisories/GHSA-79rc-jp25-34c5) | upstream agent network policy | **open**: whether Onyx's own endpoint classification and network tools share the affected code was not established |
| [GHSA-7qfr-jccp-vwq6](https://github.com/microsoft/vscode/security/advisories/GHSA-7qfr-jccp-vwq6) | the Create and Run Task tool | not applicable: Onyx's tool contract excludes `createAndRunTask` (`src/vs/workbench/contrib/onyx/common/onyxToolContract.ts`), and the packaged smoke records the eight tools the model is offered |

The earlier advisories, fixed in 1.145.3 and before, have affected ranges that end below 1.147.0.

### Dependencies

`pnpm audit --prod --json`, run on 2026-12-23 on `11f5765fc2f` (the repository's dependency audit; the committed record [`dependency-audit.json`](./progress/dependency-audit.json) is the run of 2026-11-22): 94 advisories (2 critical, 45 high, 36 moderate, 11 low) across 962 dependencies. Onyx added no dependency to upstream's: `package.json` declares the same dependencies as upstream 1.147.0, and `pnpm-lock.yaml` is byte for byte upstream 1.147.0's (compared on 2026-12-23). Which apply to what Onyx ships was decided from the packaged build of `12c719ce566`: the packages in its `node_modules.asar`, the built-in extensions it contains, and which of the application's own modules (`out/`) load each package.

Not applicable, because the code is not in the packaged app: everything under `extensions/copilot` (both critical advisories, `proxy-addr` and `cross-spawn`, and the MCP SDK, `express`, `body-parser`, `hono` and the rest; the extension is excluded from the bundle), and everything under `test/` and `.vscode/`.

What ships:

| Package | Advisories | Where it is loaded | Fixed upstream by 1.151.1 | Disposition |
|---|---|---|---|---|
| `undici` 7.29.1 | 4 high (one is TLS certificate validation), 4 moderate | the extension host, through `@vscode/proxy-agent` | yes (7.30.5) | **open blocker**: shipped, loaded, and affects transport security for extensions' requests |
| `tar` 7.5.22 | 22 high, 1 moderate (archive extraction) | the Agent Host, which Onyx does not start (C-27, the packaged smoke), and upstream dictation's runtime install (dictation is off by default in Onyx), which extracts an archive downloaded from upstream's servers | one of them (7.5.24) | accepted for the alpha: neither path extracts an archive a user or a repository supplies. Revisit with the dictation question in [SUPPORT.md](./SUPPORT.md#what-local-covers-and-what-it-does-not) |
| `ws` 7.5.11, 8.21.0 | 2 high (denial of service by a WebSocket peer) | the shared process and the Agent Host | yes (7.5.14, 8.23.1) | accepted for the alpha: it needs a hostile WebSocket peer, and no supported workflow connects to one. Fixed by an upstream merge |
| `zod` 3.25.76, 4.4.3 | 1 high (memory) | the Agent Host only | no | not applicable: the Agent Host is not started |
| `axios` 1.20.0, `follow-redirects` 1.16.1, `uuid` 3.4.0 | 2 high, 1 moderate | Remote Tunnels (`@microsoft/dev-tunnels-*`) in the shared process | `follow-redirects` only | accepted for the alpha: tunnels need the user to turn them on and sign in, and are not in the supported workflow |
| `ip-address` 10.7.2 | 1 moderate | a SOCKS proxy, when one is configured | yes | accepted: moderate, and only with a SOCKS proxy |
| `@anthropic-ai/sdk` 0.82.0 | 1 moderate | no module of the application's own code imports it | no | accepted: moderate, and not loaded by the application's code |
| `dompurify` 3.4.16, 3.4.17 (markdown notebook renderer, mermaid) | 1 high, 1 moderate, 3 low | the markdown extension's notebook renderer; mermaid diagrams | yes (3.5.0) | not applicable: each concerns a sanitizer option (`SAFE_FOR_TEMPLATES`, `IN_PLACE`, an XHTML parser type) that the renderer's options do not set (`extensions/markdown-language-features/notebook/index.ts`) and that mermaid 12.2.0's distribution does not set. Fixed by an upstream merge |
| `es-toolkit` 1.46.1 (mermaid) | 1 high | mermaid | no | not applicable: the affected function is not in the shipped mermaid bundle (searched in the packaged extension for it) |
| `markdown-it` 14.3.2 | 1 high, 1 low (slow rendering) | the markdown extension | yes (14.3.3) | accepted: a slow render of a crafted file the user opens. Fixed by an upstream merge |
| `domutils` 3.2.2, `css-what` 6.1.0 | 2 high, 7 moderate (slow or deep parsing) | the markdown language server's HTML parsing | no | accepted: a slow parse of a crafted file the user opens |
| `@azure/msal-node` 5.4.0 | 1 high | the Microsoft authentication extension, only when the user signs in with a Microsoft account | no (5.4.3 is still in the affected range) | accepted for the alpha: no supported workflow signs in |
| `image-size` 1.0.2 (Emmet) | 1 high (a crafted image hangs the parser) | Emmet's image-size command | no | accepted: runs only on an image the user points it at |
| `minimatch`, `semver`, `katex` | 4 moderate, 1 low | language clients, the TypeScript extension, markdown math | partly | accepted: moderate or low, on patterns and versions from the user's own files |

Fixing the open ones means merging upstream 1.151.1 or later (DEC-05), or overriding the versions in the lockfile, which changes the dependency set and is the owner's decision.

## Release blockers

| Blocker | Status on 2026-12-23 | Evidence |
|---|---|---|
| User data lost | no known instance. Not yet observed by anyone outside the project: the pilot has not run | the conflict and reload cases of `onyxChangeSetService.test.ts`; `run-replace-check.mts` in gate 5 ([UPDATING.md](./UPDATING.md)) |
| An edit applied without acceptance | no known instance | C-03 in [CLAIMS.md](./CLAIMS.md) (`onyxChangeSetService.test.ts`, `onyxChangeSet.test.ts`); the end-to-end suite asserts it on every CI run and in the soak |
| Required verification failing | CI and the packaged smoke pass at `11f5765fc2f`. **Gate 5 does not pass** (six checks that need the owner), and the gates have not been rerun on the build of `12c719ce566`. **Fixed**: an inline edit accepted in a window that had used only ⌘I got no verification and no project check on the packaged build of `96e37c88b26` (found on 2026-12-23). #71 fixed it, and on the packaged build of `b0de540a4c3` the same script's first attempt got "Checks passed" | the runs above; [STATE.md](./progress/STATE.md); [`accept-verify.json`](./progress/accept-verify.json), [`accept-verify-b0de540a4c3/accept-verify.json`](./progress/accept-verify-b0de540a4c3/accept-verify.json) and the section above |
| Signing or clean install unverified | **open, BLOCKED on the owner**: no Developer ID, no notarization, no clean install, no uninstall check on a clean Mac | [RELEASING.md](./RELEASING.md), "What only the owner can do" |
| Important inherited advisories without a disposition | every advisory above has one. **Open blockers**: `undici`, and the upstream advisories for the markdown preview and terminal suggestions (three); one more (agent network policy) is open until its reach is established | the tables above |

The alpha is not releasable until the open rows are closed.
