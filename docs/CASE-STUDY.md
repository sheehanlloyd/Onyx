# Case study: a local model that described edits and did not make them

Applied-engineering write-up of one problem in Onyx. Pinned to commit `11f5765fc2f`. Where a sentence would attribute personal work to the maintainer, it is marked [owner to confirm or replace] and written so that the record stands without it.

## The problem

Onyx runs coding models on the user's own Mac. With the pinned `qwen2.5-coder:7b`, asked to change a function through the agent, the model often wrote about the change and did not make it. Under the editor's default tool-call protocol it staged an edit in 0 of 40 runs ([REPORT.md](research/REPORT.md), section 6.11). On the first task that `node test/onyx/lab/compare-protocols.mts` prints, its recorded run read the file, then answered in prose; the run's recorded reason was "the run proposed no edit to the file".

An agent that reports a change it did not make is worse than one that reports nothing, so the design question was how to tell the difference without trusting what the model says.

## Instrumentation: prose, staged edits and test outcomes are three different things

Each agent run leaves a record with the tool calls in order, the edits the harness was handed, whether each edit was staged, and, for the easy tier, what the task's tests did. From those records three outcomes are separated:

- What the model said. The last message is kept, and for the default run above it is a description of the change.
- Whether an edit was staged. An entry of the record's `edits` with `ok: true`. An edit call that was refused is counted as an edit call, and not as a staged edit.
- Whether the task was solved. The change's tests must fail on the parent commit and pass with the proposal, and the tests that guard existing behaviour must pass on both sides.

Reading the three apart is what makes the next result visible: under edit-first the 7B staged an edit in 15 of 40 runs in the Amendment 5 campaign, and solved 13 of 33 held-out tasks in the Amendment 6 campaign. The two campaigns used different tasks and the counts answer different questions, which is the reason to keep "staged" and "solved" apart. `node test/onyx/lab/compare-protocols.mts` prints the three for any held-out task, from committed records and with no model.

## The refusal path

A model's edit carries quoted text that says where it goes. The editor places an edit only where that text matches the file exactly, once. If it matches nowhere or more than once, the edit is refused and the file is untouched. The alternative, a fuzzy applier, placed 28.7 points more blocks on the same model output, and 53.8% of attempts under it ended silently wrong; under exact-or-refuse 26.9% did (H-3, an observation and not a verdict, because its registered sample was not reached; see [PREREGISTRATION.md](research/PREREGISTRATION.md), Erratum 2). The refusal is visible: in the second default task, the edit-first run shows "one edit refused" before the change it later staged.

## The protocol comparison and its biggest caveat

Three tool-call protocols were compared on the same tasks, scored first by whether an edit was staged (Amendment 5) and then by whether the tests passed (Amendment 6). On 33 held-out tasks the 7B solved 0 under the default protocol, 10 under repaired text and 13 under edit-first, and the 14B solved 14, 16 and 13. The registered decision ended inconclusive at a floor (the 1.5B solved too few), so the default did not change. A per-request choice, "Try Edit-First for This Request", was added for the 7B instead ([docs/SUPPORT.md](SUPPORT.md)).

The biggest caveat is the sample. The 33 tasks are eleven families of three, written for this project, one run each, on one machine. The 13 edit-first solves of the 7B span five of the eleven families. Resampling whole families widens the 7B's leads to [0.091, 0.545] and [0.121, 0.667]. A second caveat sits beside it: the other study, on real commits, found 0 of 3,739 exact reproductions, which is a tally of exact matches and not a rate of failed tasks.

## A study on real bug fixes

The question came back on real code. A later study took 30 verified Python bug fixes from four public repositories and scored each proposal by the upstream tests; 26 of them were held out and decide. The 7B, on one machine and one runtime, solved none of 78 runs under the default protocol (none proposed an edit) and none of 78 under edit-first. A single request with no tools solved six of 78, on three of the 26 tasks, from four distinct replies. No comparison is conclusive, and the two at zero are at a floor that does not show the protocols are equal. The registered rubric kept the default, did not recommend the 7B for agent edits and named the 14B under the same protocol as the next measurement ([results](research/2026-12-23-bugfix-study/held-out/README.md), [note](research/NOTE.md)). The pinned link is in [EVIDENCE.md](./EVIDENCE.md).

## One failure

`roman-numerals-1`. Under the default protocol the 7B answered in prose. Under edit-first the command prints "1 block staged after 1 refused": the first edit was refused, then it staged a change that replaced the `not implemented` stub with a range check and a loop. The task's new test passed 0 of 2 with that change and the existing tests passed 1 of 1; the verdict is `fails-after`. The harness behaved as designed, since nothing unaccepted reached a file, and the model's change was wrong.

## What it changed and the next decision

The result is a per-request protocol choice for one model, and an unchanged default. It is not a claim that the agent is useful with small local models: that is not established, and the evidence so far is against it. The open decision recorded in [ROADMAP.md](ROADMAP.md) is whether the product should keep recommending these two models for agent work. What would inform it is a larger local model on a machine that holds one, and an outside user. The bug-fix study above names the 14B as its next measurement, and no outside user has been measured.

## Verify

```bash
node test/onyx/lab/compare-protocols.mts                # no install; a clone is enough
node test/onyx/lab/compare-protocols.mts roman-numerals-1
node test/onyx/lab/make-report.mts --check --skip-analyses   # full history; the counts above
```

Evidence links pinned to commits are in [EVIDENCE.md](./EVIDENCE.md).
