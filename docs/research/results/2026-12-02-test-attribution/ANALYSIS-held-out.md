# What each harness component is worth: 2026-12-02-test-attribution

Every number here is computed from `results.jsonl` in this directory by `node test/onyx/lab/analyze-attribution.mts docs/research/results/2026-12-02-test-attribution`. Intervals are 95% percentile bootstrap intervals over tasks, 1000 resamples, seed 1; a task's outcomes under the eight configurations of a game are resampled together. The design and the decision rule are `docs/research/PREREGISTRATION.md`, H-2 and Amendment 1.

## Every configuration

| Model | Configuration | Units | Attempted | Proposed an edit, by score above 0 | Reproduced the author's change | Success rate | Mean score | Median seconds a unit |
|---|---|---|---|---|---|---|---|---|
| qwen2.5-coder:1.5b | native-elide-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.5 |
| qwen2.5-coder:1.5b | native-elide-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.4 |
| qwen2.5-coder:1.5b | native-whole-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.4 |
| qwen2.5-coder:1.5b | native-whole-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.4 |
| qwen2.5-coder:1.5b | repaired-elide-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 1.6 |
| qwen2.5-coder:1.5b | repaired-elide-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 1.1 |
| qwen2.5-coder:1.5b | repaired-whole-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 1.6 |
| qwen2.5-coder:1.5b | repaired-whole-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 1.2 |
| qwen2.5-coder:1.5b | constrained-elide-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 1.0 |
| qwen2.5-coder:1.5b | constrained-elide-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.7 |
| qwen2.5-coder:1.5b | constrained-whole-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.8 |
| qwen2.5-coder:1.5b | constrained-whole-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.7 |
| qwen2.5-coder:7b | native-elide-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 1.0 |
| qwen2.5-coder:7b | native-elide-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.6 |
| qwen2.5-coder:7b | native-whole-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.5 |
| qwen2.5-coder:7b | native-whole-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 0.6 |
| qwen2.5-coder:7b | repaired-elide-numbered | 33 | 33 | 15 | 11 | 0.333 [0.198, 0.504] | 0.284 | 7.4 |
| qwen2.5-coder:7b | repaired-elide-plain | 33 | 33 | 8 | 6 | 0.182 [0.086, 0.344] | 0.157 | 6.3 |
| qwen2.5-coder:7b | repaired-whole-numbered | 33 | 33 | 15 | 11 | 0.333 [0.198, 0.504] | 0.284 | 7.4 |
| qwen2.5-coder:7b | repaired-whole-plain | 33 | 33 | 8 | 6 | 0.182 [0.086, 0.344] | 0.157 | 6.2 |
| qwen2.5-coder:7b | constrained-elide-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 2.5 |
| qwen2.5-coder:7b | constrained-elide-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 1.9 |
| qwen2.5-coder:7b | constrained-whole-numbered | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 2.0 |
| qwen2.5-coder:7b | constrained-whole-plain | 33 | 33 | 0 | 0 | 0.000 [0.000, 0.104] | 0.000 | 1.9 |

Success-rate intervals in this table are Wilson intervals on the count. "Could not serve" and "blocked by policy" units are not attempts and are in no rate.

## Primary: native against the product's value, constrained-envelope: task success (the registered metric)

**qwen2.5-coder:1.5b**, 33 tasks.

| Component | Shapley value | Main effect |
|---|---|---|
| protocol handling | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| tool-result elision | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| read-tool line numbering | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |

Pairwise interactions: protocol handling × tool-result elision 0.000 [0.000, 0.000]; protocol handling × read-tool line numbering 0.000 [0.000, 0.000]; tool-result elision × read-tool line numbering 0.000 [0.000, 0.000].
Margin of protocol handling over the runner-up: 0.000 [0.000, 0.000].

**qwen2.5-coder:7b**, 33 tasks.

| Component | Shapley value | Main effect |
|---|---|---|
| protocol handling | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| tool-result elision | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| read-tool line numbering | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |

Pairwise interactions: protocol handling × tool-result elision 0.000 [0.000, 0.000]; protocol handling × read-tool line numbering 0.000 [0.000, 0.000]; tool-result elision × read-tool line numbering 0.000 [0.000, 0.000].
Margin of protocol handling over the runner-up: 0.000 [0.000, 0.000].

Margin of the larger model (qwen2.5-coder:7b) less that of the smaller (qwen2.5-coder:1.5b), on the 33 tasks both have whole: 0.000 [0.000, 0.000].

By the registered thresholds, on this game: **inconclusive**. no configuration succeeded on any task for either model: every value is zero, which is a floor and not evidence of equal worth.

## Primary: native against the product's value, constrained-envelope: mean score (secondary measure, decides nothing)

**qwen2.5-coder:1.5b**, 33 tasks.

| Component | Shapley value | Main effect |
|---|---|---|
| protocol handling | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| tool-result elision | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| read-tool line numbering | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |

Pairwise interactions: protocol handling × tool-result elision 0.000 [0.000, 0.000]; protocol handling × read-tool line numbering 0.000 [0.000, 0.000]; tool-result elision × read-tool line numbering 0.000 [0.000, 0.000].
Margin of protocol handling over the runner-up: 0.000 [0.000, 0.000].

**qwen2.5-coder:7b**, 33 tasks.

| Component | Shapley value | Main effect |
|---|---|---|
| protocol handling | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| tool-result elision | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| read-tool line numbering | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |

Pairwise interactions: protocol handling × tool-result elision 0.000 [0.000, 0.000]; protocol handling × read-tool line numbering 0.000 [0.000, 0.000]; tool-result elision × read-tool line numbering 0.000 [0.000, 0.000].
Margin of protocol handling over the runner-up: 0.000 [0.000, 0.000].

Margin of the larger model (qwen2.5-coder:7b) less that of the smaller (qwen2.5-coder:1.5b), on the 33 tasks both have whole: 0.000 [0.000, 0.000].

## Secondary: native against repaired-text: task success (the registered metric)

**qwen2.5-coder:1.5b**, 33 tasks.

| Component | Shapley value | Main effect |
|---|---|---|
| protocol handling | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| tool-result elision | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| read-tool line numbering | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |

Pairwise interactions: protocol handling × tool-result elision 0.000 [0.000, 0.000]; protocol handling × read-tool line numbering 0.000 [0.000, 0.000]; tool-result elision × read-tool line numbering 0.000 [0.000, 0.000].
Margin of protocol handling over the runner-up: 0.000 [0.000, 0.000].

**qwen2.5-coder:7b**, 33 tasks.

| Component | Shapley value | Main effect |
|---|---|---|
| protocol handling | 0.258 [0.136, 0.379] | 0.258 [0.136, 0.379] |
| tool-result elision | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| read-tool line numbering | 0.076 [0.000, 0.167] | 0.076 [0.000, 0.167] |

Pairwise interactions: protocol handling × tool-result elision 0.000 [0.000, 0.000]; protocol handling × read-tool line numbering 0.152 [0.000, 0.333]; tool-result elision × read-tool line numbering 0.000 [0.000, 0.000].
Margin of protocol handling over the runner-up: 0.182 [0.061, 0.333].

Margin of the larger model (qwen2.5-coder:7b) less that of the smaller (qwen2.5-coder:1.5b), on the 33 tasks both have whole: 0.182 [0.061, 0.333].

By the registered thresholds, on this game: **refuted**. the margin between protocol handling and the runner-up grows with model size, with an interval that excludes equality.

## Secondary: native against repaired-text: mean score (secondary measure, decides nothing)

**qwen2.5-coder:1.5b**, 33 tasks.

| Component | Shapley value | Main effect |
|---|---|---|
| protocol handling | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| tool-result elision | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| read-tool line numbering | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |

Pairwise interactions: protocol handling × tool-result elision 0.000 [0.000, 0.000]; protocol handling × read-tool line numbering 0.000 [0.000, 0.000]; tool-result elision × read-tool line numbering 0.000 [0.000, 0.000].
Margin of protocol handling over the runner-up: 0.000 [0.000, 0.000].

**qwen2.5-coder:7b**, 33 tasks.

| Component | Shapley value | Main effect |
|---|---|---|
| protocol handling | 0.221 [0.128, 0.329] | 0.221 [0.128, 0.329] |
| tool-result elision | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] |
| read-tool line numbering | 0.063 [0.008, 0.122] | 0.063 [0.008, 0.122] |

Pairwise interactions: protocol handling × tool-result elision 0.000 [0.000, 0.000]; protocol handling × read-tool line numbering 0.127 [0.015, 0.243]; tool-result elision × read-tool line numbering 0.000 [0.000, 0.000].
Margin of protocol handling over the runner-up: 0.157 [0.063, 0.267].

Margin of the larger model (qwen2.5-coder:7b) less that of the smaller (qwen2.5-coder:1.5b), on the 33 tasks both have whole: 0.157 [0.063, 0.267].

## H-2

**inconclusive** (decided on the primary game, as Amendment 1 says). no configuration succeeded on any task for either model: every value is zero, which is a floor and not evidence of equal worth.

The number behind it: qwen2.5-coder:1.5b: protocol handling's Shapley value of task success 0.000 [0.000, 0.000]; qwen2.5-coder:7b: protocol handling's Shapley value of task success 0.000 [0.000, 0.000].
