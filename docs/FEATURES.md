# Features

What Onyx does today, grouped by what it is for. Every statement describes the build in this repository; [SUPPORT.md](./SUPPORT.md) says which parts are supported and which are experimental.

### Local inference, by design

<img src="./images/onyx-model-library.png" alt="The Onyx model library, sized against this Mac's unified memory" width="900" />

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
  ([L11](./progress/L11.md)).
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
  power measurement ([L18](./progress/L18.md)).
- **Speculative decoding, measured.** `Onyx: Measure Speculative Decoding`
  measures your target as it stands, gives the command for your runtime, waits,
  asks the runtime whether the draft is attached (LM Studio reports it; a
  runtime that does not say is reported as unknown), then runs the same code and
  prose prompts again and reports each. On this Mac, with LM Studio and a 0.5B
  draft, the draft [sped up code and did not speed up prose](./BENCHMARK-RESULTS.md#speculative-decoding).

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

<img src="./images/onyx-changes.png" alt="Onyx Changes: three hunks of one file under one note that says what was checked for them; one just accepted and drawn solid, two still proposals with dashed rules and accept and reject" width="900" />

<img src="./images/onyx-terminal-approval.png" alt="The approval for one command: Run this command?, the exact command, its folder and time limit, and Run Once or Deny" width="900" />

<sub>The packaged build, driven by the end-to-end suite: the model in both pictures is its scripted mock, not a real one. Onyx Changes is the build of `9f8856cd480` on 2026-12-04, the approval card the build of `12c719ce566` on 2026-12-18 (`docs/images/MANIFEST.md`).</sub>

- **Agent edits stage before they land.** The agent's `editFile` tool stages its
  edits in Onyx Changes: a diff per file, per-hunk accept and reject,
  accept-all and reject-all, and a risk badge. Core's own `editFile` and
  `rename` write without staging and are excluded from the agent; the terminal
  tool can change files once you approve a command ([SUPPORT.md](./SUPPORT.md#tool-capability-contract-b3-dec-03)).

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

<img src="./images/onyx-architecture.png" alt="The Onyx architecture map: a module with its files, lines, fan-in, commits and a model summary" width="900" />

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
  [scores](./BENCHMARK-RESULTS.md#scores-on-this-repositorys-own-commits)). They can feed the router.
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

<img src="./images/onyx-inline-edit.png" alt="Inline edit on the packaged build: qwen2.5-coder:7b's proposal shown as a dashed hunk under the lines it would replace, the file unchanged" width="900" />

<sub>The packaged build of `12c719ce566` with qwen2.5-coder:7b, 2026-12-18. The proposal is shown, not applied; whether it is right is yours to judge. This capture was the third try: the first two got no usable proposal in 120 s (`docs/images/MANIFEST.md`).</sub>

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

  <img src="./images/onyx-commit-message.png" alt="A commit message written by qwen2.5-coder:7b from one staged change, in the SCM input" width="900" />

<sub>The packaged build of `12c719ce566` with qwen2.5-coder:7b, 2026-12-18. The message is shown as the model wrote it, scrolled to its bullets, which describe the new `discount` function. Whether it matches the diff is yours to judge (`docs/images/MANIFEST.md`).</sub>
- **The debugger, in the conversation.** While a session is paused, **Onyx:
  Explain This Failure** sends the stack, frames and variable values through
  normal chat as part of the request.

<img src="./images/onyx-debug.png" alt="Onyx: Explain This Failure paused on a debugger statement, with the stack, the variables and qwen2.5-coder:7b's reply" width="900" />

<sub>The packaged build of `12c719ce566` with qwen2.5-coder:7b, 2026-12-18. The stack and the variable values go into the request; this reply names the null in the array, then proposes a check on non-positive quantities, which this code does not use. Whether a fix is right is yours to judge (`docs/images/MANIFEST.md`).</sub>

- **Tournament mode.** `Onyx: Run in Parallel` races one instruction across
  several local models, each in its own `git worktree`. You compare the diffs
  side by side and pick a winner, which is applied to your tree; the pick is
  recorded as a routing signal. The committed reference run has 0 of 0
  tournaments ([L11](./progress/L11.md)), so no real-model result for this
  feature is recorded.

### Everything is observable

<img src="./images/onyx-control-plane.png" alt="The Onyx control plane: a run's route and turns, what the model was sent by category, and the runs to inspect" width="900" />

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

<img src="./images/onyx-compute.png" alt="The Onyx compute view: the model in use, throughput, first token, prompt-cache reuse and compute spent" width="900" />

<sub>The packaged build, 2026-12-04, driven by the end-to-end suite: the model in this picture is its scripted mock, not a real one (`docs/images/MANIFEST.md`).</sub>

<details>
<summary><b>The rest of the workbench</b> — first run, themes, and what a fresh install does <i>not</i> ask you</summary>

<br/>

<img src="./images/onyx-onboarding.png" alt="Onyx first run: Onyx Runs on This Mac, with the private runtime found on its own port" width="720" />

*First run on the packaged build: Onyx Runs on This Mac, with the runtime found
on its own port. This screen has no account step.*

<img src="./images/onyx-workbench.png" alt="The packaged build in Onyx Dark after the first run: the editor and the empty chat" width="900" />

<img src="./images/onyx-light.png" alt="The same window in Onyx Light" width="900" />

<sub>The packaged build of `12c719ce566`, 2026-12-18 (`docs/images/MANIFEST.md`).</sub>

*Onyx Dark is a near-black and Onyx Light a warm stone, and both use one gold accent that marks what waits for your decision
([docs/brand/IDENTITY.md](./brand/IDENTITY.md)). Both themes ship with high-contrast variants, pinned as the product defaults.*

</details>
