# The bug-fix study

The question is whether the product's default tool-call protocol, edit-first, or a plain single request gets qwen2.5-coder:7b to fix real bugs from public repositories, scored by the upstream tests.

**Status: run on 2026-12-23.** The task set was built, verified and frozen, the smoke set was run to set the time cap, and then the confirmatory campaign ran as registered: all 312 planned cells. The result, the research verdict and the rubric's decision, stated apart, are in [held-out/README.md](held-out/README.md).

This study is separate from the earlier lab work in [../REPORT.md](../REPORT.md). It uses new tasks, its own preregistration and its own decision rubric, and it changes nothing recorded there.

| Page | What it holds |
|---|---|
| [PREREGISTRATION.md](PREREGISTRATION.md) | The design: tasks, arms, seeds, budgets, cap, outcomes, analysis, controls, the stop rule, and how failures and missing cells are counted |
| [DECISION-RUBRIC.md](DECISION-RUBRIC.md) | What the product does with each possible result, written before any confirmatory run |
| [REPRODUCE.md](REPRODUCE.md) | Every command, labelled Quick (replay, no install), Audit (no model) or Rerun (fresh inference) |
| [tasks/](tasks/) | The task set, built and checked by commands under `test/onyx/lab/bugfix-study/` (below) |
| [held-out/](held-out/) | The confirmatory campaign: every cell's result and redacted record, the analysis, and the results page [held-out/README.md](held-out/README.md) |
| [smoke/](smoke/) | The smoke set's campaigns, run only to set the time cap; they enter no confirmatory count |

What `tasks/` holds:

| File | What it is |
|---|---|
| `shortlist.json` | Every commit read, with its status and, if excluded, the rule and reason |
| `provenance.json` | Each task's upstream repository URL, commits, prompt, targeted tests and trees, and every exclusion after verification (each repository's licence is in `test/onyx/lab/bugfix-study/sources.json` and, verbatim, in `scoring/LICENSES/`) |
| `verification.json` | The sandbox runs that verified each task |
| `freeze.json` | The hashes the task set and the protocol were frozen with: each task's commits, trees, commands, test timeout and hidden tests; the code; each set's study, manifests and plan |
| `clusters.json` | The clusters the analysis uses: tasks that share a source file or a test module |
| `smoke-tasks.json`, `held-out-tasks.json` | The two halves, in the lab's task format |
| `scoring/` | The hidden tests: the upstream test files as each fix left them, which the model never sees; `scoring/LICENSES/` has each repository's licence verbatim, with where it was copied from |

The tasks come from these repositories, at the commits sources.json pins. Their test files in `tasks/scoring/` stay under each repository's licence, copied in `tasks/scoring/LICENSES/`:

| Repository | Licence | Smoke tasks | Held-out tasks |
|---|---|---|---|
| [Python-Markdown/markdown](https://github.com/Python-Markdown/markdown) | BSD-3-Clause | 2 | 14 |
| [tkem/cachetools](https://github.com/tkem/cachetools) | MIT | 0 | 10 |
| [simplejson/simplejson](https://github.com/simplejson/simplejson) | MIT or AFL-2.1 | 2 | 1 |
| [hukkin/tomli](https://github.com/hukkin/tomli) | MIT | 0 | 1 |
