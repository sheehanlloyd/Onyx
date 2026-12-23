# Reproducing the bug-fix study, in three tiers

Each command below is labelled with its tier. **Quick** replays committed records and needs only a clone and Node. **Audit** recomputes from committed data and public sources, with no model. **Rerun** runs the model again. A Quick or Audit command prints what was recorded; it does not run a model, and nothing it prints is a live run. Run everything from the repository root.

Clone with `GIT_LFS_SKIP_SMUDGE=1` (for example `GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/sheehanlloyd/Onyx.git`). On a machine with git-lfs installed, a plain clone stops partway through its checkout on an unrelated LFS file. This was seen on 2026-12-23 with a clone of this repository.

## Quick: a clone and Node 24, nothing installed

| Tier | Command | What it shows | Checked |
|---|---|---|---|
| Quick (replay) | `node test/onyx/lab/compare-protocols.mts` | The earlier study's recorded runs of two tasks side by side, qwen2.5-coder:7b under the default protocol and under edit-first. `empty-average-1` is a recorded success (edit-first solved it by its tests). `roman-numerals-1` is a recorded failure (edit-first staged a patch and the new test still failed). Replayed from `docs/research/results/2026-12-02-test-protocol/`; no model runs. | 2026-12-23: ran from a fresh clone of `11f5765fc2f` with no `node_modules` and no `out/`, exit 0. Its only imports are Node's `fs`, `path` and `url`. |
| Quick (replay) | `node test/onyx/lab/compare-protocols.mts <task-id> --json` | The same for any held-out task of that study, as JSON. | as above |
| Quick (checks) | `node --test test/onyx/lab/bugfix-study/study.test.mts` | This study's frozen task set is consistent. The freeze matches the files and the hidden tests. No family is on both sides of the split. Every exclusion has a reason. Every task was verified twice. The controls catch missing, duplicate and mismatched cells. Needs `git`; no model, no network. | 2026-12-23: 9 tests passed from a fresh clone of this branch with no `node_modules` and no `out/`. |

Once the confirmatory campaign has run, its recount script will be listed here as a Quick command. It is not there yet, because nothing has run.

## Audit: a full clone, `pnpm install` once, no model

| Tier | Command | What it does | Needs |
|---|---|---|---|
| Audit | `node test/onyx/reproduce.mts` | The repository's report check: it transpiles the sources and recomputes every table and number of `docs/research/REPORT.md` from the committed records ([../REPRODUCE.md](../REPRODUCE.md)). It does not cover this study. | `pnpm install`; a full (not shallow) clone |
| Audit | `node test/onyx/lab/bugfix-study/find-candidates.mts --sources <folder> --out <copy of shortlist.json>` | Reads the six public repositories at their pinned heads again (it clones them into `<folder>`), and writes the shortlist with every exclusion and its rule. Compare it with `tasks/shortlist.json`. | network for the clones; no model |
| Audit | `node test/onyx/lab/bugfix-study/make-tasks.mts --sources <folder> --repo <new folder>.git --check` | Builds the task repository again from the upstream commits, and fails unless every task's commits, trees and hidden tests are the frozen ones. | the clones above; no model |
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
  - per unit, 600 seconds, 4,096 completion tokens a request, and 8 turns with a 16,384-token context for the agent;
  - for the confirmatory cells, a 12-hour cap on machine time, plus 4 hours for the exploratory arm.
- **The application.** For the agent arms (tier A), a frozen copy of the compiled application: `pnpm run transpile-client`, then `node test/onyx/lab/freeze-app.mts`, then set `ONYX_LAB_APP_ROOT=.build/campaign-root`.

| Tier | Command | Runs |
|---|---|---|
| Rerun | `node test/onyx/lab/bugfix-study/make-campaigns.mts held-out` | Writes the manifests and `study.json`; runs nothing. |
| Rerun | `node test/onyx/lab/bugfix-study/check-study.mts preflight docs/research/2026-12-23-bugfix-study/held-out/study.json --repo <task repository>` | No model. It asks the runtime for the model's digest. |
| Rerun | `ONYX_LAB_APP_ROOT=.build/campaign-root node test/onyx/lab/run-lab.mts docs/research/2026-12-23-bugfix-study/held-out/2026-12-23-bugfix-held-out-agent/manifest.json --repo <task repository>` | 156 agent runs (26 tasks × 3 seeds × 2 protocols), one at a time. |
| Rerun | `node test/onyx/lab/run-lab.mts docs/research/2026-12-23-bugfix-study/held-out/2026-12-23-bugfix-held-out-single/manifest.json --repo <task repository>` | 78 single requests. |
| Rerun | `ONYX_LAB_APP_ROOT=.build/campaign-root node test/onyx/lab/run-lab.mts docs/research/2026-12-23-bugfix-study/held-out/2026-12-23-bugfix-held-out-repaired/manifest.json --repo <task repository>` | 78 exploratory agent runs, after the three confirmatory arms. |
| Rerun | `node test/onyx/lab/bugfix-study/check-study.mts postflight docs/research/2026-12-23-bugfix-study/held-out/study.json --repo <task repository>` | No model. It fails on any missing, duplicate or mismatched cell. |

The smoke set's campaigns are the same commands with `smoke` for `held-out`; their records are in [smoke/](smoke/) and enter no confirmatory count.
