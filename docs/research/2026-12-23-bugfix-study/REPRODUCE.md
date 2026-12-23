# Reproducing the bug-fix study, in three tiers

Each command below is labelled with its tier. **Quick** replays committed records and needs only a clone and Node. **Audit** recomputes from committed data and public sources, with no model. **Rerun** runs the model again. A Quick or Audit command prints what was recorded; it does not run a model, and nothing it prints is a live run. Run everything from the repository root.

Clone with `GIT_LFS_SKIP_SMUDGE=1` (for example `GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/sheehanlloyd/Onyx.git`). On a machine with git-lfs installed, a plain clone stops partway through its checkout on an unrelated LFS file. This was seen on 2026-12-23 with a clone of this repository.

## Quick: a clone and Node 24, nothing installed

| Tier | Command | What it shows | Checked |
|---|---|---|---|
| Quick (replay) | `node test/onyx/lab/compare-protocols.mts` | The earlier study's recorded runs of two tasks side by side, qwen2.5-coder:7b under the default protocol and under edit-first. `empty-average-1` is a recorded success (edit-first solved it by its tests). `roman-numerals-1` is a recorded failure (edit-first staged a patch and the new test still failed). Replayed from `docs/research/results/2026-12-02-test-protocol/`; no model runs. | 2026-12-23: ran from a fresh clone of `11f5765fc2f` with no `node_modules` and no `out/`, exit 0. Its only imports are Node's `fs`, `path` and `url`. |
| Quick (replay) | `node test/onyx/lab/compare-protocols.mts <task-id> --json` | The same for any held-out task of that study, as JSON. | as above |
| Quick (checks) | `node --test test/onyx/lab/bugfix-study/study.test.mts` | This study's frozen task set is consistent. The freeze matches the files and the hidden tests. No family is on both sides of the split. Every exclusion has a reason. Every task was verified twice. Preflight catches each kind of drift tried. The per-task run cap scores 156 of 156 perfect fixes in a simulation where counting per command scores 90. The controls catch missing, duplicate and mismatched cells and unscored proposals. `clusters.json` is what its rule gives, the analysis and rubric give the hand-checked answers on synthetic records, and a run's `ending` changes no cell. Needs `git`; no model, no network. | 2026-12-23: 17 tests passed from a fresh clone of this branch at the final freeze with no `node_modules` and no `out/`. |

Once the confirmatory campaign has run, its recount script will be listed here as a Quick command. It is not there yet, because nothing has run.

## Audit: a full clone, `pnpm install` once, no model

| Tier | Command | What it does | Needs |
|---|---|---|---|
| Audit | `node test/onyx/reproduce.mts` | The repository's report check: it transpiles the sources and recomputes every table and number of `docs/research/REPORT.md` from the committed records ([../REPRODUCE.md](../REPRODUCE.md)). It does not cover this study. | `pnpm install`; a full (not shallow) clone |
| Audit | `node test/onyx/lab/bugfix-study/find-candidates.mts --sources <folder> --out <copy of shortlist.json>` | Reads the six public repositories at their pinned heads again (it clones them into `<folder>`), and writes the shortlist with every exclusion and its rule. Compare it with `tasks/shortlist.json`. | network for the clones; no model |
| Audit | `node test/onyx/lab/bugfix-study/make-tasks.mts --sources <folder> --repo <new folder>.git --check` | Builds the task repository again from the upstream trees, and fails unless every task's commits, trees and hidden tests are the frozen ones. | the clones above; no model |
| Audit | `node test/onyx/lab/bugfix-study/make-tasks.mts --sources <folder> --repo <task repository>` on a copy of the repository | Verifies every candidate again in the lab's sandbox, with the upstream fix as the proposal, and writes `tasks/`. It overwrites `tasks/`, so run it on a copy and compare. It took about 5 minutes on the reference machine; one cachetools test deadlocks at its base, and each run of it waits out the 60-second limit. | `pnpm install` and `pnpm run transpile-client` (the sandbox runner is in `out/`); macOS (the sandbox is `sandbox-exec`); `python3` 3.14 |

## Rerun: fresh inference

A rerun runs the model again. It does not reproduce the records byte for byte: durations and load are recorded, and at temperature 0.2 the samples differ from one run to the next. What should repeat, within the intervals, is the counts.

- **Hardware of the reference runs.** An Apple M4 Pro with 24 GiB, macOS 26.5.1, on a charger. Each campaign's `campaign.json` records the load average and power source at its start and end.
- **Runtime.** Ollama 0.33.0, private to the study:
  - started as `OLLAMA_HOST=127.0.0.1:11510 OLLAMA_CONTEXT_LENGTH=16384 ollama serve`;
  - nothing is downloaded;
  - the model has to be present already.
- **Model.** `qwen2.5-coder:7b` at digest `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`. The preflight fails on any other.
- **Budget.** As registered in [PREREGISTRATION.md](PREREGISTRATION.md):
  - per unit, 600 seconds, 2,457 completion tokens a request for every arm, and 8 turns with a 16,384-token context for the agent;
  - 12 hours of machine time for the confirmatory campaigns and 4 for the exploratory ones, enforced by run-study.mts.
- **Source tree.** The checkout and the frozen application must have the `src/` tree the freeze names (preflight fails otherwise). Run from the commit that froze the protocol, or from one whose `src/` is the same tree.
- **The application.** A frozen copy of the compiled application, which preflight requires for every arm: the launcher loads the scorer, the outcome rule and the single-request prompt from its `out/`. Make it in this order:
  1. `node test/onyx/run-fresh.mts --stamp-only`, which builds `out/` and stamps it with the revision it was built from.
  2. `node test/onyx/lab/freeze-app.mts`.
  3. Set `ONYX_LAB_APP_ROOT=.build/campaign-root`.

| Tier | Command | Runs |
|---|---|---|
| Rerun | `node test/onyx/lab/bugfix-study/check-study.mts preflight docs/research/2026-12-23-bugfix-study/held-out/study.json --repo <task repository>` | No model. It asks the runtime for the model's digest. |
| Rerun | `ONYX_LAB_APP_ROOT=.build/campaign-root node test/onyx/lab/bugfix-study/run-study.mts docs/research/2026-12-23-bugfix-study/held-out/study.json --repo <task repository>` | Preflight, then the registered order, one run at a time: for each seed, the agent campaign (26 tasks × 2 protocols) and the single-request campaign (26). Then the three exploratory repaired-text campaigns, then postflight. 234 confirmatory and 78 exploratory runs, within the caps. |
| Rerun | `node test/onyx/lab/bugfix-study/check-study.mts postflight docs/research/2026-12-23-bugfix-study/held-out/study.json --repo <task repository>` | No model. It fails on any missing, duplicate or mismatched cell, or any infrastructure failure of the scorer, and writes `coverage.json`. |

The smoke set's campaigns are the same commands with `smoke` for `held-out`. Their records are in [smoke/](smoke/), and they enter no confirmatory count.
