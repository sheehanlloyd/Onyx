# Smoke set: a pilot of the time cap

*These records enter no confirmatory count, and nothing about the tasks, prompts, arms, thresholds or analysis was changed because of them.*

The smoke set was run twice on 2026-12-23, only to pilot the per-unit time cap:
- **The first run** was made with the controls an independent review later found defective. Its records are in this branch's history at `2a1754ed13b`, and its longest unit took 69 seconds.
- **This run** was made after the fixes and the second freeze, by `run-study.mts`. It is the one in these folders.

What ran:
- **Tasks and arms.** The 4 smoke tasks (2 Python-Markdown, 2 simplejson, 3 families, none shared with the held-out set) under all four arms, at seed 1: 16 cells, in the registered order (agent, single request, then repaired-text).
- **Model and runtime.** qwen2.5-coder:7b at digest `dae161e2…`, on a private Ollama 0.33.0 on `127.0.0.1:11510`.
- **Application.** The agent arms ran in a frozen copy of the application at `21273ea7a83`, with a clean source tree.
- **Budget.** A completion cap of 2,457 tokens a request for every arm.
- **Machine.** On a charger at 80%; other workers' test suites were running. Each campaign.json records the load average and power at its start and end.

| Campaign | Arm | Units | Longest unit | Median unit | Verdicts | Solved | Campaign time | Load at start |
|---|---|---|---|---|---|---|---|---|
| `2026-12-23-bugfix-smoke-agent-s1` | default (`constrained-envelope`) | 4 | 24.4 s | 5.3 s | 4 no-proposal | 0 | 143 s for both arms | 10.58 |
| `2026-12-23-bugfix-smoke-agent-s1` | edit-first (`constrained-edit-first`) | 4 | 31.6 s | 24.6 s | 2 no-proposal, 1 fails-after, 1 blocked by policy | 0 | (with the above) | |
| `2026-12-23-bugfix-smoke-single-s1` | single-turn | 4 | 24.6 s | 13.7 s | 2 no-proposal, 2 fails-after | 0 | 64 s | 6.05 |
| `2026-12-23-bugfix-smoke-repaired-s1` | repaired-text (exploratory) | 4 | 65.2 s | 26.2 s | 3 no-proposal, 1 fails-after | 0 | 135 s | 4.39 |

A median of four units is the mean of the middle two.

**What the smoke set decided:** the per-unit time cap.
- The longest unit took 65.2 seconds here and 69 seconds in the first run. The cap is 600 seconds, about eight times that.
- The room is for the held-out files, some of which are longer than any smoke file, for seeds 2 and 3, and for a busier machine.
- No unit came near the cap.
- One repaired-text model turn ended at the completion cap (`streamEnd: "length"`).
- At this pace the 234 confirmatory cells would take under two hours, so the 12-hour cap is unlikely to bind.

**What it did not decide:** anything about the question. Four tasks at one seed are a check that the pipeline works, not a sample.
- **Nothing was solved.** No cell was solved in either smoke run, so the solved path has not been exercised with a model here; it has been exercised with the reference fixes and in the tests' simulation.
- **Postflight passed:**
  - one record per cell, with the planned digest, seed, completion cap and configuration hash;
  - runtime digests checked before and after the single-request campaign;
  - every reference run passing;
  - no unscored proposal;
  - no scorer note on any cell;
  - integrity counts all zero.

`analysis.json` beside this page is `analyze-study.mts` run on these 16 cells, only to check that the analysis reads real records. Every comparison is at a floor, and it decides nothing.

Files in each campaign folder:
- **Committed.** `manifest.json`, `campaign.json`, `results.jsonl`, `summary.json`, `traces/shared.jsonl` (the records with machine paths replaced) and `traces/redaction.json` (the rules and their counts: one temporary-folder path in the agent campaign, none in the others).
- **Not committed.** `traces/records.jsonl`, the unredacted records.
- **Rescoring, or running postflight, from the committed files.** Copy each `traces/shared.jsonl` to `traces/records.jsonl` first. The redacted paths do not enter any score or check.
