# Onyx — a local-first AI IDE

Onyx is a macOS-first AI code editor forked from [Code - OSS](https://github.com/microsoft/vscode).
Requests go to a model runtime on your machine (Ollama is the supported one; LM
Studio, llama.cpp, vLLM and other OpenAI-compatible servers are best effort), and
where a model then runs is what that runtime reports. Onyx has no telemetry of its
own. Its other outbound requests are to Open VSX when you use the Extensions view
and to GitHub when you run the update check ([docs/SUPPORT.md](./SUPPORT.md)).

The positioning is not "open-source Cursor with Ollama support". It is an IDE
whose **entire agent architecture is designed around local inference**: a 7B
model gets a different harness than a 70B model, the router adapts to which of
your models is good at what on your hardware, and a visual control plane shows
exactly what the agent is doing, what it costs in compute, and why.

## Contents

| | |
|---|---|
| [Product principles](#product-principles) | The five rules everything else follows from |
| [Architecture](#architecture-implemented) | Renderer and shared-process layout, as built |
| [Status](#status) | Where the current status is kept |
| [Development](#development) | Build, run, and the gates CI enforces |

## Product principles

1. **Local-first is architectural, not a provider option.** One
   OpenAI-compatible client covers every runtime; no provider-specific code.
2. **Rebaseable forever.** All Onyx code lives in new directories; upstream
   files carry only one-line registration edits. See [REBASE.md](../REBASE.md).
3. **The harness adapts to the model.** Prompt style, tool count, temperature,
   and context budget derive from a per-model capability profile — seeded from
   model metadata, refined by measurements taken on this machine.
4. **Everything the agent does is observable and steerable.** The control
   plane is a first-class UI, not a log.
5. **Compute is the local cost.** Show tok/s, TTFT, and context usage the way
   cloud tools show dollars.

## Architecture (implemented)

```
┌───────────────────────────── renderer (workbench) ─────────────────────────────┐
│ src/vs/workbench/contrib/onyx/                                                 │
│                                                                                │
│  model/onyxLanguageModelProvider  ← ILanguageModelChatProvider (vendor 'onyx') │
│  model/onyxOpenAITranslator       ← messages/tools ⇄ OpenAI wire, JSON repair  │
│  profiles/onyxProfileService      ← seed ⊕ measured stats ⊕ overrides          │
│  routing/onyxRouterService        ← task classifier + learned model picking    │
│  agent/onyxChatAgent + AgentLoop  ← core default agent, multi-turn tool loop   │
│  agent/onyxPromptBuilder          ← profile-adaptive prompts, token accounting │
│  intelligence/onyxRetrievalTool   ← repoSymbols tool + call-graph expansion    │
│  intelligence/onyxContextRanker   ← editors ⊕ history ⊕ git recency ⊕ co-change│
│  intelligence/onyxMemoryService   ← persistent per-workspace agent memory      │
│  autocomplete/onyxInlineCompletions ← FIM ghost text + cross-file context      │
│  verification/onyxTaskVerification← post-run build/test checks → timeline      │
│  models/onyxModelLibrary          ← catalog + RAM-aware advice + one-click pull│
│  scm/onyxCommitMessage            ← staged diff → local model → SCM input      │
│  review/onyxReviewChanges         ← adversarial review → timeline + file:line  │
│  editor/onyxCodeActions           ← "Fix with Onyx" / "Explain with Onyx"      │
│  editor/onyxInlineEditController  ← ⌘I inline edit + per-hunk accept/reject   │
│  tournament/onyxTournament        ← N models, N git worktrees, pick a winner  │
│  config/onyxProjectConfigService  ← .onyx/config.json, merged under settings  │
│  diagnostics/onyxDiagnosticsExport← redactable zip of journals + profiles     │
│  compute/onyxEnergyService        ← power/thermal state → routing downshift   │
│  agent/onyxPromptCache            ← KV-prefix reuse measurement per session   │
│  compute/onyxLedgerService        ← per-model session ⊕ all-time compute spend │
│  onboarding/onyxRuntimeStep       ← the first-run "connect a runtime" step     │
│  controlPlane/*                   ← live runs, budget, compute views + gates   │
└────────────────────────────────┬───────────────────────────────────────────────┘
                                 │ ProxyChannel 'onyxRuntime' (operationId-correlated)
┌────────────────────────────────▼──────────────────────────────────────────────┐
│ src/vs/platform/onyxRuntime/  (shared process, Node)                          │
│  index:    incremental BM25 over the workspace, persisted per root, capped    │
│  worktree: detached git worktrees for tournament isolation + crash pruning    │
│  power:    pmset power source and thermal pressure (macOS)                    │
│  discovery: probe :11434/:1234/:8080/:8000 + configured URLs, /v1/models     │
│             ⊕ Ollama /api/tags + /api/show ⊕ LM Studio /api/v0/models        │
│             (drops embedding models), 30s watcher                            │
│  inference: streaming SSE POST /v1/chat/completions, AbortController cancel   │
│  repo:      gitRecentFiles / gitCommitFileGroups / gitDiff via `git`          │
│             (the renderer cannot spawn processes), 60s cached                 │
│  machine:   unified memory, CPU, arch — sizes the model recommendations       │
│  models:    `ollama pull` with normalized NDJSON progress                     │
│  exec:      approval-gated shell commands (group kill, hard timeout)          │
│  docs:      BM25 mirror of workspace md + dependency READMEs/JSDoc            │
│  architecture: import-graph scanner (modules, churn, fan-in), cached          │
│  history:   commit candidates + `git show rev:path` for repo benchmarks       │
└───────────────────────────────────────────────────────────────────────────────┘
```

Integration points consumed (imports only, never patched):
`ILanguageModelsService`, `IChatAgentService.registerDynamicAgent`,
`ILanguageModelToolsService`, view container registry, `IStorageService`.

## Status

The status record written in August 2026 is kept as history in [docs/archive/status-2026-08.md](./archive/status-2026-08.md). Current status is in [ROADMAP.md](./ROADMAP.md).

## Development

```bash
# Node 24.22.1 or a newer 24.x, and pnpm 12.16.0 from corepack (the repo hard-fails otherwise)
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
corepack enable pnpm
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run transpile-client       # ~3s incremental compile
VSCODE_SKIP_PRELAUNCH=1 ./scripts/code.sh <workspace>
# verify
pnpm run typecheck-client && pnpm run valid-layers-check && pnpm run stylelint
pnpm run oxlint src/vs/platform/onyxRuntime src/vs/workbench/contrib/onyx
```

CI runs those gates plus the Onyx unit tests on every push —
[.github/workflows/onyx-ci.yml](../.github/workflows/onyx-ci.yml).

To test without a real model runtime, use the mock server and the end-to-end
runner — both documented in [test/onyx/README.md](../test/onyx/README.md):

```bash
node test/onyx/mock-ollama.mts     # OpenAI-compatible mock on :11434
./scripts/test.sh --grep Onyx      # unit tests for the pure logic
node test/onyx/run-e2e.mts         # drives the real workbench, asserts on the journal
```
