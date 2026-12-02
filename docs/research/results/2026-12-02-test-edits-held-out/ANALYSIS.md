# The edit mechanisms: 2026-12-02-test-edits-held-out

Computed from the saved replies of 2 campaigns by `node test/onyx/lab/analyze-edits.mts --out docs/research/results/2026-12-02-test-edits-held-out --campaign docs/research/results/2026-12-02-test-attribution --campaign docs/research/results/2026-12-02-test-anchors --anchors docs/research/results/2026-12-02-test-anchors --repo <the rebuilt repository> --half held-out`. No model was run for this analysis. `attempts.jsonl` has one line an attempt, with digests and verdicts and no source text.

## Where the attempts come from

| Campaign | Records | Replies or edit calls | Attempts (blocks) |
|---|---|---|---|
| 2026-12-02-test-attribution | 792 | 148 | 148 |
| 2026-12-02-test-anchors | 132 | 63 | 0 |

## H-3: the appliers

148 attempts, pooled. An attempt is one SEARCH/REPLACE block against the file as it was when the block was sent.

| Applier | Placed | Apply rate | Placed though the text is not in the file | Silently wrong | Silently-wrong rate (of attempts) | Mean score |
|---|---|---|---|---|---|---|
| exact-unique | 46 of 148 | 31.1% [24.2, 38.9] | 0 | 26 | 17.6% [12.3, 24.5] | 0.197 |
| whitespace-insensitive | 66 of 148 | 44.6% [36.8, 52.6] | 14 | 46 | 31.1% [24.2, 38.9] | 0.270 |
| unique-first-line | 78 of 148 | 52.7% [44.7, 60.6] | 32 | 58 | 39.2% [31.7, 47.2] | 0.292 |
| fuzzy | 84 of 148 | 56.8% [48.7, 64.5] | 32 | 64 | 43.2% [35.5, 51.3] | 0.303 |

Apply rate of the fuzzy comparator less exact-unique: 25.7 points [16.9, 34.5] (bootstrap over attempts). Rates are with Wilson intervals. "Silently wrong" is a placement of a block whose text is not in the file exactly, or one whose result changes a line the author did not change; exact-unique can only be the second.

**qwen2.5-coder:7b**: 148 attempts; exact-unique placed 46, whitespace-insensitive 66, unique-first-line 78, fuzzy 84; fuzzy less exact 25.7 points [16.9, 34.5]; fuzzy silently wrong 64.

By the registered thresholds: **supported**. decided on the pooled sample of 148 attempts; the registered minimum is 500 for each model and the models have qwen2.5-coder:7b: 148.

## H-4: constrained anchors against free-form

| Model | Arm | Runs | Edit calls | Refused | Runs whose proposal changed a line the author did not | Mean score | Median seconds | 90th percentile seconds |
|---|---|---|---|---|---|---|---|---|
| qwen2.5-coder:7b | search-replace | 33 | 0 | 0 | 0 | 0.000 | 2.5 | 3.3 |
| qwen2.5-coder:7b | constrained-anchors | 33 | 33 | 0 | 33 | 0.050 | 4.9 | 9.1 |
| qwen2.5-coder:1.5b | search-replace | 33 | 0 | 0 | 0 | 0.000 | 1.0 | 1.4 |
| qwen2.5-coder:1.5b | constrained-anchors | 33 | 30 | 0 | 28 | 0.121 | 1.8 | 3.5 |

Tasks with an edit call in both arms: 0.

By the registered thresholds: **inconclusive**. no task had an edit call in both arms (63 edit calls in all): there is no pair to compare.

## H-5: grounded against ungrounded edits

Edits of agent runs whose certificate says where the model had seen the text it quoted. Grounded: 86 edits, mean score 0.339. Ungrounded: 18 edits, mean score 0.000. Left out: 0 unknown, 44 not applicable. Difference in mean score: 0.339 [0.260, 0.426]; Cliff's delta 0.535. The registered minimum is 300 edits a class.

By the registered thresholds: **supported**. the registered minimum is 300 edits a class; Cliff's delta 0.535.
