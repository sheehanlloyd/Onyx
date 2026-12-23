# Benchmark results

Measurements of the editor itself and of the models on one reference machine. [BENCHMARKS.md](./BENCHMARKS.md) explains what each measurement is and how to reproduce it.

The charts below were drawn by
[`test/onyx/make-charts.mts`](../test/onyx/make-charts.mts) from one committed
run, [docs/benchmarks/2026-11-24/](./benchmarks/2026-11-24): the full
[report.json](./benchmarks/2026-11-24/report.json) and the speculative-decoding
[speculative.json](./benchmarks/2026-11-24/speculative.json), both written by [`test/onyx/run-benchmarks.mts`](../test/onyx/run-benchmarks.mts) on the machine
described below. The report records the commit, the machine and its load, the
digest of every model, the parameters, and every attempt and skip. It records
the first runtime's version; the second runtime's version is null in the main
report, and LM Studio's version appears in separate material. The chart builder
refuses a report without that block, and each chart begins with a comment naming
its report. [`c8-published-charts.test.mts`](../test/onyx/checks/c8-published-charts.test.mts)
checks that comment text; it does not check the plotted values, so a chart could
disagree with its report without failing it. [docs/BENCHMARKS.md](./BENCHMARKS.md)
explains what each measurement means and how to reproduce it.

Both runtimes are in this run. The LM Studio tool-calling rows and the
speculative-decoding result, which earlier versions of this page quoted from an
August 2026 measurement whose raw report was not kept, have been measured again
and come from these reports.

```bash
node test/onyx/run-benchmarks.mts        # skips the model sections if no runtime is up
```

### Scope

| | |
|---|---|
| **Tested on** | MacBook Pro, Apple M4 Pro, 24 GB unified memory, macOS 26.5; not idle (see Limitations) |
| **Runtimes** | Ollama 0.33.0 and LM Studio 0.4.23, one resident at a time |
| **Models** | Ollama: `qwen2.5-coder:7b`, `qwen2.5-coder:1.5b`, `llama3.2:3b`. LM Studio: `qwen2.5-coder-7b-instruct`, `-1.5b-instruct`, `-0.5b-instruct` (Q4_K_M GGUF files whose SHA-256 equals the Ollama weight layers of the same models). Digests in the report |
| **Runs per test** | Throughput: best of 3 warm rounds. Speculative decoding: median of 3 after a warm-up round, per prompt. Cold TTFT: 1 sample. Tool calling: 6 requests per arm per model. Repo benchmark: 5 commits per model at temperature 0 |
| **Reported statistic** | Best-of-N for throughput and latency, median for speculative decoding, proportion valid for tool calls, mean score for the repo benchmark (F1 over added and removed lines, capped at 0.5 when a line the author kept is removed; scored before the exact-match rule described below), mean latency for retrieval |
| **Limitations** | One machine, one operator, local models only, one runtime resident at a time. The one-minute load average was 4 at the start of the main run and 19 at its end, on 14 cores (system indexing), and 14 to 16 during the speculative run; both reports record it. The 7B model still measured 49 tok/s on both runtimes, the same as on the idle machine three days earlier ([context allocation results](./research/results/2026-11-21-context-allocation/summary.json)). No variance is reported for throughput; treat it as an exploratory single-machine measurement |

The pure-logic half of the harness (retrieval, parsers, hunk algebra, terminal
classification) needs no model, and CI runs it. The model half was measured on
this hardware with these models and has not been repeated on another machine.

### Tool calling

<img src="./images/chart-toolcalls.svg" alt="Tool-call validity: the model's own channel, plus Onyx's repair, plus a grammar-constrained envelope" width="820" />

All five qwen2.5-coder variants, two on Ollama and three on LM Studio, used the
native tool-call channel in 0 of 6 requests, even though both runtimes advertise
tool support for them. They write the call as prose instead. `llama3.2:3b` used
the channel as designed, 6 of 6.

Onyx's repair path recovered an executable call from that prose in 6 of 6
requests for both Ollama qwen models and the LM Studio 7B, 4 of 6 for the LM
Studio 1.5B and 3 of 6 for the 0.5B. With `response_format: json_schema`
constraining the turn, every model reached 6 of 6 except the Ollama 1.5B, 5 of 6.

These are 6 requests per arm. The report does not separate the model's behaviour
from the runtime's chat template for it.

### Speculative decoding

<img src="./images/chart-speculative.svg" alt="Speculative decoding: code faster with the draft, prose not" width="720" />

A 7B target with a 0.5B draft of the same family, on LM Studio 0.4.23: code went
from 47.3 to 70.4 tok/s, **1.49x**, and prose from 47.0 to 45.3, **0.97x**. The
draft was attached: LM Studio's own model list named it in the loaded model's
configuration before anything was measured. At temperature 0 the replies were
the same text with and without it, as speculation requires. A separate run with
five rounds a prompt gave the same split, 1.43x and 0.94x, and showed the 1.5B
draft is worse on both, 1.23x and 0.80x
([results](./research/results/2026-11-24-speculative/summary.json)).

Onyx's measurement now runs both kinds of prompt, takes the median of three rounds, and
checks with the runtime that the draft really is attached; if it is not, it says
so instead of reporting a speed.

Earlier versions of this page reported 0.72x, from an August 2026 measurement on
one prompt whose raw report and conditions were not kept. It could not be
reproduced and is withdrawn.

### Local models on this Mac

<img src="./images/chart-speed.svg" alt="Generation speed per model" width="720" />

Onyx can measure this per model, and the router can use it. Cold numbers are the
first request after the model is evicted, which is the cost of switching models.
On this machine the 7B's best of three warm rounds was about 49 tok/s on each
runtime (49.29 on one, 49.13 on the other), one measurement each.

### Scores on this repository's own commits

<img src="./images/chart-repobench.svg" alt="Per-model scores on this repository's own commits" width="720" />

Real past commits become tasks: the model sees the file as it was plus the commit
message, and must reproduce the change. The score is F1 between the lines the
model added and removed and the lines the author added and removed. A reply that
removes a line the author kept scores at most 0.5, whatever else it got right.
Since 2026-12-01 a score of 1.0 means the proposed file equals the author's file
once line endings are normalised, and any other proposal scores at most 0.99.
The numbers below were scored before that rule; re-scoring the committed
records found no score of 1 that was not an exact match
([exact.json](./research/data/exact.json)).

These are hard tasks and the numbers are small: 0.09, 0.08 and 0 on Ollama for
the qwen 7B, `llama3.2:3b` and the qwen 1.5B, and 0.08, 0.02 and 0 on LM Studio
for the 7B, 1.5B and 0.5B. No model reproduced a commit exactly. In 13 of the 18
attempts where a model produced an edit, it removed at least one line the author
kept. They compare models on the same tasks and are not a quality claim; at five
tasks per model they have not been shown to rank models. Five tasks is a small
sample and the caveats are in
[docs/BENCHMARKS.md](./BENCHMARKS.md#on-your-repo-benchmark). Every attempt,
with its commit, score and reason, is in the
[raw report](./benchmarks/2026-11-24/report.json).

The same measurement is a command in the product, `Onyx: Measure Models for
This Repository`. Run on this machine on 2026-11-22 over 18 held-out tasks a
model, it gave mean scores of 0.08, 0.01 and 0.01, and no model reproduced a
task exactly. Its
[scorecard](./research/results/2026-11-22-reference-measure/scorecard.md)
and [raw results](./research/results/2026-11-22-reference-measure/scorecard.json)
are committed with their manifest.

<details>
<summary><b>The deterministic half</b> — retrieval, parsers, the approval classifier, scale and test surface</summary>

<br/>

These need no model. CI runs them on pushes to `main` and on pull requests.

#### Finding the right file from a plain-English question

<img src="./images/chart-retrieval.svg" alt="BM25 retrieval versus substring search" width="720" />

Measured through the index the product builds (18,004 files, tests and
documentation included), the right file is in the top five for 7 of the 10
questions. [docs/BENCHMARKS.md](./BENCHMARKS.md#retrieval--bm25-versus-substring-search)
has the three misses and why.

#### Surviving what small local models actually emit

<img src="./images/chart-parsers.svg" alt="Parser resilience against malformed edits" width="720" />

#### Dangerous-command classification

<img src="./images/chart-terminal.svg" alt="Dangerous-command classification" width="720" />

#### Scale of the analysis

<img src="./images/chart-scale.svg" alt="Scale of the analysis" width="720" />

#### Test surface

The chart shows the test surface as it stood on 2026-11-24, from the reports in [benchmarks/2026-11-24](./benchmarks/2026-11-24/). The current counts are in [progress/STATE.md](./progress/STATE.md).

<img src="./images/chart-tests.svg" alt="Test surface on 2026-11-24" width="720" />

</details>
