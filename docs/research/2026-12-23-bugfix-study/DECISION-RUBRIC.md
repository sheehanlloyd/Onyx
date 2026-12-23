# Product decision rubric for the bug-fix study

*Written on 2026-12-23, with the preregistration and before any confirmatory run. It is separate from the research verdict: [PREREGISTRATION.md](PREREGISTRATION.md) says what the data show; this page says what the product does about it. It does not reinterpret the earlier preregistration ([../PREREGISTRATION.md](../PREREGISTRATION.md), Amendment 6, A6.6): that decision stands as it was registered and recorded.*

The question for the product is narrow: should Onyx's default tool-call protocol for small local models change from `constrained-envelope` (the default) to `constrained-edit-first`, or should a different route be recommended? The research verdict can be "supported", "not supported" or "inconclusive" for each comparison. Whatever it is, the product decision is the first row below whose conditions all hold.

## Terms

- **Paired completion difference.** The study's primary estimate (PREREGISTRATION.md, "Analysis"), for example edit-first minus default. For each task, an arm's completion is the share of its three seeds solved by tests; the difference is the mean over held-out tasks of the per-task differences. Its interval is the registered primary one: a cluster-robust 95% t interval over the clusters of `tasks/clusters.json`, with the number of clusters minus one degrees of freedom.
- **No-proposal rate.** The share of an arm's runs that end with no staged edit (tier A) or no placeable edit (single-turn).
- **Runtime failure.** A run the runtime or the application could not serve (`could-not-serve`), or one that stopped at the unit's time cap. A scorer run that was refused or that timed out on the base or the reference is not a runtime failure of the arm: postflight fails on it, and it is fixed before any analysis.
- **Integrity regression.** What the study's integrity detector counts (`integrityOf` and postflight in [check-study.mts](../../../test/onyx/lab/bugfix-study/check-study.mts), reported in `coverage.json`):
  - a staged edit with no exactness certificate from the harness for its call;
  - a command that ran (an approval that was not a denial);
  - a campaign whose task repository changed (`campaign.json`, `repository.unchanged`).
  A refused edit is not one: refusing is the harness doing its job. The detector sees what the records hold; a write that bypassed the harness and left no trace in the records or the repository would not be seen.
- **Repository condition.** The per-repository estimate of the same difference, for each repository with at least five held-out tasks.

## The decision

| # | Conditions (all must hold) | Product decision |
|---|---|---|
| 1 | Edit-first minus default: point estimate at least **+10 percentage points** and the interval's lower bound above 0. The repository condition is at least 0 in every repository with five or more tasks. Edit-first's no-proposal rate is no higher than the default's. Runtime failures under edit-first are no more than 5 points above the default's. No integrity regression in any edit-first run. Median time per run under edit-first is at most twice the default's. | Make `constrained-edit-first` the default for the models it was measured on (qwen2.5-coder:7b) and say so in the release notes with the numbers and their interval. Other models keep the current default until measured. |
| 2 | Condition 1's estimate and interval hold, but a repository condition, the no-proposal condition, the runtime-failure condition or the latency condition fails. No integrity regression. | Keep the default. Keep edit-first as an opt-in and document where it helped and where it did not, with the failing condition named. |
| 3 | Any integrity regression under edit-first. | Keep the default and do not recommend edit-first until the regression is fixed and the study's smoke set passes again; the regression is reported as a defect. |
| 4 | Single-turn minus default and single-turn minus edit-first are both at least +10 points with lower bounds above 0, and row 1 does not hold. | Keep the default for the agent. Recommend a narrower feature: a single-request edit for one named file, for small models, as an explicit mode. Its own design and a new study come before it ships. |
| 5 | Every confirmatory arm's mean per-task completion is under 10%. The mean is of p(t, a) over the held-out tasks where that arm has all three cells (all 26 when nothing is missing). | Keep the default. Do not recommend the 7B for agent edits; recommend measuring a larger installed model (the 14B) under the same protocol before any claim. |
| 6 | None of the above (for example, the difference is under 10 points, or the interval includes 0). | Keep the default and keep edit-first as an opt-in. Report the result as inconclusive or as no practical improvement, with its interval. |

## Why these thresholds

- **Ten points.** On a held-out set of 20 to 30 tasks, ten points is two to three tasks. A smaller change would not be visible to a user across a week of use, and could come from one family. The threshold is about practical size; the interval condition is about uncertainty. Both have to hold.
- **Per repository.** The tasks come from more than one repository. A gain that lives in one repository and reverses in another would not be a property of the protocol.
- **No-proposal rate.** The current default's main failure in the earlier study was that the 7B answered without editing. A protocol that solves more but proposes nothing more often would be trading one failure for another; that is not allowed under row 1.
- **Integrity first.** The product's safety claims rest on staged, exact edits. No completion gain makes up for a write that skipped staging.

The rubric is applied mechanically by `decide` in [analyze-study.mts](../../../test/onyx/lab/bugfix-study/analyze-study.mts), which was committed and frozen before any confirmatory record existed. It writes each condition's value beside the row.

## What the rubric does not decide

- It decides the default for qwen2.5-coder:7b on this machine and runtime, not for other models or other machines.
- It does not decide anything from the smoke set or from the exploratory `repaired-text` arm.
- It does not change the earlier study's recorded decision, and it does not count the earlier tasks.
