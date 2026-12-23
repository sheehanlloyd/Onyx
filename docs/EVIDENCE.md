# Evidence index

Each row is a claim, the record behind it, and a link pinned to commit `11f5765fc2f`. A link to a commit does not change when `main` moves. Run `git show 11f5765fc2f:<path>` to read the same file offline.

| Claim | Record (pinned) | What it is | Read with |
|---|---|---|---|
| Default protocol staged an edit in 0 of 40 runs | [`docs/research/results/2026-11-26-protocol/`](https://github.com/sheehanlloyd/Onyx/tree/11f5765fc2f/docs/research/results/2026-11-26-protocol/) | Staged edits by protocol | REPORT.md 6.11 (generated block a5-protocol) |
| 7B solved 0, 10, 13 of 33; 14B 14, 16, 13 | [`docs/research/results/2026-12-02-test-protocol/protocol-tests.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-12-02-test-protocol/protocol-tests.json) | Test-scored, held-out half | REPORT.md 6.13 |
| Two recorded tasks side by side | [`test/onyx/lab/compare-protocols.mts`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/test/onyx/lab/compare-protocols.mts) | Inspection command | docs/research/REPRODUCE.md |
| The raw runs behind that command | [`docs/research/results/2026-12-02-test-protocol/results.jsonl`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-12-02-test-protocol/results.jsonl) | One line per run | tasks.json beside it |
| The 33 held-out tasks and their families | [`docs/research/results/2026-12-02-test-protocol/tasks.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/results/2026-12-02-test-protocol/tasks.json) | 11 families of 3 | family-intervals.json beside it |
| Pre-registration, amendments and errata | [`docs/research/PREREGISTRATION.md`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/PREREGISTRATION.md) | Hypotheses H-1 to H-10; Errata 1 and 2 | research/VERDICTS.md |
| Full report | [`docs/research/REPORT.md`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/research/REPORT.md) | Generated tables and prose | make-report.mts --check |
| 37 of 41 mutants killed at a seed; 50,000 episodes | [`docs/research/results/2026-11-22-assurance/`](https://github.com/sheehanlloyd/Onyx/tree/11f5765fc2f/docs/research/results/2026-11-22-assurance/) | Simulated integrity episodes | PREREGISTRATION.md Erratum 1 |
| 160 of 160 identical repetitions (H-6) | [`docs/research/results/2026-11-22-determinism-2/`](https://github.com/sheehanlloyd/Onyx/tree/11f5765fc2f/docs/research/results/2026-11-22-determinism-2/) | Determinism | Amendment 4 explains the first campaign |
| Exact-or-refuse against a fuzzy applier (H-3 observation) | [`docs/research/results/2026-11-22-edit-mechanisms/`](https://github.com/sheehanlloyd/Onyx/tree/11f5765fc2f/docs/research/results/2026-11-22-edit-mechanisms/) | Edit mechanisms | Erratum 2 |
| Block eviction ratio 0.42 (H-9) | [`docs/research/results/2026-11-22-eviction-scripted/`](https://github.com/sheehanlloyd/Onyx/tree/11f5765fc2f/docs/research/results/2026-11-22-eviction-scripted/) | Scripted runs; an estimate | REPORT.md H-9 row |
| What the application sends over the network | [`docs/progress/egress-audit.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/progress/egress-audit.json) | Capture on the reference machine | docs/progress/production-readiness.md; .github/SECURITY.md |
| Real-model demo (inline edit) | [`docs/images/onyx-demo.gif`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/images/onyx-demo.gif) | qwen2.5-coder:7b, packaged build of 12c719ce566 | docs/images/MANIFEST.md |
| Real-model edit accepted, with the task's test passing after it (1 of 3 attempts; Onyx's own check did not run) | [`docs/progress/accept-verify.json`](https://github.com/sheehanlloyd/Onyx/blob/d326b577505/docs/progress/accept-verify.json) and [`docs/images/onyx-accept-verify.gif`](https://github.com/sheehanlloyd/Onyx/blob/d326b577505/docs/images/onyx-accept-verify.gif) (pinned to the commit that added them, not to `11f5765fc2f`) | qwen2.5-coder:7b, packaged build of 96e37c88b26 | docs/VERIFICATION.md |
| Real-model agent attempt that ended with no proposal | [`docs/progress/captures.json`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/progress/captures.json) (the frame, `docs/images/onyx-agent-attempt.png`, does not state the ending in words) | qwen2.5-coder:7b, same build | docs/images/MANIFEST.md |
| Scripted mock picture of Onyx Changes | [`docs/images/onyx-changes.png`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/images/onyx-changes.png) | Mock model, not real | docs/images/MANIFEST.md |
| Per-request edit-first choice | [`src/vs/workbench/contrib/onyx/common/onyxEditFirst.ts`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/src/vs/workbench/contrib/onyx/common/onyxEditFirst.ts) | Source; ledger C-89 | docs/SUPPORT.md |
| Upstream files Onyx edits | [`REBASE.md`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/REBASE.md) | The list of upstream touchpoints | docs/FORK.md |
| Each strong public sentence and its support | [`docs/CLAIMS.md`](./CLAIMS.md) (current file, not a pin: the ledger changes with the sentences it quotes, and the pinned copy holds an older sentence for the accepted-edit claim) | Checked by claims-ledger.test.mts | node --test test/onyx/checks/claims-ledger.test.mts |
| Known failures with real local models | [`docs/KNOWN-FAILURES.md`](https://github.com/sheehanlloyd/Onyx/blob/11f5765fc2f/docs/KNOWN-FAILURES.md) | From the repository's own testing | docs/SUPPORT.md |

## Rules this index follows

- A figure that is in a generated block of the report is checked by `node test/onyx/lab/make-report.mts --check`. Figures quoted elsewhere come from the files named here.
- 50,000 simulated episodes are not coding tasks, and 0 of 3,739 is a tally of exact reproduction on real commits, not a rate of failed tasks.
- Nothing here says who on the project did what: the records show that work exists and where, not who decided or reviewed it.
