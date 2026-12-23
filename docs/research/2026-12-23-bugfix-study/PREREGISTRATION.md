# Preregistration: three ways to ask a small local model to fix a real bug

*Registered on 2026-12-23, before any confirmatory run. The held-out tasks were frozen by their hashes in [tasks/freeze.json](tasks/freeze.json) before any model saw one; the smoke set was run before this page was final, only to set the time cap (see "Smoke set"). The protocol is frozen when the pull request that adds this page is merged. After that, a change is an amendment, dated and added at the end, and it changes nothing already run. This study is separate from [../PREREGISTRATION.md](../PREREGISTRATION.md), and nothing here amends or reinterprets it.*

## Question

On fresh bug fixes from public repositories, scored by the upstream tests, does qwen2.5-coder:7b solve more tasks under the product's edit-first protocol, or under a plain single request, than under the product's default tool-call protocol?

## Tasks

- **Source.** Public, permissively licensed Python repositories whose tests run under Python's `unittest` with the standard library alone: Python-Markdown (BSD-3-Clause), cachetools (MIT), simplejson (MIT or AFL-2.1) and tomli (MIT). pyflakes and bracex were surveyed and contributed no task; [tasks/shortlist.json](tasks/shortlist.json) says why for each commit. The lab runs `node --test` and `unittest`, and this machine has no pytest.
- **Fresh.** Every upstream fix was committed on or after 2024-10-01 (the oldest is 2024-10-02), after the model's release in September 2024.
- **Selection.** [find-candidates.mts](../../../test/onyx/lab/bugfix-study/find-candidates.mts) read 651 first-parent commits. A candidate changes exactly one source file and at least one test file. Its source file is at most 24,000 characters at the parent. Its subject is not a release, revert or clean-up. It is not a performance or resource-exhaustion fix, and not a security fix; fixes that escape HTML in output were also excluded, as security-adjacent. A person excluded features, deprecations, contract changes, and subjects too vague to serve as a prompt; [judgements.json](../../../test/onyx/lab/bugfix-study/judgements.json) gives the reason for each. 37 commits were candidates.
- **Verification.** [make-tasks.mts](../../../test/onyx/lab/bugfix-study/make-tasks.mts), with the lab's scorer in its sandbox.
  - The targeted tests are the test methods the commit adds or changes (found by Python's `ast`) that each fail at the parent with an exit code and pass with the upstream fix, each run on its own. A test that hangs at the parent is not used.
  - The pre-existing tests are the commit's test modules as they were at the parent.
  - A task is kept when the upstream fix makes the targeted tests go from failing to passing with the pre-existing tests passing on both sides. This had to hold the same way in two separate runs.
  - 30 of the 37 candidates were kept; [tasks/provenance.json](tasks/provenance.json) gives the reason for each of the 7 excluded.
- **What the model sees.**
  - **The worktree.** The parent's tree, with the source file as it was before the fix. The repository's ordinary tests are in it; the scoring tests are not. The scoring tests are the commit's test files as the fix left them, kept in [tasks/scoring/](tasks/scoring/), outside the task repository. The scorer copies them over its own worktree for the targeted run only. The upstream history is not in the task repository.
  - **The prompt.** The upstream commit's subject, without issue or pull request numbers.
  - **Setup.** Markdown tasks get one setup folder, `Markdown.egg-info/`, with the extensions' entry points from that commit's `pyproject.toml`, so that the suite runs without installing the package.
- **Split.** Families are source files, and no family is on both sides.
  - The smoke set is 4 tasks from 3 families in 2 repositories, chosen by sha256 of "1:<family>".
  - The held-out set is 26 tasks from 11 families: Python-Markdown 14, cachetools 10, simplejson 1, tomli 1.
  - The split was made by rule before any run (make-tasks.mts, step 4), and nothing was tuned on a held-out task.
- **Not controlled.** One task's upstream fix (`markdown-toc-5e335ef`) says in its message that it was written with an AI assistant. The model may have seen the repositories before September 2024, though not these fixes. The task repository holds every task's fix commit as an object, which a worktree's `.git` can reach through git, but a campaign runs no command a model asks for.

## Arms

| Arm | What it is | Tier | Role |
|---|---|---|---|
| default | `constrained-envelope`, the product's default protocol for these models (configuration hash `9801945d`) | A, the agent loop in the application | confirmatory |
| edit-first | `constrained-edit-first`: the same envelope with no answer action until an edit is staged (`11e5e498`) | A | confirmatory |
| single-turn | one request with the instruction and the whole file, answered with search-and-replace blocks or a whole file (`none-single-turn`) | S, one request from plain Node | confirmatory |
| repaired-text | `repaired-text` (`12d979d4`) | A | exploratory: run after the three confirmatory arms, within the cap, and decides nothing |

Everything else is the product's configuration for these models and is the same across arms:
- **Model and runtime.** qwen2.5-coder:7b at digest `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`, on a private Ollama 0.33.0 on `127.0.0.1:11510`, started with `OLLAMA_CONTEXT_LENGTH=16384`.
- **Sampling.** Temperature 0.2, the product's model-profile temperature, so that the three seeds are three different samples.
- **Agent configuration.** Compact prompt, 8 tools, 8 turns, results elided at 4,000 characters, numbered reads, search-and-replace edits.
- **Instruction.** The same instruction for every arm. The single-turn arm also carries the file in its request; the agent arms read it with their tools.

## Seeds, budgets and cap

- **Seeds.** 1, 2 and 3 for every arm and held-out task: 26 × 3 × 3 = 234 confirmatory cells, plus 78 exploratory.
- **Per unit.**
  - A time cap of **600 seconds** (tier A `unitTimeoutMs`, tier S request timeout), set from the smoke set.
  - At most 4,096 completion tokens a request.
  - Tier A: 8 model turns and a 16,384-token context.
  - Tier S: one request.
- **Tests.** 60 seconds a test command, and at most 12 runs of a command a campaign (the oracle's consent).
- **Compute cap.** **12 hours** of campaign machine time for the confirmatory cells, summed over sessions as campaign.json records it, then up to 4 more hours for the exploratory arm. The campaigns run in this order: `held-out-agent`, `held-out-single`, `held-out-repaired`.
- **Stop rule.** When the cap is reached, the campaign is stopped. The report gives the coverage and every missing cell, and the plan is not changed: no task is dropped and no arm is shortened to fit.

## Outcomes

- **Primary: solved by tests.** For a run, `solved` as the lab's `labTestOutcome` defines it:
  - the run proposed a file;
  - the targeted tests failed at the base and pass with the proposal, with as many tests passing as with the upstream fix;
  - the pre-existing tests passed at the base and still pass.
  Valid tool JSON, a staged edit or a reply that says it fixed the bug is not a solved task.
- **Secondary, for each run:**
  - no proposal (`no-proposal`);
  - an edit that was invalid or refused (an `edits` entry with `ok: false`, or a single-turn reply that places no block);
  - a runtime failure (`could-not-serve`);
  - stopped at the time cap;
  - blocked by campaign policy (a command was asked for);
  - the time the run took;
  - the targeted tests' verdict when not solved (`fails-after`, `breaks`).
- **Counting.** By task, for decisions. By run, for diagnosis.

## Analysis

- **Per-task completion.** For each task t and arm a, p(t, a) is the share of its three seeds solved. A cell that ran and failed in any way (runtime failure, time cap, blocked, no proposal) counts as not solved. A cell that never ran (the cap) is missing.
- **Primary comparisons.**
  - Edit-first minus default: the mean over held-out tasks of p(t, edit-first) − p(t, default).
  - Single-turn minus default.
  - A task enters a comparison only when both arms have all three cells, and coverage is reported beside each estimate.
- **Secondary comparisons.** Edit-first minus single-turn, and the exploratory repaired-text minus default.
- **Uncertainty.** A 95% percentile bootstrap interval, 10,000 resamples, seed 1, respecting clustering:
  - within each repository, families (source files) are resampled with replacement, and each drawn family brings all its tasks;
  - repositories are strata, not resampled, because there are four, two of them with one task.
- **Per repository.** The same estimate for each repository with at least five held-out tasks (Python-Markdown, cachetools).
- **Verdict for each primary comparison.**
  - **Supported** when the interval lies above 0.
  - **Reversed** when it lies below 0.
  - **Inconclusive** otherwise.
  - **At a floor**, and inconclusive, when the two arms together solve fewer than 5 cells.
  The product decision is not the verdict; it is [DECISION-RUBRIC.md](DECISION-RUBRIC.md).
- **Also reported.** Each arm's count of tasks solved in at least one seed and in all three, each with its denominator, and per-run rates for every secondary outcome.

## Controls

- **check-study.mts.**
  - [check-study.mts](../../../test/onyx/lab/bugfix-study/check-study.mts) `plan` writes every cell with its task, seed, model digest, protocol, commit, configuration hash and scorer hash.
  - `preflight` fails if any of these does not match the freeze: the freeze's own hash, the task repository's commits and trees, the hidden tests' hashes, the scorer's hash, the manifests, or the runtime's digest.
  - `postflight` fails on any of these:
    - a missing cell, a duplicate cell or a cell outside the plan;
    - a record whose trace names another digest, seed or configuration hash;
    - a runtime digest that changed;
    - an incomplete pair;
    - a reference run that did not pass;
    - hidden tests that changed.
- **make-tasks.mts `--check`.** Rebuilds the task repository from the upstream clones and compares every commit with the freeze.
- **Redaction.** Committed traces are `traces/shared.jsonl`, written by `check-study.mts redact`.
  - It replaces the temporary folder, the home folder, the Onyx checkout and the task repository's path with `<temporary>`, `~`, `<onyx>` and `<task repository>`.
  - It records each rule's count in `traces/redaction.json`, and it fails if a user or temporary folder path is left.
  - The unredacted records are not committed.

## Smoke set

- **What ran.** The 4 smoke tasks were run under every arm at seed 1, before this page was final, to set the per-unit time cap. Results: [smoke/](smoke/).
- **The cap.** It was set to 600 seconds from the longest smoke unit, with room to spare (see smoke/README.md).
- **What was not changed.** No prompt, task, threshold or analysis was changed because of the smoke results.
- **Kept apart.** Smoke results enter no confirmatory count.

## Missing cells and failures

- **Runtime failures.** A runtime that cannot serve a unit is recorded as that (`could-not-serve`). It counts as not solved in the primary analysis, and is reported separately.
- **Application failures.** An application that stops is started again by the launcher, up to three times without progress, and then the campaign fails. Its records so far stand, and the rest are missing cells.
- **A stopped or killed campaign.** It resumes at the next cell without a record. A unit in flight when it was stopped leaves no record and runs again.
- **Failing controls.** If `postflight` fails, the analysis is not run until the cause is found and recorded. A cell found to be wrong (for example, scored against a changed test) is reported and removed from the analysis with its reason; it is not run again with a different seed.

## Deliverable

- **What the second pull request holds.**
  - Every cell, the sanitized traces, budgets, exclusions and incomplete runs.
  - Model and runtime identifiers, and the exact commit.
  - A recount script that derives each arm's numerator and denominator from the raw records, without importing any analysis code.
- **A null or inconclusive result is a result.** It is written as that, and the rubric is applied to it.
