# Onyx (proposed README)

> Draft for integration. It is not the README yet. The sections after "Claim sources" at the end are working notes and are removed when this replaces `README.md`. Anything in square brackets is a slot for the owner or another worker.

<p align="center">
  <img src="../images/onyx-icon.png" width="96" alt="Onyx" />
</p>

<h1 align="center">Onyx</h1>

<p align="center">
  <b>Your machine. Your code. Your call.</b><br/>
  A local-first AI code editor for macOS. By default, models run on this Mac.
</p>

## The problem

A language model writes an edit as text. Something else has to decide where that text lands in a file, whether a command the model suggests may run, and whether the result works. When a small model runs on your own laptop, none of those three can be assumed, and in this project's measurements the first one failed most often: under the editor's default protocol the 7B model staged an edit in 0 of 40 runs (REPORT.md, section 6.11), and on the two tasks that `compare-protocols.mts` prints by default its recorded default-protocol run read the file and answered in prose.

## What Onyx contributes

Onyx is a fork of [Code - OSS](https://github.com/microsoft/vscode) with an agent added. The fork's own work is these four things, and the rest of the editor is upstream's (see [docs/FORK.md](../FORK.md)).

What a model writes is a proposal, drawn in pencil, and reaches your file only when you accept a hunk. A proposal is placed only where its quoted text matches your file exactly, once; otherwise it is refused and your file is untouched.

Every shell command the agent proposes asks before it runs, with Run Once or Deny. An approved command runs with your privileges and is not sandboxed.

Each run is recorded so that three outcomes can be told apart: what the model said, whether an edit was staged, and whether the task's tests passed afterwards.

The evaluation was registered before its data existed and its negative results are kept next to the positive ones: two of ten hypotheses supported, one refuted, seven inconclusive.

## Status

Experimental alpha, not released. There is no download, and the signing path has never been run. Build from source to try it. The measurements come from one Apple M4 Pro with 24 GB, Ollama, and two pinned models, and nothing here is shown to hold on other hardware.

## What it looks like

The picture below is a real model. It is the inline edit (⌘I) of `qwen2.5-coder:7b` on Ollama, recorded from the packaged build of `12c719ce566`, one frame a second played at two frames a second.

![The inline edit: the instruction, the streaming line, and the proposal shown under the lines it would replace](../images/onyx-demo.gif)

The same model asked for a change through the agent often ended with no proposal. This frame is from the same build and capture script:

![The agent request to the 7B ended with no proposed changes](../images/onyx-agent-attempt.png)

The picture of Onyx Changes with dashed gold proposals and one solid accepted hunk is scripted. Its model is the end-to-end suite's mock, not a real one:

![Onyx Changes: two proposed hunks with dashed gold rules and one accepted hunk drawn solid](../images/onyx-changes.png)

Where each picture came from is in [docs/images/MANIFEST.md](../images/MANIFEST.md).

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

It regenerates and compares every table, number and figure of the research report from committed data. `node test/onyx/lab/make-report.mts --check --skip-analyses` is a lighter check that needs a full history and no install. Which command needs what is in [docs/drafts/reviewer-checks.md](./reviewer-checks.md).

## Build and install

[There is no download yet.]

```bash
git clone https://github.com/sheehanlloyd/Onyx.git && cd Onyx
corepack enable pnpm
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run compile
./scripts/code.sh
```

You need Node 24.22.1 or a newer 24.x, pnpm as pinned in `package.json`, and a local runtime. The supported runtime is Ollama with `qwen2.5-coder:7b` and `qwen2.5-coder:1.5b`, at the versions in [docs/SUPPORT.md](../SUPPORT.md). These steps have not been run on a clean machine. [A clean-machine record is needed: see the open slots in the pull request.]

## Architecture

New code lives in `src/vs/platform/onyxRuntime/` (logic and Node services), `src/vs/workbench/contrib/onyx/` (the product surface) and `test/onyx/` (mocks, the end-to-end harness, the lab and the benchmarks). Upstream files carry only small, listed edits. [docs/ARCHITECTURE.md](../ARCHITECTURE.md) describes the structure and [docs/FORK.md](../FORK.md) lists what is upstream's and what is Onyx's.

## Evaluation

Ten hypotheses were registered with their thresholds before their data existed ([PREREGISTRATION.md](../research/PREREGISTRATION.md)), and two later errata say where a reported outcome departs from the registered rule. [docs/drafts/verdict-index.md](./verdict-index.md) lists every hypothesis with its rule, its outcome file and its final verdict. [docs/drafts/research-note.md](./research-note.md) is a two-page summary and [REPORT.md](../research/REPORT.md) is the full account.

Three kinds of result are kept apart, because they answer different questions:

- Simulated integrity episodes check the harness's guarantees (no model-written text reaches a file without acceptance, no command runs without approval). They are not coding tasks.
- Test-scored effectiveness asks whether a model's change passes the task's tests. On 33 held-out tasks written for this project, the 7B passed 0, 10 and 13 under three protocols, and the 14B passed 14, 16 and 13.
- Exact reproduction on real commits asks whether an attempt matches the original change. 0 of 3,739 attempts did, counting two superseded campaigns. That is a tally of exact reproduction, not a functional failure rate: it leaves open how many alternative fixes would have passed the tests.

[Outside-user usability has not been measured. The pilot kit exists in `docs/pilot/` and nobody has been contacted.]

## Limits

The agent's usefulness with small local models is not established. The failures sit beside the result: the 7B staged an edit in 0 of 40 runs under the default protocol, an edit-first run still failed its test on the second default task (`roman-numerals-1`), and the registered mutation test killed 37 of 41 mutants by seeded campaign, so H-1 is not supported as registered. All measurements are one machine, one runtime, four models from 1.5B to 14B and three repositories. "Verified" is narrow: it means diagnostics for the file arrived after you accepted a hunk and showed no problems, or no new ones. Extension signatures are not verified. More: [docs/KNOWN-FAILURES.md](../KNOWN-FAILURES.md) and [docs/SUPPORT.md](../SUPPORT.md).

## Who built it

Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). The maintainer set the direction and requirements, reviewed and accepted the changes, and is responsible for every claim made here. [The owner's own contribution, in specific terms, goes here: see docs/drafts/ownership-section.md.]

## Help, contributing, licence

Issues: [github.com/sheehanlloyd/Onyx/issues](https://github.com/sheehanlloyd/Onyx/issues). Security reports go private ([.github/SECURITY.md](../../.github/SECURITY.md)). To contribute, read [.github/CONTRIBUTING.md](../../.github/CONTRIBUTING.md). The code is MIT licensed ([LICENSE.txt](../../LICENSE.txt)); the name and the logo are not ([docs/TRADEMARK.md](../TRADEMARK.md)).

---

## Claim sources (working notes, removed on integration)

| Sentence | Record |
|---|---|
| Staged an edit in 0 of 40 runs under the default protocol | `docs/research/REPORT.md` section 6.11; `docs/research/results/2026-11-26-protocol/` |
| Fork with four pieces of Onyx work, small listed upstream edits | `REBASE.md`; `docs/FORK.md` |
| Proposal placed only where quoted text matches exactly, once | ledger C-02; `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSet.test.ts` |
| Every command asks, Run Once or Deny | ledger C-01; `docs/SUPPORT.md` |
| Three outcomes told apart | `docs/research/results/2026-12-02-test-protocol/results.jsonl` (fields `outcome`, `tests.verdict`, `tests.solved`); `node test/onyx/lab/compare-protocols.mts` |
| Two supported, one refuted, seven inconclusive | REPORT.md generated `outcome-tally`; `docs/drafts/verdict-index.md` |
| No download; signing path never run | `docs/ROADMAP.md`; `docs/RELEASING.md` |
| Real model in the GIF; agent-attempt frame; mock in onyx-changes | `docs/images/MANIFEST.md` rows `onyx-demo.gif`, `onyx-agent-attempt.png`, `onyx-changes.png` |
| 0, 10, 13 of 33 (7B); 14, 16, 13 (14B) | REPORT.md generated `protocol-by-tests`; `docs/research/results/2026-12-02-test-protocol/protocol-tests.json` |
| 0 of 3,739; leaves alternatives open | REPORT.md section 8; ledger C-85 |
| `roman-numerals-1` edit-first failed its test | `docs/research/REPRODUCE.md` "Two tasks, side by side"; `node test/onyx/lab/compare-protocols.mts roman-numerals-1` |
| 37 of 41 mutants killed by seeded campaign | `docs/research/PREREGISTRATION.md` Erratum 1 |
| AI-assistance sentence | README.md (owner to confirm; it has no ledger entry) |
