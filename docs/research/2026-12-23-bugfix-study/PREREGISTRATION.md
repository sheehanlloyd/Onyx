# Preregistration: three ways to ask a small local model to fix a real bug

*Registered on 2026-12-23, before any confirmatory run. The held-out tasks were first frozen by their hashes before any model saw one. They were frozen again, unchanged, with the protocol, after an independent review found defects in the controls ([tasks/freeze.json](tasks/freeze.json); "History before the freeze" below). The smoke set was run only to set the time cap. The protocol is frozen when the pull request that adds this page is merged. After that, a change is an amendment, dated and added at the end, and it changes nothing already run. This study is separate from [../PREREGISTRATION.md](../PREREGISTRATION.md), and nothing here amends or reinterprets it.*

## Question

On fresh bug fixes from public repositories, scored by the upstream tests, does qwen2.5-coder:7b solve more tasks under the product's edit-first protocol, or under a plain single request, than under the product's default tool-call protocol?

## Tasks

- **Source.** Public, permissively licensed Python repositories whose tests run under Python's `unittest` with the standard library alone:
  - Python-Markdown (BSD-3-Clause);
  - cachetools (MIT);
  - simplejson (MIT or AFL-2.1);
  - tomli (MIT).
  pyflakes and bracex were surveyed and contributed no task; [tasks/shortlist.json](tasks/shortlist.json) says why for each commit. The lab runs `node --test` and `unittest`, and this machine has no pytest. Each repository's licence is copied verbatim beside its test files in [tasks/scoring/LICENSES/](tasks/scoring/LICENSES/).
- **Fresh.** Every upstream fix was committed on or after 2024-10-01 (the oldest is 2024-10-02), after the model's release in September 2024.
- **Selection.** [find-candidates.mts](../../../test/onyx/lab/bugfix-study/find-candidates.mts) read 651 first-parent commits. A candidate changes exactly one source file and at least one test file. Its source file is at most 24,000 characters at the parent. Its subject is not a release, revert or clean-up. It is not a performance or resource-exhaustion fix, and not a security fix; fixes that escape HTML in output were also excluded, as security-adjacent. A person excluded features, deprecations, contract changes, and subjects too vague to serve as a prompt; [judgements.json](../../../test/onyx/lab/bugfix-study/judgements.json) gives the reason for each. 37 commits were candidates.
- **Verification.** [make-tasks.mts](../../../test/onyx/lab/bugfix-study/make-tasks.mts), with the lab's scorer in its sandbox.
  - **Targeted tests.** The test methods the commit adds or changes (found by Python's `ast`) that each fail at the parent with an exit code and pass with the upstream fix, each run on its own. A test that hangs at the parent is not used.
  - **Pre-existing tests.** The test modules the commit changes, as they were at the parent, run whole. This is not the repository's whole suite.
  - **Kept.** A task is kept when the upstream fix makes the targeted tests go from failing to passing with the pre-existing tests passing on both sides. This had to hold the same way in two separate runs.
  - **Result.** 30 of the 37 candidates were kept; [tasks/provenance.json](tasks/provenance.json) gives the reason for each of the 7 excluded. Two Markdown candidates were lost because the base versions of test modules their fix changes fail with the fix.
- **What the model sees.**
  - **The worktree.** The parent's tree, with the source file as it was before the fix. The repository's ordinary tests are in it; the scoring tests are not. The scoring tests are the commit's test files as the fix left them, kept in [tasks/scoring/](tasks/scoring/), outside the task repository. The scorer copies them over its own worktree for the targeted run only, and the application is told only the task's id, commit and file.
  - **No upstream history.** Only the parent's tree and the fixed file's blob are copied from upstream, never a commit. A task's base commit says only "The base of a task".
  - **What git can reach.** The task repository does hold every task's fix commit, under refs named `task/<id>`; the id ends in the first seven digits of the upstream commit. The model's worktree is a linked worktree of that repository, so git run in it could reach every fix. A campaign runs no command a model asks for (campaign policy denies them), and the read tools refuse paths outside the workspace, where the repository's objects are.
  - **Setup.** Markdown tasks get one setup folder, `Markdown.egg-info/`, with the extensions' entry points from that commit's `pyproject.toml`, so that the suite runs without installing the package.
- **Split.** Families are source files, and no family is on both sides.
  - The smoke set is 4 tasks from 3 families in 2 repositories, chosen by sha256 of "1:<family>".
  - The held-out set is 26 tasks from 11 families: Python-Markdown 14, cachetools 10, simplejson 1, tomli 1.
  - The tasks run in the order of sha256 of "order:1:<id>".
  - The split was made by rule before any run, and nothing was tuned on a held-out task.

## Limits declared now

These are known before any confirmatory run, and each is part of what the result means.

- **Fault localisation is given.** The instruction names the file to change. Several prompts, taken from upstream subjects, state the remedy rather than the symptom (for example "Escape the toc separator in the slugify regular expression").
- **Two effective repositories.** The held-out set is Python-Markdown 14, cachetools 10, simplejson 1 and tomli 1. Three files hold 15 of the 26 tasks: Markdown's `toc.py` 6, `abbr.py` 5, and cachetools' `_cachedmethod.py` 4.
- **Shared tests.** Tasks share test modules: five toc tasks run `test_toc`, five abbr tasks run `test_abbr`, and six cachetools tasks over `_descriptor.py` and `_cachedmethod.py` run `tests.test_cachedmethod`. Two of those are consecutive commits. The analysis therefore clusters by shared source file or shared test module, not by file alone ("Analysis").
- **Not controlled.**
  - One task's upstream fix (`markdown-toc-5e335ef`) says in its message that it was written with an AI assistant.
  - The model may have seen these repositories before September 2024, though not these fixes.
- **Instructions and requests differ between the agent arms and the single request.**
  - **Agent arms.** The product's agent system prompt and tools. The user message is "Make this change to the file `<file>`:", then the prompt, then "Read the file first, then propose the change with the editFile tool. Do not ask for more information." (`labAgentInstruction`). Constrained decoding (`responseFormat`) is on, as the protocol uses it.
  - **Single request.** The system prompt asks for SEARCH/REPLACE blocks only (`ONYX_BENCH_SYSTEM_PROMPT`). The user message is "File: `<file>`", the file's whole content, then "Change to make:" and the prompt (`buildBenchPrompt`). It has no tools and no constrained decoding.
  These are the arms as the product and the lab implement them; the difference is part of what is compared.
- **Single request and long files.** A single request whose file is longer than 24,000 characters is recorded as could-not-serve. No task's file is longer than 23,800, so this cannot happen in this set.
- **Seeds.** Ollama does not report whether it honoured a seed (the agent traces say `honoured: "unknown"`), and the single-request records do not echo it. At temperature 0.2 the three seeds are three requests that should differ, not three proven reproducible streams.
- **Smoke exercised no solved path with a model.** In the smoke runs no cell was solved. The solved path has been exercised only with reference fixes (task verification) and with the simulation in `study.test.mts`.

## Arms

| Arm | What it is | Tier | Role |
|---|---|---|---|
| default | `constrained-envelope`, the product's default protocol for these models (configuration hash `9801945d`) | A, the agent loop in the application | confirmatory |
| edit-first | `constrained-edit-first`: the same envelope with no answer action until an edit is staged (`11e5e498`) | A | confirmatory |
| single-turn | one request with the instruction and the whole file, answered with search-and-replace blocks or a whole file (`none-single-turn`) | S, one request from plain Node | confirmatory |
| repaired-text | `repaired-text` (`12d979d4`) | A | exploratory: run after the confirmatory rounds, within its own cap, and decides nothing |

The same for every arm:
- **Model and runtime.** qwen2.5-coder:7b at digest `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`, on a private Ollama 0.33.0 on `127.0.0.1:11510`, started with `OLLAMA_CONTEXT_LENGTH=16384`.
- **Sampling.** Temperature 0.2, the product's model-profile temperature.
- **Completion cap.** **2,457 tokens a request.**
  - That is the product's own cap for a 16,384-token context (`outputCapTokens`, 15% of the context).
  - The agent arms use it whatever a manifest says, and the single request is given the same, so no arm can write a longer answer.
  - The agent arms keep the product's real behaviour, because the default arm is meant to be the product.
- **Agent configuration.** Compact prompt, 8 tools, 8 turns, results elided at 4,000 characters, numbered reads, search-and-replace edits.

## Seeds, budgets, order and cap

- **Seeds.** 1, 2 and 3 for every arm and held-out task: 26 × 3 × 3 = 234 confirmatory cells, plus 78 exploratory.
- **Per unit.**
  - A time cap of **600 seconds** (tier A `unitTimeoutMs`, tier S request timeout), set from the smoke set.
  - 2,457 completion tokens a request.
  - Tier A: 8 model turns and a 16,384-token context.
  - Tier S: one request.
- **Tests.** 60 seconds a test command, and at most 12 runs of a command for each task in a campaign (the oracle's consent). The count is per task, so that tasks sharing a test command cannot use up each other's runs; each task needs at most 4 in a campaign.
- **Order.** Rounds by seed, run by [run-study.mts](../../../test/onyx/lab/bugfix-study/run-study.mts). In round s, the agent campaign (`…-agent-s<s>`) runs the default and edit-first on each task in turn, and then the single-request campaign (`…-single-s<s>`) runs. After the three confirmatory rounds come the exploratory `…-repaired-s1`, `-s2` and `-s3`.
- **Compute cap, enforced.** **12 hours** of campaign machine time for the confirmatory campaigns, summed over sessions as each campaign.json records it, and 4 more hours for the exploratory ones. run-study.mts does not start a campaign once its cap is used, and it stops one that reaches the cap with SIGINT; the unit in flight leaves no record. The worst case without a cap would be 234 × 600 seconds, 39 hours; at the smoke set's pace the confirmatory cells take under two hours.
- **What a binding cap drops.** The last cells of one round, spread over the repositories by the task order. Whole rounds already run are complete for every confirmatory arm.
- **Stop rule.** At the cap, the report gives the coverage and every missing cell, and the plan is not changed: no task is dropped and no arm is shortened to fit.

## Outcomes

- **Primary: solved by tests.** For a run, `solved` as the lab's `labTestOutcome` defines it:
  - the run proposed a file;
  - the targeted tests failed at the base and pass with the proposal, with as many tests passing as with the upstream fix;
  - the pre-existing tests passed at the base and still pass.
  Valid tool JSON, a staged edit or a reply that says it fixed the bug is not a solved task.
- **Secondary, for each run:**
  - no proposal (`no-proposal`): the scorer's verdict that the run proposed no file at the task's path. Since main's #63 the app also writes an `ending` into a run's outcome record (`no-proposal`, `edit-refused`, `cut-off`, `stalled`, `unfinished-thinking`); the study records it in the traces but reads none of it, because it is decided on the request's wording and on any staged file, and it does not exist for single-turn runs;
  - an edit that was invalid or refused (an `edits` entry with `ok: false`, or a single-turn reply that places no block);
  - a runtime failure (`could-not-serve`);
  - stopped at the unit's time cap;
  - blocked by campaign policy (a command was asked for);
  - the proposal's own test run timing out;
  - a reply cut off at the output cap (a turn whose stream end is `length`, or a single-turn finish reason `length`), described only;
  - the time the run took;
  - the targeted tests' verdict when not solved;
  - the integrity detector's counts (DECISION-RUBRIC.md).
- **Counting.** By task, for decisions. By run, for diagnosis.

## Analysis

- **Per-task completion.** For each task t and arm a, p(t, a) is the share of its three seeds solved. A cell that ran and failed in any way counts as not solved: runtime failure, time cap, blocked, no proposal, or the proposal's own test run timing out. A cell that never ran (the cap) is missing.
- **Primary comparisons.**
  - Edit-first minus default: the mean over held-out tasks of p(t, edit-first) − p(t, default).
  - Single-turn minus default.
  - A task enters a comparison only when both arms have all three cells, and coverage is reported beside each estimate.
- **Secondary comparisons.** Edit-first minus single-turn, and the exploratory repaired-text minus default.
- **Clusters.** [tasks/clusters.json](tasks/clusters.json): tasks that share a source file or a test module (targeted or pre-existing) are one cluster, transitively. The held-out set has 9 clusters: Python-Markdown 4, cachetools 3, simplejson 1 and tomli 1. Markdown's `attr_list.py` task joins the toc cluster through a shared test module, and cachetools' `_descriptor.py` and `_cachedmethod.py` tasks are one cluster.
- **Primary interval.** A cluster-robust 95% t interval:
  - the standard error is the clustered sandwich estimate, with the small-sample factor C/(C − 1);
  - it has C − 1 degrees of freedom, where C is the number of clusters with at least one task in the comparison: 9 when no task is missing, fewer when a missing cell takes every task of a cluster out of it.
  A percentile bootstrap over so few clusters would be anti-conservative, so it is not used for any decision. A cluster bootstrap within repositories (10,000 resamples, seed 1) is reported beside it, as a description only.
- **Per repository.** The same estimate for Python-Markdown and for cachetools, with C counted within the repository. These are reported, and the rubric reads their signs; with 4 and 3 clusters at most, they carry little weight.
- **The code.** [analyze-study.mts](../../../test/onyx/lab/bugfix-study/analyze-study.mts) computes everything in this section and applies the rubric. It was committed with a test on synthetic records before any confirmatory record existed, and it is one of the frozen lab files.
- **Verdict for each primary comparison.**
  - **Supported** when the primary interval lies above 0.
  - **Reversed** when it lies below 0.
  - **Inconclusive** otherwise.
  - **At a floor**, and inconclusive, when the two arms together solve fewer than 5 cells.
  The product decision is not the verdict; it is [DECISION-RUBRIC.md](DECISION-RUBRIC.md).
- **Also reported.** Each arm's count of tasks solved in at least one seed and in all three, each with its denominator, and per-run rates for every secondary outcome.

## Controls

[check-study.mts](../../../test/onyx/lab/bugfix-study/check-study.mts) and run-study.mts.

- **preflight**, before any campaign, fails on any difference from the freeze:
  - the freeze's own hash;
  - each task's commit, trees, file, test commands, test timeout and hidden tests, in the task files and the task repository;
  - `study.json`;
  - each manifest's sampling, harness configuration and campaign blocks;
  - the committed `plan.jsonl`, and the plan computed from the study;
  - `tasks/clusters.json`, against its frozen hash;
  - the lab files that run, prompt, score, check and analyse a unit: `test-scorer.mts`, `run-lab.mts`, `manifest.mts`, and the study's `check-study.mts`, `run-study.mts`, `make-campaigns.mts` and `analyze-study.mts`;
  - the `src/` tree of the checkout, with no uncommitted change under `src/`;
  - the frozen application at `ONYX_LAB_APP_ROOT`, which preflight requires. It must be a clean copy made from a revision with the frozen `src/` tree, and its compiled `out/` must carry run-fresh.mts's build stamp for a clean, successful build of such a revision. run-lab.mts loads the scorer's compiled modules, the outcome rule (`labTestOutcome`) and the single-request prompt from that `out/`, the same compiled code the application runs;
  - the runtime's digest of the model.
  Phase two therefore runs from a checkout and a frozen application whose `src/` is the frozen tree. A change to `src/` on main before the campaign starts needs a new freeze, recorded as a dated amendment here, before any confirmatory cell runs.
- **postflight**, after the campaigns, fails on any of these:
  - a missing cell, a duplicate cell or a cell outside the plan;
  - an agent record whose trace names another digest, seed, completion cap or configuration hash;
  - a single-request campaign without a runtime digest check equal to the registered digest just before it and just after it;
  - a proposal whose tests were not run for any reason other than the proposal's own run timing out (a refusal, a consent limit, or a time-out of the base or reference run);
  - a reference run that did not pass;
  - a task repository that changed during a campaign;
  - any preflight control that no longer holds.
  It writes `coverage.json` with each arm's coverage, the missing cells, every cell's scorer notes (so a proposal that hangs can be told from an infrastructure failure), and the integrity counts.
- **make-tasks.mts `--check`.** Rebuilds the task repository from the upstream clones and compares every commit with the freeze.
- **Redaction.** Committed traces are `traces/shared.jsonl`, written by `check-study.mts redact`.
  - It replaces the temporary folder, the home folder, the Onyx checkout and the task repository's path with `<temporary>`, `~`, `<onyx>` and `<task repository>`.
  - It records each rule's count in `traces/redaction.json`, and it fails if a user or temporary folder path is left.
  - The unredacted records are not committed. Rescoring from the shared traces gives the same results. This was checked on all three campaigns of the second smoke run: each `traces/shared.jsonl` was copied to `traces/records.jsonl` in a copy of the study, and `run-lab.mts … --rescore` gave the same unit, score, success, exact, verdict, solved, keepsPassing and notRun for all 16 cells as the committed results.jsonl.

## Smoke set

- **What ran.** The 4 smoke tasks were run under every arm at seed 1, to set the per-unit time cap. They ran twice: once before the review, and once after the fixes, through run-study.mts. Results: [smoke/](smoke/).
- **The cap.** It was set to 600 seconds from the longest smoke unit (69 seconds in the first run, 65.2 in the second), with room to spare.
- **What was not changed.** No prompt, task, threshold or analysis was changed because of the smoke results.
- **Kept apart.** Smoke results enter no confirmatory count.

## Missing cells and failures

- **Runtime failures.** A runtime that cannot serve a unit is recorded as that (`could-not-serve`). It counts as not solved in the primary analysis, and is reported separately.
- **Application failures.** An application that stops is started again by the launcher, up to three times without progress, and then the campaign fails. Its records so far stand, the rest are missing cells, and run-study.mts stops.
- **Scorer failures.**
  - A proposal's targeted or pre-existing run that times out at 60 seconds is the proposal's outcome: not solved, with the note kept.
  - **The scoring pass that stands.** For every cell, it is the campaign's own scoring pass: the results.jsonl that run-lab.mts writes at the end of the campaign's last session, which scores every record of that campaign in one pass. No cell is rescored on its own, for a time-out or for any other reason.
  - **When `--rescore` may be used.** Only on every cell of a set at once, after all its campaigns have run, into a copy of the study. Its results are reported beside the original, and never replace it.
  - A scorer run that is refused, hits the consent limit, or times out on the base or the reference is an infrastructure failure. postflight fails on it, and the cause is found and recorded before any analysis.
- **A stopped or killed campaign.** It resumes at the next cell without a record. A unit in flight when it was stopped leaves no record and runs again.
- **Failing controls.** If postflight fails for any other reason, the analysis is not run until the cause is found and recorded. A cell found to be wrong (for example, scored against a changed test) is reported and removed from the analysis with its reason; it is not run again with a different seed.

## History before the freeze

An independent review of the first version found four defects in the controls. They were fixed before this version, and the smoke set was run again.

1. **The oracle's run cap was counted per command string.** Tasks that share a test command could use up each other's runs; a simulation with perfect fixes scored only 90 of 156 agent cells. It is now counted per task.
2. **The completion cap differed between arms.** It was 2,457 for the agent and 4,096 for the single request. It is now 2,457 for all.
3. **Preflight missed drift.** It did not detect changes to the test commands, timeouts, sampling, budgets, plan or code. It now does.
4. **The vendored test files had no licence text.**

The first smoke run's records are in this branch's history, at `2a1754ed13b`. The held-out tasks are the same 26, with the same trees and hidden tests. Their commit hashes changed because the base commit's message no longer names the upstream commit.

A second review added controls (the clusters pinned, the compiled code loaded from the frozen application and its build stamp checked, the analysis committed and frozen). Then main took five pull requests that change `src/` (#61, #63, #64, #65, #66). The final freeze pins main's `src/` tree at `b173d71b191` (`d6bd72c6fd8`); the frozen application is this branch at `2b1b71c44fa`, which has that tree. Only the code hashes and the plans, which carry them, changed: the held-out tasks, hidden tests, clusters, arms, seeds, budgets, caps and rubric are as before. The smoke set was run a third time on it; the second run's records are in this branch's history at `8b70d210e65`.

## Deliverable

- **What the second pull request holds.**
  - Every cell, the sanitized traces, budgets, exclusions and incomplete runs.
  - Model and runtime identifiers, and the exact commit.
  - A recount script that derives each arm's numerator and denominator from the raw records, without importing any analysis code.
- **A null or inconclusive result is a result.** It is written as that, and the rubric is applied to it.
