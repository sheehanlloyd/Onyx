# Documentation

This is the index for everything under `docs/`. Pages are grouped by what you want to do. The [project README](../README.md) is the shorter front page.

## Using Onyx

| Page | What it covers |
|---|---|
| [FEATURES.md](./FEATURES.md) | What the editor does today, with screenshots |
| [SUPPORT.md](./SUPPORT.md) | The supported matrix, the tool list and its gates, measured budgets and known limits |
| [BUILDING.md](./BUILDING.md) | Build and run from source |
| [UPDATING.md](./UPDATING.md) | Update, roll back and uninstall by hand, and where your data lives |
| [KNOWN-FAILURES.md](./KNOWN-FAILURES.md) | Failures seen in testing with real local models |
| [COMPARISON.md](./COMPARISON.md) | Onyx next to Cline, Zed, VS Code, Void and Continue, with sources |

## Building and contributing

| Page | What it covers |
|---|---|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | The principles and the structure of the editor and the agent |
| [DESIGN.md](./DESIGN.md) | The decisions the measurements changed, and what being a fork costs |
| [FORK.md](./FORK.md) | Which code is upstream's and which is Onyx's |
| [TESTING.md](./TESTING.md) | How to run the checks and what CI runs |
| [BENCHMARKS.md](./BENCHMARKS.md) | What each benchmark measures and how to reproduce it |
| [../.github/CONTRIBUTING.md](../.github/CONTRIBUTING.md) | How to contribute |
| [../REBASE.md](../REBASE.md) | The upstream files Onyx modifies, and how to merge upstream |

## Releasing

| Page | What it covers |
|---|---|
| [RELEASING.md](./RELEASING.md) | How a release is made and what the owner still has to do |
| [RUNBOOK-clean-install.md](./RUNBOOK-clean-install.md) | The clean-machine install check |
| [release/](./release/NOTES-TEMPLATE.md) | The release-notes template |
| [pilot/](./pilot/README.md) | The kit for a pilot with outside developers |

## Research and evidence

| Page | What it covers |
|---|---|
| [research/REPORT.md](./research/REPORT.md) | The research report: hypotheses, outcomes and threats to validity |
| [research/FINDINGS.md](./research/FINDINGS.md) | A shorter summary of the findings |
| [research/NOTE.md](./research/NOTE.md) | A two-page research note: question, methods, findings with their caveats, limits |
| [research/VERDICTS.md](./research/VERDICTS.md) | Every hypothesis: registered rule, outcome file, errata and final verdict |
| [research/REVIEWER-CHECKS.md](./research/REVIEWER-CHECKS.md) | Which commands run from a fresh clone, and what each needs |
| [EVIDENCE.md](./EVIDENCE.md) | Claims linked to records at a pinned commit |
| [CASE-STUDY.md](./CASE-STUDY.md) | A short case study: the problem, the instrumentation and one failure |
| [research/REPRODUCE.md](./research/REPRODUCE.md) | Commands that regenerate the report's numbers |
| [research/PREREGISTRATION.md](./research/PREREGISTRATION.md) | The hypotheses and their thresholds, registered before the data |
| [research/HARNESS-CONTRACT.md](./research/HARNESS-CONTRACT.md) | What the agent must not do, and how that is checked |
| [BENCHMARK-RESULTS.md](./BENCHMARK-RESULTS.md) | Benchmark results on the reference machine |
| [CLAIMS.md](./CLAIMS.md) | Each strong public sentence, with the record that supports it |
| [scorecards/](./scorecards/README.md) | Scorecards shared from other machines |

## Project records

| Page | What it covers |
|---|---|
| [ROADMAP.md](./ROADMAP.md) | The one status page: what is done, what is waiting and what is not planned |
| [OWNERSHIP.md](./OWNERSHIP.md) | Candidates for the maintainer's own-contribution section, for the maintainer to confirm or replace |
| [TRADEMARK.md](./TRADEMARK.md) | What you may do with the name and the logo |
| [brand/](./brand/README.md) | The identity: mark, colours, themes and the tools that draw them |
| [naming/](./naming/README.md) | How the name was chosen |
| [launch/](./launch/README.md) | Drafts for announcing the release |
| [progress/](./progress/README.md) | Gate results and records of what was run, and when |
| [archive/](./archive/README.md) | Pages kept for history |

## What is generated

Most of `docs/` is written by hand. These parts are produced by a program and are checked against it, so edit the program or its input, not the output.

| Path | Produced by |
|---|---|
| Tables, numbers and blocks marked `generated:` in `research/REPORT.md` | `node test/onyx/lab/make-report.mts` |
| `research/data/`, `research/results/` | The lab scripts under `test/onyx/lab/`, from recorded runs |
| `benchmarks/`, `images/chart-*.svg` | `test/onyx/run-benchmarks.mts`, and `test/onyx/make-charts.mts` for the charts |
| `images/research-glance-*.svg` | `make-report.mts`, from `research/data/glance.json` |
| `brand/` icons, wordmarks and themes | The tools under `brand/tools/` |
| `progress/*.json` | The gate and audit scripts that write them |

`images/` has no README because every file there needs a row in `images/MANIFEST.md`, which records where each picture came from.
