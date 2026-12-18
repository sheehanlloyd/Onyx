# Findings at a glance

The research summary that used to sit in the README. [REPORT.md](./REPORT.md) is the full account; every figure below comes from committed data.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../images/research-glance-dark.svg">
  <img alt="Each registered hypothesis with its threshold, its measured value and interval, and its verdict; below, the share of runs with a staged edit and of runs that solved the task under each tool-call protocol, for two models scored by line overlap and three scored by tests (Amendment 6)" src="../images/research-glance-light.svg">
</picture>

Onyx treats the model as an untrusted component and measures it. Ten hypotheses were registered with their thresholds before their data existed ([PREREGISTRATION.md](./PREREGISTRATION.md)). The figure and the numbers below come from committed data, and `node test/onyx/lab/make-report.mts --check` tests that each number appears among that data's values (it does not tell which value a number was drawn from). The full account, with every hypothesis, is [REPORT.md](./REPORT.md).

The outcome of each hypothesis is generated into [REPORT.md](./REPORT.md) and into the [README](../../README.md#research).

**The tool-call protocol changed whether the 7B edits and solves tasks, and mattered little for the 14B (figures in the block below).** With the campaign engine fixed (Amendment 5), the 7B staged an edit in 0 of 40 runs under the product's constrained envelope, 9 of 40 under repaired text and 15 of 40 under the envelope with no answer until an edit is staged. A staged edit is not a solved task:

The protocol comparison scored by tests is generated into [REPORT.md](./REPORT.md), section 6.13, and into the [README](../../README.md#research).

**No model reproduced a real task, and most hypotheses could not be decided.** 0 of 3,739 attempts reproduced a task, or 0 of 3,379 without the two superseded campaigns. In H-2's agent campaign no run under the constrained envelope got as far as an edit entry; the runs pool four configurations of 80, one of which carries the product's configuration hash ([REPORT.md](./REPORT.md)). H-2, H-7 and H-10 are inconclusive at a floor of zero successes, H-4 has no pair to compare, and H-8 had 6 of 120 labelled hunks correct; H-3 and H-5 did not reach their registered samples and are inconclusive read strictly (Erratum 2); grounded edits scored 0.021 higher than ungrounded ones, an observation (REPORT.md, section 6.13).

**The harness's guarantees held in simulation; the registered mutation test fell short.** No model-written text reaches a buffer or the disk until a person accepts that hunk, and no command runs without an approval for that exact command ([HARNESS-CONTRACT.md](./HARNESS-CONTRACT.md)). On its second run, 50,000 of 50,000 seeded episodes ran with no violation. At a seed of the registered campaign 37 of 41 hand-written mutants were killed, so **H-1 is not supported as registered** ([Erratum 1](./PREREGISTRATION.md)); the same authors wrote the mutants and the checkers. Operator mutation, in which no person chose the mutants, is scored apart ([REPORT.md, section 6.12](./REPORT.md#612-operator-based-mutation-of-the-guard-modules-not-a-registered-hypothesis)), and found four defects in the guards, each a missing or wrong warning in an approval that is still asked, fixed after it was measured:

The operator-mutation summary is generated into [REPORT.md](./REPORT.md), section 6.12.

**What is supported, and what is observed, comes with caveats.** H-3 did not reach its registered sample and is inconclusive read strictly; as observations, a fuzzy applier placed 28.7 points more blocks than exact-or-refuse, and exact-or-refuse is not clean either, with 350 of 1,301 attempts silently wrong under it. H-6: runs repeated exactly when they proposed no edit; on runs that edit, 104 of 108. H-9: its success condition was met while no eviction occurred and no run succeeded.

**Reproduce** every table, number and figure here from committed data, with no model ([REPRODUCE.md](./REPRODUCE.md)):

```bash
node test/onyx/reproduce.mts
```

These results come from one laptop (an M4 Pro with 24 GB), one runtime (Ollama), four models from 1.5B to 14B, and three repositories: two of real commits and an easy-tier repository of original tasks with tests (REPORT.md, section 6.13). The campaigns before Amendment 6 ran before the prompt and edit-path changes of 2026-11-26 and 2026-12-01; the six of Amendment 6 ran on 2026-12-02 on build `9e0be2bcb1f`, which has those changes ([STATE.md](../progress/STATE.md)). They do not show that the agent is useful with small models, that they hold on other hardware or larger models, or anything about LM Studio, which is measured in the [benchmark results](../BENCHMARK-RESULTS.md).
