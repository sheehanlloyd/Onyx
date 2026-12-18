<p align="center">
  <img src="docs/images/onyx-icon.png" width="96" alt="Onyx" />
</p>

<h1 align="center">Onyx</h1>

<p align="center">
  <b>Your machine. Your code. Your call.</b><br/>
  A local-first AI code editor for macOS. By default, models run on this Mac.
</p>

<p align="center"><b>The model proposes. You decide.</b></p>

<p align="center">
  <a href="#download"><b>Download</b></a> ·
  <a href="docs/SUPPORT.md">What is supported</a> ·
  <a href="docs/SUPPORT.md#tool-capability-contract-b3-dec-03">What the agent can do</a> ·
  <a href="#research">Research</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="docs/ROADMAP.md">Status</a>
</p>

<p align="center">
  <img src="docs/images/onyx-changes.png" alt="Onyx Changes: two proposed hunks with dashed gold rules beside the lines they would replace, and one accepted hunk drawn solid" width="900" />
</p>

<p align="center"><sub>Proposals in pencil. Accepted work in ink. The packaged build at the moment one hunk is accepted. The model in this picture is the test suite's scripted mock, not a real one (<code>docs/images/MANIFEST.md</code>).</sub></p>

Onyx is a code editor for macOS with an AI agent in it. What a model writes is a proposal, drawn in pencil, and reaches your file only when you accept a hunk. What you accept is drawn in ink. Every shell command the agent proposes asks before it runs.

**Status: experimental alpha, not yet released.** There is [no download yet](#download), so [build from source](#building-from-source). Onyx is a fork of [Code - OSS](https://github.com/microsoft/vscode). One reference machine, an Apple M4 Pro with 24 GB, with Ollama and two pinned models ([what is supported](docs/SUPPORT.md)).

Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). The maintainer set the direction and requirements, reviewed and accepted the changes, and is responsible for every claim made here.

## Features

- Edits are proposals. A model's edit is staged in Onyx Changes and is written to your file only when you accept a hunk. It is placed only where its quoted text matches your file exactly, once; otherwise it is refused and your file is untouched.
- Commands ask. Every shell command the agent proposes asks before it runs, with Run Once or Deny. An approved command runs with your privileges.
- Models run on this Mac. By default, models run on this Mac. Onyx measures the models you give it: a one-minute measurement on your Mac, then scores on tasks from your own git history.
- It is a fork of Code - OSS, so the editor, the language features and the extension host are the ones you know. Extensions come from Open VSX.

The default protocol is unchanged; for one request at a time, a 7B user can choose Try Edit-First for This Request. It rests on the test-scored study only: on this project's 33 held-out tasks the 7B solved 0 with the default protocol and 13 with edit-first, one run each on one machine ([docs/SUPPORT.md](docs/SUPPORT.md)). The test-scored study is described under [Research](#research).

The full list, with screenshots, is in [docs/FEATURES.md](docs/FEATURES.md). [docs/COMPARISON.md](docs/COMPARISON.md) compares Onyx with Cline, Zed, VS Code with your own model, Void and Continue, task by task.

## Download

There is no download yet. The first release, `v0.1.0-alpha.1`, will be one signed, notarized disk image for Apple-silicon Macs, attached to the GitHub Release with its SHA-256, and an unsigned one will not be published. The signing path has never been run, so no notarized build exists. How a release is made, and what the owner still has to do: [docs/RELEASING.md](docs/RELEASING.md). Updating, rolling back and uninstalling are manual: [docs/UPDATING.md](docs/UPDATING.md).

## Building from source

You need Node 24.22.1 or a newer 24.x and the pnpm version that `package.json` pins.

```bash
git clone https://github.com/sheehanlloyd/Onyx.git && cd Onyx
corepack enable pnpm
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run compile
./scripts/code.sh
```

Install with the frozen lockfile: an unfrozen `pnpm install` can rewrite `pnpm-lock.yaml`. You also need a local model runtime. The supported one is Ollama with `qwen2.5-coder:7b` and `qwen2.5-coder:1.5b`, at the versions in [docs/SUPPORT.md](docs/SUPPORT.md). On first run Onyx probes the default local addresses for a runtime. These steps have not been run on a clean machine ([docs/RUNBOOK-clean-install.md](docs/RUNBOOK-clean-install.md)). More detail, including the application bundle: [docs/BUILDING.md](docs/BUILDING.md).

## Research

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/research-glance-dark.svg">
  <img alt="Each registered hypothesis with its threshold, its measured value and interval, and its verdict; below, the share of runs with a staged edit and of runs that solved the task under each tool-call protocol, for two models scored by line overlap and three scored by tests (Amendment 6)" src="docs/images/research-glance-light.svg">
</picture>

Onyx treats the model as an untrusted component and measures it. Ten hypotheses were registered with their thresholds before their data existed ([PREREGISTRATION.md](docs/research/PREREGISTRATION.md)). The full account is [REPORT.md](docs/research/REPORT.md); a shorter summary is [docs/research/FINDINGS.md](docs/research/FINDINGS.md).

<!-- generated:outcome-tally -->
Two of the ten hypotheses are supported, one is refuted and seven are inconclusive. H-1 is counted as refuted under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 1); H-3 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2); H-5 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2).
<!-- /generated:outcome-tally -->

Two studies were run on that one Mac with Ollama. They test different things, so they should not be read as one result.

The first scored each attempt by running the task's tests, on 33 held-out tasks written for this project.

<!-- generated:protocol-by-tests -->
Scored by running each task's tests on original tasks (Amendment 6, held-out half), the 7B solved 0, 10 and 13 of 33 under those three protocols, the 14B 14, 16 and 13, and the 1.5B 0, 0 and 1. The registered decision rule ends inconclusive at a floor, because the 1.5B solved too few, so the product keeps its default protocol (REPORT.md, section 6.13). The protocol mattered for the 7B and little for the 14B. Each run is single, and the 33 held-out tasks are 11 template families of three; resampling whole families widens the 7B's leads to [0.091, 0.545] and [0.121, 0.667].
<!-- /generated:protocol-by-tests -->

Those 13 span five of the eleven task families. With the editor's standard protocol the 7B staged an edit in 0 of 40 runs ([REPORT.md](docs/research/REPORT.md), section 6.11). A staged edit is not a solved task.

The second took tasks from two real repositories and asked whether an attempt reproduced the author's change. On tasks taken from two real repositories, 0 of 3,739 attempts reproduced the author's change, counting two superseded campaigns. That score leaves open how many alternative fixes would have passed the tests. Neither study shows that the agent is useful with small local models.

To inspect the results without running a model:

```bash
node test/onyx/lab/compare-protocols.mts   # two tasks side by side, from committed records
node test/onyx/reproduce.mts               # every table, number and figure in the report (needs `pnpm install` once)
```

Raw benchmark results are under [docs/benchmarks/](docs/benchmarks/README.md), for example [report.json](docs/benchmarks/2026-11-24/report.json).

## Limits

- The agent's usefulness with small local models is not established. No model reproduced a real task in any campaign on real commits, and for the 7B the product's default protocol staged the fewest edits. [The roadmap](docs/ROADMAP.md) has the account.
- The measurements come from one machine, one runtime, four models from 1.5B to 14B and three repositories. Nothing here is shown to hold on other hardware, on larger models or on LM Studio.
- "Verified" is narrow. It means diagnostics for the file arrived after you accepted a hunk and showed no problems, or no new ones. A clean edit to a clean file usually reads "not checked".
- An approved command is not sandboxed. It runs with your privileges.
- Extension signatures are not verified ([docs/SUPPORT.md](docs/SUPPORT.md)).
- No download exists, and the build-from-source steps have not been run on a clean machine.

Failures seen in this repository's own testing are listed in [docs/KNOWN-FAILURES.md](docs/KNOWN-FAILURES.md).

## Documentation

[docs/README.md](docs/README.md) is the index. The pages most readers want:

| Page | What it covers |
|---|---|
| [docs/SUPPORT.md](docs/SUPPORT.md) | What is supported, the tool list and its gates, measured budgets |
| [docs/FEATURES.md](docs/FEATURES.md) | Every feature, with screenshots |
| [docs/ROADMAP.md](docs/ROADMAP.md) | What is done, what is waiting and what is not planned |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the editor and the agent are built |
| [docs/research/REPORT.md](docs/research/REPORT.md) | The research report |
| [docs/UPDATING.md](docs/UPDATING.md) | Update, roll back and uninstall |

## Getting help

Open an issue at [github.com/sheehanlloyd/Onyx/issues](https://github.com/sheehanlloyd/Onyx/issues). Say which model and runtime you used. Report security problems privately, as [.github/SECURITY.md](.github/SECURITY.md) describes.

## Contributing

[.github/CONTRIBUTING.md](.github/CONTRIBUTING.md) explains how to build, test and submit a change. Behaviour that Onyx did not change belongs upstream. [docs/FORK.md](docs/FORK.md) says which code is upstream's and which is Onyx's.

## Licence

The source code is MIT licensed ([LICENSE.txt](LICENSE.txt), [NOTICE.md](NOTICE.md)). The name, the word mark and the logo are not licensed with the code; [docs/TRADEMARK.md](docs/TRADEMARK.md) says what you may do with them. To cite the project, use [CITATION.cff](CITATION.cff).
