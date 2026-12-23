<p align="center">
  <img src="docs/images/onyx-icon.png" width="96" alt="Onyx" />
</p>

<h1 align="center">Onyx</h1>

<p align="center">
  <b>Your machine. Your code. Your call.</b><br/>
  A local-first AI code editor for macOS. By default, models run on this Mac.
</p>

<p align="center">
  <a href="#download"><b>Download</b></a> ·
  <a href="docs/SUPPORT.md">What is supported</a> ·
  <a href="docs/SUPPORT.md#tool-capability-contract-b3-dec-03">What the agent can do</a> ·
  <a href="#research">Research</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="docs/ROADMAP.md">Status</a>
</p>

**Experimental alpha, not released.** There is [no download yet](#download), so [build from source](#build-and-install).

## The problem

A language model writes an edit as text. Something else has to decide where that text lands in a file, whether a command the model suggests may run, and whether the result works. When a small model runs on your own laptop, none of those three can be assumed, and in this project's measurements the first one failed most often. Under the editor's default protocol the 7B model never got an edit staged in the runs of that comparison (the count is under Research). On the two tasks that `compare-protocols.mts` prints by default, its recorded default-protocol run read the file and answered in prose.

## What Onyx contributes

Onyx is a fork of [Code - OSS](https://github.com/microsoft/vscode) with an agent added. The fork's own work is the four things below, and the rest of the editor is upstream's ([docs/FORK.md](docs/FORK.md)).

What a model writes is a proposal, drawn in pencil, and reaches your editor buffer (for a new file, the disk) only when you accept a hunk. What you accept is drawn in ink. An accepted hunk changes your editor buffer, and the file on disk changes when you save; a proposed new file is the exception, and accepting it creates the file on disk at once. A proposal is drawn where it would land. It is placed only where its quoted text matches your file exactly, once; otherwise it is refused and your file is untouched.

Every shell command the agent proposes asks before it runs, with Run Once or Deny. An approved command runs with your privileges and is not sandboxed.

The research lab records each run so that three outcomes can be told apart: what the model said, whether an edit was staged, and whether the task's tests passed afterwards.

The evaluation was registered before its data existed, and its negative results are kept next to the positive ones. Onyx measures the models you give it: a one-minute measurement on your Mac, then scores on tasks from your own git history.

## Status

Build from source to try it. It is tested on one reference machine, an Apple M4 Pro with 24 GB, with Ollama and two pinned models ([what is supported](docs/SUPPORT.md)). Status in one place: [docs/ROADMAP.md](docs/ROADMAP.md).

## What it looks like

The model in the picture below is a real one. It is the inline edit (⌘I) of `qwen2.5-coder:7b` on Ollama, recorded from the packaged build of `12c719ce566`, one frame a second played at two frames a second.

![The inline edit: the instruction, the streaming line, and the proposal shown under the lines it would replace](docs/images/onyx-demo.gif)

The same model asked for a change through the agent often ended with no proposal. This frame is from the same build and capture script:

![The agent request to the 7B ended with no proposed changes](docs/images/onyx-agent-attempt.png)

The picture of Onyx Changes with dashed gold proposals and one solid accepted hunk is scripted. Its model is the end-to-end suite's mock, not a real one:

![Onyx Changes: two proposed hunks with dashed gold rules beside the lines they would replace, and one accepted hunk drawn solid](docs/images/onyx-changes.png)

Where each picture came from is in [docs/images/MANIFEST.md](docs/images/MANIFEST.md). The full feature list, with screenshots, is in [docs/FEATURES.md](docs/FEATURES.md), and [docs/COMPARISON.md](docs/COMPARISON.md) compares Onyx with Cline, Zed, VS Code with your own model, Void and Continue, task by task.

## Quick inspect

You need Node 24 and a clone. You do not need `pnpm install`, a build, or a model.

```bash
node test/onyx/lab/compare-protocols.mts
```

This prints two recorded runs of the 7B on the same task, one under the default protocol and one under edit-first, with the tool calls, the staged patch and the test result of each. Give a task id to see another task. The two tasks it prints by default are an edit-first success and an edit-first failure.

The audit command needs a full history (not a shallow clone) and `pnpm install` once:

```bash
node test/onyx/reproduce.mts
```

It regenerates and compares every table, number and figure of the research report from committed data. `node test/onyx/lab/make-report.mts --check --skip-analyses` is a lighter check that needs a full history and no install. Which command needs what, from a fresh clone: [docs/research/REVIEWER-CHECKS.md](docs/research/REVIEWER-CHECKS.md).

## Build and install

<a id="download"></a>There is no download yet. The first release, `v0.1.0-alpha.1`, will be one signed, notarized disk image for Apple-silicon Macs, attached to the GitHub Release with its SHA-256, and an unsigned one will not be published. The signing path has never been run, so no notarized build exists. How a release is made: [docs/RELEASING.md](docs/RELEASING.md). Updating, rolling back and uninstalling are manual: [docs/UPDATING.md](docs/UPDATING.md).

You need Node 24.22.1 or a newer 24.x and the pnpm version that `package.json` pins.

```bash
git clone https://github.com/sheehanlloyd/Onyx.git && cd Onyx
corepack enable pnpm
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run compile
./scripts/code.sh
```

Install with the frozen lockfile: an unfrozen `pnpm install` can rewrite `pnpm-lock.yaml`. You also need a local model runtime. The supported one is Ollama with `qwen2.5-coder:7b` and `qwen2.5-coder:1.5b`, at the versions in [docs/SUPPORT.md](docs/SUPPORT.md). On first run Onyx probes the default local addresses for a runtime. The install and the compile passed from a fresh worktree on the reference machine on 2026-12-23; that is not a clean machine, and the clean-machine check has not been run ([docs/RUNBOOK-clean-install.md](docs/RUNBOOK-clean-install.md)). More detail, including that check and the application bundle: [docs/BUILDING.md](docs/BUILDING.md).

## Architecture

New code lives in `src/vs/platform/onyxRuntime/` (logic and Node services), `src/vs/workbench/contrib/onyx/` (the product surface) and `test/onyx/` (mocks, the end-to-end harness, the lab and the benchmarks). Upstream files carry only small, listed edits. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes the structure and [docs/FORK.md](docs/FORK.md) lists what is upstream's and what is Onyx's.

## Research

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/research-glance-dark.svg">
  <img alt="Each registered hypothesis with its threshold, its measured value and interval, and its verdict; below, the share of runs with a staged edit and of runs that solved the task under each tool-call protocol, for two models scored by line overlap and three scored by tests (Amendment 6)" src="docs/images/research-glance-light.svg">
</picture>

Onyx treats the model as an untrusted component and measures it. Ten hypotheses were registered with their thresholds before their data existed ([PREREGISTRATION.md](docs/research/PREREGISTRATION.md)), and two later errata say where a reported outcome departs from the registered rule. [docs/research/VERDICTS.md](docs/research/VERDICTS.md) lists every hypothesis with its rule, its outcome file and its final verdict, [docs/research/NOTE.md](docs/research/NOTE.md) is a two-page summary, and [REPORT.md](docs/research/REPORT.md) is the full account.

<!-- generated:outcome-tally -->
Two of the ten hypotheses are supported, one is refuted and seven are inconclusive. H-1 is counted as refuted under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 1); H-3 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2); H-5 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2).
<!-- /generated:outcome-tally -->

Three kinds of result are kept apart, because they answer different questions. Simulated integrity episodes check the harness's guarantees and are not coding tasks. Test-scored effectiveness asks whether a model's change passes the task's tests. Exact reproduction on real commits asks whether an attempt matches the original change.

The first study scored each attempt by running the task's tests, on 33 held-out tasks written for this project. It compared three tool-call protocols: the product's own constrained envelope (the default); repaired text, which recognises a tool call written as prose and repairs it; and edit-first, the envelope without an answer action until an edit is staged.

<!-- generated:protocol-by-tests -->
Scored by running each task's tests on original tasks (Amendment 6, held-out half), the 7B solved 0, 10 and 13 of 33 under those three protocols, the 14B 14, 16 and 13, and the 1.5B 0, 0 and 1. The registered decision rule ends inconclusive at a floor, because the 1.5B solved too few, so the product keeps its default protocol (REPORT.md, section 6.13). The protocol mattered for the 7B and little for the 14B. Each run is single, and the 33 held-out tasks are 11 template families of three; resampling whole families widens the 7B's leads to [0.091, 0.545] and [0.121, 0.667].
<!-- /generated:protocol-by-tests -->

Those 13 span five of the eleven task families. With the editor's standard protocol the 7B staged an edit in 0 of 40 runs ([REPORT.md](docs/research/REPORT.md), section 6.11). A staged edit is not a solved task.

Edit-first is a tool-call protocol that accepts no answer from the model until it has staged an edit. The default protocol is unchanged; for one request at a time, a 7B user can choose Try Edit-First for This Request. On the held-out tasks above the 7B solved more under edit-first than under the default protocol, one run each on one machine ([docs/SUPPORT.md](docs/SUPPORT.md)).

The second study took tasks from two real repositories. 0 of 3,739 attempts reproduced the author's change, counting two superseded campaigns. That score leaves open how many alternative fixes would have passed the tests. Neither study shows that the agent is useful with small local models.

Outside-user usability has not been measured. The pilot kit is in [docs/pilot/](docs/pilot/README.md), and nobody has been contacted.

Raw benchmark results are under [docs/benchmarks/](docs/benchmarks/README.md), for example [report.json](docs/benchmarks/2026-11-24/report.json).

## Limits

- The agent's usefulness with small local models is not established. No model reproduced a real task in any campaign on real commits, and for the 7B the product's default protocol staged the fewest edits. [The roadmap](docs/ROADMAP.md) has the account.
- The failures sit beside the result: an edit-first run still failed its test on the second default task (`roman-numerals-1`), and the registered mutation test killed 37 of 41 mutants by seeded campaign, so H-1 is not supported as registered.
- The measurements come from one machine, one runtime, four models from 1.5B to 14B and three repositories. Nothing here is shown to hold on other hardware, on larger models or on LM Studio.
- "Verified" is narrow. It means diagnostics for the file arrived after you accepted a hunk and showed no problems, or no new ones. A clean edit to a clean file usually reads "not checked".
- Extension signatures are not verified ([docs/SUPPORT.md](docs/SUPPORT.md)).

Failures seen in this repository's own testing are listed in [docs/KNOWN-FAILURES.md](docs/KNOWN-FAILURES.md).

## Who built it

<!-- Owner to confirm or replace: this sentence has no claims-ledger entry. -->
Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). The maintainer set the direction and requirements, reviewed and accepted the changes, and is responsible for every claim made here.

[Owner slot: the maintainer's own contribution, in specific terms. Candidates from the public history, each for the owner to confirm or replace, are in [docs/OWNERSHIP.md](docs/OWNERSHIP.md).]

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
