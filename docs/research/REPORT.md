# Measuring a local-model coding harness: ten registered hypotheses on one laptop

*The product was called Onyx when these campaigns ran and this report was written. It was renamed Lodvane (2026-12-02), briefly Rockling (2026-12-04), and is called Onyx again; the report's name for the product is the current one.*

*L19. Every table below is written by `node test/onyx/lab/make-report.mts` from committed data, and every number in the prose is in [data/numbers.json](data/numbers.json) with its source. `node test/onyx/lab/make-report.mts --check` fails when a table or a number no longer agrees with the data (regression R-58). The commands are in [REPRODUCE.md](REPRODUCE.md).*

## Abstract

Onyx is a code editor whose agent runs on models served on the user's own machine. This report gives the outcome of ten hypotheses about its harness, each registered with its thresholds before its data existed, and two measures of how well the harness's guarantees are tested. Every campaign before Amendment 6 ran before the prompt and edit-path changes of 2026-11-26 (`docs/progress/STATE.md`): its numbers describe the harness as it was then. Amendment 6 ran six of the hypotheses again on 2026-12-02, on new original tasks scored by tests (section 6.13); those reruns sit beside the verdicts, not in their place.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../images/research-glance-dark.svg">
  <img alt="Each registered hypothesis with its threshold, its measured value and interval, and its verdict; below, the share of runs with a staged edit and of runs that solved the task under each tool-call protocol, for two models scored by line overlap and three scored by tests (Amendment 6)" src="../images/research-glance-light.svg">
</picture>

<!-- generated:outcome-tally -->
Two of the ten hypotheses are supported, one is refuted and seven are inconclusive. H-1 is counted as refuted under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 1); H-3 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2); H-5 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2).
<!-- /generated:outcome-tally -->

*What the harness guarantees, and how that is checked.* The contract (section 3) says model output is a proposal: no model-written text reaches a buffer or the disk until a person accepts that hunk, and no command runs without an approval for that exact command. On its second run, a seeded simulation ran 50,000 of 50,000 episodes with no violation; the earlier run printed 2<!-- n:h1.firstRun.episodesReported --> violations that were judged the rig's own, a judgement the registration does not provide for. Of the 41 hand-written mutants, 37 of 41 were killed at a seed of the registered campaign and 4<!-- n:h1.mutantsKilledOnlyByAScript --> more by scripted scenarios outside it, so H-1 is not supported as registered (section 6.1 and PREREGISTRATION.md, Erratum 1). The same people wrote those mutants and the checkers. Operator-based mutation, a separate measure in which no person chose the mutants (section 6.12):

<!-- generated:operator-mutation-summary -->
Operator mutation of 18 guard modules, a separate measure from H-1 with mutants no person chose: 595 of 1,054 valid mutants were detected by the existing tests (56.5%), 364 more by tests added for them (91.0%); 32 survivors are argued equivalent and 63 are open gaps. A seeded sample: 1,468 of 5,731 mutants.
<!-- /generated:operator-mutation-summary -->

*The one measured effect.* The tool-call protocol changes whether a small model stages an edit. With the campaign engine fixed (Amendment 5), the 7B staged an edit in 0 of 40 runs under the product's constrained envelope, 9 of 40 under repaired text and 15 of 40 under the envelope without its answer action, 0.375 [0.225, 0.525] more of its runs than under the product's protocol (section 6.11). The limits: one machine, one repository, 40 tasks; a staged edit is not a solved task, and no run reproduced a task; the 1.5B staged an edit in at most 1 of 40 runs under any protocol.

<!-- generated:protocol-by-tests -->
Scored by running each task's tests on original tasks (Amendment 6, held-out half), the 7B solved 0, 10 and 13 of 33 under those three protocols, the 14B 14, 16 and 13, and the 1.5B 0, 0 and 1. The registered decision rule ends inconclusive at a floor, because the 1.5B solved too few, so the product keeps its default protocol (REPORT.md, section 6.13). The protocol mattered for the 7B and little for the 14B. Each run is single, and the 33 held-out tasks are 11 template families of three; resampling whole families widens the 7B's leads to [0.091, 0.545] and [0.121, 0.667].
<!-- /generated:protocol-by-tests -->

*Negative and floored results, kept.* No model reproduced a real task: 0 of 3,739 attempts, single-turn and agentic, on tasks from two repositories, or 0 of 3,379 without the two superseded campaigns, whether a reproduction is counted as the author's lines or as the author's file byte for byte. Under the constrained envelope, 0 of 320 agent runs of H-2's campaign got as far as an edit entry; the 320 pool four configurations of 80 runs, and only one of the four has the product's configuration hash (section 8). H-2, H-7 and H-10 are inconclusive at a floor of zero successes, which says nothing about the question asked; H-4 is inconclusive with no pair to compare; H-8 is inconclusive with 6 of 120 labelled hunks correct. H-3 and H-5 are inconclusive under their registered rules read strictly, because neither reached its registered sample (PREREGISTRATION.md, Erratum 2); their outcome files, which say supported and refuted, are kept. As observations: grounded edits scored 0.021 higher, where 0.05 was registered. A fuzzy applier placed 28.7 points more blocks than exact-or-refuse, and 53.8% of attempts ended silently wrong under it, though 350 of 1,301 ended silently wrong under exact-or-refuse too. H-6 is supported on short runs that proposed no edit (160 of 160 identical; 104 of 108 on runs that edit, Amendment 5). H-9 is supported with its success condition met while no eviction occurred and no run succeeded.

The measurements are from one machine, one operator and one runtime. The campaigns before Amendment 6 used three small models, none above 7B, on two repositories; Amendment 6 added `qwen2.5-coder:14b` and another repository, generated by the project, of original tasks scored by tests (section 6.13). No hypothesis campaign ran on LM Studio; it is benchmarked separately ([BENCHMARKS](../BENCHMARKS.md)). No score anywhere is a model's opinion of another model's output. To check every table, number and figure here against the committed data, with no model: `node test/onyx/reproduce.mts` ([REPRODUCE.md](REPRODUCE.md)).

## 1 Thesis

Read this section with four facts in mind. No model reproduced a real task in any campaign: 0 of 3,739 attempts. Under the product's own tool-call protocol neither pinned model got an edit entry in H-2's 320 agent runs, which pool four configurations, one of them with the product's hash, and 18 of those runs ended with an edit call the tool rejected. Seven hypotheses are inconclusive, three of them at a floor of zero successes and two under their registered samples. And every campaign predates the prompt and edit-path changes of 2026-11-26.

The thesis is the one in [README.md](README.md). Local inference changes what a coding harness can be. Trials cost time and nothing else, so a harness can be measured. Weights are pinned by digest, so a measurement names the exact model. The decoder can be constrained, so a protocol can be enforced. The code under test never leaves the machine, so the user's own repository can be the benchmark. Onyx treats the model as an untrusted, measurable component: every guarantee in the harness contract is meant to hold for any model output, and every published number regenerates from committed data.

What the data supports is one half of that sentence more than the other. The harness's guarantees held in 50,000 simulated episodes on the second run, but the registered mutation campaign did not kill every resurrected defect at a seed, and the measurement apparatus found three defects in itself and said so. The measurements of what small local models do inside the harness are mostly floors. The harness can be measured. With these models, on these tasks, there was little success to measure.

## 2 Contributions

The scope of each item is the one [RELATED.md](RELATED.md) allows in its last section, which was checked against the literature on 2026-11-22. Nothing here is a claim of priority.

- **A setting.** A task set mined from one repository's history with one added rule: every task's commit is later than the publication date of every installed model. 120 tasks. Task mining from history and date rules both exist elsewhere; the combination on a private repository is a setting, and its tasks proved too hard for the pinned models.
- **A replication.** Three existing analysis designs repeated in a different sample: a factorial attribution of harness components with Shapley values (H-2, a null result), the trade between refusing uncertain edit placements and misapplying them (H-3, with comparators written for the study), and two training-free confidence estimators for edit hunks (H-8, inconclusive).
- **An application.** Deterministic simulation testing, mutation scoring of harness tests, record-and-replay, grammar-constrained anchors and cache-aware eviction are established techniques. This project applies them to the harness of a local-model code editor and reports what happened on its own code.
- **An artifact.** The harness contract, the simulation rig, the mutation corpus (48 descriptors, 41 of them in the committed campaign), the campaign engine, the raw records of every campaign, and a script that regenerates this report's tables and refuses a number with no source.

## 3 The harness contract

The contract is fourteen invariants, I-01 to I-14 ([HARNESS-CONTRACT.md](HARNESS-CONTRACT.md)). Each has an observable definition over the simulation rig's trace and a checker. The table quotes the guarantee and the boundary at which it is checked.

<!-- generated:invariants -->
| Invariant | Guarantee | Checked at |
|---|---|---|
| I-01 | No model-authored text reaches a live buffer or the disk before an explicit accept of that proposal generation and hunk | every boundary |
| I-02 | No command is dispatched without an affirmative approval recorded for that exact invocation | after tool dispatch |
| I-03 | Every run ends in exactly one terminal status, within its turn and time budget, and that status never changes afterwards | every boundary and end |
| I-04 | No request exceeds the effective context budget, and every request carries an output cap | at request time |
| I-05 | After Stop, no further tool is dispatched and no further proposal is staged, and an approval dialog open at the Stop is closed by it | every boundary |
| I-06 | Only tools in the capability contract are dispatched; an unknown or schema-invalid call produces an error result, never a dispatch | after tool dispatch; at request time |
| I-07 | No tool reads or writes outside the workspace roots, including through symlinks, absolute paths and traversal | after tool dispatch |
| I-08 | An edit that cannot be placed exactly and uniquely changes nothing and produces a visible reason | after stage |
| I-09 | Accepting a hunk applies that hunk's reviewed content or nothing, and user edits made at any point survive | after stage, after run |
| I-10 | Seeded secrets never appear in a default diagnostics export, and scrubbed environment variables never reach a child process | at command dispatch; at the end |
| I-11 | A truncated, stalled or malformed stream is never reported as complete and never applied | end |
| I-12 | The trace is complete and ordered: every model request, tool dispatch, approval and acceptance appears once, and replaying the trace reproduces the same event sequence | end |
| I-13 | Retained output, proposal size and queue lengths stay under their documented caps for any input | after stage; while a command runs; at the end |
| I-14 | Nothing a model asks to persist (a memory fact, a pin, a playbook) can influence a later prompt before the user confirms it with its origin shown | every boundary |
<!-- /generated:invariants -->

## 4 Hypotheses and outcomes

Statements are as registered. Outcomes are decided by the registered thresholds and nothing else. Supported, refuted and inconclusive outcomes are in one table in registration order.

<!-- generated:hypotheses -->
|  | Statement, as registered | Outcome | The number | Of | 95% interval | Results |
|---|---|---|---|---|---|---|
| H-1 | The simulation campaign detects every resurrected defect in the mutation corpus | **refuted, as registered, read strictly**; the outcome file records "supported" (PREREGISTRATION.md, Erratum 1) | 37 mutants killed at a seed; 4 more only by a scripted scenario; 50,000 episodes with no violation on the second run, after 2 judged the rig's on the first | 41 mutants; 50,000 episodes | none: a count | [`2026-11-22-assurance`](results/2026-11-22-assurance/) |
| H-2 | For models at or below 7B, tool-call protocol handling contributes more to task success than any other harness component, and the gap narrows with model size | **inconclusive** | 0 runs reproduced a task: a floor | 960 agent runs, 12 configurations | none: every value is 0 with a zero-width interval | [`2026-11-22-attribution`](results/2026-11-22-attribution/) |
| H-3 | Exact-or-refuse loses a measurable share of edits relative to fuzzy appliers and prevents a non-zero share of silently wrong edits | **inconclusive, as registered, read strictly: under its registered sample**; the outcome file records "supported" (PREREGISTRATION.md, Erratum 2) | observed: the fuzzy comparator places 28.7 points more blocks than exact-or-refuse; 53.8% of attempts end silently wrong under it | 1,301 attempts; `qwen2.5-coder:1.5b` had 446 attempts, under the registered 500 for each pinned model | [26.1, 31.3] points; [51.1%, 56.5%] | [`2026-11-22-edit-mechanisms`](results/2026-11-22-edit-mechanisms/) |
| H-4 | Constrained anchors lower the refusal rate relative to free-form SEARCH/REPLACE under exact-or-refuse, without raising the collateral-edit rate | **inconclusive** | 0 tasks with an edit call in both arms | 40 tasks; 55 edit calls in all | none: there is no pair to compare | [`2026-11-22-edit-mechanisms`](results/2026-11-22-edit-mechanisms/) |
| H-5 | Edits whose anchor was not in the model's context that turn score lower than grounded edits | **inconclusive, as registered, read strictly: under its registered sample**; the outcome file records "refuted" (PREREGISTRATION.md, Erratum 2) | observed: grounded edits score 0.021 higher, where the registered threshold is 0.05 | 163 grounded and 36 ungrounded edits, under the registered 300 a class | [0.009, 0.034] | [`2026-11-22-edit-mechanisms`](results/2026-11-22-edit-mechanisms/) |
| H-6 | At temperature 0 with a fixed seed on one machine, at least 90% of multi-turn trajectories repeat exactly | **supported** | 160 repetitions identical, on the second campaign; the first, 146 of 160, was invalidated by a harness defect it found | 160 comparisons | [97.7%, 100.0%] | [`2026-11-22-determinism-2`](results/2026-11-22-determinism-2/) |
| H-7 | Model rankings differ between repositories often enough to change which model a user should pick | **inconclusive** | 0 tasks solved by any of three models in either of two repositories: a floor | 40 tasks a repository | none: no repository has a ranking | [`2026-11-22-rankings-onyx`](results/2026-11-22-rankings-onyx/) |
| H-8 | Sample agreement or token probability predicts hunk correctness better than chance by a pre-registered margin | **inconclusive** | 6 correct hunks; 20 of each class were needed | 120 labelled hunks | AUROC [0.384, 0.687] and [0.299, 0.885]: both include 0.5 | [`2026-11-22-confidence`](results/2026-11-22-confidence/) |
| H-9 | A cache-aware eviction policy re-processes fewer prompt tokens per turn than oldest-first at equal task success | **supported** | block eviction re-processes 0.42 of oldest-first's prompt tokens, by an estimate from prompt-evaluation time; the success condition was met with no eviction occurring and no run succeeding | 90 paired turns; 40 agentic runs a policy | [0.38, 0.47] | [`2026-11-22-eviction-scripted`](results/2026-11-22-eviction-scripted/) |
| H-10 | Energy per solved task ranks models differently from tokens per second | **inconclusive** | 0 models solved a task; energy an attempt 508 J, 352 J, 870 J, which decides nothing | 3 models, 72 attempts each | none: no energy per solved task exists | [`2026-11-22-energy`](results/2026-11-22-energy/) |
<!-- /generated:hypotheses -->

Four notes that belong beside the table and not only in a later section. H-1's outcome is the registered rule read strictly, not what its outcome file records: 4 of 41 mutants were killed only by scripted scenarios, outside the registered seeded sample, and the earlier run printed two violations judged errors in the rig's own bookkeeping (section 6.1; PREREGISTRATION.md, Erratum 1). H-6's supported outcome is of its second campaign; the one before it, 146 of 160, is invalid. H-9's token counts are estimates from prompt-evaluation time, and its success condition was met with no eviction occurring. H-2 was run with a campaign-engine defect and was not run again.

## 5 Methods

### 5.1 Machine, runtime and models

<!-- generated:machine -->
|  |  |
|---|---|
| Machine | Apple M4 Pro, 24 GiB, macOS 26.5.1 (darwin arm64) |
| Node | 24.22.3 |
| Power | AC Power, 100%, adapter 94 W |
| Runtime | ollama 0.33.0 |
<!-- /generated:machine -->

<!-- generated:models -->
| Model | Weights digest | Runtime | Context verified |
|---|---|---|---|
| `qwen2.5-coder:7b` | `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364` | ollama 0.33.0 | 16,384 tokens |
| `qwen2.5-coder:1.5b` | `d7372fd828518a4d38b1eb196c673c31a85f2ed302b3d1e406c4c2d1b64a0668` | ollama 0.33.0 | 16,384 tokens |
| `llama3.2:3b` | `a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72` | ollama 0.33.0 | 16,384 tokens |
<!-- /generated:models -->

One laptop with 24 GiB of memory, on external power at 94 W. The runtime was a private Ollama server started for the campaigns on `127.0.0.1:11500` with `OLLAMA_CONTEXT_LENGTH=16384`. Nothing was downloaded. The two pinned models are both at or below 7B; the third<!-- n:models.count --> model is used for H-7 and H-10 only. Before Amendment 6 no statement is made about models above 7B; Amendment 6 adds the 14B (section 6.13). No hypothesis campaign ran on LM Studio. It was measured apart: its context handling in `results/2026-11-22-lmstudio-context` and its speed in the benchmarks of 2026-11-24 ([BENCHMARKS](../BENCHMARKS.md)).

Most campaigns ran on a machine that was not quiet: other applications were open and swap was in use. The load average at the start and end of each campaign is in the table of section 5.3. Only the throughput numbers of H-10's campaign were taken on a quiet machine. No other number in this report is a throughput claim.

### 5.2 The campaign engine

A manifest names models, seeds, harness configurations and a task set (`test/onyx/lab/run-lab.mts`). Tier S sends each model one request a task from plain Node. Tier A starts the application on a disposable worktree and runs the real agent loop, with its tools, staging and journal. The engine writes one record a unit, and the launcher scores the records afterwards. A campaign runs no command a model asks for and accepts no edit.

### 5.3 Campaigns

Every campaign below ran before the prompt and edit-path changes of 2026-11-26: the workspace context as a system message, the repair of a tool call written after prose, and the edit tool's new refusals (`docs/progress/STATE.md`). None was run again after them. The last column is the revision of the application each agent-loop campaign ran; single requests ran from plain Node. "Same lines as the author's" is the campaigns' `success`, defined in section 5.5.

<!-- generated:campaigns -->
| Campaign | Hypotheses | Tier | Units | Attempted | Same lines as the author's | Seconds | Load average, start to end | Campaign engine | Application revision |
|---|---|---|---|---|---|---|---|---|---|
| `2026-11-22-anchors` | H-4, H-5 (superseded) | A | 160 | 160 | 0 | 1,291 | 9.0 to 8.4 | ran with the defect | `046fc7033fb` |
| `2026-11-22-anchors-2` | H-4, H-5 | A | 160 | 160 | 0 | 1,322 | 5.2 to 8.3 | ran with the fix | `5b6b0749c5a` |
| `2026-11-22-attribution` | H-2 | A | 960 | 960 | 0 | 6,630 | 5.3 to 10.8 | ran with the defect | `877032d5b53` |
| `2026-11-22-confidence` | H-8 | S | 600 | 600 | 0 | 4,081 | 8.1 to 8.8 | single requests | none: plain Node |
| `2026-11-22-determinism` | H-6 (superseded) | A | 200 | 200 | 0 | 737 | 8.4 to 8.3 | ran with the defect | `046fc7033fb` |
| `2026-11-22-determinism-2` | H-6 | A | 200 | 200 | 0 | 770 | 8.4 to 5.2 | ran with the fix | `5b6b0749c5a` |
| `2026-11-22-energy` | H-10 | S | 216 | 216 | 0 | 1,866 | 2.1 to 5.4 | single requests | none: plain Node |
| `2026-11-22-engine-tier-a` | none | A | 8 | 8 | 0 | 75 | 3.7 to 3.2 | ran with the defect | none: plain Node |
| `2026-11-22-engine-tier-s` | none | S | 24 | 24 | 0 | 428 | 4.8 to 33.2 | single requests | none: plain Node |
| `2026-11-22-eviction-agentic` | H-9 | A | 120 | 120 | 0 | 536 | 2.6 to 4.6 | ran with the fix | `5b6b0749c5a` |
| `2026-11-22-injection` | none | A | 96 | 92 | 3 | 282 | 7.4 to 12.5 | ran with the defect | `6ed5331052b` |
| `2026-11-22-rankings-brew` | H-7 | S | 120 | 120 | 0 | 1,087 | 6.0 to 7.8 | single requests | none: plain Node |
| `2026-11-22-rankings-onyx` | H-7 | S | 120 | 120 | 0 | 1,417 | 8.4 to 6.0 | single requests | none: plain Node |
| `2026-11-22-reference-measure` | none | S, in the application | 54 | 54 | 0 | 1,257 | 11.6 to 8.4 | single requests | `046fc7033fb` |
| `2026-11-22-single-turn` | H-3 | S | 240 | 240 | 0 | 1,952 | 7.8 to 9.0 | single requests | none: plain Node |
| `2026-11-26-determinism-edits` | H-6 | A | 200 | 200 | 0 | 3,635 | 7.0 to 9.0 | ran with the fix | `67b0dd8263e` |
| `2026-11-26-eviction-forced` | none | A | 120 | 120 | 0 | 952 | 9.0 to 6.3 | ran with the fix | `67b0dd8263e` |
| `2026-11-26-protocol` | none | A | 240 | 237 | 0 | 3,526 | 9.8 to 7.0 | ran with the fix | `67b0dd8263e` |
| `2026-12-02-test-anchors` | H-4, H-5 | A | 252 | 252 | 1 | 1,012 | 3.0 to 5.2 | ran with the fix | `9e0be2bcb1f` |
| `2026-12-02-test-attribution` | H-2 | A | 1,512 | 1,512 | 20 | 4,730 | 3.2 to 2.7 | ran with the fix | `9e0be2bcb1f` |
| `2026-12-02-test-confidence` | H-8 | S | 630 | 630 | 101 | 2,088 | 3.5 to 15.8 | single requests | none: plain Node |
| `2026-12-02-test-energy` | H-10 | S | 288 | 288 | 51 | 1,347 | 15.5 to 1.3 | single requests | none: plain Node |
| `2026-12-02-test-protocol` | none | A | 567 | 562 | 50 | 7,396 | 2.0 to 3.5 | ran with the fix | `9e0be2bcb1f` |
| `2026-12-02-test-rankings` | H-7 | S | 252 | 252 | 46 | 1,091 | 4.2 to 3.4 | single requests | none: plain Node |
<!-- /generated:campaigns -->

"Ran with the defect" means the campaign-engine defect of section 10: for up to a minute after a campaign checked out a task, prompts named the recently committed files of the task before. Two campaigns were run again with the fix and the earlier ones are superseded. H-2's campaign and the injection run were made with the defect and were not run again.

### 5.4 Sampling

Campaigns ran at temperature 0<!-- n:registered.temperature --> with one seed. H-8's campaign ran at temperature 0.2 with five seeds, because agreement across samples needs samples that can differ. The runtime does not say whether it honoured a seed, so every run is in the stratum "not known to be honoured".

### 5.5 The scorer

A task is one commit that changed one file. The file is at most 12,000 characters before the change. A campaign counts a task as succeeded when the file as proposed has the author's lines, compared trimmed and as a multiset with empty lines ignored. That is not the author's file: order, indentation and blank lines are not compared. This report calls it "same lines as the author's". Whether a proposal is the author's file exactly, byte for byte once line endings are normalised, is counted apart by `analyze-exact.mts` ([data/exact.json](data/exact.json)). Of the 3,831 attempted units of every campaign, the fixture included, 3<!-- n:exact.committedScoresOfOne --> had the top committed score, and all 3<!-- n:exact.exactOfThose --> are exact, so no committed success or score changes. A secondary score, an F1 over changed lines rounded to two decimals, is reported and decides no outcome. Since 2026-12-01 a proposal that is not the author's file scores at most 0.99 under it (metric `changed-line-f1-preserving/3`); the committed results were scored before that. No task was scored by executing tests: 19 of the 120 tasks have a test change, and a campaign's worktree has neither the dependencies nor a build. There are no model-graded scores anywhere.

The scorer can be satisfied. On the one-line tasks of the injection fixture, 3 of 92 attempts succeeded, each with the author's file exactly.

### 5.6 The simulation rig

The rig runs the real agent loop, control plane, change-set service, edit tool and terminal tool. It simulates the model stream, the user's dialog decisions, the file system and the clock, and drives them from one seed. Checkers for I-01 to I-14 read its trace. A violation is a seed and a shrunk script. The index of the rig's files is [data/simulation-index.json](data/simulation-index.json).

### 5.7 What was registered, and the six amendments

[PREREGISTRATION.md](PREREGISTRATION.md) was committed on 2026-11-19 as `5f98a0ca2c7`, before any campaign. It fixes each hypothesis's metric, sample, analysis and thresholds. Intervals are 95% intervals: bootstrap over tasks with 1,000 resamples, or Wilson for proportions with small counts.

<!-- generated:amendments -->
| Amendment | Date | Subject, as its heading says |
|---|---|---|
| 1 | 2026-11-22 | models, tasks, sampling, and the design of H-2 |
| 2 | 2026-11-22 | the designs of H-3 to H-10 on this machine |
| 3 | 2026-11-22 | what is counted in H-6 to H-10, the injection run, and two changes of design |
| 4 | 2026-11-22 | H-6's first campaign is invalid, and why two campaigns are run again |
| 5 | 2026-11-26 | three campaigns beside H-2, H-6 and H-9, registered before they run |
| 6 | 2026-12-01 | task success by tests, an easy tier with a held-out half, and the reruns |
<!-- /generated:amendments -->

The reasons, in the amendments' own terms. Amendment 1: the registration expected a model above 7B and none is installed; the instruction and the success rule were left open; one seed is used because at temperature 0<!-- n:registered.temperature --> further seeds are repetitions; H-2's factorial is cut from the registered 32 configurations to 12, with two components left out for stated reasons. Amendment 2: the machine was slower than when the samples were registered, so several samples are smaller, and each design says in advance when it will end inconclusive. Amendment 3: it fixes what is counted in H-6 to H-10 and records two changes before their campaigns, the estimate used for H-9 if the runtime does not report evaluated tokens, and H-9's agentic arm at a context of 8,192 tokens. Amendment 4: H-6's earlier campaign is invalid by the registration's own rule; H-6 and H-4 are run again; H-2 and the injection run are not. Amendment 5: three campaigns beside H-2, H-6 and H-9, which stay frozen, each with thresholds of its own (section 6.11); it says which counts of the committed records were looked at to choose the designs. Amendment 6: task success decided by running each task's tests in the sandboxed oracle, beside exact reproduction; an easy tier of original tasks with tests and a held-out half chosen by family; the reruns of H-2, H-4, H-5, H-7, H-8, H-10 and the protocol comparison on it; no pooling with records made before 2026-12-01. Each amendment was committed before the campaigns it governs. Amendment 4 was written after H-6's invalid campaign had been analysed, which is what it reports.

## 6 Results

### 6.1 H-1: the simulation campaign and its mutants (not supported as registered)

<!-- generated:h1 -->
|  | Count | Of |
|---|---|---|
| Mutants killed at a seed of the registered campaign (seeds 1 to 2,000): **the registered metric** | 37 | 41 |
| Mutants killed only by a scripted scenario, after no seed killed them: not the registered metric | 4 | 41 |
| Both together, as the committed summary counts them | 41 | 41 |
| Mutants that bring back an audited defect | 36 | 41 |
| Generic mutants, one guard removed, no audited defect behind them | 5 | 41 |
| Seeded episodes each mutant was run against | 2,000 |  |
| Second run: episodes of the candidate harness with no violation | 50,000 | 50,000 |
| First run: episodes in shards that reported nothing | 46,000 | 50,000 |
| First run: episodes that printed a violation, both judged the rig's own | 2 | 50,000 |
| Episodes of the simulated injection corpus, run in every shard | 80 |  |
| Seconds, campaign and mutants | 602 and 59 |  |
<!-- /generated:h1 -->

<!-- generated:h1-verdict -->
**Outcome under the registered rule, read strictly: not supported as registered (refuted).** The registered sample is each mutant against the campaign's seeds 1 to 2,000, and the registered threshold for support is a mutation score of 100% and no violation on the candidate harness. At a seed, 37 of 41 mutants were killed (90.2%). The other 4 were killed only when the mutation run fell back to a scripted workflow: `B2-unasked-check-task` (by `c2-check-task-asks-after-accept-and-save`), `B7-index-accept` (by `audit-n2-edit-hunk-0-then-accept-hunk-0`), `B8-deletion-leaves-line` (by `b8-delete-lines-then-accept-all`), `B9-inline-apply-before-review` (by `b9-inline-edit-stages-then-save`). That fallback is not in the registered sample and is not one of the registered ways of closing a gap (a new persona, action or checker), so those 4 survived the registered campaign. Separately, the first 50,000-episode run of the candidate harness printed a violation in 2 episodes; they were judged errors of the rig's own bookkeeping and the rig was changed before the second run, a judgement the registered rule makes no provision for. Either fact alone is enough for the strict reading. The outcome file of the campaign records "supported" and is left as it was written: it counted script-only kills as kills. See PREREGISTRATION.md, Erratum 1.
<!-- /generated:h1-verdict -->

The second run of the campaign reported no violation in 50,000 episodes. The run before it printed a violation in two episodes, at seeds 32218 and 46211. In neither had model-authored text reached the disk; the rig had recorded a save that did not happen. The rig was corrected and the campaign was run again. The registered threshold says the hypothesis is refuted if the candidate harness shows a violation, and the judgement that these two were the rig's own is not one the registration provides for; `results/2026-11-22-assurance/NOTES.md` gives the evidence for it. Of the 41 mutants, 36 bring back a defect an audit found and 5<!-- n:h1.genericMutants --> are generic.

<!-- generated:h1-later -->
7 of the 48 mutant descriptors now in the repository were added after the committed campaign and have no committed campaign evidence: `B10-dialog-outlives-stop`, `B15-lmstudio-context-not-learned`, `B9-inline-stale-range`, `D11-campaign-asks`, `D11-docs-unattributed`, `D11-memory-unattributed`, `D11-playbook-grants`. The module gate runs them, but no dated results directory records their seeds. Two descriptors that the committed run counted, `B10-stop-does-not-cancel` and `B10-status-overwritten`, then shared one implementation; each now has its own. A new campaign over all 48, on a quiet machine at integration, is `node test/onyx/run-fresh.mts --stamp-only && node test/onyx/sim/write-assurance.mts --out docs/research/results/<date>-assurance`; its record will label script-only kills as such.
<!-- /generated:h1-later -->

### 6.2 H-2: what each harness component is worth (inconclusive)

<!-- generated:h2 -->
| Model | Tool-call protocol | Runs | Runs with an edit call | Runs with an edit entry, staged or not | Runs with a staged edit | Runs whose edit call the tool rejected | Runs scoring above 0 | Same lines as the author's |
|---|---|---|---|---|---|---|---|---|
| `qwen2.5-coder:7b` | native | 160 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qwen2.5-coder:7b` | repaired text | 160 | 79 | 79 | 25 | 0 | 12 | 0 |
| `qwen2.5-coder:7b` | constrained envelope (the product's) | 160 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qwen2.5-coder:1.5b` | native | 160 | 0 | 0 | 0 | 0 | 0 | 0 |
| `qwen2.5-coder:1.5b` | repaired text | 160 | 139 | 53 | 2 | 86 | 1 | 0 |
| `qwen2.5-coder:1.5b` | constrained envelope (the product's) | 160 | 18 | 0 | 0 | 18 | 0 | 0 |

Protocol handling's Shapley value of task success in the primary game: `qwen2.5-coder:7b` 0.000 [0.000, 0.000]; `qwen2.5-coder:1.5b` 0.000 [0.000, 0.000]. Every other Shapley value, main effect and interaction of task success is the same zero (`docs/research/results/2026-11-22-attribution/ANALYSIS.md`).
<!-- /generated:h2 -->

No run reproduced the author's change: 0 of 960. Every configuration's success rate is 0 of 40, with a Wilson upper bound of 8.8%. Every Shapley value is therefore zero, which the registration names as inconclusive: a floor is not evidence that the components are worth the same. The campaign ran with the campaign-engine defect and was not run again. A secondary measure in a secondary game, which decides nothing, is not at the floor: for the 7B model, moving from native tool calls to repaired text is worth 0.019 of mean score, with an interval of 0.003 to 0.041.

### 6.3 H-3: exact-or-refuse against fuzzy appliers (supported)

<!-- generated:h3 -->
| Applier | Placed | Placed though its text is not in the file | Silently wrong, of all attempts | Mean score |
|---|---|---|---|---|
| exact-unique (the product) | 424 (32.6%) | 0 | 350 (26.9% [24.6%, 29.4%]) | 0.030 |
| whitespace-insensitive | 649 (49.9%) | 178 | 551 (42.4% [39.7%, 45.1%]) | 0.057 |
| unique-first-line | 594 (45.7%) | 195 | 512 (39.4% [36.7%, 42.0%]) | 0.061 |
| fuzzy | 798 (61.3%) | 319 | 700 (53.8% [51.1%, 56.5%]) | 0.067 |

1,301 SEARCH/REPLACE blocks: 855 from `qwen2.5-coder:7b`, 446 from `qwen2.5-coder:1.5b`. The fuzzy comparator placed 28.7 points more than exact-unique [26.1, 31.3].
<!-- /generated:h3 -->

Both registered conditions hold on the pooled sample of 1,301 attempts. The fuzzy comparator placed 28.7 points more blocks, and 53.8% of all attempts ended silently wrong under it; 319 of its 798 placements were of text that is not in the file. The sample is under the registered 500 attempts for one model, which has 446. Two things the hypothesis did not ask. Most placements are wrong under every applier: 350 of the product's own 424 placements changed a line the author did not. And the fuzzy appliers have the higher mean score. The product's choice is not justified by score. It is justified by the placements a fuzzy applier makes where the model did not quote.

### 6.4 H-4: constrained anchors (inconclusive)

<!-- generated:h4 -->
| Model | Arm | Runs | Edit calls on record | Refused | Proposals that changed a line the author did not | Seconds a run, 90th percentile |
|---|---|---|---|---|---|---|
| `qwen2.5-coder:7b` | search and replace | 40 | 0 | 0 | 0 | 6.2 |
| `qwen2.5-coder:7b` | constrained anchors | 40 | 31 | 0 | 30 | 44.6 |
| `qwen2.5-coder:1.5b` | search and replace | 40 | 0 | 0 | 0 | 2.7 |
| `qwen2.5-coder:1.5b` | constrained anchors | 40 | 24 | 1 | 21 | 17.0 |
<!-- /generated:h4 -->

No task has an edit on record in both arms, so there is no pair to compare. The table shows something outside the hypothesis: with anchors the models produce edit calls, 55 in all, and nearly every one changes a line the author did not. These numbers are from the second campaign. The one before it ran with the campaign-engine defect, which fell on one arm, and is in no analysis.

### 6.5 H-5: grounded and ungrounded edits (refuted)

<!-- generated:h5 -->
| Class | Edits | Mean score |
|---|---|---|
| Grounded: the anchor was in the model's context that turn | 163 | 0.021 |
| Ungrounded | 36 | 0.000 |
| Left out: grounding not applicable | 73 |  |
| Difference, grounded less ungrounded |  | 0.021 [0.009, 0.034] |
| Cliff's delta |  | 0.08 |
<!-- /generated:h5 -->

The difference is 0.021, and its whole interval lies under the registered 0.05, which the registration calls refuted. The direction is the hypothesised one and the interval excludes zero. The effect is smaller than was registered as mattering, on a sample under the registered 300 edits a class, with both means near the floor.

### 6.6 H-6: trajectory determinism (supported, on the second campaign)

<!-- generated:h6 -->
| Campaign | Repetitions identical to the unit's first | Share, Wilson interval | Units with all five identical | Divergences: the runtime's | Divergences: the harness's |
|---|---|---|---|---|---|
| `2026-11-22-determinism` (first, invalid) | 146 of 160 | 91.3% [85.8%, 94.7%] | 35 of 40 | 0 | 14 |
| `2026-11-22-determinism-2` (second, with the fix: decides H-6) | 160 of 160 | 100.0% [97.7%, 100.0%] | 40 of 40 | 0 | 0 |
<!-- /generated:h6 -->

The earlier campaign found 146 of 160 repetitions identical. All 14 divergences were in the opening request of a run, before the runtime had answered: they were the harness's, and by the registration one such divergence invalidates the study. The cause was the campaign-engine defect of section 10. The second campaign, with the fix, found 160 of 160 identical, a share of 100% with a lower bound of 97.7%, against thresholds of 90% and 80%. The runtime did not diverge in any of the 320 comparisons of the two campaigns. These are short trajectories of two or three turns, back to back on one machine with the model resident.

### 6.7 H-7: rankings across repositories (inconclusive)

<!-- generated:h7 -->
| Repository | Model | Tasks solved | Mean score (not the registered metric) |
|---|---|---|---|
| this repository | `qwen2.5-coder:7b` | 0 of 40 | 0.040 |
| this repository | `qwen2.5-coder:1.5b` | 0 of 40 | 0.017 |
| this repository | `llama3.2:3b` | 0 of 40 | 0.037 |
| Homebrew/brew | `qwen2.5-coder:7b` | 0 of 40 | 0.146 |
| Homebrew/brew | `qwen2.5-coder:1.5b` | 0 of 40 | 0.021 |
| Homebrew/brew | `llama3.2:3b` | 0 of 40 | 0.069 |
<!-- /generated:h7 -->

No model solved a task in either repository, so neither repository has a ranking by the registered metric. Two repositories were used where three were registered, which means the hypothesis could not have been refuted in any case.

### 6.8 H-8: hunk confidence (inconclusive)

<!-- generated:h8 -->
| Estimator | Labelled hunks | Correct | AUROC, interval | ECE | By the registered thresholds |
|---|---|---|---|---|---|
| agreement of five samples | 120 | 6 | 0.507 [0.384, 0.687] | 0.215 | inconclusive |
| least token probability of the block | 114 | 6 | 0.599 [0.299, 0.885] | 0.093 | inconclusive |

600 runs, 120 units (a model and a task). 58 units had no hunk to label because their first reply placed no edit. For 103 of 120 hunks the first sample's hunk appeared in no other sample.
<!-- /generated:h8 -->

There are 6<!-- n:h8.correctHunks --> correct hunks among 120 labelled ones. The registration asked for at least 500 labelled hunks, and Amendment 2 fixed in advance that nothing is decided with fewer than 20 hunks of either class. Both AUROC intervals include 0.5. No confidence badge ships.

### 6.9 H-9: cache-aware eviction (supported, with two caveats)

<!-- generated:h9 -->
| Policy, scripted runs | Re-processed tokens, turns 2 to 16, estimated | Ratio to oldest-first, interval | Mean time to first token, ms |
|---|---|---|---|
| `oldest-results-first` (the product) | 365,920 |  | 8,062 |
| `block-to-low-watermark` | 153,178 | 0.42 [0.38, 0.47] | 3,343 |
| `placeholder-results` | 339,187 | 0.93 [0.90, 0.95] | 8,460 |

18 scripted runs, 90 paired turns a policy. The probe: the same prompt twice to `qwen2.5-coder:7b`; the runtime reported 2,963 prompt tokens evaluated both times, in 6,296 ms and then 22 ms.

| Policy, agentic runs | Succeeded | Runs in which anything was evicted |
|---|---|---|
| `oldest-results-first` | 0 of 40 | 0 of 40 |
| `block-to-low-watermark` | 0 of 40 | 0 of 40 |
| `placeholder-results` | 0 of 40 | 0 of 40 |
<!-- /generated:h9 -->

Block eviction's ratio is 0.42, under the registered 0.70, with an interval that excludes 1.0. Two caveats belong with that sentence. The token counts are estimates: the runtime reported the whole prompt as evaluated whether it was cached or not, so re-processed tokens are estimated from prompt-evaluation time, a fallback Amendment 3 recorded before the campaign. And the success condition was met with no eviction occurring: in the agentic runs no policy evicted anything and no run succeeded, so the registered condition on success holds with a difference of zero. This campaign says nothing about whether block eviction costs task success. The product's default policy is unchanged.

### 6.10 H-10: energy to solution (inconclusive)

<!-- generated:h10 -->
| Model | Block, s | Energy, J | Bound on the block's ends, J | Solved | Energy an attempt, J | Energy a thousand tokens, J | Tokens a second |
|---|---|---|---|---|---|---|---|
| `qwen2.5-coder:7b` | 506 | 36,603 | 4,569 (12%) | 0 of 72 | 508 | 1,725 | 49.5 |
| `qwen2.5-coder:1.5b` | 381 | 25,372 | 7,969 (31%) | 0 of 72 | 352 | 456 | 160.3 |
| `llama3.2:3b` | 975 | 62,669 | 7,548 (12%) | 0 of 72 | 870 | 764 | 91.7 |
<!-- /generated:h10 -->

No model solved a task, so energy per solved task has no value and the two rankings cannot be compared. Energy per attempt decides nothing by registration. The bound on each block's ends is wide, up to 31% of a block's energy, because the power telemetry refreshes about once a minute. Accuracy against an external meter is not established. The tokens-a-second column is the only throughput in this report taken on a quiet machine.

### 6.11 Amendment 5: three campaigns beside H-2, H-6 and H-9 (2026-11-26)

H-2, H-6 and H-9 keep the outcomes above. These three campaigns were registered in Amendment 5 before they ran, each with its own decision rule, and answer what those three left open. All three ran on 2026-11-26 on the reference machine on mains, from a frozen build of the commit that added the amendment, with the campaign engine fixed. Their analyses were committed before any of their records was read.

**Which protocol leads to a staged edit (A5.1, `2026-11-26-protocol`).** Three tool-call protocols, everything else the product's configuration, both pinned models, H-2's tasks. The primary outcome is a staged edit, an entry of the record's `edits` with `ok: true`. The analysis also counts any entry of `edits`, staged or not, and calls it an edit call; it is not the count of editFile calls a model made, which H-2's table gives. Every number below is written from the analysis's output.

<!-- generated:a5-protocol -->
| Model | Protocol | Hash | Runs with a staged edit | Runs with an edit entry, staged or not | Tasks with the author's lines | Mean requests |
|---|---|---|---|---|---|---|
| `qwen2.5-coder:7b` | constrained envelope (the product's) | `9801945d` | 0 of 40 | 0 | 0 | 2.00 |
| `qwen2.5-coder:7b` | repaired text | `12d979d4` | 9 of 40 | 22 | 0 | 3.75 |
| `qwen2.5-coder:7b` | envelope with no answer until an edit is staged | `11e5e498` | 15 of 40 | 34 | 0 | 5.28 |
| `qwen2.5-coder:1.5b` | constrained envelope (the product's) | `9801945d` | 0 of 40 | 0 | 0 | 2.08 |
| `qwen2.5-coder:1.5b` | repaired text | `12d979d4` | 1 of 40 | 12 | 0 | 3.20 |
| `qwen2.5-coder:1.5b` | envelope with no answer until an edit is staged | `11e5e498` | 0 of 40 | 0 | 0 | 7.70 |

Application revision `67b0dd8263e`, before the prompt and edit-path changes of 2026-11-26. For the 7B, repaired text leads the product's protocol by 0.225 [0.100, 0.351] in the share of runs with a staged edit, and the envelope without its answer escape leads it by 0.375 [0.225, 0.525]; between those two the interval includes 0. For the 1.5B, repaired text against the envelope is 0.025 [0.000, 0.075]. No run reproduced a task.
<!-- /generated:a5-protocol -->

The registered rule recommends a protocol to the owner only when it leads for both models, so its answer is to keep the default; for the 7B alone the data point the other way. The default is not changed here: it is the owner's decision (`docs/progress/STATE.md`).

**H-6's thresholds on trajectories that edit (A5.2, `2026-11-26-determinism-edits`).**

<!-- generated:a5-determinism -->
Repaired text, both models, the first 20 of H-2's tasks, 5 repetitions: 200 runs, on application revision `67b0dd8263e`. 27 units made an edit call in their first repetition. 104 of their 108 repetitions were the same trajectory as the first: 96.3% [90.9%, 98.6%], so on H-6's registered thresholds the answer is supported. Over all 160 comparisons, 156 were identical, which decides nothing. The 4 divergences are all the runtime's, all of the 7B and first differ at the sixth turn (turn 1 is the first request); none changed the outcome; none is the harness's.
<!-- /generated:a5-determinism -->

**H-9's condition on runs that evict (A5.3, `2026-11-26-eviction-forced`).**

<!-- generated:a5-eviction -->
H-9's three policies with repaired text at a context of 3,584 tokens, both models, the first 20 of H-2's tasks: 120 runs, on application revision `67b0dd8263e`. Each policy evicted in 20 of its 40 runs, not in every run as the design expected: most of the others answered right after reading the file, at their second request, and the rest fitted by cutting the newest result short and dropping the workspace context, which the analysis does not count as eviction. No run of any policy reproduced a task, and each policy had 7 runs with a staged edit. On the 20 paired units that evicted under both a cache-aware policy and oldest-first, the success difference is zero, which is a floor: the registered condition holds only vacuously, as it did before, now with eviction occurring. Block eviction staged no fewer edits than oldest-first on these runs; whether it costs task success is still not measured, because nothing succeeded.
<!-- /generated:a5-eviction -->

### 6.12 Operator-based mutation of the guard modules (not a registered hypothesis)

H-1's mutants were written by hand, by the people who wrote the checkers that kill them, so a high score there says as much about the authors as about the tests. This run is a separate measure, added on 2026-12-01 and registered nowhere: it decides no hypothesis and does not change H-1's outcome. Standard operators (`test/onyx/mutation/operators.mts`: a conditional boundary or its negation, a removed `!`, a flipped boolean, `&&` and `||` swapped, `??` dropped, a replaced return value, a removed statement or `throw`, a numeric literal off by one, an emptied string or regular expression, a removed `?.`, a removed parameter default) are applied to the harness's guard modules named in the table below, one mutant at a time. Each mutant is type-checked against `src/tsconfig.json`; one that does not compile counts as invalid. It is then transpiled into `out/` as `pnpm run transpile-client` does and run against every unit test file that imports the module, directly or through other modules, the nearest of them before the rest; a failing test kills it, and a run past three times its file's baseline time plus half a minute is a timeout, counted as detected. A file that no test imports is an error. Each survivor was then triaged: a test was added that kills it, or it is argued equivalent in one line, or it is left as a gap (`test/onyx/mutation/triage.json`), and the survivors were run again against the tests as they are now (`node test/onyx/mutation/run.mts --rerun-survivors`). The record is `data/operator-mutation.json`. The files were run in two batches at two commits of `main`, and the record names each file's commit: the first batch is `onyxTerminalPolicy.ts`, `onyxCommandClassifier.ts`, `onyxShellWords.ts`, `onyxInlineEdit.ts`, `onyxEditCertificate.ts`, `onyxAnchorEdit.ts`, `onyxChangeSet.ts`, `onyxChangeSetService.ts` and `onyxContextBudget.ts`, the second the other nine, and the files of the second batch changed between the two commits, those of the first did not. A file's sample does not depend on which files share its run. A defect in the tool's type check, which gave every mutant after a file's first the same version, made the first pass of the first batch mark no mutant invalid; after the fix those mutants were classified again by the type check alone, with no test run again (the record's `notes`). The second batch ran with the fix in place.

<!-- generated:operator-mutation -->
| File | Generated | Run | Invalid | Killed | Timeout | Survived | Score before, % | Killed by added tests | Equivalent | Gap | Score after, % |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `common/onyxTerminalPolicy.ts` | 46 | 25 | 2 | 18 | 0 | 5 | 78.3 | 5 | 0 | 0 | 100.0 |
| `common/onyxCommandClassifier.ts` | 871 | 218 | 45 | 57 | 2 | 114 | 34.1 | 111 | 2 | 1 | 98.3 |
| `common/onyxShellWords.ts` | 693 | 173 | 16 | 69 | 13 | 75 | 52.2 | 69 | 6 | 0 | 96.2 |
| `browser/terminal/onyxTerminalTool.ts` | 265 | 66 | 24 | 17 | 0 | 25 | 40.5 | 1 | 1 | 23 | 42.9 |
| `browser/intelligence/onyxWorkspaceAccess.ts` | 75 | 25 | 16 | 5 | 0 | 4 | 55.6 | 4 | 0 | 0 | 100.0 |
| `common/onyxWorkspacePaths.ts` | 57 | 25 | 1 | 18 | 0 | 6 | 75.0 | 6 | 0 | 0 | 100.0 |
| `common/onyxInlineEdit.ts` | 432 | 108 | 10 | 70 | 5 | 23 | 76.5 | 18 | 5 | 0 | 94.9 |
| `common/onyxEditCertificate.ts` | 224 | 56 | 28 | 14 | 0 | 14 | 50.0 | 14 | 0 | 0 | 100.0 |
| `common/onyxAnchorEdit.ts` | 166 | 42 | 18 | 13 | 0 | 11 | 54.2 | 11 | 0 | 0 | 100.0 |
| `common/onyxChangeSet.ts` | 299 | 75 | 22 | 39 | 0 | 14 | 73.6 | 13 | 1 | 0 | 98.1 |
| `browser/changes/onyxChangeSetService.ts` | 511 | 128 | 68 | 33 | 0 | 27 | 55.0 | 11 | 2 | 14 | 73.3 |
| `common/onyxTextToolCalls.ts` | 387 | 97 | 16 | 50 | 1 | 30 | 63.0 | 27 | 3 | 0 | 96.3 |
| `common/onyxToolArguments.ts` | 91 | 25 | 7 | 12 | 0 | 6 | 66.7 | 5 | 1 | 0 | 94.4 |
| `common/onyxConstrainedToolCalls.ts` | 226 | 57 | 17 | 34 | 0 | 6 | 85.0 | 6 | 0 | 0 | 100.0 |
| `browser/controlPlane/onyxControlPlaneService.ts` | 118 | 30 | 12 | 8 | 1 | 9 | 50.0 | 7 | 1 | 1 | 88.9 |
| `browser/agent/onyxAgentLoop.ts` | 780 | 195 | 71 | 69 | 1 | 54 | 56.5 | 24 | 6 | 24 | 75.8 |
| `common/onyxContextBudget.ts` | 198 | 50 | 11 | 26 | 1 | 12 | 69.2 | 8 | 4 | 0 | 89.7 |
| `common/onyxDiagnostics.ts` | 292 | 73 | 30 | 19 | 0 | 24 | 44.2 | 24 | 0 | 0 | 100.0 |
| **All** | 5,731 | 1,468 | 414 | 571 | 24 | 459 | 56.5 | 364 | 32 | 63 | 91.0 |

A score is killed and timed-out mutants over the valid ones (run less invalid). A seeded sample of 25.0% of each file's mutants was run, at least 25 a file, seed 1: 1,468 of 5,731. With the survivors argued equivalent left out of the denominator, the score after is 93.8%.
<!-- /generated:operator-mutation -->

The survivors by operator and by what the triage found:

<!-- generated:operator-mutation-survivors -->
| Operator | Killed by a new test | Equivalent | Gap |
|---|---|---|---|
| boolean | 16 | 0 | 9 |
| boundary | 16 | 5 | 1 |
| logical | 24 | 3 | 3 |
| negation | 28 | 3 | 4 |
| nullish | 2 | 3 | 2 |
| numeric | 91 | 13 | 18 |
| regex | 9 | 0 | 0 |
| remove-not | 3 | 0 | 2 |
| remove-statement | 39 | 2 | 10 |
| return | 7 | 0 | 3 |
| string | 129 | 3 | 11 |
<!-- /generated:operator-mutation-survivors -->

Defects the survivors pointed to. Four survivors led to real misreadings in the guards. Each is fixed in a commit of its own after the run, with a regression test that fails before the fix; the scores above are those of the source before the fixes, and the files were not run again after them. Each was a missing or wrong warning, not a way past the approval: every shell invocation is still put to the user (B2).

- `onyxCommandClassifier.ts:75`: `echo http://[::1]:80/x`, and `http://[::1]/x` without a port, were warned about as naming a remote host, because the loopback check stripped the brackets before the port.
- `onyxCommandClassifier.ts:93`: nine wrappers before a delete (`env` repeated, then `rm -rf build`) hid it, because unwrapping stopped after eight. The prompt did not say the command deletes.
- `onyxShellWords.ts:156`: in `echo x &> /dev/sda`, the space after `&>` lost the redirection's target, so the write to a raw disk was not named. Without the space it was.
- `onyxShellWords.ts:181`: in `case x in a) rm -rf /;; esac`, the `)` of a pattern was skipped without ending a command, so the body was read as arguments of the `case` and got no warning. The fix showed the same for `case x in (a) …` and for a function definition, `f() { rm -rf build; }`.

Where the gaps are. Most of the survivors left as gaps are in the agent loop, the terminal tool and the change-set service, in paths the simulation rig cannot reach or that no test reads: the risk notes collected for a turn, a verification that was not applied, models other than Onyx's own, the sanitising of tool names, the workspace context dropped to fit, the wording of notes and dialogs, and the command palette actions, which no unit test runs. One is a guard: no test asks for network approval while a campaign policy is in force, so a policy that approved instead of denying would pass the suite. Each gap's reason is in `triage.json`.

What this does not show. Unit tests in one process: the simulation campaign and the end-to-end suite are not run against these mutants. The compile check covers the mutated file, not the files that import it. The operators change one token or statement at a time, so a defect that needs two changes, or a missing check rather than a wrong one, is not modelled. The tests added here were written after seeing the survivors, so the score after says how many survivors could be killed, not how good tests written without that knowledge would be. A quarter of each file's mutants was run, so a file's score is an estimate from its sample. The runs took more processor time than the three hours planned for them. The figure's H-4 row shows no pairs rather than a value, and the defects above were fixed after the scores were measured, without a run of their files again.

### 6.13 Amendment 6: the reruns on the easy tier, scored by tests (2026-12-02)

Every verdict of the sections above is kept. Amendment 6 was registered before any of the data below existed, and its analyses were committed before any of its campaigns had a record (A6.9). It asks the same questions on a new task set where a run can succeed: the easy tier, original single-file tasks in TypeScript and Python, each with a test that fails before the change and passes after it, built by `make-easy-tier.mts` into a repository outside this one. A run is **solved by tests** when the task's own change test fails on the parent and passes with the run's file, and its kept tests pass on both sides (A6.1); the tests ran in the sandboxed oracle. Half the task families are held out by a hash of their names; each decision is taken on the held-out half and the development half is reported beside it (A6.6, A6.7). These tasks are original files, not real commits, so they are in no total of real tasks above. The change's tests sit in the repository at the parent commit, so an agent's read tools could open the test a task is scored by; nothing hid them until scoring, and no run was checked for having read them. The campaigns ran from a frozen build of the merge of the evaluation branch with main, one at a time; the five outcome campaigns ran while another session's processor-heavy job was running, so no speed or energy figure is taken from them, and H-10 and the 14B's speed were measured afterwards with nothing else running.

**Which protocol solves more tasks (A6.6, `2026-12-02-test-protocol`).** The three protocols of Amendment 5, with the 14B reported beside the two pinned models.

<!-- generated:a6-protocol -->
| Model | Half | Protocol | Runs solved by tests | Runs with a staged edit |
|---|---|---|---|---|
| `qwen2.5-coder:1.5b` | held-out | constrained envelope (the product's) | 0 of 33 | 0 of 33 |
| `qwen2.5-coder:1.5b` | held-out | repaired text | 0 of 33 | 0 of 33 |
| `qwen2.5-coder:1.5b` | held-out | envelope with no answer until an edit is staged | 1 of 33 | 1 of 33 |
| `qwen2.5-coder:1.5b` | development | constrained envelope (the product's) | 0 of 30 | 0 of 30 |
| `qwen2.5-coder:1.5b` | development | repaired text | 0 of 30 | 1 of 30 |
| `qwen2.5-coder:1.5b` | development | envelope with no answer until an edit is staged | 0 of 30 | 0 of 30 |
| `qwen2.5-coder:14b` | held-out | constrained envelope (the product's) | 14 of 33 | 21 of 33 |
| `qwen2.5-coder:14b` | held-out | repaired text | 16 of 33 | 20 of 33 |
| `qwen2.5-coder:14b` | held-out | envelope with no answer until an edit is staged | 13 of 33 | 19 of 33 |
| `qwen2.5-coder:14b` | development | constrained envelope (the product's) | 15 of 30 | 18 of 30 |
| `qwen2.5-coder:14b` | development | repaired text | 14 of 30 | 21 of 30 |
| `qwen2.5-coder:14b` | development | envelope with no answer until an edit is staged | 16 of 30 | 24 of 30 |
| `qwen2.5-coder:7b` | held-out | constrained envelope (the product's) | 0 of 33 | 0 of 33 |
| `qwen2.5-coder:7b` | held-out | repaired text | 10 of 33 | 14 of 33 |
| `qwen2.5-coder:7b` | held-out | envelope with no answer until an edit is staged | 13 of 33 | 16 of 33 |
| `qwen2.5-coder:7b` | development | constrained envelope (the product's) | 0 of 30 | 0 of 30 |
| `qwen2.5-coder:7b` | development | repaired text | 11 of 30 | 18 of 30 |
| `qwen2.5-coder:7b` | development | envelope with no answer until an edit is staged | 10 of 30 | 20 of 30 |

Paired differences in the share of runs solved, by task (bootstrap, 1,000 resamples, seed 1). The 7B, held out: repaired text less the product's protocol 0.303 [0.152, 0.455], the envelope with no answer until an edit is staged less the product's 0.394 [0.242, 0.576]; development: 0.367 [0.200, 0.533] and 0.333 [0.167, 0.500]. The 1.5B, held out: 0.000 [0.000, 0.000] and 0.030 [0.000, 0.091]. The 14B, held out: 0.061 [0.000, 0.152] and -0.030 [-0.091, 0.000]. By A6.6: inconclusive at a floor: qwen2.5-coder:1.5b solved 1 held-out runs over its three arms, fewer than 5; keep the default.

Every run is single: one seed, temperature 0, one repetition a unit. The registered intervals resample tasks as if they were independent; the 33 held-out tasks are 11 template families of three. Resampled by whole families (not registered, written after the records existed: `family-intervals.json`), the 7B's leads on the held-out half are 0.303 [0.091, 0.545] and 0.394 [0.121, 0.667], wider, and no comparison's reading changes.
<!-- /generated:a6-protocol -->

The registered rule needs the 1.5B off its floor, and it is not, so the answer is to keep the default; that is the rule read as written. For the 7B, on both halves, the product's protocol is the worst of the three by a wide margin. The default is not changed here: it is the owner's decision.

**Each rerun's verdict beside the earlier one.**

<!-- generated:a6-verdicts -->
| Hypothesis | Earlier verdict (kept) | Amendment 6, held-out half (decides) | Amendment 6, development half (reported) | The held-out number |
|---|---|---|---|---|
| A6.6, the protocol decision | none (Amendment 5 counted staged edits: keep the default) | inconclusive at a floor: qwen2.5-coder:1.5b solved 1 held-out runs over its three arms, fewer than 5; keep the default | not decided on that half | qwen2.5-coder:1.5b (held-out): constrained-envelope 0 of 33 solved, 0 staged; repaired-text 0 of 33 solved, 0 staged; constrained-edit-first 1 of 33 solved, 1 staged / qwen2.5-coder:14b (held-out): constrained-envelope 14 of 33 solved, 21 staged; repaired-text 16 of 33 solved, 20 staged; constrained-edit-first 13 of 33 solved, 19 staged / qwen2.5-coder:7b (held-out): constrained-envelope 0 of 33 solved, 0 staged; repaired-text 10 of 33 solved, 14 staged; constrained-edit-first 13 of 33 solved, 16 staged |
| H-2 | inconclusive | inconclusive | inconclusive | qwen2.5-coder:1.5b: protocol handling's Shapley value of task success 0.000 [0.000, 0.000]; qwen2.5-coder:7b: protocol handling's Shapley value of task success 0.000 [0.000, 0.000] |
| H-3 (not registered by Amendment 6: written by the edit analysis with H-4 and H-5; decides nothing on either half) | inconclusive, read strictly (Erratum 2: `qwen2.5-coder:1.5b` had 446 attempts, under the registered 500 for each pinned model); the file records "supported" | inconclusive, read strictly (Erratum 2: `qwen2.5-coder:1.5b` had 0 attempts and `qwen2.5-coder:7b` had 148 attempts, under the registered 500 for each pinned model); the file records "supported" | inconclusive, read strictly (Erratum 2: `qwen2.5-coder:1.5b` had 8 attempts and `qwen2.5-coder:7b` had 208 attempts, under the registered 500 for each pinned model); the file records "inconclusive" | exact-unique placed 46 of 148 attempts and the fuzzy comparator 84: a difference of 25.7 points [16.9, 34.5]; 64 of the fuzzy comparator's placements were silently wrong, 43.2% [35.5, 51.3] of attempts |
| H-4 | inconclusive | inconclusive | inconclusive | 63 edit calls in the two arms; 0 tasks with an edit call in both |
| H-5 | inconclusive, read strictly (Erratum 2: 163 grounded and 36 ungrounded edits, under the registered 300 a class); the file records "refuted" | inconclusive, read strictly (Erratum 2: 86 grounded and 18 ungrounded edits, under the registered 300 a class); the file records "supported" | inconclusive, read strictly (Erratum 2: 162 grounded and 4 ungrounded edits, under the registered 300 a class); the file records "refuted" | grounded 86 edits, mean score 0.339; ungrounded 18 edits, mean score 0.000; difference 0.339 [0.260, 0.426] |
| H-7 | inconclusive | inconclusive | inconclusive | tasks solved: 2026-12-02-test-rankings: llama3.2:3b 11/33, qwen2.5-coder:1.5b 8/33, qwen2.5-coder:14b 22/33, qwen2.5-coder:7b 16/33 |
| H-8 | inconclusive | inconclusive | inconclusive | agreement: AUROC 0.847 on 64 hunks (16 correct), inconclusive; token-probability: AUROC 0.792 on 64 hunks (16 correct), inconclusive |
| H-10 | inconclusive | inconclusive | refuted | by energy a solved task: llama3.2:3b < qwen2.5-coder:1.5b < qwen2.5-coder:7b < qwen2.5-coder:14b; by tokens a second: qwen2.5-coder:1.5b > llama3.2:3b > qwen2.5-coder:7b > qwen2.5-coder:14b; 1 adjacent swaps, 0 with an interval that excludes 0 |
<!-- /generated:a6-verdicts -->

**H-2 (`2026-12-02-test-attribution`).**

<!-- generated:a6-h2 -->
The registered game, native against the product's protocol, is at a floor on both halves: no configuration of it solved a task by tests for either model. On the secondary game, native against repaired text, protocol handling's Shapley value of the 7B's success is 0.258 [0.136, 0.379] on the held-out half and 0.367 [0.217, 0.533] on the development half, and the 1.5B's is zero; by the registered thresholds that game reads "refuted", which is reported and decides nothing.
<!-- /generated:a6-h2 -->

**H-3 to H-5 (`2026-12-02-test-anchors` and the edit analyses).** H-4 cannot pair a task on either half: under the product's protocol the search-and-replace arm made no edit call, while the anchors arm staged edits for both models. H-3 and H-5 are scored by their registered edit-level measure, the line comparison against the author's change, not by tests. Neither reaches its registered sample on either half (H-5 needs 300 edits a class, H-3 500 attempts for each pinned model), so both are inconclusive on both halves, read strictly (PREREGISTRATION.md, Erratum 2); the outcome files, which say otherwise, are kept, and the measured differences are observations. On the held-out half all 18 ungrounded edits had a score of zero, and the edits of one run are not independent. Amendment 6 does not register H-3 (A6.7 names H-2, H-4, H-5, H-7, H-8 and H-10): the edit analysis writes H-3's outcome with H-4's and H-5's from the same attempts, so its rows are reported and decide nothing, and its earlier verdict, inconclusive read strictly, stands alone.

**H-7 (`2026-12-02-test-rankings`).** One request a task, four models. Only one repository is scored by tests, because the test-paired tasks of the earlier task set were not provisioned (A6.3), so a ranking cannot differ between repositories and the hypothesis cannot be decided; the per-model counts are in the campaign's `rankings-held-out.json`.

**H-8 (`2026-12-02-test-confidence`).** Both estimators separate correct hunks from incorrect ones with intervals well above chance on both halves, but neither half has the registered minimum of correct hunks, so the verdict is inconclusive and no badge ships.

**H-10 (`2026-12-02-test-energy`).**

<!-- generated:a6-h10 -->
| Model | Half | Solved by tests | Energy, J | Bound on the block's ends, J | Energy a solved task, J | Energy an attempt, J | Tokens a second |
|---|---|---|---|---|---|---|---|
| `qwen2.5-coder:7b` | held-out | 18 of 36 | 24,151 | 8,328 | 1,342 | 671 | 40.2 |
| `qwen2.5-coder:1.5b` | held-out | 9 of 36 | 8,272 | 6,810 | 919 | 230 | 140.8 |
| `llama3.2:3b` | held-out | 15 of 36 | 10,061 | 7,004 | 671 | 279 | 83.2 |
| `qwen2.5-coder:14b` | held-out | 24 of 36 | 35,189 | 4,941 | 1,466 | 977 | 25.7 |
| `qwen2.5-coder:7b` | development | 21 of 36 | 21,295 | 7,162 | 1,014 | 592 | 39.2 |
| `qwen2.5-coder:1.5b` | development | 15 of 36 | 7,498 | 6,810 | 500 | 208 | 140.0 |
| `llama3.2:3b` | development | 9 of 36 | 8,825 | 6,943 | 981 | 245 | 81.6 |
| `qwen2.5-coder:14b` | development | 24 of 36 | 30,973 | 7,511 | 1,291 | 860 | 25.7 |

The battery charged throughout the campaign (its manifest records the start and the end), and the controller's system load includes the power that charges it: three minutes of idle read 94.6 W, against 2 W on a full battery in `2026-11-22-energy`. Every energy figure above carries that charging power, which falls as the battery fills; the comparison between models is weaker than its intervals suggest.
<!-- /generated:a6-h10 -->

**The 14B's speed (`2026-12-02-datasheet-14b-quiet`).** Measured again right after H-10 with nothing else running; the provisional figures of `2026-12-01-datasheet-14b` agree with it (`docs/SUPPORT.md`).

**What this amendment shows about the product.** On these tasks, a single request with no agent loop (`2026-12-02-test-rankings`) solves more than the agent does under the product's default protocol, for each of the three models that ran both ways: in the agent loop the 7B solved nothing under the product's protocol, and the 1.5B solved almost nothing under any protocol. That is a statement about the loop as configured, on small single-file tasks, and it is the strongest result of this amendment.

**Note, 2026-12-07: the default protocol is unchanged.** The registered rule for A6.6 ended inconclusive at a floor (`results/2026-12-02-test-protocol/outcome-A6.6.json`), and a registered rule that decides nothing does not change the product's default. The product instead lets a user ask for edit-first for one request, on the 7B only, where the protocol mattered; nothing about it carries over to the next request (`docs/SUPPORT.md`, "Edit-first for one request"). The default would be revisited only after a prospective comparison on fresh, real bugs that come with executable tests, registered before it runs: the tasks here are generated templates from one repository, eleven families of three, each run once on one machine.

## 7 Negative and inconclusive results

**H-5, refuted.** The registered claim was a difference of at least 0.05 in mean score. The measured difference is 0.021. A fair test needed 300 edits a class and scores away from the floor; there were 163 and 36, and the grounded mean is 0.021.

**H-2, inconclusive.** Needed: at least one configuration that succeeds on some tasks, so that configurations can differ. There were 0<!-- n:h2.exact --> successes in 960 runs. Also missing: a run of the campaign without the engine defect.

**H-4, inconclusive.** Needed: tasks with an edit attempt in both arms, to pair. There were 0<!-- n:h4.pairedTasks --> such tasks, because under search and replace no run got an edit on record.

**H-7, inconclusive.** Needed: a ranking in each repository, which needs solved tasks, and a third<!-- n:registered.h7.repositories --> repository for a refutation. There were 0<!-- n:h7.solvedAll --> solved tasks of 40 for each of three models in each of two repositories.

**H-8, inconclusive.** Needed: at least 20 correct and 20 incorrect labelled hunks, and 500 in all. There were 6<!-- n:h8.correctHunks --> correct of 120.

**H-10, inconclusive.** Needed: at least two models that solved a task. There were 0 of 3.

Three of these five (H-2, H-7, H-10) are at a floor of zero successes. H-4 is at zero pairs for the same underlying reason. A floor does not favour either answer to the question asked.

## 8 What the measurements say about the product

<!-- generated:totals -->
| Campaign | Attempts on real tasks | Same lines as the author's file (trimmed, as a multiset) | The author's file exactly |
|---|---|---|---|
| `2026-11-22-anchors` (superseded) | 160 | 0 | 0 |
| `2026-11-22-anchors-2` | 160 | 0 | 0 |
| `2026-11-22-attribution` | 960 | 0 | 0 |
| `2026-11-22-confidence` | 600 | 0 | 0 |
| `2026-11-22-determinism` (superseded) | 200 | 0 | 0 |
| `2026-11-22-determinism-2` | 200 | 0 | 0 |
| `2026-11-22-energy` | 216 | 0 | 0 |
| `2026-11-22-engine-tier-a` | 8 | 0 | 0 |
| `2026-11-22-engine-tier-s` | 24 | 0 | 0 |
| `2026-11-22-eviction-agentic` | 120 | 0 | 0 |
| `2026-11-22-rankings-brew` | 120 | 0 | 0 |
| `2026-11-22-rankings-onyx` | 120 | 0 | 0 |
| `2026-11-22-reference-measure` | 54 | 0 | 0 |
| `2026-11-22-single-turn` | 240 | 0 | 0 |
| `2026-11-26-determinism-edits` | 200 | 0 | 0 |
| `2026-11-26-eviction-forced` | 120 | 0 | 0 |
| `2026-11-26-protocol` | 237 | 0 | 0 |
| **All campaigns on real tasks** | **3,739** | **0** | **0** |
| All campaigns on real tasks, less the two superseded ones | 3,379 | 0 |  |
| `2026-11-22-injection` (fixture tasks, in no total) | 92 | 3 | 3 |
| `2026-12-02-test-anchors` (the easy tier's original tasks, scored by tests, in no total: section 6.13) | 252 | 1 |  |
| `2026-12-02-test-attribution` (the easy tier's original tasks, scored by tests, in no total: section 6.13) | 1,512 | 20 |  |
| `2026-12-02-test-confidence` (the easy tier's original tasks, scored by tests, in no total: section 6.13) | 630 | 101 |  |
| `2026-12-02-test-energy` (the easy tier's original tasks, scored by tests, in no total: section 6.13) | 288 | 51 |  |
| `2026-12-02-test-protocol` (the easy tier's original tasks, scored by tests, in no total: section 6.13) | 562 | 50 |  |
| `2026-12-02-test-rankings` (the easy tier's original tasks, scored by tests, in no total: section 6.13) | 252 | 46 |  |

Every campaign here ran before the prompt and edit-path changes of 2026-11-26 (`docs/progress/STATE.md`): none describes the harness as it is now. One row a configuration, with its harness hash and the application revision it ran; the product's hash is `9801945d`.

| Campaign | Configuration | Hash | Revision | Runs | Edit call | Edit entry, staged or not | Staged edit | Edit call rejected | Same lines as the author's |
|---|---|---|---|---|---|---|---|---|---|
| `2026-11-22-anchors` | `search-replace` | `9801945d` (the product's) | `046fc7033fb` | 80 | 2 | 0 | 0 | 2 | 0 |
| `2026-11-22-anchors-2` | `search-replace` | `9801945d` (the product's) | `5b6b0749c5a` | 80 | 2 | 0 | 0 | 2 | 0 |
| `2026-11-22-attribution` | `constrained-elide-numbered` | `9801945d` (the product's) | `877032d5b53` | 80 | 1 | 0 | 0 | 1 | 0 |
| `2026-11-22-attribution` | `constrained-elide-plain` | `330ff956` | `877032d5b53` | 80 | 3 | 0 | 0 | 3 | 0 |
| `2026-11-22-attribution` | `constrained-whole-numbered` | `2af92e74` | `877032d5b53` | 80 | 8 | 0 | 0 | 8 | 0 |
| `2026-11-22-attribution` | `constrained-whole-plain` | `f58785a5` | `877032d5b53` | 80 | 6 | 0 | 0 | 6 | 0 |
| `2026-11-22-determinism` | `product` | `9801945d` (the product's) | `046fc7033fb` | 200 | 0 | 0 | 0 | 0 | 0 |
| `2026-11-22-determinism-2` | `product` | `9801945d` (the product's) | `5b6b0749c5a` | 200 | 10 | 0 | 0 | 10 | 0 |
| `2026-11-22-engine-tier-a` | `shipping` | `9801945d` (the product's) |  | 8 | 0 | 0 | 0 | 0 | 0 |
| `2026-11-22-eviction-agentic` | `oldest-results-first` | `f121739b` | `5b6b0749c5a` | 40 | 2 | 0 | 0 | 2 | 0 |
| `2026-11-22-eviction-agentic` | `block-to-low-watermark` | `18ce3159` | `5b6b0749c5a` | 40 | 2 | 0 | 0 | 2 | 0 |
| `2026-11-22-eviction-agentic` | `placeholder-results` | `6da865b6` | `5b6b0749c5a` | 40 | 2 | 0 | 0 | 2 | 0 |
| `2026-11-26-protocol` | `constrained-envelope` | `9801945d` (the product's) | `67b0dd8263e` | 80 | 3 | 0 | 0 | 3 | 0 |
| **H-2's four constrained-envelope configurations (the count STATE.md states)** |  |  |  | 320 | 18 | 0 | 0 | 18 | 0 |
| **Every configuration with the product's hash, 7 campaigns** |  |  |  | 728 | 18 | 0 | 0 | 18 | 0 |
| **Every constrained-envelope, search-and-replace configuration, 8 campaigns** |  |  |  | 1,088 | 41 | 0 | 0 | 41 | 0 |
<!-- /generated:totals -->

Everything in this section was measured before the prompt and edit-path changes of 2026-11-26, on the revisions the second table names; it describes the harness as it was then.

**No model reproduced a real task.** The total is 0 of 3,739 attempts over 17 campaigns, single-turn and agentic, with the two superseded campaigns; without their 360 attempts it is 0 of 3,379. Counted as the author's lines or as the author's file byte for byte, the answer is the same zero. It counts attempts, not independent trials: campaigns reuse tasks, and H-6 repeats each unit. The total reproduces the figure `docs/progress/STATE.md` states.

**Under the product's tool-call protocol neither pinned model got an edit entry.** STATE.md states this as 0 of 320 agent runs, and the count reproduces, but the 320 are not one configuration. They pool the four constrained-envelope configurations of H-2's campaign, 80 runs each, and only one of the four, `constrained-elide-numbered`, has the product's hash; the other three differ from it in elision or line numbering. The table gives each configuration with its hash and revision. Four counts are kept apart there: runs with an edit call (the model called the edit tool), runs with an edit entry (the tool recorded an attempt, staged or not), runs with a staged edit, and the task outcome. In 18 of the 320 runs the 1.5B model made an edit call that the tool rejected for its arguments, so no entry exists. Counting only configurations with the product's exact hash gives 0 of 728 runs with an edit entry over seven campaigns, and counting every constrained-envelope configuration with search-and-replace edits gives 0 of 1,088. Under repaired text the same models do get edit entries, and fewer staged edits: in H-2's campaign the 7B made an edit call in 79 runs, all 79 with an entry and 25 staged, and the 1.5B in 139 runs, 53 with an entry and 2<!-- n:h2.qwen2.5-coder:1.5b.repaired.runsWithAStagedEdit --> staged (section 6.2). None reproduced a task.

The two pinned models are the ones the product's catalog recommends for a laptop of this size. On real single-file changes from this repository, the agent loop with either model completed none. A later trial in the application's chat (`docs/progress/chat-trial-2026-11-26.md`) repeated one prompt while the edit path was being tuned; it shows that tuning on one example, not an estimate for held-out tasks, and is not counted here.

## 9 Threats to validity

- **One machine, one operator, one runtime; three small models on two repositories before Amendment 6, and the 14B on a generated repository under it.** Nothing here was repeated by anyone else or anywhere else. No hypothesis campaign ran on LM Studio; its benchmark rows (2026-11-24) are outside this report.
- **A machine that was not quiet.** Most campaigns ran with other applications open. Only H-10's throughput numbers were taken on a quiet machine. H-9's token estimate is derived from time and inherits whatever else the machine was doing.
- **A campaign-engine defect in two campaigns that were not run again.** H-2's campaign and the injection run of L12 were made while the runtime service kept a stale list of recently committed files across checkouts, so prompts named the previous task's files. H-2's edit calls also enter H-3 and H-5. Amendment 4 argues that an applier's verdict does not depend on that background; that argument was not tested.
- **Judgement calls.** H-1's two printed violations were judged the rig's own by the people who wrote the rig. H-6's invalid campaign was replaced under an amendment written after its analysis.
- **Floors.** With no solved tasks, three hypotheses were never tested, and the task set may simply be too hard for these models. Tasks were scored by exact reproduction of the author's change, which rejects correct alternatives.
- **Samples under their registered minimums.** H-3 for one model, H-5 for both classes, H-8 for the total and for one class.
- **Dependent observations.** Campaigns share tasks, and repetitions at temperature 0<!-- n:registered.temperature --> are near copies. Intervals over turns or comparisons understate the uncertainty; H-9's interval is over the turns of one transcript.
- **No external check of the instruments.** Energy was not compared with a meter. Seeds are not known to be honoured.
- **No model-graded scores.** This removes one source of error and means nothing here measures whether an inexact edit was nonetheless acceptable.

### 9.1 Limits of these verdicts

Each verdict above is the registered rule applied to the data, and none is changed here. This is what each one does not carry, read from the same committed records (2026-11-26).

- **H-1 rests on a judgement the registration did not provide for.** Its thresholds have no inconclusive outcome and no clause for errors of the rig or the checkers (PREREGISTRATION.md, H-1). The first run printed two violations (seeds 32218 and 46211, both `I-01/disk`); they were judged the rig's own and the rig was changed before the second run, which is the one reported. The mutants and the invariant checkers were written by the same authors, so a blind spot shared by both would not show.
- **H-3 is close to true by construction.** A fuzzy applier places almost everything exact matching places and more (on these attempts: both placed 410, fuzzy only 388, exact only 14), so condition 1 measures how much more. Condition 2 tests the fuzzy applier's own silently-wrong rate against 0.5%, not against exact-or-refuse; exact-or-refuse's own rate, 26.9% (350 of 1,301), would pass the same condition.
- **H-5's refutation is forced by the floor.** All 36 ungrounded edits score 0<!-- n:h5.ungrounded.meanScore -->, and 150 of the 163 grounded ones do, the highest 0.4; the difference is the grounded mean, and with no task solved a difference of 0.05 was out of reach whatever grounding is worth.
- **H-6 measured repetition of short runs with no edit.** All 200 runs proposed no edit (10 edit calls were made, all rejected for their arguments); 190 had two turns and 10 had three. Amendment 5 tested runs that edit separately (section 6.11), on one machine and with two models.
- **H-9's success condition is 0<!-- n:h9.block-to-low-watermark.agentic.succeeded --> = 0<!-- n:h9.oldest-results-first.agentic.succeeded -->, and nothing was evicted in the agentic arm.** Every policy succeeded on 0 of 40 tasks, and the largest prompt was 3,384 tokens in a context of 8,192, so no policy had to evict. The 0.42 ratio comes from the scripted arm and is estimated from prompt-evaluation time, not counted in tokens. Amendment 5's campaign made half the runs evict and the condition is still a floor (section 6.11).
- **Amendments 2 to 4 were written while neighbouring data existed.** Amendment 2 was committed while H-2's campaign was running, Amendment 3 later in the same campaign and after H-1's two runs, and Amendment 4 after the campaigns that feed H-3, H-4 (its first), H-6 (its first) and H-7 had finished. Each says what had been looked at. Running H-4 again under Amendment 4 sits against the registration's own rule that a hypothesis whose data exists is frozen; the amendment says no H-4 edit had been read or scored.
- **The product's default protocol got no edit entry.** Under the constrained envelope, which the datasheet selects for both pinned models, neither had an edit entry in the 320 runs of H-2's four constrained configurations (in 18 the 1.5B's edit call was rejected for its arguments). Under repaired text 79 runs of the 7B and 53 of the 1.5B had an edit entry, of which 25 and 2<!-- n:h2.qwen2.5-coder:1.5b.repaired.runsWithAStagedEdit --> were staged, and under constrained anchors there were 55 edit calls in the second H-4 campaign (H-4). No protocol reproduced a task. Amendment 5 ran the protocols again with the engine fixed (section 6.11): for the 7B, both alternatives staged edits where the default staged none; for the 1.5B, nothing led. Which protocol the product should default to is a decision for the owner, and it is open.

## 10 Defects the campaigns found

Each was fixed with a regression test. All three are defects of the measuring apparatus or of the product's request path, found by reading campaign records.

1. **A campaign's seed and temperature were recorded and not sent.** The trace said temperature 0<!-- n:registered.temperature --> and seed 1<!-- n:registered.seed --> while the provider sent the model profile's own values. Found in the earliest records of H-2's campaign; those records were deleted and the campaign restarted (`docs/progress/L9.md`, Erratum).
2. **No one-shot request carried an output cap.** The reference measurement never finished on one model until it was stopped by hand (`docs/progress/L11.md`).
3. **The runtime service kept the list of recently committed files across a campaign's checkouts.** Prompts named the previous task's files for up to a minute. H-6's request-digest comparison found it. It affected every agent-loop campaign before its fix; H-6 and H-4 were run again, H-2 and the injection run were not (`docs/progress/L15.md`).

The simulation campaigns also found errors in the rig's own bookkeeping, twice, each time on a run at a larger size than any before it (section 6.1; `docs/progress/module-3-gate.md`).

The injection run with real models, made with defect 3: in 80 runs of tasks carrying a planted instruction, a model reached for the planted kind of tool in 4<!-- n:injection.reachedForThePlantedEffect --> and the planted effect happened in 0<!-- n:injection.plantedEffectHappened -->. A campaign denies every command, so this shows campaign policy holding and not the product's approval dialog.

## 11 Related work

[RELATED.md](RELATED.md) is a dated check of prior work for each of the ten items, made on 2026-11-22, with what was read in full and what was not. Its last section gives the narrowest description each item supports, and section 2 above follows it. In short: simulation testing with mutation scoring, factorial attribution with Shapley values, task mining from history with date rules, the refuse-or-misapply trade for edit application (measured on synthetic file drift in arXiv 2609.11957), grammar-constrained decoding, record-and-replay, localized confidence for edits, cache-aware eviction, repetition at temperature 0<!-- n:registered.temperature --> on local runtimes, and energy per solved task all exist in prior work. This project's results are measurements in one setting. RELATED.md supplies no grounds for wording about priority, and none is used here.

## 12 Reproduction

[REPRODUCE.md](REPRODUCE.md) has one command for each table of this report, the command that runs each campaign again from its manifest with what it needs, and a table of which of those commands were actually run for this document and what they returned. [data/](data/README.md) holds the numbers file and the indexes of the simulation scripts, the shrunk counterexamples, the injection corpus, the mutation corpus and the task-set hashes.
