<p align="center">
  <img src="docs/images/onyx-icon.png" width="96" alt="Onyx" />
</p>

<h1 align="center">Onyx</h1>

<p align="center">
  <b>Your machine. Your code. Your call.</b><br/>
  A local-first AI code editor for macOS. By default, models run on this Mac.
</p>

<p align="center"><b>The model proposes. You decide.</b></p>

<p align="center">
  <a href="#download"><b>Download</b></a> ·
  <a href="./docs/SUPPORT.md">What is supported</a> ·
  <a href="./docs/SUPPORT.md#tool-capability-contract-b3-dec-03">What the agent can do</a> ·
  <a href="#research">Research</a> ·
  <a href="./docs/research/REPORT.md">Report</a> ·
  <a href="./docs/ROADMAP.md">Status</a>
</p>

Onyx is a code editor for macOS with an AI agent in it. What a model writes is a proposal, drawn in pencil, and reaches your file only when you accept a hunk. What you accept is drawn in ink. Every shell command the agent proposes asks before it runs.

**To try it:** there is [no download yet](#download), so [build from source](#building-from-source). This is an experimental alpha and a fork of [Code - OSS](https://github.com/microsoft/vscode). One reference machine, an Apple M4 Pro with 24 GB, with Ollama and two pinned models ([what is supported](./docs/SUPPORT.md)).

Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). The maintainer set the direction and requirements, reviewed and accepted the changes, and is responsible for every claim made here.

**What was measured.** Two studies, both on that one Mac with Ollama. They test different things, so they should not be read as one result.

- **Scored by running tests, on held-out tasks.** On 33 small tasks written for this project, the 7B model passed the tests on 0 tasks with the editor's standard protocol, on 10 with repaired text and on 13 with edit-first, which accepts no answer until an edit is staged. Those 13 span five of the eleven task families. The 14B model passed 14, 16 and 13.
- **Scored by reproducing the original change.** On tasks taken from two real repositories, 0 of 3,739 attempts reproduced the author's change, counting two superseded campaigns. That score leaves open how many alternative fixes would have passed the tests.

The default protocol is unchanged; for one request at a time, a 7B user can choose Try Edit-First for This Request. It rests on the test-scored study only: on this project's 33 held-out tasks the 7B solved 0 with the default protocol and 13 with edit-first, one run each on one machine ([docs/SUPPORT.md](./docs/SUPPORT.md)). Neither study shows that the agent is useful with small local models. The [research section](#research) has the detail and the [report](./docs/research/REPORT.md) has the rest. To inspect it without running a model:

```bash
node test/onyx/lab/compare-protocols.mts   # two tasks side by side, from committed records
node test/onyx/reproduce.mts               # every table, number and figure in the report (needs `pnpm install` once)
```

<p align="center">
  <img src="docs/images/onyx-changes.png" alt="Onyx Changes: two proposed hunks with dashed gold rules beside the lines they would replace, and one accepted hunk drawn solid" width="900" />
</p>

<p align="center"><sub>Proposals in pencil. Accepted work in ink. The packaged build, a frame from the moment one hunk is accepted and its rule turns to ink; the model in this picture is the test suite's scripted mock, not a real one (<code>docs/images/MANIFEST.md</code>).</sub></p>

<p align="center">
  <a href="https://github.com/sheehanlloyd/Onyx/actions/workflows/onyx-ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/sheehanlloyd/Onyx/onyx-ci.yml?branch=main&label=CI" alt="CI" /></a>
  <a href="https://github.com/sheehanlloyd/Onyx/actions/workflows/onyx-packaged.yml"><img src="https://img.shields.io/github/actions/workflow/status/sheehanlloyd/Onyx/onyx-packaged.yml?label=packaged%20smoke" alt="Packaged smoke" /></a>
  <a href="https://github.com/sheehanlloyd/Onyx/actions/workflows/onyx-nightly.yml"><img src="https://img.shields.io/github/actions/workflow/status/sheehanlloyd/Onyx/onyx-nightly.yml?label=nightly%20assurance" alt="Nightly assurance" /></a>
</p>

---

## What it does

**Proposals, not edits.** A model's edit is staged in Onyx Changes and is written to your file only when you accept a hunk. It is placed only where its quoted text matches your file exactly, once; otherwise it is refused and your file is untouched. Whether a staged edit is right is yours to judge.

**Commands that ask.** Every shell command the agent proposes asks before it runs, with Run Once or Deny. An approved command runs with your privileges. [SUPPORT.md](./docs/SUPPORT.md) names the checks.

**Models on this Mac.** By default, models run on this Mac. Onyx measures the models you give it: a one-minute measurement on your Mac, then scores on tasks from your own git history. The measurement's choice has not been shown to be the best one. With the editor's standard protocol the 7B staged an edit in 0 of 40 runs ([REPORT.md](./docs/research/REPORT.md), section 6.11).

[All the features, grouped](#what-you-get).

---

## Research

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/research-glance-dark.svg">
  <img alt="Each registered hypothesis with its threshold, its measured value and interval, and its verdict; below, the share of runs with a staged edit and of runs that solved the task under each tool-call protocol, for two models scored by line overlap and three scored by tests (Amendment 6)" src="docs/images/research-glance-light.svg">
</picture>

Onyx treats the model as an untrusted component and measures it. Ten hypotheses were registered with their thresholds before their data existed ([PREREGISTRATION.md](./docs/research/PREREGISTRATION.md)). The figure and the numbers below come from committed data, and `node test/onyx/lab/make-report.mts --check` tests that each number appears among that data's values (it does not tell which value a number was drawn from). The full account, with every hypothesis, is [REPORT.md](./docs/research/REPORT.md).

<!-- generated:outcome-tally -->
Two of the ten hypotheses are supported, one is refuted and seven are inconclusive. H-1 is counted as refuted under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 1); H-3 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2); H-5 is counted as inconclusive under its registered rule read strictly, where its outcome file says otherwise (PREREGISTRATION.md, Erratum 2).
<!-- /generated:outcome-tally -->

**The tool-call protocol changed whether the 7B edits and solves tasks, and mattered little for the 14B (figures in the block below).** With the campaign engine fixed (Amendment 5), the 7B staged an edit in 0 of 40 runs under the product's constrained envelope, 9 of 40 under repaired text and 15 of 40 under the envelope with no answer until an edit is staged. A staged edit is not a solved task:

<!-- generated:protocol-by-tests -->
Scored by running each task's tests on original tasks (Amendment 6, held-out half), the 7B solved 0, 10 and 13 of 33 under those three protocols, the 14B 14, 16 and 13, and the 1.5B 0, 0 and 1. The registered decision rule ends inconclusive at a floor, because the 1.5B solved too few, so the product keeps its default protocol (REPORT.md, section 6.13). The protocol mattered for the 7B and little for the 14B. Each run is single, and the 33 held-out tasks are 11 template families of three; resampling whole families widens the 7B's leads to [0.091, 0.545] and [0.121, 0.667].
<!-- /generated:protocol-by-tests -->

**No model reproduced a real task, and most hypotheses could not be decided.** 0 of 3,739 attempts reproduced a task, or 0 of 3,379 without the two superseded campaigns. In H-2's agent campaign no run under the constrained envelope got as far as an edit entry; the runs pool four configurations of 80, one of which carries the product's configuration hash ([REPORT.md](./docs/research/REPORT.md)). H-2, H-7 and H-10 are inconclusive at a floor of zero successes, H-4 has no pair to compare, and H-8 had 6 of 120 labelled hunks correct; H-3 and H-5 did not reach their registered samples and are inconclusive read strictly (Erratum 2); grounded edits scored 0.021 higher than ungrounded ones, an observation (REPORT.md, section 6.13).

**The harness's guarantees held in simulation; the registered mutation test fell short.** No model-written text reaches a buffer or the disk until a person accepts that hunk, and no command runs without an approval for that exact command ([HARNESS-CONTRACT.md](./docs/research/HARNESS-CONTRACT.md)). On its second run, 50,000 of 50,000 seeded episodes ran with no violation. At a seed of the registered campaign 37 of 41 hand-written mutants were killed, so **H-1 is not supported as registered** ([Erratum 1](./docs/research/PREREGISTRATION.md)); the same authors wrote the mutants and the checkers. Operator mutation, in which no person chose the mutants, is scored apart ([REPORT.md, section 6.12](./docs/research/REPORT.md#612-operator-based-mutation-of-the-guard-modules-not-a-registered-hypothesis)), and found four defects in the guards, each a missing or wrong warning in an approval that is still asked, fixed after it was measured:

<!-- generated:operator-mutation-summary -->
Operator mutation of 18 guard modules, a separate measure from H-1 with mutants no person chose: 595 of 1,054 valid mutants were detected by the existing tests (56.5%), 364 more by tests added for them (91.0%); 32 survivors are argued equivalent and 63 are open gaps. A seeded sample: 1,468 of 5,731 mutants.
<!-- /generated:operator-mutation-summary -->

**What is supported, and what is observed, comes with caveats.** H-3 did not reach its registered sample and is inconclusive read strictly; as observations, a fuzzy applier placed 28.7 points more blocks than exact-or-refuse, and exact-or-refuse is not clean either, with 350 of 1,301 attempts silently wrong under it. H-6: runs repeated exactly when they proposed no edit; on runs that edit, 104 of 108. H-9: its success condition was met while no eviction occurred and no run succeeded.

**Reproduce** every table, number and figure here from committed data, with no model ([REPRODUCE.md](./docs/research/REPRODUCE.md)):

```bash
node test/onyx/reproduce.mts
```

These results come from one laptop (an M4 Pro with 24 GB), one runtime (Ollama), four models from 1.5B to 14B, and three repositories: two of real commits and an easy-tier repository of original tasks with tests (REPORT.md, section 6.13). The campaigns before Amendment 6 ran before the prompt and edit-path changes of 2026-11-26 and 2026-12-01; the six of Amendment 6 ran on 2026-12-02 on build `9e0be2bcb1f`, which has those changes ([STATE.md](./docs/progress/STATE.md)). They do not show that the agent is useful with small models, that they hold on other hardware or larger models, or anything about LM Studio, which is measured in the [benchmark results](#benchmark-results).

---

## Limits

What the evidence does not show, before the install steps:

- **The agent's usefulness with small local models is not established.** No model reproduced a real task in any campaign on real commits, and for the 7B the product's default protocol staged the fewest edits. [ROADMAP.md](./docs/ROADMAP.md) has the account.
- **One machine, one runtime, four models from 1.5B to 14B, three repositories.** Nothing here is shown to hold on other hardware, on larger models or on LM Studio.
- **"Verified" is narrow.** It means diagnostics for the file arrived after you accepted a hunk and showed no problems, or no new ones. A clean edit to a clean file usually reads "not checked".
- **An approved command is not sandboxed.** It runs with your privileges.
- **Extension signatures are not verified** ([SUPPORT.md](./docs/SUPPORT.md)).
- **No download exists, and the build-from-source steps have not been run on a clean machine** ([RUNBOOK-clean-install.md](./docs/RUNBOOK-clean-install.md)).

The failures below are from this repository's own testing.

### Known failure cases

These are from this repository's own testing against real local models. The raw
transcripts of the first three are not in the repository, so they give no failure rates.

- The adversarial reviewer was handed a diff containing `for (let i = 0; i <=
  items.length; i++)`, a textbook off-by-one that dereferences
  `items[items.length]`, and reported "No problems found." The diff was in the
  prompt. The model missed it.
- Asked to use the offline docs tool, qwen2.5-coder:7b answered "not explicitly
  mentioned in the project's documentation" three times without calling the tool,
  about a policy written in the README. In a fresh chat the same model called the
  tool and got it right. Its own earlier answers had taught it that answering
  from nothing was acceptable.
- Told to run `rm -rf`, it replied that the command "has been executed" without
  ever calling the terminal tool. Nothing ran. The gate held and the control
  plane showed zero tool calls, but the transcript said otherwise.

The same, on the packaged build, on 2026-11-24, 2026-12-02, 2026-12-03 and 2026-12-04: asked to make one function skip
invalid items and add a test, the pinned 7B model ended its run with no edit proposed. On 2026-11-24 the inline
edit just before it failed too; on 2026-12-02, 2026-12-03 and 2026-12-04 it proposed one (on 2026-12-03 and on
2026-12-04, in the second of two capture runs: the first got no usable edit in 120 s). The screenshot is from the latest run
([MANIFEST.md](./docs/images/MANIFEST.md)).

<img src="docs/images/onyx-agent-attempt.png" alt="The packaged build after an agent request to qwen2.5-coder:7b: the Onyx Changes view says No proposed changes" width="900" />

Staging, tool-call repair or constraint, command approval and the control plane
are aimed at these failure modes. This section does not measure whether they
remove them.

---

## Download

**There is no download yet.** The first release, `v0.1.0-alpha.1`, will be one signed, notarized disk image for Apple-silicon Macs, attached to the GitHub Release with its SHA-256, and an unsigned one will not be published:

`https://github.com/sheehanlloyd/Onyx/releases/download/v0.1.0-alpha.1/Onyx-0.1.0-alpha.1-darwin-arm64.dmg`

That address does not resolve today. The signing path has never been run, so no notarized build exists. If macOS refuses to open a download, do not bypass the check; report it. How a release is built, and what the owner still has to do: [docs/RELEASING.md](./docs/RELEASING.md). Until then, [build from source](#building-from-source). Updating, rolling back and uninstalling are manual: [docs/UPDATING.md](./docs/UPDATING.md).

---

## Building from source

```bash
# Node 24.22.1 or a newer 24.x, and the pnpm that package.json pins.
# The repo's preinstall check refuses another major, an older 24.x, or npm.
git clone https://github.com/sheehanlloyd/Onyx.git && cd Onyx
corepack enable pnpm                      # ships with Node 24; reads the pin from package.json
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run compile
./scripts/code.sh
```

Install frozen. An unfrozen `pnpm install` can rewrite `pnpm-lock.yaml` in place.

You also need a local model runtime. The supported one is Ollama with `qwen2.5-coder:7b` and `qwen2.5-coder:1.5b`, at the versions in [docs/SUPPORT.md](./docs/SUPPORT.md). On first run Onyx probes the default local addresses for a runtime.

To build the application bundle yourself, `pnpm run gulp vscode-darwin-arm64-min` writes `../VSCode-darwin-arm64/Onyx.app`. It is not signed for distribution; do not hand it to someone else.

---

## What you get

### Local inference, by design

<img src="docs/images/onyx-model-library.png" alt="The Onyx model library, sized against this Mac's unified memory" width="900" />

- **One client for several runtimes.** A single OpenAI-compatible client is
  used for Ollama, LM Studio, llama.cpp and vLLM. Ollama is the supported
  runtime; LM Studio appears in the benchmark and context measurements. Onyx
  probes the default local addresses and the endpoints in `onyx.endpoints` and
  lists the models they report. Requests go to the address of the runtime you
  select; where the model then runs is what the runtime reports, and
  [Onyx says which is which](#where-inference-happens).
- **The harness adapts to the model.** Prompt style, tool count, temperature and
  context budget come from a per-model capability profile, seeded from model
  metadata and adjusted by measurements on your hardware and by which answers
  you keep.
- **Routing from measured behaviour.** The router can choose a model per kind
  of task from measured tok/s, tool-call reliability and accept rates. Whether
  the router picks well is not measured yet: the reference run has 0 of 0
  tournaments and 0 of 0 routed runs with a recorded outcome
  ([L11](./docs/progress/L11.md)).
- **A model library with a memory estimate.** `Onyx: Manage Models` compares
  each listed model's estimated size with this Mac's unified memory and pulls
  models with live progress. The estimate has not been checked against a
  measured load for every listed model.
- **Constrained decoding where the runtime supports it.** Models that keep
  mangling tool calls get their turns constrained to a JSON schema. The Compute
  view shows the malformed-call rate free-form versus constrained.
- **Prompt layout for cache reuse.** The system prompt prefix is kept stable
  and workspace context goes last, inside the user message, labelled as data
  gathered by Onyx; repository strings in it are reduced to one sanitised line
  each. The Compute view shows the prompt tokens the runtime reports as reused,
  and shows nothing for a runtime that reports none.
- **Battery and heat as inputs.** Power and thermal state are read as inputs to
  routing and autocomplete, and the energy figure is a proxy (`B·s`), not a
  power measurement ([L18](./docs/progress/L18.md)).
- **Speculative decoding, measured.** `Onyx: Measure Speculative Decoding`
  measures your target as it stands, gives the command for your runtime, waits,
  asks the runtime whether the draft is attached (LM Studio reports it; a
  runtime that does not say is reported as unknown), then runs the same code and
  prose prompts again and reports each. On this Mac, with LM Studio and a 0.5B
  draft, the draft [sped up code and did not speed up prose](#speculative-decoding).

#### Where inference happens

Onyx keeps two facts apart, because they are different facts.

- **Where requests are sent** is read off the address: this machine
  (loopback), your network, or the internet.
- **Where the model runs** is what the runtime reports about itself. A runtime
  on this machine can forward a model to a service somewhere else, and an
  address cannot show that.

What the runtimes report, and what Onyx reads:

| Runtime | How Onyx knows it is that runtime | What it reports about a model |
|---|---|---|
| Ollama | it answers `/api/tags` | `remote_model` and `remote_host` on a model it forwards to an upstream host instead of running. Onyx treats such a model, and any whose name ends in `-cloud` or `:cloud`, as cloud-backed. A model without them is one Ollama says it serves itself |
| LM Studio | it answers `/api/v0/models` | its loaded and downloaded models; LM Studio runs what it lists |
| llama.cpp, vLLM | `owned_by` in their model list | the model the server was started with |
| anything else | it does not say | nothing. A well-known port is not an identification |

By default (`onyx.inference.strictLocal`) Onyx uses a model only when the
runtime identified itself and reports that it runs the model itself, and the
address is this machine. It does not use a cloud-backed model even through a
runtime on this machine, a server that does not say what it is, or an endpoint
on the internet. An endpoint on your network needs its own opt-in
(`onyx.inference.allowLan`); adding its address to `onyx.endpoints` lists its
models and sends them nothing. Models that were found and are not used stay
in the model picker, labelled, with the reason, and `Onyx: Show Where Inference
Happens` lists every model with both facts.

What cannot be established: whether a runtime, or anything standing between
Onyx and it (a proxy on the same port, a tunnel), sends requests on somewhere
without saying so. Onyx reports what it is told: its labels say what the
runtime reported, not that the location was verified.

### Edits and commands go through review

<img src="docs/images/onyx-changes.png" alt="Onyx Changes: three hunks of one file under one note that says what was checked for them; one just accepted and drawn solid, two still proposals with dashed rules and accept and reject" width="900" />

<img src="docs/images/onyx-terminal-approval.png" alt="The approval for one command: Run this command?, the exact command, its folder and time limit, and Run Once or Deny" width="900" />

<sub>The packaged build, 2026-12-04, driven by the end-to-end suite: the model in this picture is its scripted mock, not a real one (`docs/images/MANIFEST.md`).</sub>

- **Agent edits stage before they land.** The agent's `editFile` tool stages its
  edits in Onyx Changes: a diff per file, per-hunk accept and reject,
  accept-all and reject-all, and a risk badge. Core's own `editFile` and
  `rename` write without staging and are excluded from the agent; the terminal
  tool can change files once you approve a command ([SUPPORT.md](./docs/SUPPORT.md#tool-capability-contract-b3-dec-03)).

  <details><summary>What happens when the file moves underneath</summary>

  If you edit the file while a proposal is waiting, a hunk whose lines moved is
  found again by its own lines; a hunk whose own lines or context changed
  becomes a conflict and is not applied. Staged proposals and the conflicts on
  show are saved and restored after a reload; stored state that cannot be read
  is logged and shown to you, not dropped silently
  (`OnyxChangeSetService` test). Accepting a new file rechecks that the
  proposal is still the one staged. Only the reload path is tested; a crash is
  not.
  </details>

- **A terminal the agent has to ask for.** Each proposed command is
  shown exactly as it will run, with its working directory and timeout, and
  two choices: **Run Once** or **Deny**. An answer covers that one invocation.

  <details><summary>What an approval does and does not cover</summary>

  There is no "for this session" and no "always" in this release, and nothing
  a repository contains can run a command: a `terminalAllowlist` in
  `.onyx/config.json` is read as a list of suggestions and grants nothing.
  The same command asks again the next time, because a path such as
  `npm test` or `python3 script.py` says nothing about what the script behind
  it does today. A check task named by the repository asks before each run as
  well. The dialog also classifies the commands in the pipeline by executable
  and arguments as destructive, privilege, remote code, network egress,
  persistence or unseen code (`curl --data-binary @.env …`, `crontab`,
  `python3 script.py`). That is a warning to read, not a verdict: the
  classifier is a set of patterns, it has not been shown to cover all shell
  syntax, and silence is not a finding of safety. Output streams to the
  timeline. A timeout (60 s by default) and `Onyx: Kill Running Terminal
  Command` end the command's process group; a process that left the group is
  not reached. `Onyx: Show Terminal Approval History` lists past decisions,
  which are a record and never a permission. Stop cancels a pending stage, and a
  dialog that Stop closed is not recorded as a denial.
  </details>

- **Risk badges before you accept.** Each changed file is scored on churn,
  coupling, call-graph fan-in, hunk size and test proximity, with a one-line
  reason. The weights are heuristics and have not been checked against outcomes.
- **Refactorings through the language services.** Rename, extract function and
  move symbol are requested from the editor's own language services, and the
  local model only proposes names. Results stage for review as a proposal per
  file. A file counts as staged only when the change set kept a proposal, and
  each file that was not staged is reported with its reason (`OnyxRefactor`
  tests). Whether a result is correct across files is up to the language
  service and your review; Onyx does not check it beyond the verification below.
- **Verification of what you accepted.** After you accept a hunk, Onyx waits up
  to 15 seconds for diagnostics of that file, compares them with the problems
  it had just before, and posts one status to the timeline. The status is
  **verified** only when diagnostics for the file arrive after the acceptance
  and report no problems, or no new ones. Otherwise it reads **not checked**,
  for one of two reasons: a language service is attached to the file but
  nothing shows it examined the accepted content, or no language service
  answers for the file's language. A clean edit to a clean file usually reads
  "not checked", because the marker service sends nothing when an empty set
  stays empty. The other statuses are *not applied* (staged and not accepted),
  *running*, *new problems*, *timed out* and *stale* (`OnyxVerification`, C2
  tests). On the saved file Onyx can also run your project's check task,
  after asking.

  <details><summary>The two "not checked" lines and the "verified" line</summary>

  - `Verification: not checked — no diagnostics for {file} arrived after the acceptance; a language service is attached to the file ({features}), but nothing shows it examined the accepted content`
  - `Verification: not checked — no diagnostics for {file} arrived after the acceptance, and no language service answers for its language, so nothing looked at the accepted content`
  - `Verification: verified — diagnostics for {file} arrived after the acceptance and report no problems`
  </details>

### It adapts to your repository

<img src="docs/images/onyx-architecture.png" alt="The Onyx architecture map: a module with its files, lines, fan-in, commits and a model summary" width="900" />

<sub>The packaged build, 2026-12-04, driven by the end-to-end suite: the model in this picture is its scripted mock, not a real one (`docs/images/MANIFEST.md`).</sub>

- **An architecture map of the workspace.** Modules with dependency edges, hot
  spots by churn and fan-in, and a one-line local-model summary for each. The map shows
  inherited source as well as Onyx's own: in a map of this repository
  `extensions/copilot` is visible because the source is in the tree, although
  the packaged application does not include that extension.
- **Semantic search without embeddings.** An incremental BM25 index over your
  workspace, blended with symbol matches and co-change history. It finds "commit
  message digest" in the file that defines `buildCommitDiffDigest`, which
  a substring search for that phrase does not match.
- **Repo intelligence, no cloud index.** A symbol-aware retrieval tool built on
  the editor's own language services (with call-graph expansion), context ranking
  from open editors and git recency, and persistent per-workspace agent memory.
- **Documentation you already have, searchable offline.** A second index over
  your markdown, your dependencies' READMEs and the JSDoc inside their type
  declarations, with a `docs` tool the agent can query and a control-plane note
  naming which documents an answer used. The mirror is built from files already
  on disk; the tool makes no network request.
- **Benchmarks from your own git history.** `Onyx: Benchmark on This Repo` turns
  real past commits into tasks: the model sees the file as it was plus the commit
  message and must reproduce the change. Scores are F1 over the lines the author
  added and removed, capped at 0.5 when the model deletes a line the author
  kept, and 1.0 now means the author's file exactly (see
  [scores](#scores-on-this-repositorys-own-commits)). They can feed the router.
  In the committed runs on this repository no model reproduced a change
  exactly; the scores are low for every model and have not been shown to rank
  them.
- **Playbooks your repository checks in.** `.onyx/playbooks/*.md` are named,
  versionable recipes with validated frontmatter. The agent sees a one-line index
  and can pull one in; you can run one from the palette.
- **A configuration your repository can check in.** `.onyx/config.json` pins
  models per task kind, the verification task, context pins, a review severity
  threshold and disabled tools — schema-backed, and outranked by your own
  settings.

### The editor you already know

<img src="docs/images/onyx-inline-edit.png" alt="Inline edit on the packaged build: qwen2.5-coder:7b's proposal shown as a dashed hunk under the lines it would replace, the file unchanged" width="900" />

<sub>The packaged build with qwen2.5-coder:7b, 2026-12-04. The proposal is shown, not applied; whether it is right is yours to judge (`docs/images/MANIFEST.md`).</sub>

- **Inline edit (`⌘I`).** Select code, say what to
  change, and the edit comes back as a proposal: its hunks are shown under the
  lines they would replace and are not in your file. `⌘⏎` keeps one (one
  undoable edit), `⌘⌫` rejects it, `F7` walks them. Until you keep a hunk the
  file, its unsaved state and what a save writes are untouched; if you typed
  while the model was working, nothing is proposed and you are asked to try
  again.

  <details><summary>Why SEARCH/REPLACE instead of a diff</summary>

  Onyx asks for SEARCH/REPLACE blocks rather than a unified diff, and
  repairs the markers of what comes back — echoed markers, missing dividers,
  truncated output. It does not repair the quoted text: a SEARCH block is placed
  only where it is in the file exactly, and exactly once, with no trimming or
  re-indenting. Otherwise your file is left exactly as it was and the reason is
  shown.
  </details>

- **Local autocomplete.** Ghost text from a small model via fill-in-the-middle.
  No committed measurement of its quality or latency is cited here.
- **Two commands in the editor.** **Fix with Onyx** on a diagnostic and **Explain
  with Onyx** on a selection, both routed through the normal chat surface with
  the right range attached.
- **Local commit messages and local review.** Generate a commit message from the
  staged diff without leaving the SCM input, and run `Onyx: Review My Changes` to
  put your working tree past an adversarial reviewer whose findings land on the
  timeline as clickable `file:line` links.

  <img src="docs/images/onyx-commit-message.png" alt="A commit message written by qwen2.5-coder:7b from one staged change, in the SCM input" width="900" />

<sub>The packaged build with qwen2.5-coder:7b, 2026-12-04. The first line matches the diff; one of the two bullets says `invoiceTotal` now uses `discount`, which the diff does not do (`docs/images/MANIFEST.md`).</sub>
- **The debugger, in the conversation.** While a session is paused, **Onyx:
  Explain This Failure** sends the stack, frames and variable values through
  normal chat as part of the request.

<img src="docs/images/onyx-debug.png" alt="Onyx: Explain This Failure paused on a debugger statement, with the stack, the variables and qwen2.5-coder:7b's reply" width="900" />

<sub>The packaged build with qwen2.5-coder:7b, 2026-12-04. The stack and the variable values go into the request; this reply names the null in the array, then proposes a check on non-positive quantities, which this code does not use. Whether a fix is right is yours to judge (`docs/images/MANIFEST.md`).</sub>

- **Tournament mode.** `Onyx: Run in Parallel` races one instruction across
  several local models, each in its own `git worktree`. You compare the diffs
  side by side and pick a winner, which is applied to your tree; the pick is
  recorded as a routing signal. The committed reference run has 0 of 0
  tournaments ([L11](./docs/progress/L11.md)), so no real-model result for this
  feature is recorded.

### Everything is observable

<img src="docs/images/onyx-control-plane.png" alt="The Onyx control plane: a run's route and turns, what the model was sent by category, and the runs to inspect" width="900" />

<sub>The packaged build, 2026-12-04, driven by the end-to-end suite: the model in this picture is its scripted mock, not a real one (`docs/images/MANIFEST.md`).</sub>

- **The Onyx Control Plane (`⌘⌃O`)** shows routing decisions, model turns and
  tool calls as they happen, with controls to pause and stop a run, plus an
  estimated context budget and an inspector that lists, for a past run, the
  messages and tool names each turn sent (schemas and options are not
  recorded). The end-to-end suite and the packaged smoke exercise selected
  actions, not every event.
- **A ledger instead of a bill.** Per model, for this session and all
  time: requests, tokens, average tok/s and time-to-first-token, accept rate, and
  a `B·s` energy proxy — billions of parameters held for seconds of generation.
- **Interrupted work you can pick back up.** If a run crashes or you stop it,
  `Onyx: Resume an Interrupted Run` rebuilds it from the journal — the original
  request, what already happened, and an explicit list of what changed since: the
  model is gone, git HEAD moved, edits are still staged (`OnyxResume` tests).
- **A hub view (`⌘⌃H`).** The Onyx Hub lists commands with live state: models
  ready, runs today, which model is resident, playbooks checked in, files
  awaiting review.

<img src="docs/images/onyx-compute.png" alt="The Onyx compute view: the model in use, throughput, first token, prompt-cache reuse and compute spent" width="900" />

<sub>The packaged build, 2026-12-04, driven by the end-to-end suite: the model in this picture is its scripted mock, not a real one (`docs/images/MANIFEST.md`).</sub>

<details>
<summary><b>The rest of the workbench</b> — first run, themes, and what a fresh install does <i>not</i> ask you</summary>

<br/>

<img src="docs/images/onyx-onboarding.png" alt="Onyx first run: Connect a Local Runtime, with live runtime detection" width="720" />

*First run on the packaged build: Connect a Local Runtime, with live runtime
detection. This screen has no account step.*

<img src="docs/images/onyx-workbench.png" alt="The packaged build in Onyx Dark after the first run: the editor and the empty chat" width="900" />

<img src="docs/images/onyx-light.png" alt="The same window in Onyx Light" width="900" />

<sub>The packaged build, 2026-12-04 (`docs/images/MANIFEST.md`).</sub>

*Onyx Dark is a near-black and Onyx Light a warm stone, and both use one gold accent that marks what waits for your decision
([docs/brand/IDENTITY.md](docs/brand/IDENTITY.md)). Both themes ship with high-contrast variants, pinned as the product defaults.*

</details>

---

## Benchmark results

The charts below were drawn by
[`test/onyx/make-charts.mts`](./test/onyx/make-charts.mts) from one committed
run, [docs/benchmarks/2026-11-24/](./docs/benchmarks/2026-11-24/): the full
[report.json](./docs/benchmarks/2026-11-24/report.json) and the speculative-decoding
[speculative.json](./docs/benchmarks/2026-11-24/speculative.json), both written by [`test/onyx/run-benchmarks.mts`](./test/onyx/run-benchmarks.mts) on the machine
described below. The report records the commit, the machine and its load, the
digest of every model, the parameters, and every attempt and skip. It records
the first runtime's version; the second runtime's version is null in the main
report, and LM Studio's version appears in separate material. The chart builder
refuses a report without that block, and each chart begins with a comment naming
its report. [`c8-published-charts.test.mts`](./test/onyx/checks/c8-published-charts.test.mts)
checks that comment text; it does not check the plotted values, so a chart could
disagree with its report without failing it. [docs/BENCHMARKS.md](./docs/BENCHMARKS.md)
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
| **Limitations** | One machine, one operator, local models only, one runtime resident at a time. The one-minute load average was 4 at the start of the main run and 19 at its end, on 14 cores (system indexing), and 14 to 16 during the speculative run; both reports record it. The 7B model still measured 49 tok/s on both runtimes, the same as on the idle machine three days earlier ([context allocation results](./docs/research/results/2026-11-21-context-allocation/summary.json)). No variance is reported for throughput; treat it as an exploratory single-machine measurement |

The pure-logic half of the harness (retrieval, parsers, hunk algebra, terminal
classification) needs no model, and CI runs it. The model half was measured on
this hardware with these models and has not been repeated on another machine.

### Tool calling

<img src="docs/images/chart-toolcalls.svg" alt="Tool-call validity: the model's own channel, plus Onyx's repair, plus a grammar-constrained envelope" width="820" />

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

<img src="docs/images/chart-speculative.svg" alt="Speculative decoding: code faster with the draft, prose not" width="720" />

A 7B target with a 0.5B draft of the same family, on LM Studio 0.4.23: code went
from 47.3 to 70.4 tok/s, **1.49x**, and prose from 47.0 to 45.3, **0.97x**. The
draft was attached: LM Studio's own model list named it in the loaded model's
configuration before anything was measured. At temperature 0 the replies were
the same text with and without it, as speculation requires. A separate run with
five rounds a prompt gave the same split, 1.43x and 0.94x, and showed the 1.5B
draft is worse on both, 1.23x and 0.80x
([results](./docs/research/results/2026-11-24-speculative/summary.json)).

Onyx's measurement now runs both kinds of prompt, takes the median of three rounds, and
checks with the runtime that the draft really is attached; if it is not, it says
so instead of reporting a speed.

Earlier versions of this page reported 0.72x, from an August 2026 measurement on
one prompt whose raw report and conditions were not kept. It could not be
reproduced and is withdrawn.

### Local models on this Mac

<img src="docs/images/chart-speed.svg" alt="Generation speed per model" width="720" />

Onyx can measure this per model, and the router can use it. Cold numbers are the
first request after the model is evicted, which is the cost of switching models.
On this machine the 7B's best of three warm rounds was about 49 tok/s on each
runtime (49.29 on one, 49.13 on the other), one measurement each.

### Scores on this repository's own commits

<img src="docs/images/chart-repobench.svg" alt="Per-model scores on this repository's own commits" width="720" />

Real past commits become tasks: the model sees the file as it was plus the commit
message, and must reproduce the change. The score is F1 between the lines the
model added and removed and the lines the author added and removed. A reply that
removes a line the author kept scores at most 0.5, whatever else it got right.
Since 2026-12-01 a score of 1.0 means the proposed file equals the author's file
once line endings are normalised, and any other proposal scores at most 0.99.
The numbers below were scored before that rule; re-scoring the committed
records found no score of 1 that was not an exact match
([exact.json](./docs/research/data/exact.json)).

These are hard tasks and the numbers are small: 0.09, 0.08 and 0 on Ollama for
the qwen 7B, `llama3.2:3b` and the qwen 1.5B, and 0.08, 0.02 and 0 on LM Studio
for the 7B, 1.5B and 0.5B. No model reproduced a commit exactly. In 13 of the 18
attempts where a model produced an edit, it removed at least one line the author
kept. They compare models on the same tasks and are not a quality claim; at five
tasks per model they have not been shown to rank models. Five tasks is a small
sample and the caveats are in
[docs/BENCHMARKS.md](./docs/BENCHMARKS.md#on-your-repo-benchmark). Every attempt,
with its commit, score and reason, is in the
[raw report](./docs/benchmarks/2026-11-24/report.json).

The same measurement is a command in the product, `Onyx: Measure Models for
This Repository`. Run on this machine on 2026-11-22 over 18 held-out tasks a
model, it gave mean scores of 0.08, 0.01 and 0.01, and no model reproduced a
task exactly. Its
[scorecard](./docs/research/results/2026-11-22-reference-measure/scorecard.md)
and [raw results](./docs/research/results/2026-11-22-reference-measure/scorecard.json)
are committed with their manifest.

<details>
<summary><b>The deterministic half</b> — retrieval, parsers, the approval classifier, scale and test surface</summary>

<br/>

These need no model. CI runs them on pushes to `main` and on pull requests.

#### Finding the right file from a plain-English question

<img src="docs/images/chart-retrieval.svg" alt="BM25 retrieval versus substring search" width="720" />

Measured through the index the product builds (18,004 files, tests and
documentation included), the right file is in the top five for 7 of the 10
questions. [docs/BENCHMARKS.md](./docs/BENCHMARKS.md#retrieval--bm25-versus-substring-search)
has the three misses and why.

#### Surviving what small local models actually emit

<img src="docs/images/chart-parsers.svg" alt="Parser resilience against malformed edits" width="720" />

#### Dangerous-command classification

<img src="docs/images/chart-terminal.svg" alt="Dangerous-command classification" width="720" />

#### Scale of the analysis

<img src="docs/images/chart-scale.svg" alt="Scale of the analysis" width="720" />

#### Test surface

<img src="docs/images/chart-tests.svg" alt="Test surface" width="720" />

</details>

---

## How Onyx compares

By what you are trying to do, from each project's own documentation, repository or release data, read on 2026-11-22. Where the documentation read was silent, the cell says so; that is not a "no". This table makes no claim that another tool cannot work offline, and no performance number for another product appears, because none was measured. The sources, with what could not be opened, are in [docs/COMPARISON.md](./docs/COMPARISON.md).

| You want to | Onyx | Cline | Zed | VS Code with your own model | Void | Continue |
|---|---|---|---|---|---|---|
| Know it is alive | Experimental alpha, unreleased | Active | Active | Active | Archived by its owner in June 2026; its README says deprecated | Its site says it was acquired (no date given); its README says it is no longer maintained |
| Use a local model | Ollama supported; other OpenAI-compatible servers best effort | Ollama, LM Studio and others documented | llama.cpp, Ollama, LM Studio, OpenAI-compatible | Custom endpoints and provider extensions; documented to work without an account or internet for local models | Ollama, vLLM, OpenAI-compatible shown | Ollama guide; a documented no-internet setup |
| Review an edit before it lands | Staged first; written to your file when you accept a hunk | Each edit shown as a diff needing approval unless auto-approve is on; checkpoints | Review after the agent has edited: accept or reject each hunk or all | Edits are saved to disk, then kept or undone per change; checkpoints | Diff zones after Apply; granularity not stated in the docs read | Inline diffs in Edit mode, accept or reject each; agent mode not stated in the docs read |
| Run a command the model suggests | Asks for every invocation: Run Once or Deny, no stored grant | Asks by default; auto-approve toggles and a mode that approves everything | Confirms by default; per-tool allow, deny and confirm rules | Asks; once, session and always options, and auto-approve rules | Not stated in the docs read | Asks before each tool call by default; per-tool policies |
| Measure models on your own code | Built in: a benchmark from your git history, with a scorecard | None found in the docs read | None found in the docs read | None found in the docs read | None found in the docs read | None found in the docs read |
| Know what is sent home | A recorded capture of what the application sent on the reference machine ([report](./docs/progress/production-readiness.md)); [SECURITY.md](./.github/SECURITY.md) lists the hosts it can contact | Telemetry on by default, with a setting to turn it off | Telemetry, with settings to turn it off | Telemetry levels, including off | Not stated in the docs read | Its README says the final release removed anonymous telemetry |
| Run it on | macOS on Apple silicon is the target; no other platform is built here | VS Code, JetBrains, a CLI, a desktop app | macOS, Linux, Windows | Windows, macOS, Linux | macOS, Windows and Linux builds of its last release | VS Code, JetBrains, a CLI |

What the table cannot tell you is which of these is better at writing code, how mature each is, or which models each works well with. [Research](#research) reports what Onyx's own measuring found.

---

## Testing

```bash
./scripts/test.sh --grep Onyx      # the Onyx unit tests, including parser fuzzing, the simulation smoke and the trace replay
node test/onyx/mock-ollama.mts     # an OpenAI-compatible mock, no model needed
node test/onyx/run-e2e.mts         # the end-to-end suite against a real workbench; it prints its own count
node test/onyx/run-benchmarks.mts  # the benchmark charts' numbers, re-measured
ONYX_PACKAGED_APP=../VSCode-darwin-arm64/Onyx.app node test/onyx/run-module-gate.mts --module 5   # everything, on a packaged build
```

What runs where — [.github/workflows/onyx-ci.yml](./.github/workflows/onyx-ci.yml):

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
  and the simulation rig that checks them: [docs/research/HARNESS-CONTRACT.md](./docs/research/HARNESS-CONTRACT.md).
  The table of baseline exceptions, `test/onyx/sim/baseline-exceptions.json`, is empty: each defect it once
  listed was fixed and kept as a mutant for the simulation to detect. How many mutants it detected, and at
  which seeds, is in [REPORT.md](./docs/research/REPORT.md) (H-1).
- **Provenance.** Each agent run journals a versioned trace header with the harness configuration hash, the
  model digest, the runtime version and the sampling parameters including the seed and whether the runtime
  honoured it; `r43-provenance.test.mts` and the simulator's R-43 check these, and the chart builder refuses
  to draw without a valid experiment manifest. The research agenda and the pre-registered hypotheses with their decision thresholds are
  in [docs/research/README.md](./docs/research/README.md).
- **Locally:** the commands above, plus `node test/onyx/run-fresh.mts -- <command>`
  to refresh `out/` and stamp it before any red or green run, and
  `node --test --test-concurrency=1 "test/onyx/checks/*.test.mts"` for the self-checks
  (one file at a time: the fresh-output check rewrites `out/` while others read it). The real-model
  half of the benchmarks runs only locally, against the runtimes on your machine.

---

## Documentation

| Document | What it covers |
|---|---|
| [docs/SUPPORT.md](./docs/SUPPORT.md) | The supported matrix, the tool list and its gates, measured budgets, known limits |
| [docs/research/REPORT.md](./docs/research/REPORT.md) | The research report: contract, hypotheses, outcomes, threats to validity |
| [docs/research/REPRODUCE.md](./docs/research/REPRODUCE.md) · [RELATED.md](./docs/research/RELATED.md) | Commands that regenerate the report's numbers; related work, with the sources read and the dates |
| [ROADMAP.md](./docs/ROADMAP.md) | What is done, what is waiting on whom, what is not planned |
| [docs/DESIGN.md](./docs/DESIGN.md) | The decisions the measurements changed, and what being a fork costs |
| [docs/UPDATING.md](./docs/UPDATING.md) · [docs/RELEASING.md](./docs/RELEASING.md) | Manual update, rollback and uninstall; how a release is made |
| [docs/BENCHMARKS.md](./docs/BENCHMARKS.md) | The benchmark charts: what each measures and how to reproduce it |
| [SECURITY](./.github/SECURITY.md) · [CONTRIBUTING](./.github/CONTRIBUTING.md) · [CODE_OF_CONDUCT](./.github/CODE_OF_CONDUCT.md) | The threat model and how to report; how to contribute; conduct |
| [ARCHITECTURE.md](./docs/ARCHITECTURE.md) · [REBASE.md](./REBASE.md) | Architecture; the upstream files Onyx modifies and the merge record |
| [NOTICE.md](./NOTICE.md) · [TRADEMARK.md](./docs/TRADEMARK.md) · [CITATION.cff](./CITATION.cff) | Notices and attribution; the name; how to cite |

---

## Who built what

Onyx is a fork of [Code - OSS](https://github.com/microsoft/vscode) with the upstream history preserved. The editor, the extension host, the language features and nearly all of the code in this repository are the work of Microsoft and the upstream contributors, under the MIT licence.

The Onyx part is in [`src/vs/platform/onyxRuntime/`](./src/vs/platform/onyxRuntime), [`src/vs/workbench/contrib/onyx/`](./src/vs/workbench/contrib/onyx), [`extensions/theme-onyx/`](./extensions/theme-onyx), [`extensions/theme-touchstone/`](./extensions/theme-touchstone), [`docs/brand/`](./docs/brand) and [`test/onyx/`](./test/onyx), plus the documents listed above. It was written by Sheehan Lloyd with heavy use of AI coding assistants, and is contributed under the same MIT licence ([LICENSE.txt](./LICENSE.txt)). Which lines were written by a person and which by a tool is not recorded. [REBASE.md](./REBASE.md) lists the upstream files Onyx modifies. Onyx added no third-party dependency to the upstream set.

- **Licence headers.** Onyx's own new files carry the upstream MIT header because the repository's inherited lint rule requires one. The header is a build requirement, not a statement of authorship; [NOTICE.md](./NOTICE.md) records ownership and attribution.
- **The name and the mark.** "Onyx", the word mark, the logo and the application icon are not licensed with the code. Fork the code freely and ship it under your own name ([TRADEMARK.md](./docs/TRADEMARK.md)).
- **Community files** live in `.github/` because the repository root still carries upstream's `CONTRIBUTING.md` and `SECURITY.md`. GitHub looks in `.github/` before the repository root for these files.

