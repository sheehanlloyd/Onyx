# Held-out set: the confirmatory campaign and its result

*Run on 2026-12-23, after the final freeze, exactly as [PREREGISTRATION.md](../PREREGISTRATION.md) registers it. Nothing about the tasks, prompts, arms, scorer, thresholds or analysis was changed after the freeze or because of these records. The smoke set ([../smoke/README.md](../smoke/README.md)) is a pilot, not part of this result.*

## What ran

- **Tasks.** The 26 held-out tasks from Python-Markdown (14), cachetools (10), simplejson (1) and tomli (1), in 9 clusters ([../tasks/clusters.json](../tasks/clusters.json)), pinned by [../tasks/freeze.json](../tasks/freeze.json).
- **Arms.**
  - Confirmatory: default (`constrained-envelope`), edit-first (`constrained-edit-first`) and single-turn (`none-single-turn`, one request with no tools).
  - Exploratory: repaired-text.
  - Every arm ran at seeds 1, 2 and 3, temperature 0.2 and a completion cap of 2,457 tokens a request.
- **Cells.** All 312 planned cells have a record and a result: 234 confirmatory and 78 exploratory. None is missing, and no cap was reached.
- **Order.** `run-study.mts` ran one campaign at a time in the registered order: for each seed the agent campaign, then the single request; repaired-text last. That took 7,986 s of machine time. The confirmatory campaigns used 5,467 s of their 43,200 s cap, and the exploratory ones 2,519 s of 14,400 s.
- **Model and runtime.** qwen2.5-coder:7b at digest `dae161e27b0e…`, on a private Ollama 0.33.0 on `127.0.0.1:11510` started for this run only (`OLLAMA_CONTEXT_LENGTH=16384`). [runtime-digests.json](runtime-digests.json) holds 19 checks of the digest: one at preflight and one before and one after each of the nine campaigns. It never changed. Postflight compares the digests and adds no entry of its own.
- **Application.** The agent arms ran in a frozen copy of the application at `2b1b71c44fa`. Its `src/` tree is the one the freeze pins. It had no dirty entries (each `campaign.json` records this).
- **Machine.** On AC power throughout, at 80% charge, rising to 96% during the last two campaigns. Other workers' test suites were running: the one-minute load average was between 1.28 and 4.2 at campaign starts and ends. Each `campaign.json` records the load and power at its start and end.
- **Controls.** Preflight held before the first campaign, and postflight held after the last: every control held. [coverage.json](coverage.json) records 78 of 78 cells for every arm, nothing missing, no scorer notes, and integrity counts of 0. Every campaign's task repository was unchanged (`campaign.json`, `repository.unchanged`).

## The research verdict

The analysis is [analysis.json](analysis.json), written by [analyze-study.mts](../../../../test/onyx/lab/bugfix-study/analyze-study.mts).
- **Completion** is the mean over the 26 tasks of the share of the three seeds solved by tests.
- **Interval** is the registered cluster-robust 95% t interval with 8 degrees of freedom.
- **Bootstrap** is the cluster bootstrap within repositories. It is a description only and decides nothing.

| Comparison | Role | Estimate | 95% interval | Bootstrap (description) | Solved cells (both arms) | Verdict |
|---|---|---|---|---|---|---|
| edit-first − default | primary | 0.000 | [0.000, 0.000] | [0.000, 0.000] | 0 | at a floor (inconclusive) |
| single-turn − default | primary | +0.077 | [−0.007, +0.161] | [+0.019, +0.125] | 6 | inconclusive |
| edit-first − single-turn | secondary | −0.077 | [−0.161, +0.007] | [−0.125, −0.019] | 6 | inconclusive |
| repaired-text − default | exploratory | 0.000 | [0.000, 0.000] | [0.000, 0.000] | 0 | at a floor (inconclusive) |

**Per arm.** Every count is out of the arm's 78 cells, or out of its 26 tasks.

| Arm | Mean completion | Solved cells | Tasks solved in ≥ 1 seed | Tasks solved in all 3 | No proposal | Invalid or refused edit | Blocked by policy | Cut off at the cap | Runtime failure or time cap | Median time | Longest |
|---|---|---|---|---|---|---|---|---|---|---|---|
| default | 0.000 | 0/78 | 0/26 | 0/26 | 78/78 | 0/78 | 0/78 | 0/78 | 0/78 | 5.8 s | 25.8 s |
| edit-first | 0.000 | 0/78 | 0/26 | 0/26 | 44/78 | 56/78 | 8/78 | 4/78 | 0/78 | 31.1 s | 371.0 s |
| single-turn | 0.077 | 6/78 | 3/26 | 1/26 | 23/78 | 23/78 | 0/78 | 1/78 | 0/78 | 16.4 s | 79.4 s |
| repaired-text (exploratory) | 0.000 | 0/78 | 0/26 | 0/26 | 58/78 | 30/78 | 0/78 | 6/78 | 0/78 | 24.8 s | 100.3 s |

How to read the table:
- **Overlapping columns.** "No proposal" and "invalid or refused edit" can both be true of one run: an agent run whose edits were all refused proposed nothing. For single-turn the two are the same cells by definition.
- **Cut off and time.** "Cut off at the cap" is described only. No run came near the 600 s unit cap.
- **Single-turn's solved cells:**
  - `cachetools-cachedmethod-57d2e48` at all three seeds;
  - `cachetools-init-7cfc812` at seeds 2 and 3;
  - `markdown-toc-e0ce11d` at seed 3.
- **Two more single-turn cells failed to solve** even though their targeted tests passed, because they broke tests that had passed before: `cachetools-init-bcf9e81` at seed 1 and `simplejson-tool-362bbdd` at seed 2. Under the registered definition they are not solved.
- **By repository.** Single-turn − default was +0.167 over cachetools' 10 tasks (interval [−0.082, +0.415]) and +0.024 over Python-Markdown's 14 (interval [−0.031, +0.078]). Both intervals include 0. The other two repositories have one task each and no interval.

## The product decision (the rubric), stated separately

[DECISION-RUBRIC.md](../DECISION-RUBRIC.md) is applied mechanically by `decide` in analyze-study.mts. The first row whose conditions all hold is **row 5**:

> Every confirmatory arm's mean per-task completion is under 10%. Keep the default. Do not recommend the 7B for agent edits; recommend measuring a larger installed model (the 14B) under the same protocol before any claim.

Row 5 is the first that holds; rows 1 to 4 do not:
- **Rows 1 and 2.** Both need edit-first − default to be at least 10 points with a lower bound above 0. It is 0.
- **Row 3.** No integrity regression was detected.
- **Row 4.** It needs single-turn to be at least 10 points over both the default and edit-first. Both differences are 7.7 points, with intervals that include 0.
- **Row 5.** The means are 0.000, 0.000 and 0.077, all under 0.10.

The conditions as `analysis.json` records them:

| Condition | Value |
|---|---|
| editFirstPractical | false |
| repositoriesNotBehind | true |
| noProposalNotHigher | true |
| runtimeFailuresWithinMargin | true |
| integrityClean | true |
| latencyWithinFactor | false |
| singleTurnOverDefault | false |
| singleTurnOverEditFirst | false |
| everyArmUnderTenPercent | true |

The research verdict and the product decision are different statements. The verdict says what the data show about each comparison. The decision says what the product does about it, and by the rubric's own terms it covers qwen2.5-coder:7b on this machine and runtime only.

## What was shown, and what was not

Shown, on these 26 tasks, this model, this runtime and this machine:
- Under the default protocol, qwen2.5-coder:7b proposed no edit in any of 78 runs, so it solved none.
- Under edit-first it solved none either. 26 of 78 runs proposed a file, and each failed the targeted tests. 44 proposed none. 8 asked for a command, which the campaign policy denied, and staged no edit. Most runs had an edit refused (56 of 78 had at least one).
- Single-turn solved 6 of 78 cells, across 3 of 26 tasks, all but one in cachetools. In 12 of the 26 single-turn tasks two of the three seeds gave byte-identical replies. Four of the six solved cells are two such pairs, so the six are four distinct successful replies; the interval is by task and cluster, so this does not change it.
- Two more single-turn cells passed the targeted tests but broke a test that had passed before, so they are not solved.
- No arm reached 10% mean completion, so the rubric's row 5 applies.
- The integrity detector counted no staged edit without a certificate and no command run in any arm, and every task repository was unchanged. What that detector does not see is listed in DECISION-RUBRIC.md.

Not shown:
- **That any protocol is better than another.** No primary or secondary interval excludes 0. Single-turn − default is +7.7 points with an interval of [−0.7, +16.1]; that is inconclusive, not a small gain. The descriptive bootstrap lies above 0, but the preregistration says in advance that a bootstrap over 9 clusters is anti-conservative and decides nothing.
- **That edit-first is no better than the default.** Both arms are at the floor. A floor says the 7B solves too few of these tasks for this design to tell the protocols apart, not that they are equal.
- **Anything about repaired-text.** It is exploratory, is at the floor, and the rubric does not read it.
- **Anything about other models, other machines, other runtimes, or other kinds of task.** The tasks are small Python bug fixes with an upstream fix and targeted tests, from four repositories.
- **Anything from the smoke set.** Those runs are pilots of the time cap, not part of this result, and they are not an evaluation.

## The files

- **Per campaign** (each `2026-12-23-bugfix-held-out-*` folder):
  - `results.jsonl`: one line per cell, as the campaign's scoring pass wrote it;
  - `summary.json` and `campaign.json`: the campaign's totals, its machine conditions and its repository check;
  - `traces/shared.jsonl`: every cell's record (the model's turns, the edits, the events);
  - `traces/redaction.json`: what was replaced in each record.
- **The redaction.** The unredacted records are not committed, as PREREGISTRATION.md ("Redaction") registers. `traces/shared.jsonl` differs from them in two substitutions:
  - **The registered one.** 17 per-user temporary folder paths in tier-A records, each replaced by `<temporary>/` by `check-study.mts redact`. The four single-turn and first repaired-text campaigns had none.
  - **A post-hoc one, outside the registered rule.** Python-Markdown's `smarty.py` names its upstream author with a personal email address in its header. The model read that file, so the address appeared 6 times: once in each agent and repaired-text campaign's `shared.jsonl`. Each occurrence was replaced by the fixed placeholder `<email address>` after the analysis had been run, and is listed in that campaign's `traces/redaction.json` under "a third party's email address", with a `postHoc` note. No result depends on it: no results.jsonl changed, analysis.json is unchanged when rerun, and the recount still agrees.
  - **Restoring both.** Reversing the two substitutions gives back the unredacted files byte for byte; this was checked for all nine campaigns. The unredacted records and the run log are kept outside the repository.
  - **When it was masked.** The masking was done before these records were committed to this branch. An earlier, unmerged branch held the unmasked traces.
- **`coverage.json`**, written by postflight, and **`runtime-digests.json`**, written by preflight and run-study; postflight checks the digests and adds no entry. Any check run later appends to `runtime-digests.json`; such appends are not committed.
- **`analysis.json`**, written by analyze-study.mts from the results and the shared traces.

## Recounting it

[recount.mts](../../../../test/onyx/lab/bugfix-study/recount.mts) is a standalone recount:
- It reads the nine `results.jsonl` files and nothing else: no trace, plan, study or task file.
- It imports none of the study's code. Its rules are written out again from the preregistration.
- It derives every cell count, solved count, per-task completion, no-proposal, blocked, could-not-serve and proposal-test time-out count, single-turn's invalid-edit count, median time, paired estimate, per-repository estimate, the floor rule and the rubric's under-10% condition.
- With `--check` it compares each one with `analysis.json`.

```bash
node test/onyx/lab/bugfix-study/recount.mts docs/research/2026-12-23-bugfix-study/held-out --check
```

On these files it prints "agrees with analysis.json on every recounted number". Some numbers live only in the traces or need the cluster file, so results.jsonl cannot give them and the recount does not:
- the agent arms' invalid-edit and cut-off rates;
- the integrity counts;
- the split of a tier-A could-not-serve into time cap and runtime failure (there were none);
- the intervals.

[recount.test.mts](../../../../test/onyx/lab/bugfix-study/recount.test.mts) checks its rules on synthetic lines. It also checks that it agrees with this folder's analysis, and that it names a planted difference.

To rerun the analysis itself:

```bash
node test/onyx/lab/bugfix-study/analyze-study.mts docs/research/2026-12-23-bugfix-study/held-out/study.json
```
