# Smoke set: a pilot of the time cap

*These records enter no confirmatory count, and nothing about the tasks, prompts, arms, thresholds or analysis was changed because of them.*

The smoke set was run three times on 2026-12-23, only to pilot the per-unit time cap and to check the pipeline:
- **The first run** was made with the controls an independent review later found defective. Its records are in the repository's history at `2a1754ed13b`, in the folders `smoke/2026-12-23-bugfix-smoke-{agent,single,repaired}` (for example `git show 2a1754ed13b:docs/research/2026-12-23-bugfix-study/smoke/2026-12-23-bugfix-smoke-agent/results.jsonl`), and its longest unit took 69 seconds.
- **The second run** was made after the fixes and the second freeze, on an application at `21273ea7a83`. Its records are in the repository's history at `8b70d210e65`, in the same folders as this run (for example `git show 8b70d210e65:docs/research/2026-12-23-bugfix-study/smoke/2026-12-23-bugfix-smoke-agent-s1/results.jsonl`), and its longest unit took 65.2 seconds.
- **This run** was made after the final freeze, which pins the `src/` tree of main at `b173d71b191`, by `run-study.mts`. It is the one in these folders.

What ran:
- **Tasks and arms.** The 4 smoke tasks (2 Python-Markdown, 2 simplejson, 3 families, none shared with the held-out set) under all four arms, at seed 1: 16 cells, in the registered order (agent, single request, then repaired-text).
- **Model and runtime.** qwen2.5-coder:7b at digest `dae161e2…`, on a private Ollama 0.33.0 on `127.0.0.1:11510`.
- **Application.** The agent arms ran in a frozen copy of the application at `2b1b71c44fa` (this branch with main at `b173d71b191` merged; its `src/` tree is main's), with a clean source tree and a fresh build stamp.
- **Budget.** A completion cap of 2,457 tokens a request for every arm.
- **Machine.** On a charger at 80%; other workers' test suites were running. Each campaign.json records the load average and power at its start and end.

| Campaign | Arm | Units | Longest unit | Median unit | Verdicts | Solved | Campaign time | Load at start |
|---|---|---|---|---|---|---|---|---|
| `2026-12-23-bugfix-smoke-agent-s1` | default (`constrained-envelope`) | 4 | 24.4 s | 5.1 s | 4 no-proposal | 0 | 140 s for both arms | 12.66 |
| `2026-12-23-bugfix-smoke-agent-s1` | edit-first (`constrained-edit-first`) | 4 | 30.7 s | 24.2 s | 2 no-proposal, 1 fails-after, 1 blocked by policy | 0 | (with the above) | |
| `2026-12-23-bugfix-smoke-single-s1` | single-turn | 4 | 22.2 s | 12.8 s | 2 no-proposal, 2 fails-after | 0 | 59 s | 3.37 |
| `2026-12-23-bugfix-smoke-repaired-s1` | repaired-text (exploratory) | 4 | 76.1 s | 34.7 s | 3 no-proposal, 1 fails-after | 0 | 162 s | 2.38 |

A median of four units is the mean of the middle two.

**What the smoke set decided:** the per-unit time cap.
- The longest unit took 76.1 seconds here, 65.2 in the second run and 69 in the first. The cap is 600 seconds, about eight times that.
- The room is for the held-out files, some of which are longer than any smoke file, for seeds 2 and 3, and for a busier machine.
- No unit came near the cap.
- Two repaired-text model turns ended at the completion cap (`streamEnd: "length"`).
- At this pace the 234 confirmatory cells would take under two hours, so the 12-hour cap is unlikely to bind.

**What it did not decide:** anything about the question. Four tasks at one seed are a check that the pipeline works, not a sample.
- **Nothing was solved.** No cell was solved in any of the three smoke runs, so the solved path has not been exercised with a model here; it has been exercised with the reference fixes and in the tests' simulation.
- **Postflight passed:**
  - one record per cell, with the planned digest, seed, completion cap and configuration hash;
  - runtime digests checked before and after the single-request campaign;
  - every reference run passing;
  - no unscored proposal;
  - no scorer note on any cell;
  - integrity counts all zero.

**The run ending.** The application now writes an `ending` into each run's outcome record (main's #63). The study does not read it (PREREGISTRATION.md, "Outcomes"). Here it agreed with the study's own classification: the 4 default runs and the 3 repaired-text runs the scorer found with no proposal ended `no-proposal`, and the 3 edit-first runs without a proposal (2 no-proposal, 1 blocked by policy) ended `edit-refused`. The runs that proposed a file have none.

`analysis.json` beside this page is `analyze-study.mts` run on these 16 cells, only to check that the analysis reads real records. Every comparison is at a floor, and it decides nothing. Its `decision` field is the rubric applied mechanically to these 16 cells, to show the rubric code runs on real records; it is not a decision about the protocol and is not one of the study's outcomes.

`runtime-digests.json` holds the digest checks `run-study.mts` made before and after each campaign of this run. Preflight and run-study append to it whenever they run, including a preflight that fails (for example with the runtime stopped); such appends after the run are not part of the record and are not committed.

Files in each campaign folder:
- **Committed.** `manifest.json`, `campaign.json`, `results.jsonl`, `summary.json`, `traces/shared.jsonl` (the records with machine paths replaced) and `traces/redaction.json` (the rules and their counts: one temporary-folder path in the agent campaign, none in the others).
- **Not committed.** `traces/records.jsonl`, the unredacted records.
- **Rescoring, or running postflight, from the committed files.** Copy each `traces/shared.jsonl` to `traces/records.jsonl` first. The redacted paths do not enter any score or check.
