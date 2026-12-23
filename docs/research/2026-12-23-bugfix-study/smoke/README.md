# Smoke set: a pilot of the time cap

*Run on 2026-12-23, before the preregistration was final, only to set the per-unit time cap. These records enter no confirmatory count, and nothing about the tasks, prompts, arms, thresholds or analysis was changed because of them.*

What ran:
- **Tasks and arms.** The 4 smoke tasks (2 Python-Markdown, 2 simplejson, 3 families, none shared with the held-out set) under all four arms, at seed 1: 16 cells.
- **Model and runtime.** qwen2.5-coder:7b at digest `dae161e2…`, on a private Ollama 0.33.0 on `127.0.0.1:11510`.
- **Application.** The agent arms ran in a frozen copy of the application at `47caf0baed4`, with a clean source tree.
- **Machine.** Busy: another worker's test suites were running. Each campaign.json records its load average and power.

| Campaign | Arm | Units | Longest unit | Median unit | Verdicts | Campaign time | Load at start | Power at start |
|---|---|---|---|---|---|---|---|---|
| `2026-12-23-bugfix-smoke-agent` | default (`constrained-envelope`) | 4 | 27 s | 6 s | 4 no-proposal | 174 s for both arms | 12.44 | AC, 64%, 94 W |
| `2026-12-23-bugfix-smoke-agent` | edit-first (`constrained-edit-first`) | 4 | 37 s | 34 s | 2 no-proposal, 1 fails-after, 1 blocked by policy | (with the above) | | |
| `2026-12-23-bugfix-smoke-single` | single-turn | 4 | 25 s | 14 s | 2 fails-after, 2 no-proposal | 64 s | 15.38 | AC, 64%, 94 W |
| `2026-12-23-bugfix-smoke-repaired` | repaired-text (exploratory) | 4 | 69 s | 68 s | 3 no-proposal, 1 fails-after | 185 s | 3.41 | AC, 67%, 94 W |

**What the smoke set decided:** the per-unit time cap.
- The longest unit took 69 seconds. The cap is 600 seconds, about eight times that.
- The room is for the held-out files, some of which are longer than any smoke file, for seeds 2 and 3, and for a busier machine.
- No smoke unit came near the cap. At the smoke set's pace the 234 confirmatory cells would take under two hours, so the 12-hour compute cap is unlikely to bind.

**What it did not decide:** anything about the question. Four tasks at one seed are a check that the pipeline works, not a sample. The postflight check passed on all 16 cells: one record each, the planned digest, seed and configuration hash, and every reference run passing.

Files in each campaign folder:
- **Committed.** `manifest.json`, `campaign.json`, `results.jsonl`, `summary.json`, `traces/shared.jsonl` (the records with machine paths replaced) and `traces/redaction.json` (the rules and their counts: one temporary-folder path in the agent campaign, none in the others).
- **Not committed.** `traces/records.jsonl`, the unredacted records. To rescore from the committed files, copy `traces/shared.jsonl` to `traces/records.jsonl` and run `run-lab.mts … --rescore`: the redacted paths do not enter any score.
