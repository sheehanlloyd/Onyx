# Research note: does a small local model get an edit into a file safely, and does it pass the tests?

A two-page summary of [REPORT.md](./REPORT.md). It changes no record. Links are pinned to commit `11f5765fc2f`. The "Link pin" column names that commit only: the revision each result was measured on is in the report. The full report, the raw results, the [pre-registration](./PREREGISTRATION.md) with its errata and the [verdict index](./VERDICTS.md) are linked and unchanged.

## Question

Onyx treats a language model as an untrusted component: its output is a proposal, and the editor decides what reaches a file or runs as a command. Two questions follow. Does that harness keep its guarantees? And, with that harness around a small model running on a laptop, does the model get useful work done?

## Methods

Ten hypotheses (H-1 to H-10) were registered with their thresholds before their data existed. Amendments 1 to 6 changed designs before the data they affect; two errata later said where a reported outcome departs from the rule as written, and changed no record. The measurements ran on one Apple M4 Pro with 24 GB, using Ollama 0.33.0 and four models from 1.5B to 14B, on temperature 0 and a fixed seed. (The bug-fix study below is separate: one model, three seeds at temperature 0.2.) Three kinds of evidence are used, and the report keeps them apart:

- A seeded simulator and a corpus of resurrected defects (mutants): 41 at registration, 48 in the soak of 2026-12-18 (`docs/progress/soak.json`). They test the harness's guarantees. Episodes are simulated; they are not coding tasks.
- Agent campaigns on tasks taken from the commits of two real repositories, scored by whether an attempt reproduces the author's change exactly.
- Agent campaigns on an easy tier of 63 original single-file tasks, each with a test that fails before the change and passes after it, split by family into a development half and a held-out half of 33 tasks (eleven families of three). Amendment 6 scores these by running the tests.

## Primary metric

For the effectiveness question, the primary metric of Amendment 6 is a task solved by tests: the change's tests fail on the parent commit and pass with the model's proposal, and the tests that guard existing behaviour pass on both sides. For the earlier campaigns it was exact reproduction of the author's change. For the harness question it is the mutation score and the number of violations over seeded episodes.

## Findings, ranked by confidence

Confidence here means how directly a record supports the sentence, and how little the sentence depends on judgement. Each row has its commit, sample, verification command and caveat.

| # | Finding | Link pin | Sample | Verify with | Caveat |
|---|---|---|---|---|---|
| 1 | Under the default tool-call protocol the 7B staged an edit in 0 of 40 runs, against 9 of 40 under repaired text and 15 of 40 under edit-first | `11f5765fc2f` | 40 runs per arm, H-2's tasks | `node test/onyx/lab/make-report.mts --check --skip-analyses` (generated block `a5-protocol`, REPORT section 6.11) | A staged edit is not a solved task. Campaigns before Amendment 6 predate the harness changes of 2026-11-26 and 2026-12-01 |
| 2 | On 33 held-out tasks scored by tests, the 7B solved 0, 10 and 13 under the default, repaired-text and edit-first protocols; the 14B solved 14, 16 and 13 | `11f5765fc2f` | 33 tasks, one run per task and arm, seed 1 | `node test/onyx/lab/compare-protocols.mts` for two tasks; `make-report.mts --check` for the counts (block `protocol-by-tests`) | The 33 tasks are eleven families of three; resampling whole families widens the 7B's leads to [0.091, 0.545] and [0.121, 0.667]. The 1.5B solved too few, so the registered rule ended inconclusive at a floor and the product keeps its default |
| 3 | 160 of 160 repeated agent runs were identical at temperature 0 and a fixed seed (H-6, supported) | `11f5765fc2f` | 160 comparisons, second campaign; the first campaign (146 of 160) was invalid because of a harness defect | `make-report.mts --check` (H-6 row) | One machine; runs of two or three turns in which no edit was proposed |
| 4 | Exact-or-refuse placed 28.7 points fewer blocks than a fuzzy applier, and 53.8% of attempts under the fuzzy applier ended silently wrong | `11f5765fc2f` | 1,301 attempts (registered campaigns) | `make-report.mts --check` (H-3 row) | An observation, not a verdict: H-3 did not reach its registered sample (Erratum 2) |
| 5 | 50,000 of 50,000 seeded episodes ran with no violation on the second run; 37 of 41 mutants were killed at a seed | `11f5765fc2f` | 50,000 episodes; 41 mutants | `make-report.mts --check` (H-1 row) | The first run printed two violations that were judged the rig's. 4 mutants were killed only by scripted scenarios, so H-1 is not supported as registered (Erratum 1). Episodes are simulated, not coding tasks |
| 6 | No attempt reproduced a real commit: 0 of 3,739, counting two superseded campaigns (0 of 3,379 without them) | `11f5765fc2f` | 3,739 attempts, 17 campaigns | `make-report.mts --check` (REPORT section 8, table "All campaigns on real tasks") | An exact-reproduction tally. It does not say how many alternative changes would have passed tests, and it is not a functional failure rate |

## Bug-fix study

Run on 2026-12-23, as registered before any confirmatory run. The full account is [held-out/README.md](./2026-12-23-bugfix-study/held-out/README.md) and its [analysis.json](./2026-12-23-bugfix-study/held-out/analysis.json). The research verdict and the product decision are separate statements.

**Research verdict.** The tasks are 30 verified Python bug fixes from four public repositories (Python-Markdown, cachetools, simplejson and tomli). Four are a smoke set that only set the time cap; the other 26 are held out, in 9 clusters, and decide. The model was qwen2.5-coder:7b on one machine and one runtime, three seeds a task, 312 of 312 planned cells run. A cell is solved when the task's targeted tests pass with the proposal and the tests that passed before still pass. Out of 78 cells per arm:

| Arm | Solved cells | Notes |
|---|---|---|
| default | 0 of 78 | no proposal in any of the 78 runs |
| edit-first | 0 of 78 | |
| single-turn (one request, no tools) | 6 of 78 | on 3 of 26 tasks; the six come from four distinct replies, because seeds often gave identical replies |
| repaired-text (exploratory) | 0 of 78 | |

Every comparison is inconclusive. Single-turn minus default is +0.077 with a 95% interval of −0.007 to +0.161. Edit-first minus default and repaired-text minus default are at a floor of no solves, which is not evidence that the protocols are equal: the 7B solves too few of these tasks for this design to tell them apart. A script that shares no code with the study's analysis recounted the numbers from `results.jsonl` and agrees.

**Product decision.** The registered rubric ([DECISION-RUBRIC.md](./2026-12-23-bugfix-study/DECISION-RUBRIC.md)) applies row 5: no arm reached 10% mean completion, so the product keeps its default, the 7B is not recommended for agent edits, and the next step is to measure the 14B under the same protocol before any claim. The rubric covers this model on this machine and runtime only.

## Limits

The agent's usefulness with small local models is not established. All measurements come from one machine, one runtime and four models from 1.5B to 14B, on three repositories, so nothing is shown to hold on other hardware, on larger models or on LM Studio. Seven hypotheses are inconclusive, several at a floor of zero successes, so they decided nothing. Each run is single. The campaigns before Amendment 6 ran before the prompt and edit-path changes of 2026-11-26 and 2026-12-01. The easy-tier tasks and their tests were written for this project, and the bug-fix study covers one model on small Python fixes. No outside user has used the product, so nothing about usability is measured.

## How to verify

From a clone with Node 24 and nothing installed: `node test/onyx/lab/compare-protocols.mts`. With a full history (not a shallow clone): `node test/onyx/lab/make-report.mts --check --skip-analyses`. With `pnpm install` once as well: `node test/onyx/reproduce.mts`, which also reruns the analyses. [docs/research/REPRODUCE.md](./REPRODUCE.md) lists the commands for each table.

## One failure

`roman-numerals-1`, the second task `compare-protocols.mts` prints. Under the default protocol the 7B's recorded run read the file and answered in prose, and no edit was proposed. Under edit-first it did stage a change, and one edit was refused first. The change it then staged replaced the stub with a range check and a loop. The task's new test passed 0 of 2 with that proposal, and the existing tests passed 1 of 1 (verdict `fails-after`). The refusal path and the test scoring did what they are for: nothing wrong reached the file, and the failure is recorded as a failure. The record is `docs/research/results/2026-12-02-test-protocol/` (run `run-1796176762090-110`).
