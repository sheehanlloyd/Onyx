# Testing

How to run the checks, and what runs in CI.

```bash
./scripts/test.sh --grep Onyx      # the Onyx unit tests, including parser fuzzing, the simulation smoke and the trace replay
node test/onyx/mock-ollama.mts     # an OpenAI-compatible mock, no model needed
pnpm run gulp compile-extensions   # once, before any end-to-end run: without the built-in extensions there is no TypeScript server
node test/onyx/run-e2e.mts         # the end-to-end suite against a real workbench; it prints its own count
node test/onyx/run-benchmarks.mts  # the benchmark charts' numbers, re-measured
ONYX_PACKAGED_APP=../VSCode-darwin-arm64/Onyx.app node test/onyx/run-module-gate.mts --module 5   # everything, on a packaged build
```

What runs where — [.github/workflows/onyx-ci.yml](../.github/workflows/onyx-ci.yml):

- **On every push to `main` and every pull request into it:** a scoped hygiene
  job (NUL bytes, stale identity strings, URL allowlist, image manifest) and the
  main job: typecheck, layer check, oxlint with the project's rules on the Onyx
  paths, stylelint, compile, the Onyx unit tests, the end-to-end suite under
  Xvfb, the deterministic benchmarks (the marker-leak, fuzz-crash, hunk
  round-trip and labelled-command checks in them fail the job:
  `r23-benchmark-asserts.test.mts`), and the harness's own self-checks
  (`test/onyx/checks/`), which include the fresh-output protocol: a probe
  regression is transpiled before it is observed to fail and again before it is
  observed to pass. The simulation smoke
  (2,000 seeded episodes) and the replay of the committed trace corpus
  (`test/onyx/traces/`) are steps of their own in the same job.
- **On manual dispatch:** the same jobs and, when a module is named, the module gate. The packaged-app
  smoke has its own workflow (pull requests that touch the paths it lists, and `release/**`), the full
  simulation campaign runs nightly, and the release workflow runs only by hand.
- **The harness contract.** What the agent must not do, with the observable definition of each guarantee
  and the simulation rig that checks them: [docs/research/HARNESS-CONTRACT.md](./research/HARNESS-CONTRACT.md).
  The table of baseline exceptions, `test/onyx/sim/baseline-exceptions.json`, is empty: each defect it once
  listed was fixed and kept as a mutant for the simulation to detect. How many mutants it detected, and at
  which seeds, is in [REPORT.md](./research/REPORT.md) (H-1).
- **Provenance.** Each agent run journals a versioned trace header with the harness configuration hash, the
  model digest, the runtime version and the sampling parameters including the seed and whether the runtime
  honoured it; `r43-provenance.test.mts` and the simulator's R-43 check these, and the chart builder refuses
  to draw without a valid experiment manifest. The research agenda and the pre-registered hypotheses with their decision thresholds are
  in [docs/research/README.md](./research/README.md).
- **Locally:** the commands above, plus `node test/onyx/run-fresh.mts -- <command>`
  to refresh `out/` and stamp it before any red or green run, and
  `node --test --test-concurrency=1 "test/onyx/checks/*.test.mts"` for the self-checks
  (one file at a time: the fresh-output check rewrites `out/` while others read it). The real-model
  half of the benchmarks runs only locally, against the runtimes on your machine.
