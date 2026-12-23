# Contributing to Onyx

Onyx is a fork of Visual Studio Code (Code - OSS) with an AI agent that uses models running on your own machine by default. This page explains how to build it, where new code goes, and what a pull request has to pass. The `CONTRIBUTING.md` in the repository root belongs to upstream VS Code and describes contributing to that project. GitHub shows this file for Onyx; the upstream file is left alone so that merges from upstream stay simple ([REBASE.md](../REBASE.md)).

## Set up

You need Node 24.22.1 or a newer 24.x, and the pnpm version pinned in `package.json`, which `corepack enable pnpm` provides. The preinstall check refuses npm.

```bash
git clone https://github.com/sheehanlloyd/Onyx.git && cd Onyx
corepack enable pnpm
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run compile
./scripts/code.sh
```

Install with the frozen lockfile, because an unfrozen install rewrites `pnpm-lock.yaml`. Set `GIT_LFS_SKIP_SMUDGE=1` when you clone and install: the SQLite fixtures under `extensions/copilot/test/simulation/cache/` are Git LFS pointers that Onyx never reads, and they check out as three-line text files ([REBASE.md](../REBASE.md), "Git LFS fixtures").

## Where code goes

Onyx tracks upstream VS Code. Edits scattered across upstream files make every merge from upstream harder, so new code goes in Onyx-owned paths:

| Path | Holds |
|---|---|
| `src/vs/platform/onyxRuntime/` | Pure logic and Node-side services |
| `src/vs/workbench/contrib/onyx/` | The product surface |
| `test/onyx/` | Mocks, the end-to-end harness and the benchmarks |

When a change has to touch an upstream file, use the least invasive option available, in this order: a `product.json` field, a settings default, a context key, a new additive file, a small guarded edit. Do not reformat upstream code. Add a row to [REBASE.md](../REBASE.md) for every upstream file you touch, saying what changed and why.

Inside the Onyx paths, decisions are plain functions in `common/` with no service dependencies, so they can be unit tested directly: the edit parsers, the terminal approval policy, the hunk algebra, the benchmark scoring. Code that touches the filesystem or a model runtime lives in `node/`, behind the `onyxRuntime` channel. Views live in `browser/`. A decision written inside a view belongs in `common/`, with a test.

## What a pull request has to pass

Two checks are required on every pull request: `CI required` and `Packaged smoke required`. Each is the last job of its workflow and passes only when the jobs before it did. [test/onyx/README.md](../test/onyx/README.md), "Pull request gates", lists what they cover and the commit rules the policy job enforces.

Run the same steps locally before you push:

```bash
node test/onyx/run-pr-checks.mts          # policy, hygiene, types, layers, lint, unit tests, simulation smoke, trace replay, research reproduction
node test/onyx/run-pr-checks.mts --full   # also the end-to-end suite, the benchmarks and the harness's own checks
```

Before any end-to-end run, compile the built-in extensions once with `pnpm run gulp compile-extensions`. `pnpm run compile` does not build them, and without them the suite has no TypeScript server and fails (`docs/progress/STATE.md` records two such failed runs).

For a faster loop while you work:

```bash
pnpm run typecheck-client
pnpm run valid-layers-check
pnpm run oxlint src/vs/platform/onyxRuntime src/vs/workbench/contrib/onyx test/onyx
./scripts/test.sh --grep Onyx
node test/onyx/run-e2e.mts
```

The end-to-end harness boots a real workbench against two mock runtimes and asserts on the run journal and the live DOM. New behaviour needs a unit test for the decision and an end-to-end check for the wiring; [test/onyx/README.md](../test/onyx/README.md) explains how to add one. A change that fixes a defect the simulation can see adds a mutant for it under `test/onyx/sim/mutants/`.

The module gate runs every check of all five modules on fresh output and refuses to run on stale output. Its packaged checks need a packaged build; without one they are reported as skipped and the gate fails.

```bash
pnpm run gulp vscode-darwin-arm64-min
ONYX_PACKAGED_APP=../VSCode-darwin-arm64/Onyx.app node test/onyx/run-module-gate.mts --module 5
```

## What a good change looks like

- It works with a small model. The premise is that a laptop-sized model can be useful if the harness around it is good. Test against the smallest model you have.
- It fails in the open. Say that something could not be done rather than return a plausible wrong answer. A parser that guesses, retrieval that returns something when it should return nothing, and a benchmark that flatters the tool are bugs.
- It is measured. A performance feature gets a case in `test/onyx/run-benchmarks.mts`, so someone else can reproduce the claim. The repository includes a measurement in which speculative decoding did not help on the author's hardware, and that is the standard.
- Public claims have records. A strong sentence in a document goes in [docs/CLAIMS.md](../docs/CLAIMS.md) with the file or test that supports it, and a check fails when either goes missing.

## Sign-off and licence

Contributions are accepted under the [Developer Certificate of Origin](https://developercertificate.org/). Sign off your commits:

```bash
git commit -s -m "your message"
```

This adds a `Signed-off-by:` line, which states that you have the right to submit the work under the project's licence. There is no CLA. By contributing you agree that your work is licensed under the MIT licence, like the rest of the project. Source files carry the upstream copyright header because the inherited `header/header` lint rule requires it; [NOTICE.md](../NOTICE.md) explains that this is a build requirement and not a statement about who wrote what.

## Bugs and feature requests

Use the issue templates. Say which model and runtime you were on, for example "qwen2.5-coder:7b on Ollama", because with local models that usually matters first. Report security problems privately, as [SECURITY.md](./SECURITY.md) describes.
