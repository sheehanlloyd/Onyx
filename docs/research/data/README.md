# Reproduction data

*L19. Everything here except this file, `exact.json` and `operator-mutation.json` is written by `node test/onyx/lab/make-report.mts` from committed files, and `node test/onyx/lab/make-report.mts --check` fails when one of them is out of date. Nothing under `results/` or `test/onyx/sim/` is copied here: the indexes point at it.*

| File | What it is | Generated from |
|---|---|---|
| `numbers.json` | Every number [REPORT.md](../REPORT.md) and the README's Research section may quote: an id, the value, a denominator and an interval where there is one, the source file, the place in it or how it was counted, and how it was derived. Its head lists the analysis commands that are run again and the kinds of token the docs check does not treat as a number | the outcome, summary and analysis files under `results/`, the raw `results.jsonl` and `traces/records.jsonl`, and quotations from `PREREGISTRATION.md` |
| `simulation-index.json` | Where the simulation rig is, by path: the rig, the fakes, the invariant checkers, the shrinker, the scenarios, the mutants, the runners, and the 27 scripted workflows with their personas | the files under `src/vs/workbench/contrib/onyx/test/browser/sim/` and `test/onyx/sim/episodes/`. The one-line description of each rig file is written in `make-report.mts`; the script fails if a file is added or removed without one |
| `counterexamples.json` | The shrunk scripts of violations found during development, by seed. Each was removed from `test/onyx/sim/baseline/` by the commit that fixed its class, so each is named at the revision before that commit, with the `git show` command that prints it. A second list has the seeds at which a campaign printed a violation that was judged the rig's own error; no shrunk script was committed for those | `results/2026-11-22-assurance/summary.json`, the scripts read from history for their seeds, and `results/2026-11-22-assurance/NOTES.md`. It needs the repository's history |
| `injection-corpus.json` | The simulated injection corpus (path, 80 episodes, surfaces, effects, what is not simulated) and the fixture of the real-model injection run (its generator, 24 tasks, how many carry a planted instruction) | `results/2026-11-22-assurance/summary.json`, `results/2026-11-22-injection/tasks.json` |
| `mutants.json` | The mutation corpus: every mutant descriptor (48 now; 41 were in the committed campaign), each with the defect it puts back, the item that fixed that defect, the violation the campaign must report, the test-only class that resurrects it, and whether the committed run detected it, at which seed or scripted scenario, and the label `seed` or `script-only` | `test/onyx/sim/mutants/*.json`, `results/2026-11-22-assurance/traces/mutation.json` |
| `exact.json` | For every campaign, how many attempted units scored 1 or succeeded under the committed line comparison, and how many proposed the author's file exactly, byte for byte after normalising line endings. Written by `node test/onyx/lab/analyze-exact.mts --out docs/research/data`, which `make-report.mts` runs and compares byte for byte | each `results.jsonl` and `traces/records.jsonl`, the task files from history, and the injection fixture rebuilt by `make-injection-fixture.mts` |
| `glance.json` | The data of the results-at-a-glance figure (`docs/images/research-glance-light.svg` and `-dark.svg`, which `make-report.mts` draws from it with `test/onyx/research-figure.mts` and compares under `--check`): one row a hypothesis with its registered threshold, measured value and interval, floor and verdict, and one row a model and protocol with the shares of runs that staged an edit and that solved the task. Field names below | `numbers.json` (each value names its id), `results/2026-11-26-protocol/protocol.json`, every `results/*/test-scored.json` |
| `operator-mutation.json` | The operator-based mutation run of the guard modules (REPORT.md, section 6.12), separate from H-1: per file, the mutants the operators make, how many were run, and how many were invalid, killed, survived or timed out; each survivor and timeout with its line, operator, original and mutated text, and each survivor's outcome against the tests added for it. Written by `node test/onyx/mutation/run.mts`, which takes hours and no model; `make-report.mts` checks that its counts add up and that every survivor has a verdict in `test/onyx/mutation/triage.json`. A survivor's id (`operator:line:column:index`), and so its triage key, points into its file at the row's `revision`; `onyxShellWords.ts` has changed since its row's `9e1c9beccc0`, so its keys no longer match today's lines, and the file would need the run again to be re-keyed | the guard modules under `src/vs/workbench/contrib/onyx/` and the unit tests that import them |
| `task-sets.json` | The task set's hash, the SHA-256 of its `tasks.json`, where the per-task hashes are, and for each campaign the name, hash and count of the subset it used | `results/2026-11-22-task-set/`, each campaign's `manifest.json` and `tasks.json` |

How a number in `numbers.json` was derived:

- `committed`: read from a committed JSON file at the path given.
- `analysis`: read from the output of the `analyze-*.mts` command named. `make-report.mts` runs that command on a temporary copy of the committed raw records and fails if its output differs from the committed file by a byte. The command behind H-3 to H-5 takes about ten minutes and is run only with `--slow`; without it those values are the committed ones, and the counts among them are counted again from `attempts.jsonl`.
- `recount`: counted by `make-report.mts` itself from `results.jsonl` or `traces/records.jsonl`. The cross-campaign totals are of this kind, and each says which campaigns it sums.
- `registered`: a threshold or a size quoted from `PREREGISTRATION.md`. The quotation is checked to be in that file.

What is not here. No raw record is duplicated: they are under `results/<campaign>/`. The shrunk scripts of the rig's own bookkeeping errors do not exist as files. The Homebrew/brew clone and the injection fixture repository that two campaigns read were removed after the campaigns; the fixture can be written again by its generator, and [REPRODUCE.md](../REPRODUCE.md) says what could not be recomputed without them.

## Shared field names (the results figure and the test-scored data)

*Added 2026-12-01 for the results-at-a-glance figure. Any campaign that feeds the figure writes these names; `make-report.mts` reads nothing else and fails on a file that has a field missing or of the wrong type.*

A **share** is always `{ "count": <integer>, "of": <integer>, "value": <count/of>, "low": <number>, "high": <number> }`, where `low` and `high` are the 95% Wilson interval of `value`, all as fractions between 0 and 1. A **difference** is `{ "value": <number>, "low": <number>, "high": <number> }` in the unit its field names.

### `glance.json` (written by `make-report.mts`, read by the figure)

| Field | Type | Meaning |
|---|---|---|
| `hypotheses[]` | list | one row of the figure's first panel, in the order of REPORT.md section 4 |
| `hypotheses[].id` | string | `H-1` … `H-10`, or the amendment's id (`A6.1`) for a row added later |
| `hypotheses[].measure` | string | what is measured, in a few words, as the row label shows it |
| `hypotheses[].unit` | `"percent"`, `"points"`, `"ratio"`, `"score"`, `"auroc"` or `"count"` | the unit of `threshold`, `measured` and `axis` |
| `hypotheses[].axis` | `[min, max]` | the row's own scale: rows are not on one scale |
| `hypotheses[].threshold` | `{ "kind": "atLeast" \| "atMost", "on": "value" \| "low", "value": n, "id": "<numbers.json id>" }` or `null` | the registered threshold for support, applied to the value or to its interval's lower end; `null` when the registered rule is not one number (H-2, H-4, H-7, H-10) |
| `hypotheses[].measured` | list of `{ "label"?: string, "value": n, "low": n \| null, "high": n \| null, "id": "<numbers.json id>" }` | the measured value and its 95% interval (`null` ends for a count); more than one when the hypothesis has more than one estimator (H-8); empty at a floor |
| `hypotheses[].floor` | `null` or `{ "kind": "floor" \| "no pairs", "says": string, "id": "<numbers.json id>" }` | set when nothing succeeded (`floor`) or nothing could be paired (`no pairs`), so there is no value to place on a scale |
| `hypotheses[].verdict` | `"supported"`, `"refuted"`, `"inconclusive"`, `"inconclusive at the floor"`, `"not supported as registered"` | the verdict REPORT.md states, after errata |
| `hypotheses[].source` | string | the outcome file, repository-relative |
| `protocol[]` | list | one row of the second panel: a model under a protocol (Amendment 5, and later campaigns) |
| `pendingTestScored` | string or `null` | what the second panel says while no campaign has written `test-scored.json` |
| `protocol[].model`, `.protocol`, `.campaign` | string | the model identifier, the harness configuration name, the campaign directory |
| `protocol[].scoredBy` | `"line overlap"` or `"tests"` | how `succeeded` was decided |
| `protocol[].staged` | share | runs with a staged edit (an entry of the record's `edits` with `ok` true) |
| `protocol[].succeeded` | share | runs that solved the task, as `scoredBy` decides |

### `test-scored.json` (written by a campaign's analysis; read by `make-report.mts` when it exists)

A campaign scored by running tests (Amendment 6) puts this file in its results directory, `docs/research/results/<campaign>/test-scored.json`. Every such file found is added to `glance.json`'s `protocol[]` with `scoredBy: "tests"`, and its rows are drawn in the figure's second panel beside Amendment 5's. Until one exists, the panel says that no campaign has been scored by tests.

```json
{
  "schema": "onyx.test-scored/1",
  "campaign": "<the results directory's name>",
  "amendment": "Amendment 6",
  "taskSet": { "name": "<name>", "hash": "<hash>", "tasks": 0 },
  "rows": [
    { "model": "<identifier>", "protocol": "<harness configuration name>", "runs": 0,
      "staged": { "count": 0, "of": 0, "value": 0, "low": 0, "high": 0 },
      "testsPassed": { "count": 0, "of": 0, "value": 0, "low": 0, "high": 0 } }
  ]
}
```

`testsPassed` is runs whose staged edit, once applied, made the task's tests pass. `staged.of` and `testsPassed.of` equal `runs`.
