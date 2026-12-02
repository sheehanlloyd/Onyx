# The easy tier (Amendment 6, A6.2)

A task set, not a campaign: 63 original single-file tasks with tests, written for this project and built by

    node test/onyx/lab/make-easy-tier.mts --out <directory> --seed 1

which writes the repository (not committed: its authors and dates are fixed, so the same seed builds the same commits) and the four files here. `node test/onyx/lab/make-easy-tier.mts --check docs/research/results/2026-12-01-easy-tier/tasks.json` rebuilds it in a temporary directory and fails unless every commit hash matches; `test/onyx/checks/easy-tier.test.mts` runs that.

- `tasks.json`: each task's commit, file, family, band, language, half and test commands (`failToPass`, `passToPass`). Campaigns give `--repo` the rebuilt repository.
- `summary.json` and `trace-digests.json`: the counts, and a digest of each task's entry.
- `verification.json`: each planned task's checks before it was committed, with the runner versions (committed from a run under Node 24.22.3; a run under Node 26.13.1, which the sandboxed shell finds first on this machine, gave the same 63 tasks and commits). 63 of 63 passed: the parent passes the kept tests and fails the change's tests, a no-op fails them, and the reference passes both.

21 families (7 a band; 14 TypeScript, 7 Python), three variants each. Bands by changed lines (the larger of lines added and removed): band 1 has 1 to 3, band 2 has 4 to 12, band 3 has 16 to 40. Held out: 11 families, 33 tasks; development: 10 families, 30 tasks. The halves were fixed by the seed's hash of each family's name before any model saw any task.

Not run against any model when committed (2026-12-01).

## This repository's 19 test-paired tasks (A6.3): not provisioned

Each of the 19 tasks of `2026-11-22-task-set` whose commit also changed a test file would need its own provisioned tree to run that test: a checkout at the task's commit with that commit's dependencies installed, a build, and the unit-test runner with its Electron. Checked on 2026-12-01:

- every one of the 19 has a dependency set different from today's (`pnpm-lock.yaml` or `package.json` differ between the task's parent and `main`), and 16 predate the move to pnpm (npm lockfiles);
- one provisioned tree of today's dependencies is about 3.5 GB of `node_modules` and 300 MB of Electron; today's install took 46 seconds only because pnpm's store already held those packages;
- the older trees' packages are not on the machine and would have to be downloaded, which this workstream may not do, and five of the tests are in extensions with dependencies of their own.

So they are not provisioned, they enter no campaign of Amendment 6, and H-7 has the easy tier as its one repository scored by tests.
