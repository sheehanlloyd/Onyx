# Contributing to Rockling

> **Cloning:** the SQLite test fixtures under `extensions/copilot/test/simulation/cache/` are Git LFS
> pointers that Rockling never reads. Clone and install with `GIT_LFS_SKIP_SMUDGE=1` (CI does), or without
> `git-lfs` installed; the pointers check out as 3-line text files and the install completes without the
> fixture warning. Nothing in Rockling needs the fixture contents. See `REBASE.md`, "Git LFS fixtures".

> **Toolchain:** Node 24.22.1 or a newer 24.x, and pnpm 12.16.0, which `corepack enable pnpm` provides
> from the pin in `package.json`. Install with
> `GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile`; an unfrozen
> install rewrites the lockfile. npm is refused by the preinstall check.


> **Note:** the `CONTRIBUTING.md` in the repository root belongs to upstream
> Visual Studio Code and describes contributing to *that* project. This file
> takes precedence on GitHub and is the one that applies to Rockling. The upstream
> file is left untouched on purpose — see [`REBASE.md`](../REBASE.md).

Rockling is a fork of VS Code that runs entirely on local models. Contributions are
welcome. This document is short because most of what you need to know is a
consequence of one constraint.

## The one constraint: Rockling must stay rebaseable

Rockling tracks upstream VS Code. If the fork accumulates edits scattered across
upstream files, every rebase becomes a merge marathon and the project dies of
maintenance. So:

**All new code goes in Rockling-owned paths.**

```
src/vs/platform/onyxRuntime/     pure logic + Node-side services
src/vs/workbench/contrib/onyx/   the product surface
test/onyx/                       mocks, end-to-end harness, benchmarks
```

**Edits to upstream files need justification and a REBASE.md entry.** When you
genuinely must touch upstream, prefer in this order:

1. A `product.json` field
2. A settings default
3. A context key
4. A new additive file
5. A small, guarded edit

Never reformat upstream code, and never make an upstream edit larger than it has
to be. Every upstream touch gets a row in [`REBASE.md`](../REBASE.md) explaining
what and why. The current fork is a handful of registration one-liners, and the
last three rebase drills against upstream produced exactly one trivial conflict
each. Keep it that way.

## Architecture in one paragraph

Pure decisions live in `common/` as plain functions with no service
dependencies, so they can be unit tested directly — the edit parsers, the
terminal approval policy, the hunk algebra, the benchmark scoring. Anything
touching the filesystem or a model runtime lives in `node/` behind the
`onyxRuntime` channel. UI lives in `browser/`. If you find yourself writing a
decision inside a view, it belongs in `common/` with a test.

## Before you open a pull request

Run the gates. All of them pass on `main`; a PR that breaks one will not merge.

The contribution check is the module gate: one command that runs every check of all five modules
on fresh output and refuses to run on stale output. It needs a packaged build for its packaged
checks; without one those are reported as skipped and the gate fails, which is the honest answer.

```bash
pnpm run gulp vscode-darwin-arm64-min
ONYX_PACKAGED_APP=../VSCode-darwin-arm64/Rockling.app node test/onyx/run-module-gate.mts --module 5
```

What a pull request must pass in CI, and how to run the same steps before you push:

```bash
node test/onyx/run-pr-checks.mts          # policy, hygiene, types, layers, lint, unit tests, simulation smoke, trace replay, research reproduction
node test/onyx/run-pr-checks.mts --full   # also the end-to-end suite, the benchmarks and the harness's own checks
```

Two checks are required on every pull request: `CI required` and `Packaged smoke required`. Each is the last
job of its workflow and passes only when the jobs before it did. `test/onyx/README.md`, "Pull request gates",
lists what they cover and the commit rules the policy job enforces.

A change that fixes a defect the simulation can see adds a mutant for it under
`test/onyx/sim/mutants/`, so that the defect cannot come back unnoticed. For a quick loop while you
work, these are the fast subset:

```bash
pnpm run typecheck-client
pnpm run valid-layers-check
pnpm run oxlint src/vs/platform/onyxRuntime src/vs/workbench/contrib/onyx test/onyx
./scripts/test.sh --grep Onyx
```

And for anything touching behaviour, the end-to-end harness. It boots a real
workbench against two mock runtimes and asserts on the run journal and live DOM:

```bash
node test/onyx/run-e2e.mts
```

New behaviour should come with both a unit test for the decision and an
end-to-end check for the wiring. `test/onyx/README.md` explains how to add one.

## What makes a good Rockling change

- **It works on a 1.5B model.** Rockling's whole premise is that a laptop-sized model
  is enough if the harness around it is good. Features that only work when the
  model is smart are not Rockling features. Test against the smallest model you have.
- **It fails honestly.** Rockling would rather tell you it could not do something than
  silently produce a plausible wrong answer. Parsers that guess, retrieval that
  returns something rather than nothing, and benchmarks that flatter the tool are
  all bugs.
- **It measures rather than claims.** If you add a performance feature, add it to
  `test/onyx/run-benchmarks.mts` so the claim is reproducible on someone else's
  machine. Rockling ships a measurement showing speculative decoding *not* helping on
  the author's hardware; that is the standard.

## Sign-off

Contributions are accepted under the
[Developer Certificate of Origin](https://developercertificate.org/). Certify it
by signing off your commits:

```bash
git commit -s -m "your message"
```

This adds a `Signed-off-by:` line, which states you have the right to submit the
work under the project's license. There is no CLA.

## Licensing of contributions

By contributing you agree your work is licensed MIT, matching the rest of the
project. Note that source files must carry the upstream copyright header to pass
the inherited `header/header` lint rule — [`NOTICE.md`](../NOTICE.md) explains
why that is a build requirement rather than a statement about who wrote what.

## Reporting bugs and asking for features

Use the Rockling issue templates. Include which model and runtime you were on —
"qwen2.5-coder:7b on Ollama" — because with local models that is usually the
first thing that matters.
