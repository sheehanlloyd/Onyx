# Reviewer checks

> The command results and the findings under "Findings for the front door" were recorded on `11f5765fc2f`, before the README was rewritten, and describe the page as it was then. The four questions and the test script below are written against the current [README](../../README.md).

What was checked from a fresh clone, what each command needs, and the four questions a non-author should be able to answer from the landing page alone.

## How it was run

Two fresh clones of the repository at `11f5765fc2f`, made with `GIT_LFS_SKIP_SMUDGE=1`: a shallow one (`git clone --depth 1`) and a full one. Neither had `node_modules` or an `out/` folder. Node 24.22.3 from Homebrew. Nothing was installed. Commands were run from the repository root.

## Results

| Command | Needs | Result |
|---|---|---|
| `node test/onyx/lab/compare-protocols.mts` | Node 24 and a clone. Works in a shallow clone | Passes, exit 0. Prints two tasks side by side from committed records |
| `node test/onyx/lab/compare-protocols.mts roman-numerals-1` | The same | Passes, exit 0 |
| `node test/onyx/lab/compare-protocols.mts no-such-task` | The same | Exit 1, as REPRODUCE.md says: it lists the valid ids |
| `node test/onyx/lab/make-report.mts --check --skip-analyses` | Node 24 and the **full git history**. No install | Fails in a shallow clone: "make-report: test/onyx/sim/baseline/I-03-no-time-budget.json at 7a49df7fedc~1 is not in this clone's history ... fetch it (git fetch --unshallow)". Passes in a full clone: 595 numbers, 31 tables and 6 indexes |
| `node test/onyx/lab/make-report.mts --check` | Full history and a compiled `out/` | Fails without `out/`: it asks for `pnpm run transpile-client` or `--skip-analyses` |
| `node test/onyx/reproduce.mts` | Full history and `pnpm install` once | Fails at step 1, "transpile the sources into out/", with "Cannot find package 'esbuild'" in a clone with no install. I did not run it with an install |
| `node test/onyx/sim/export-episodes.mts --check` | A compiled `out/` | Fails without `out/` |
| `node test/onyx/lab/describe-task-set.mts docs/research/results/2026-11-22-task-set` | Full history. No install | Passes: 120 tasks, 0 that do not match the repository. It writes `summary.json` and `trace-digests.json` into that folder; in the full clone they were byte-identical, so `git status` stayed clean |
| `node --test test/onyx/checks/claims-ledger.test.mts` | Node 24 and a clone | Passes, 5 of 5 |
| `node test/onyx/run-hygiene.mts` | Node 24 and a clone | Passes: all checks |

In this record, the README's build commands (`pnpm install`, `pnpm run compile`, `./scripts/code.sh`) and the test commands in [TESTING.md](../TESTING.md) were not run. ([BUILDING.md](../BUILDING.md) records a later install and compile from a fresh worktree on 2026-12-23.) They need an install and a build, and the build has not been run on a clean machine (see [RUNBOOK-clean-install.md](../RUNBOOK-clean-install.md)).

## Findings for the front door

- The first command a reader meets is dependency-free only if it is `compare-protocols.mts`. The current README lists it first, then `reproduce.mts` with "needs `pnpm install` once" beside it, which is correct. It does not say that `reproduce.mts` and `make-report.mts --check` also need a full history, and a shallow clone (what `git clone --depth 1` and many CI checkouts give) fails with a message that names the fix.
- `make-report.mts --check --skip-analyses` is a useful middle step: no install, a full history. The README does not mention it. [REPRODUCE.md](./REPRODUCE.md) says a shallow clone cannot run the analyses that read history, and describes `--skip-analyses`, but it does not say that `--skip-analyses` also fails in a shallow clone (the index of shrunk counterexamples reads their seeds from history).
- Every internal link and anchor in the 92 live Markdown files resolves: 346 relative links, 0 problems. The count excludes `docs/progress/`, `docs/research/results/`, `docs/scorecards/`, `docs/brand/specs/`, `docs/brand/review/` and the upstream folders.

## Four questions a non-author should answer from the landing page alone

An independent reader should be able to answer each of these from the [README](../../README.md) without opening another page, and should be able to say where on the page the answer is.

1. **What is it?** A fork of Code - OSS for macOS with a local-model agent whose proposals reach your editor buffer only when you accept them (a new file is created on disk at once). Where: the first screen, "What Onyx contributes" and "Status".
2. **What did the owner write?** The Onyx-owned code, as distinct from upstream's, and what the assistants did. Where: "Architecture" and "Who built it". The owner's own contribution in specific terms is an open slot, filled from [OWNERSHIP.md](../OWNERSHIP.md) once the owner has confirmed it.
3. **What succeeded, and what did not?** The harness's guarantees held in simulation, two of ten hypotheses are supported, one is refuted and seven are inconclusive; on held-out tasks scored by tests the 7B passed 0, 10 and 13 of 33; the 7B staged an edit in 0 of 40 runs by default. Where: "The problem", "Research" and "Limits". The three kinds of result are named apart.
4. **How do I reproduce it?** One command with no dependencies, and an audit command with its prerequisites. Where: "Quick inspect".

## Test script for the independent reader

Give the reader only the rendered README and ask:

- In two sentences, what does Onyx do and what is it forked from?
- Name one thing the maintainer says the AI assistants did and one thing the maintainer says they did themselves. (If the second cannot be answered, the open slot is still open.)
- Which result in the README is positive, which is negative, and which kind of evidence is each?
- Is 0 of 3,739 the rate at which Onyx fails coding tasks? (The page says it is not.)
- Run the first command. Did it work without installing anything?
