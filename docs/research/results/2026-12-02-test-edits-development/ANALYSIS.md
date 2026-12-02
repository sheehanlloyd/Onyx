# The edit mechanisms: 2026-12-02-test-edits-development

Computed from the saved replies of 2 campaigns by `node test/onyx/lab/analyze-edits.mts --out docs/research/results/2026-12-02-test-edits-development --campaign docs/research/results/2026-12-02-test-attribution --campaign docs/research/results/2026-12-02-test-anchors --anchors docs/research/results/2026-12-02-test-anchors --repo <the rebuilt repository> --half development`. No model was run for this analysis. `attempts.jsonl` has one line an attempt, with digests and verdicts and no source text.

## Where the attempts come from

| Campaign | Records | Replies or edit calls | Attempts (blocks) |
|---|---|---|---|
| 2026-12-02-test-attribution | 720 | 160 | 216 |
| 2026-12-02-test-anchors | 120 | 59 | 0 |

## H-3: the appliers

216 attempts, pooled. An attempt is one SEARCH/REPLACE block against the file as it was when the block was sent.

| Applier | Placed | Apply rate | Placed though the text is not in the file | Silently wrong | Silently-wrong rate (of attempts) | Mean score |
|---|---|---|---|---|---|---|
| exact-unique | 126 of 216 | 58.3% [51.7, 64.7] | 0 | 110 | 50.9% [44.3, 57.5] | 0.112 |
| whitespace-insensitive | 134 of 216 | 62.0% [55.4, 68.2] | 2 | 122 | 56.5% [49.8, 62.9] | 0.104 |
| unique-first-line | 108 of 216 | 50.0% [43.4, 56.6] | 2 | 96 | 44.4% [38.0, 51.1] | 0.091 |
| fuzzy | 138 of 216 | 63.9% [57.3, 70.0] | 2 | 126 | 58.3% [51.7, 64.7] | 0.108 |

Apply rate of the fuzzy comparator less exact-unique: 5.6 points [-1.4, 12.5] (bootstrap over attempts). Rates are with Wilson intervals. "Silently wrong" is a placement of a block whose text is not in the file exactly, or one whose result changes a line the author did not change; exact-unique can only be the second.

**qwen2.5-coder:1.5b**: 8 attempts; exact-unique placed 8, whitespace-insensitive 0, unique-first-line 0, fuzzy 4; fuzzy less exact -50.0 points [-87.5, -12.5]; fuzzy silently wrong 4.

**qwen2.5-coder:7b**: 208 attempts; exact-unique placed 118, whitespace-insensitive 134, unique-first-line 108, fuzzy 134; fuzzy less exact 7.7 points [1.0, 14.4]; fuzzy silently wrong 122.

By the registered thresholds: **inconclusive**. decided on the pooled sample of 216 attempts; the registered minimum is 500 for each model and the models have qwen2.5-coder:1.5b: 8, qwen2.5-coder:7b: 208.

## H-4: constrained anchors against free-form

| Model | Arm | Runs | Edit calls | Refused | Runs whose proposal changed a line the author did not | Mean score | Median seconds | 90th percentile seconds |
|---|---|---|---|---|---|---|---|---|
| qwen2.5-coder:7b | search-replace | 30 | 0 | 0 | 0 | 0.000 | 2.3 | 3.4 |
| qwen2.5-coder:7b | constrained-anchors | 30 | 30 | 0 | 29 | 0.267 | 6.6 | 8.7 |
| qwen2.5-coder:1.5b | search-replace | 30 | 0 | 0 | 0 | 0.000 | 0.9 | 3.3 |
| qwen2.5-coder:1.5b | constrained-anchors | 30 | 29 | 0 | 29 | 0.085 | 1.9 | 3.3 |

Tasks with an edit call in both arms: 0.

By the registered thresholds: **inconclusive**. no task had an edit call in both arms (59 edit calls in all): there is no pair to compare.

## H-5: grounded against ungrounded edits

Edits of agent runs whose certificate says where the model had seen the text it quoted. Grounded: 162 edits, mean score 0.145. Ungrounded: 4 edits, mean score 0.182. Left out: 0 unknown, 50 not applicable. Difference in mean score: -0.037 [-0.069, -0.002]; Cliff's delta -0.407. The registered minimum is 300 edits a class.

By the registered thresholds: **refuted**. the registered minimum is 300 edits a class; Cliff's delta -0.407.
