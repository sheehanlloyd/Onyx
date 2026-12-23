# Verdict index

One table for the ten registered hypotheses: the rule as registered, the outcome file as written, what the errata say about it, and the verdict the report counts. No record is edited. Where an outcome file and an erratum disagree, both are shown and the verdict follows the erratum, which is how [REPORT.md](./REPORT.md) counts it.

Pinned to commit `11f5765fc2f`. Paths are repository-relative; links go to that commit.

How to read it. "Registered rule" is the support and refutation threshold in [PREREGISTRATION.md](./PREREGISTRATION.md); everything else is inconclusive. "Outcome file" is what the analysis wrote at the time. "Final verdict" is the REPORT's generated tally (`generated:outcome-tally`), checked by `node test/onyx/lab/make-report.mts --check`.

| H | Registered rule (support / refute) | Outcome file as written | Erratum or amendment | Final verdict | Evidence in one line |
|---|---|---|---|---|---|
| H-1 | Support: mutation score 100% and zero violations on the candidate harness. Refute: a mutant that survives without an equivalence argument, or a violation | [`2026-11-22-assurance/outcome.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-assurance/outcome.json): supported | Erratum 1 (2026-12-01): the seeded score is 37 of 41, and 4 were killed only by scripted scenarios | **Refuted, as registered, read strictly** | 37 of 41 mutants killed at a seed; 50,000 episodes with no violation on the second run |
| H-2 | Support: protocol handling's Shapley value exceeds every other component for models at or below 7B, and the gap narrows with size. Refute: another component's interval lies wholly above | [`2026-11-22-attribution/outcome.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-attribution/outcome.json): inconclusive | Amendment 4: the campaign ran with a stale-background defect, recorded with the outcome and not rerun. Amendment 6 reran it on tests: inconclusive on both halves | **Inconclusive** | 0 runs reproduced a task, 960 agent runs: a floor |
| H-3 | Support: exact-unique's apply rate lower than the fuzzy comparator's by at least 2 points (interval excluding 0), and the fuzzy comparator's silently-wrong rate at least 0.5% with an interval excluding 0. Sample: at least 500 attempts per pinned model | [`2026-11-22-edit-mechanisms/outcome-H-3.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-edit-mechanisms/outcome-H-3.json): supported | Erratum 2 (2026-12-03): the 1.5B had 446 attempts, under 500 | **Inconclusive, read strictly (under its registered sample)** | Observation: the fuzzy comparator placed 28.7 points more blocks; 53.8% of attempts ended silently wrong under it |
| H-4 | Support: refusal rate lower by at least 5 points and the collateral rate's upper bound at most 1 point. Refute: the refusal difference's interval includes 0 or collateral rises by more than 1 point | [`2026-11-22-edit-mechanisms/outcome-H-4.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-edit-mechanisms/outcome-H-4.json): inconclusive | None | **Inconclusive** | 0 tasks had an edit call in both arms |
| H-5 | Support: grounded mean score exceeds ungrounded by at least 0.05 with an interval excluding 0. Refute: the interval lies wholly below 0.05. Sample: at least 300 edits per class | [`2026-11-22-edit-mechanisms/outcome-H-5.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-edit-mechanisms/outcome-H-5.json): refuted | Erratum 2: 163 grounded and 36 ungrounded edits, under 300 a class | **Inconclusive, read strictly (under its registered sample)** | Observation: grounded edits scored 0.021 higher, against a threshold of 0.05 |
| H-6 | Support: identical share at least 90% with a lower bound of at least 80%. Refute: upper bound below 90% | [`2026-11-22-determinism-2/outcome-H-6.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-determinism-2/outcome-H-6.json): supported | Amendment 4: the first campaign (146 of 160) was invalid because of a harness defect it found, and was rerun | **Supported** | 160 of 160 repetitions identical on the second campaign, on one machine, in runs of two or three turns that proposed no edit |
| H-7 | Support: at least one pair of repositories whose top-ranked model differs, significantly in each. Refute: tau = 1 across all repositories | [`2026-11-22-rankings-onyx/outcome-H-7.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-rankings-onyx/outcome-H-7.json): inconclusive | Amendment 6 reran it on tests: inconclusive on both halves | **Inconclusive** | 0 tasks solved by any of three models in either real repository: a floor |
| H-8 | Support for an estimator: AUROC lower bound at least 0.65. Refute: upper bound below 0.60 | [`2026-11-22-confidence/outcome-H-8.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-confidence/outcome-H-8.json): inconclusive | Amendment 6 reran it on tests: inconclusive on both halves | **Inconclusive** | 6 correct hunks of 120 labelled; 20 of each class were needed |
| H-9 | Support: the best cache-aware policy's ratio at most 0.70 with an interval excluding 1.0, with success not lower by more than 2 points. Refute: every ratio interval includes or exceeds 1.0 | [`2026-11-22-eviction-scripted/outcome-H-9.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-eviction-scripted/outcome-H-9.json): supported | Amendment 5 added the forced-eviction condition. REPORT notes the success condition was met with no eviction occurring and no run succeeding | **Supported** (by an estimate from prompt-evaluation time) | Block eviction re-processed 0.42 of oldest-first's prompt tokens, interval [0.38, 0.47], on scripted runs |
| H-10 | Support: at least one swap whose energy difference's interval excludes 0. Refute: identical rankings | [`2026-11-22-energy/outcome-H-10.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-11-22-energy/outcome-H-10.json): inconclusive | Amendment 6 reran it on tests: inconclusive on the held-out half and refuted on the development half | **Inconclusive** | No model solved a task in the registered campaign, so no energy per solved task exists |

## The bug-fix study is not one of these ten

The bug-fix study of 2026-12-23 has its own preregistration, its own decision rubric and no hypothesis numbers, and it changes no row above. On 26 held-out Python bug-fix tasks the 7B solved none under the default protocol or edit-first, and 6 of 78 runs under a single request with no tools; every comparison is inconclusive. The result is on the [results page](./2026-12-23-bugfix-study/held-out/README.md) and in [NOTE.md](./NOTE.md).

## Amendment 6 outcome files

Amendment 6 reran H-2, H-4, H-5, H-7, H-8 and H-10 scored by tests (and wrote H-3 beside them without registering it), on a held-out half and a development half of the easy tier. The held-out half decides; the development half is reported. REPORT section 6.13 has the table (`generated:a6-verdicts`). The files are in `docs/research/results/2026-12-02-test-*` (attribution, confidence, edits-development, edits-held-out, energy, rankings, anchors) and `2026-12-02-test-protocol` for the protocol comparison (A6.6), which ended inconclusive at a floor, so the product keeps its default protocol.

Two reconciliations the index makes that the files do not:

- H-5 and H-3 outcome files on the held-out half say "supported", and the development half of H-5 says "refuted". Under Erratum 2 neither reached its registered sample, so both count as inconclusive on both halves.
- H-10's Amendment 6 development half is reported as refuted. It decides nothing, because the held-out half decides, and the held-out half is inconclusive.

## Three buckets, kept apart

The hypotheses do not all measure the same kind of thing, and a single count mixes them.

| Bucket | What it measures | Hypotheses and records | What it does not say |
|---|---|---|---|
| Simulated integrity episodes | Whether the harness's guarantees hold under a seeded adversarial simulator: model-written text reaches no file without acceptance, no command runs without approval | H-1; [`2026-11-22-assurance`](https://github.com/sheehanlloyd/Onyx/tree/11f5765fc2f/docs/research/results/2026-11-22-assurance) | 50,000 episodes are not coding tasks. They say nothing about whether a model's change works |
| Test-scored effectiveness | Whether a model's change passes the task's tests, on original single-file tasks, held out | The Amendment 6 reruns and the protocol comparison; [`2026-12-02-test-protocol`](https://github.com/sheehanlloyd/Onyx/tree/11f5765fc2f/docs/research/results/2026-12-02-test-protocol) | 33 held-out tasks in eleven families, one run each, one machine |
| Exact reproduction on real commits | Whether an attempt equals the author's change on commits of two real repositories | H-2, H-7 and H-10 as registered; 0 of 3,739 attempts, counting two superseded campaigns | An exact-reproduction tally is not a functional failure rate. It leaves open how many alternative changes would have passed the tests |
| Outside-user usability | Whether people other than the author can use it | None. The pilot kit is in `docs/pilot/`; nobody has been contacted | No claim about usability is made |

## Verify

```bash
node test/onyx/lab/make-report.mts --check --skip-analyses   # full history, no install: tables, numbers and indexes agree with the committed data
node test/onyx/reproduce.mts                                  # full history and pnpm install once: also reruns the analyses
```
