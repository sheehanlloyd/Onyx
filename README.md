<p align="center">
  <img src="docs/images/onyx-icon.png" width="96" alt="Onyx" />
</p>

<h1 align="center">Onyx</h1>

<p align="center">
  <b>A local-first AI code editor for macOS.</b><br/>
  By default, models run on this Mac.
</p>

<p align="center">
  <a href="docs/SUPPORT.md">What is supported</a> ·
  <a href="docs/SUPPORT.md#tool-capability-contract-b3-dec-03">What the agent can do</a> ·
  <a href="#research">Research</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="docs/ROADMAP.md">Status</a>
</p>

**Experimental alpha, not released** ([how to get it](#download)).

**Where it stands.** With the pinned 7B model on 2026-12-02, the editor's default agent protocol solved 0 of 33 test-scored tasks and edit-first solved 13, one run per task and arm. A later study, on 26 held-out bug-fix tasks from four public Python repositories, gave the same 7B 78 runs per protocol. It solved none under either agent protocol and six runs under a single request with no tools; none of the differences is conclusive, and it is one model on one machine ([results](docs/research/2026-12-23-bugfix-study/held-out/README.md)). Whether the product should keep recommending these two models for agent work is an open question ([docs/SUPPORT.md](docs/SUPPORT.md)).

## The problem

A language model writes an edit as text. Something else has to decide where that text lands in a file, whether a command the model suggests may run, and whether the result works. When a small model runs on your own laptop, none of those three can be assumed. In this project's measurements the failure that showed up first was earlier still: under the editor's default protocol the 7B model's runs did not reach a staged edit. It read files and answered in prose, or its edit call was rejected for its arguments, so there was nothing for the editor to place or refuse. On the two tasks that `compare-protocols.mts` prints by default, its recorded default-protocol run read the file and answered in prose.

## What Onyx contributes

Onyx is a fork of [Code - OSS](https://github.com/microsoft/vscode) with an agent added. The fork's own work is the four things below, and the rest of the editor is upstream's ([docs/FORK.md](docs/FORK.md)).

What a model writes is a proposal, drawn with dashed rules beside the lines it would replace (in pencil), and it reaches your project only when you accept a hunk. Accepted work is drawn solid (in ink). An accepted hunk changes your editor buffer, and the file on disk changes when you save; a proposed new file is the exception, and accepting it creates the file on disk at once. A proposal is shown where it would land. It is placed only where its quoted text matches your file exactly, once; otherwise it is refused and your file is untouched.

Every shell command the agent proposes asks before it runs, with Run Once or Deny. An approved command runs with your privileges and is not sandboxed.

The research lab records each run so that three outcomes can be told apart: what the model said, whether an edit was staged, and whether the task's tests passed afterwards.

The evaluation was registered before its data existed, and its negative results are kept next to the positive ones. Onyx can also score the models you give it on tasks taken from your own git history (`Onyx: Measure Models for This Repository`); on the packaged build, that command has been run against the test suite's mock runtime and not against a real model ([docs/SUPPORT.md](docs/SUPPORT.md)).

## Status

It is tested on one reference machine, an Apple M4 Pro with 24 GB, with Ollama and two pinned models ([what is supported](docs/SUPPORT.md)). Status in one place: [docs/ROADMAP.md](docs/ROADMAP.md).

## What it looks like

The model in the picture below is a real one. It is the inline edit (⌘I) of `qwen2.5-coder:7b` on Ollama, recorded on 2026-12-18 from the packaged build, one frame a second played at two frames a second.

![The inline edit: the instruction, the streaming line, and the proposal shown under the lines it would replace](docs/images/onyx-demo.gif)

The next picture is the same model, `qwen2.5-coder:7b` on Ollama 0.33.0, with the same script run twice on 2026-12-23. Each run allowed at most three attempts, a limit set before its first attempt, and stopped at the first success. **The first run**, on the packaged build of `96e37c88b26`: one attempt of three got a proposed hunk, which was accepted with ⌘Enter and saved, and the task's test (`node --test`) failed before the edit and passed after it when the script ran it outside the app. Onyx's own check after an acceptance did not run on that build. The other two attempts got no usable edit in 120 s ([`docs/progress/accept-verify.json`](docs/progress/accept-verify.json)). **The second run**, on the packaged build of `b0de540a4c3`, which fixes that check: the first attempt succeeded, so attempts 2 and 3 were not run. ⌘I on `invoiceTotal` got one proposed hunk 7 s after the request. The hunk was accepted with ⌘Enter and the file saved. Onyx asked to run the project check, Run Once was clicked, and the run's timeline said "Checks passed: test (0.9s)". The script's own `node --test` also passed afterwards. Onyx's diagnostics check of the same acceptance said "not checked", because no diagnostics arrived for the file ([`docs/progress/accept-verify-b0de540a4c3/`](docs/progress/accept-verify-b0de540a4c3/accept-verify.json), with that attempt's journal). The picture is the second run: the request, the hunk, the acceptance, the check's approval dialog and the test task's output (2 passed). The "Checks passed" note is in the record, not legible in the frames. 33 frames over roughly 45 s, played at two frames a second:

![The inline edit on invoiceTotal: the instruction, one proposed hunk that skips items whose quantity is not positive, the hunk accepted into the file, the dialog asking to run the project check, the test task passing in the terminal, and the Control Plane](docs/images/onyx-accept-verify.gif)

Asked for a change through the agent, the same model ended its run with no proposal on 2026-12-18 ([docs/KNOWN-FAILURES.md](docs/KNOWN-FAILURES.md) has the screenshot).

The picture of Onyx Changes with dashed gold proposals and one solid accepted hunk is scripted. Its model is the end-to-end suite's mock, not a real one:

![Onyx Changes: two proposed hunks with dashed gold rules beside the lines they would replace, and one accepted hunk drawn solid](docs/images/onyx-changes.png)

Where each picture came from is in [docs/images/MANIFEST.md](docs/images/MANIFEST.md). The full feature list, with screenshots, is in [docs/FEATURES.md](docs/FEATURES.md), and [docs/COMPARISON.md](docs/COMPARISON.md) compares Onyx with Cline, Zed, VS Code with your own model, Void and Continue, task by task.

## Quick inspect

You need Node 24 and a clone. You do not need `pnpm install`, a build, or a model.

```bash
node test/onyx/lab/compare-protocols.mts
```

This prints two tasks, and for each one two recorded runs of the 7B: one under the default protocol and one under edit-first, with the tool calls, the staged patch and the test result of each. Give a task id to see another task. For the two tasks it prints by default, edit-first succeeded on one and failed on the other.

The audit command needs a full history (not a shallow clone) and `pnpm install` once:

```bash
node test/onyx/reproduce.mts
```

It regenerates and compares every table, number and figure of the research report from committed data. `node test/onyx/lab/make-report.mts --check --skip-analyses` is a lighter check that needs a full history and no install. Which command needs what, from a fresh clone: [docs/research/REVIEWER-CHECKS.md](docs/research/REVIEWER-CHECKS.md).

## Build and install

<a id="download"></a>There is no download yet. The first release, `v0.1.0-alpha.1`, will be one signed, notarized disk image for Apple-silicon Macs, attached to the GitHub Release with its SHA-256, and an unsigned one will not be published. The signing path has never been run, so no notarized build exists. How a release is made: [docs/RELEASING.md](docs/RELEASING.md). Updating, rolling back and uninstalling are manual: [docs/UPDATING.md](docs/UPDATING.md).

To build from source you need Node 24.22.1 or a newer 24.x and the pnpm version that `package.json` pins.

```bash
git clone https://github.com/sheehanlloyd/Onyx.git && cd Onyx
corepack enable pnpm
# GIT_LFS_SKIP_SMUDGE=1 skips Git LFS downloads, which a build does not need.
# The lockfile is frozen so that pnpm cannot rewrite pnpm-lock.yaml.
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run compile
./scripts/code.sh
```

The command asks for the frozen lockfile twice, by environment variable and by flag, as the checked command in [docs/BUILDING.md](docs/BUILDING.md) does. You also need a local model runtime. The supported one is Ollama, with the two pinned models, at the versions in [docs/SUPPORT.md](docs/SUPPORT.md):

```bash
ollama pull qwen2.5-coder:7b
ollama pull qwen2.5-coder:1.5b
```

On first run Onyx probes the default local addresses for a runtime. The install and the compile passed from a fresh worktree on the reference machine on 2026-12-23; that is not a clean machine, and the clean-machine check has not been run ([docs/RUNBOOK-clean-install.md](docs/RUNBOOK-clean-install.md)). More detail, including that check and the application bundle: [docs/BUILDING.md](docs/BUILDING.md).

## Architecture

New code lives in `src/vs/platform/onyxRuntime/` (logic and Node services), `src/vs/workbench/contrib/onyx/` (the product surface) and `test/onyx/` (mocks, the end-to-end harness, the lab and the benchmarks). Upstream files carry only small, listed edits. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes the structure and [docs/FORK.md](docs/FORK.md) lists what is upstream's and what is Onyx's.

## Research

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/research-glance-dark.svg">
  <img alt="Each registered hypothesis with its threshold, its measured value and interval, and its verdict; below, the share of runs with a staged edit and of runs that solved the task under each tool-call protocol, for two models scored by line overlap and three scored by tests (Amendment 6)" src="docs/images/research-glance-light.svg">
</picture>

Onyx treats the model as an untrusted component and measures it, on one Mac with Ollama. The full account is [REPORT.md](docs/research/REPORT.md); the errata, amendments, intervals and hypothesis numbers are there and in [docs/research/VERDICTS.md](docs/research/VERDICTS.md).


One study ran the 7B and the 14B on 33 held-out tasks written for this project, scoring each attempt by running the task's tests, under three tool-call protocols: the editor's default; repaired text, which repairs a tool call written as prose; and edit-first, which accepts no answer until an edit is staged. Under those three the 7B solved none, 10 and 13 of the 33, and the 14B 14, 16 and 13. Those 13 span five of the eleven task families.

With the editor's standard protocol the 7B staged an edit in 0 of 40 runs ([REPORT.md](docs/research/REPORT.md), section 6.11). That campaign ran before the prompt and edit-path changes of 2026-11-26. A staged edit is not a solved task.

The default protocol is unchanged; for one request at a time, a 7B user can choose Try Edit-First for This Request. On the held-out tasks above the 7B solved more under edit-first than under the default protocol, one run each on one machine ([docs/SUPPORT.md](docs/SUPPORT.md)).

The other study took tasks from two real repositories. 0 of 3,739 attempts reproduced the author's change, counting two superseded campaigns. All of those campaigns ran before the harness changes of 2026-11-26 and 2026-12-01. That score leaves open how many alternative fixes would have passed the tests. Neither study shows that the agent is useful with small local models.

A later study used real bug fixes from four public Python repositories (Python-Markdown, cachetools, simplejson and tomli), each scored by the upstream tests. It ran only the 7B, on one machine and one runtime, on 26 held-out tasks with three runs per task under each protocol, and was registered before any run. The editor's default protocol and edit-first each solved none of their runs; under the default, no run proposed an edit. A single request with no tools solved six runs, on three of the 26 tasks, from four distinct replies. Repaired text, run as an exploratory arm, solved none. No comparison is conclusive, and two of them are at a floor of no solves, which does not show that the protocols are equal. By the study's own rule the product keeps its default, the 7B is not recommended for agent edits, and the next step is the 14B under the same protocol. The counts were recounted by a separate script, and the account is on the [results page](docs/research/2026-12-23-bugfix-study/held-out/README.md).

Of the ten registered hypotheses, two are supported, one is refuted and seven are inconclusive. The two supported results are narrow: repeated agent runs at temperature zero with a fixed seed were identical (160 of 160 repetitions), and a cache-aware way of dropping old context re-processed fewer prompt tokens (by an estimate from timing) than dropping the oldest first, although its success condition was met with no eviction occurring and no run succeeding.

Outside-user usability has not been measured. The pilot kit is in [docs/pilot/](docs/pilot/README.md), and nobody has been contacted.

Raw benchmark results are under [docs/benchmarks/](docs/benchmarks/README.md), for example [report.json](docs/benchmarks/2026-11-24/report.json).

### Registered wording

These two blocks are generated from the research records and checked by `make-report.mts`, so they stay as written.

<!-- generated:outcome-tally -->
Two of the ten hypotheses are supported, one is refuted and seven are inconclusive. H-1 is counted as refuted under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 1); H-3 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2); H-5 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2).
<!-- /generated:outcome-tally -->

<!-- generated:protocol-by-tests -->
Scored by running each task's tests on original tasks (Amendment 6, held-out half), the 7B solved 0, 10 and 13 of 33 under those three protocols, the 14B 14, 16 and 13, and the 1.5B 0, 0 and 1. The registered decision rule ends inconclusive at a floor, because the 1.5B solved too few, so the product keeps its default protocol (REPORT.md, section 6.13). The protocol mattered for the 7B and little for the 14B. Each run is single, and the 33 held-out tasks are 11 template families of three; resampling whole families widens the 7B's leads to [0.091, 0.545] and [0.121, 0.667].
<!-- /generated:protocol-by-tests -->

## Limits

- The agent's usefulness with small local models is not established. No model reproduced a real task in any campaign on real commits, and for the 7B the product's default protocol staged the fewest edits. [The roadmap](docs/ROADMAP.md) has the account.
- A test that plants known defects in the harness caught 37 of 41 of them in its registered run, which counts as a miss under its registered rule (hypothesis H-1; [REPORT.md](docs/research/REPORT.md)). An edit-first run also failed its test on the second default task (`roman-numerals-1`).
- The measurements come from one machine and one runtime, with four models (`qwen2.5-coder` at 1.5B, 7B and 14B, and `llama3.2` at 3B), two real repositories and a third made for the project. Nothing here is shown to hold on other hardware, on larger models or on LM Studio.
- "Verified" is narrow. It means diagnostics for the file arrived after you accepted a hunk and showed no problems, or no new ones. A clean edit to a clean file usually reads "not checked".
- Extension signatures are not verified ([docs/SUPPORT.md](docs/SUPPORT.md)).

Failures seen in this repository's own testing are listed in [docs/KNOWN-FAILURES.md](docs/KNOWN-FAILURES.md).

## Who built it

Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). The maintainer set the direction and requirements, reviewed and accepted the changes, and is responsible for every claim made here. The code Onyx added is in the folders named under Architecture; the rest is upstream's ([docs/FORK.md](docs/FORK.md)).

## Documentation

[docs/README.md](docs/README.md) is the index. The pages most readers want:

| Page | What it covers |
|---|---|
| [docs/SUPPORT.md](docs/SUPPORT.md) | What is supported, the tool list and its gates, measured budgets |
| [docs/FEATURES.md](docs/FEATURES.md) | Every feature, with screenshots |
| [docs/ROADMAP.md](docs/ROADMAP.md) | The one status page: what is done, what is waiting and what is not planned |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the editor and the agent are built |
| [docs/research/REPORT.md](docs/research/REPORT.md) | The research report |
| [docs/UPDATING.md](docs/UPDATING.md) | Update, roll back and uninstall |

## Help, contributing, licence

Open an issue at [github.com/sheehanlloyd/Onyx/issues](https://github.com/sheehanlloyd/Onyx/issues). Say which model and runtime you used. Report security problems privately, as [.github/SECURITY.md](.github/SECURITY.md) describes. To contribute, read [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md); behaviour that Onyx did not change belongs upstream. The source code is MIT licensed ([LICENSE.txt](LICENSE.txt), [NOTICE.md](NOTICE.md)). The name, the word mark and the logo are not licensed with the code; [docs/TRADEMARK.md](docs/TRADEMARK.md) says what you may do with them. To cite the project, use [CITATION.cff](CITATION.cff).
