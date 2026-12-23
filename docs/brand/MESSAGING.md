# Onyx messaging

Status: approved by the coordinator on 2026-12-04 with the decisions in section 0, and applied to the README, ROADMAP and launch documents in phase 3. Nothing here is published.

This file says what Onyx is, who it is for, and how it talks. It is the source for the README, the launch texts and the product's own strings. Where a sentence states a fact, the fact carries a record.

## 0. Decisions that override the draft below

1. The descriptor is **"A local-first AI code editor."** with the indefinite article everywhere. The definite article is dropped, so the "if the owner approves" branch in section 1 and the table in section 2 no longer apply.
2. The tagline "Your machine. Your code. Your call." appears only where the "by default" line can sit directly beneath it (the README hero does). The social card and the repository description use the descriptor instead.
3. README hero order: tagline, then "The model proposes. You decide." as the subline, then "Proposals in pencil. Accepted work in ink." as the figure caption.
4. No rights claim for the name anywhere. docs/ROADMAP.md keeps its clearance-search line, written for Onyx, and says that other software already uses the name.
5. Accepting a proposal is "in ink", never "verified" or "ok". Green and "verified" are for results that were checked (C-13).
6. **Superseded on 2026-12-23: the tagline is out of the README.** The README hero now reads "A local-first AI code editor for macOS." with "By default, models run on this Mac." beneath it, because a cold read found the slogan said nothing a stranger could check. Decisions 2 and 3 and every later mention of the tagline in this file (the fixed-lines table, the headline table, the hero sketch in section 5) describe the earlier plan and are not the current README. The tagline may still appear where the owner chooses, with the "by default" line directly beneath it; the README hero does not use it.

## How to read the citations

- **C-nn** is an entry in [docs/CLAIMS.md](../CLAIMS.md). A sentence marked "verbatim" must keep the ledger's exact wording, or the ledger entry changes with it and a person re-reads the support (`test/onyx/checks/claims-ledger.test.mts`).
- **New entry** means the sentence is supported by existing tests or data but has no ledger entry. Phase 3 adds one, with the support paths named here, before the sentence ships.
- **REPORT** means the sentence restates the research report. The report's numbers are covered by `node test/onyx/lab/make-report.mts --check`, not by the ledger. Use the generated blocks as they are rather than retyping their numbers.
- **needs a record: do not publish** means no record exists. The sentence stays out of every public text until one does.
- Nothing was published under an earlier name, so no public text carries rename history. The naming history is in `docs/naming/README.md`, and the migration steps for anyone who built from source are in `docs/UPDATING.md`.

## 1. Positioning

### Positioning statement

> Onyx is a local-first code editor for macOS with an AI agent in it. By default the model runs on your Mac, what it writes is a proposal until you accept it, and every shell command it wants to run asks first. It is a fork of Code - OSS, so it is an editor you already know, with the authority kept where it belongs: with you.

Facts in it: runs on this machine by default (C-61, C-62); a proposal until accepted (C-03); every command asks (C-01); fork of Code - OSS (C-24). "An editor you already know" is a description of the fork and carries no performance claim.

The statement makes no comparison. The only comparison on public record is [docs/COMPARISON.md](../COMPARISON.md), which is by task, dated, and says where a cell is silent. Messaging does not go beyond it. "Unlike cloud editors" and "more private than" are both **needs a record: do not publish**: the record covers Onyx's own egress, not anyone else's.

### The name, lightly

Onyx is a banded stone. Its band is drawn in pencil, then ink. Use this once, in the About text or the launch post, as one sentence, and do not draw the stone as a gem or make it shine. It is a metaphor for the product's one idea: what a model writes is a proposal until you accept it. It is not a technical claim, and nothing in the product's behaviour should be argued from it.

### Three audiences

| Audience | What they need to hear | What they must not be told |
|---|---|---|
| **Professional engineers** | It will not write to your files until you accept a hunk (C-03). It is placed exactly or refused, so a bad edit cannot land in the wrong place (C-02). Every command asks, every time (C-01, C-04). It is the VS Code you know, with extensions from Open VSX (docs/SUPPORT.md; the Open VSX limits are in docs/DESIGN.md). It is an alpha, and no download exists yet. | That the agent is good at your task. The 7B solved 13 of 33 original easy tasks under its best protocol and no model reproduced a real commit (REPORT 6.13, section 1). That an approved command is sandboxed. It runs with your privileges (README, existing sentence). |
| **ML researchers** | Ten hypotheses were registered with thresholds before their data existed. Two are supported, one refuted, seven inconclusive, and the report says which verdicts depend on a strict reading (REPORT; generated block). Models are pinned by digest (docs/SUPPORT.md). One command regenerates every number with no model (`node test/onyx/reproduce.mts`, REPRODUCE.md). Negative results are in the lead. | That the results generalise. One laptop, one runtime, four models from 1.5B to 14B, three repositories (C-49). That the mutation result is clean: H-1 is not supported as registered, and the same person wrote the mutants and the checkers (C-44, REPORT 6.1). |
| **Privacy-conscious developers** | By default prompts go only to a runtime on this machine and there is no account (C-60). The hosts it can contact are listed (.github/SECURITY.md). An egress audit on the reference machine found no direct connection to a non-loopback address in any phase (C-47), and the SECURITY file says what the method could not see. Opt-ins that widen it are named (`allowLan`, `strictLocal`, `networkTools`). | "Nothing leaves your machine" (banned by `module5-docs.test.mts`, and false once an opt-in is set). "Private" or "secure" as a bare adjective. That the labels are verified: they say what the runtime reported (C-11, C-28). One machine's audit says nothing about yours. |

### What Onyx is not

Each line is a boundary the product's own records already draw. Say them plainly where they matter.

- **Not released.** No download exists and no signed build has been made (docs/RELEASING.md, docs/ROADMAP.md). Building from source is the only route.
- **Not a model.** It runs models served by Ollama (supported) or another OpenAI-compatible server (best effort).
- **Not shown to be useful with small local models.** That is the open question of the project, and the results lean against it so far.
- **Not a sandbox.** An approved command runs with your privileges.
- **Not cloud.** No vendor account, no hosted prompt log (C-60). That is also why there is no cloud fallback (ROADMAP "Not planned").
- **Not cross-platform.** macOS on Apple silicon is the target. macOS 14 and 16 GB are targets with no record behind them (docs/SUPPORT.md).
- **Not a verification tool.** "Verified" means diagnostics arrived after acceptance and showed no new problems (C-13). A clean edit to a clean file usually reads "not checked" (C-12).

### Two points where the creative direction runs into the records

These are for the coordinator. Neither blocks phase 1.

1. **"The local-first AI code editor."** The definite article reads as "the only" or "the best", both on the banned list. The comparison document lists tools that run local models. Recommendation: use **"A local-first AI code editor."** in running text, and keep "The" only if the owner approves it as a superlative (`publicClaimsApprovedOn` in `docs/progress/owner-decisions.json` is null, and DEC-09 is a CI check). "Local-first" itself is supported only in the by-default sense (C-61, C-62): the models run on this machine by default, and three settings change that. It must not be used as "your code never leaves".
2. **"Your machine."** In the tagline, it is a slogan. Anywhere it appears as a statement, the next line has to carry the qualifier "by default" (C-61). On a surface with no room for the second line (a social card, a repository description), use the descriptor line with "by default" or leave the tagline off.

A third, outside the words: **the name Onyx has had no clearance search, and other software already uses it** (among it an open-source AI platform and a macOS maintenance utility). docs/ROADMAP.md records the same gap ("a clearance search by a person"). docs/TRADEMARK.md says it is not legal advice and registers nothing. Do not state any rights claim for the name until someone has searched.

## 2. Tagline system

### Fixed lines

| Line | Text | Where |
|---|---|---|
| Tagline | Your machine. Your code. Your call. | Hero, social card, About, first line of the launch post |
| Descriptor | A local-first AI code editor. | Under the name, in running text; "The local-first AI code editor." only if the owner approves the article (section 1) |
| Idea line | The model proposes. You decide. | Beside the pencil-and-ink figure, in the welcome |

### Descriptions

**One line** (about 15 words):

> Onyx is a local-first AI code editor for macOS. The model proposes; you decide.

Records: C-61, C-03.

**One paragraph** (about 55 words):

> Onyx is an experimental code editor for macOS, a fork of Code - OSS. By default, models run on this machine through a local runtime such as Ollama. A model's edit is a proposal until you accept a hunk, and every shell command the agent proposes asks before it runs. It is an alpha. No download exists yet.

Records: C-24, C-61, C-03, C-01. "Such as Ollama": docs/SUPPORT.md (Ollama 0.33.0 is the supported runtime; the others are best effort, which "such as" slightly overstates, so phase 3 should write "Ollama is the supported one"). "No download exists yet": docs/ROADMAP.md, new entry.

**Long** (about 120 words):

> Onyx is an experimental code editor for macOS, built on Code - OSS, for people who want an AI agent that stays on their side of the table. By default the models run on your Mac, through a runtime such as Ollama, and there is no account to create. What a model writes is a proposal, drawn in pencil: dashed and gold, applied to your editor buffer (for a new file, the disk) only when you accept a hunk. What you accept is drawn in ink. Every shell command the agent proposes asks before it runs, once, with no "always". Onyx also measures the models you give it, on tasks taken from your own git history. It is an alpha with no download yet, tested on one machine, and its research report keeps its negative results where you can read them.

Records, in order: C-24 (fork); C-61, C-62 (by default, no account); C-03 (hunk acceptance); C-48 and IDENTITY.md (pencil and ink, gold marks what waits for you); C-01 and C-04 (asks, no "always"); measures models on your git history: **new entry**, support `src/vs/workbench/contrib/onyx/browser/models/onyxMeasureModel.ts` and `docs/research/results/2026-11-22-reference-measure/scorecard.md`; alpha with no download, one machine: docs/ROADMAP.md, docs/SUPPORT.md ("Every run recorded in this repository is on one machine"), **new entry**; negative results kept: REPORT section 7.

### Headline options for the README hero

Each is checked against the ledger. "Use" means it can ship as written.

| # | Headline | Check | Verdict |
|---|---|---|---|
| 1 | **Your machine. Your code. Your call.** | A slogan. Needs the by-default line directly beneath it (C-61). No factual claim of its own. | Use, with the qualifier below it |
| 2 | **The model proposes. You decide.** | C-03 (edits), C-01 (commands). Complete as a description of both gates. | Use |
| 3 | **Proposals in pencil. Accepted work in ink.** | IDENTITY.md; C-48. Describes the interface, not behaviour of the model. | Use; best with the figure |
| 4 | **An AI editor that asks first.** | C-01 for commands, C-03 for edits. True of both. | Use |
| 5 | **Edits are proposals until you accept them.** | Near C-03 ("An accepted hunk changes your editor buffer, and the file on disk changes when you save; a proposed new file is the exception, and accepting it creates the file on disk at once."). Short form is shorter than the ledger text. | Use; keep C-03 in the body so the ledger still matches |
| 6 | **Local models, measured on your own code.** | The command exists (`Measure Models for This Repository`). The measured results are poor, and "measured" can be read as "good". | Use with a limit in the subline; needs a new entry |
| 7 | **Trust the diff, not the model.** | An instruction, not a fact. But "trust the diff" can suggest diffs are verified, and "verified" often reads "not checked" (C-12). | Do not use |
| 8 | **Your code never leaves your machine.** | False once `allowLan`, `strictLocal` off or `networkTools` is set. The README test bans the close wording "nothing leaves your machine". | Do not use |

Recommendation: headline 2 as the H1 subline, headline 1 as the tagline above it, and headline 3 as the caption to the figure. Together they say the idea three times in different registers, which is the point of a signature idea.

## 3. Voice

Plain, exact, a little dry. The sentence says what was measured and what was not. Warmth comes from being specific and from not performing excitement.

### Rules

1. **Say the measurement, then the limit, in the same sentence or the next.** "The 7B solved 13 of 33 original tasks under its best protocol, on one machine" is a finding. "Strong results" is not.
2. **Numbers carry their denominator.** "0 of 3,739", never "none" or "0%". Use the report's form, and check any percentage against it before it is used.
3. **Verbs for the product are literal.** It stages, asks, places, refuses, records. It does not "empower", "unlock", "supercharge" or "learn".
4. **One metaphor at a time.** Pencil and ink. The banded stone, once. Do not stack them.
5. **Negative results keep their weight.** They go in the lead or beside the positive result they qualify, never in a footnote.
6. **Defaults are named as defaults.** "By default, models run on this machine."
7. **Short sentences for claims, longer for caveats.** A claim that needs a long sentence is probably two claims.
8. **No internal vocabulary in the first screen.** H-2, R-01, B3, L11, wave and Amendment numbers belong in the evidence section, behind a link.
9. **No second person bossiness.** "Run `node test/onyx/reproduce.mts`" is fine. "You'll love" is not.

### Words

| Prefer | Avoid | Why |
|---|---|---|
| proposal, proposes | suggestion, magic, AI-powered | A proposal has a person who decides. |
| accept, reject, keep | apply, commit (for hunks), approve (for edits) | The product's own verbs. Approve is for commands. |
| asks first | secure, safe, protected | The first is a behaviour with a test. The others are conclusions. |
| by default | always, never, completely | Three settings change the defaults. |
| on this machine, on your Mac | private, offline, air-gapped | The audit supports "no direct non-loopback connection" on one machine. |
| measured, recorded, counted | proven, validated, benchmarked as best | Say what was done. |
| inconclusive | promising, encouraging | Seven of ten hypotheses are inconclusive. |
| experimental alpha | beta, preview, early access | The title bar says experimental alpha. |
| a fork of Code - OSS | built from scratch, new editor | DEC-09 and the README check ban "from scratch". |
| small local model | open-source AI, democratising | Name the size. |
| first, only, best, novel, blazing, revolutionary, state of the art, seamless, effortless, supercharge, unlock, 10x | | Banned. The first six are in `module5-docs.test.mts` or DEC-09. |
| learns, learning | | Banned by the README check; the model weights do not change. |

### Five rewrites of real sentences

**1. The hero (README.md line 8).**

Before:
> An experimental code editor for macOS that uses coding models through local runtimes by default. A model's edit is a proposal until you accept it, and an agent's shell command runs only after you approve it.

After:
> Your machine. Your code. Your call.
> A local-first AI code editor for macOS. By default the model runs on this Mac, what it writes waits in pencil until you accept it, and every shell command asks first.

Why: the original is accurate and has no hook. The rewrite leads with the person, keeps "by default", and splits the two gates. Records: C-61, C-03, C-01. "Experimental" moves to the status line directly below (the README test needs it in the first 45 lines).

**2. The measuring bullet (README.md line 31, about 150 words in one bullet).**

Before:
> What the datasheet chooses is not shown to be the best choice. For both pinned models it selects the constrained envelope. In H-2's campaign the envelope runs (four configurations of 80 runs each, one with the product's configuration hash) produced no edit entry in 320 runs.

After:
> It measures the models you give it. One minute of datasheet on your Mac, then scores on tasks from your own git history. The datasheet's choice has not been shown to be the best one. Under it, the 7B staged an edit in 0 of 40 runs.

Why: one idea per bullet, the plain count first, the study's internal naming and the pooled-configuration detail moved to the evidence section where the reader has context. Records: REPORT section 6.11 ("0 of 40 runs under the product's constrained envelope"); the measurement description is a new entry.

**3. The release paragraph (README.md line 61, 110 words).**

Before:
> That address does not resolve today. The plan is not to publish an unsigned release, and if macOS refuses to open a download, do not bypass the check; report it. The release workflow builds only from `main`, for a commit on which CI succeeded on a push to `main` and the packaged build and smoke job succeeded on a push to `main` (a pull request's run does not count), and staples the app and the disk image; it has not been run with signing credentials, so nothing here shows that a notarized build exists.

After:
> There is no download yet. The first release will be a signed, notarized disk image, and we will not publish an unsigned one. The signing path has never been run, so no notarized build exists. How releases are built: [RELEASING.md](../RELEASING.md).

Why: the user needs three things (is there one, when, why not): the CI mechanics belong in RELEASING.md. "We" is the project's voice, and the owner may prefer "I"; the existing docs use "I" in SECURITY.md and the launch drafts, so phase 3 should follow the owner's habit. Records: docs/ROADMAP.md table row "Signed, notarized download"; DEC-08.

**4. The caveat heading (README.md line 94).**

Before:
> **What is supported, and what is observed, comes with caveats.** H-3 did not reach its registered sample and is inconclusive read strictly; as observations, a fuzzy applier placed 28.7 points more blocks than exact-or-refuse, and exact-or-refuse is not clean either, with 350 of 1,301 attempts silently wrong under it.

After:
> **Exact placement beat fuzzy placement on silent errors, but neither was clean.** A fuzzy applier placed 28.7 points more edits than exact-or-refuse, and 53.8% of its attempts ended silently wrong, against 26.9% (350 of 1,301) for exact-or-refuse. H-3 did not reach its registered sample, so this is an observation.

Why: the heading carries the finding. The numbers come from the launch drafts and the README (53.8% and 26.9% are in SHOW-HN.md and THREAD.md, which phase 3 must re-check against `docs/research/data/numbers.json`: the launch README says they were not checked beyond the ledger).

**5. The comparison intro (README.md line 599).**

Before:
> By what you are trying to do, from each project's own documentation, repository or release data, read on 2026-11-22. Where the documentation read was silent, the cell says so; that is not a "no". This table makes no claim that another tool cannot work offline, and no performance number for another product appears, because none was measured.

After:
> How the tools differ by task, read from each project's own documentation on 2026-11-22. A cell that says "not stated" means the documentation was silent, not that the answer is no. We measured none of the other tools.

Why: half the length, same three commitments (source, silence is not "no", nothing measured). Records: docs/COMPARISON.md. The date is nine days old by the rename; re-read the sources before ship, or state the date more prominently.

## 4. Proposed README structure

Constraints from the existing checks (`test/onyx/checks/module5-docs.test.mts`, `claims-ledger.test.mts`, hygiene):

- The first 45 lines must contain a link to `#download` (or a release URL), `docs/SUPPORT.md`, a `SUPPORT.md#...tool...` anchor, a link to `#research` or `docs/research/REPORT.md`, and the word "experimental". They must not contain `badges.svg` or "What I built".
- The README must not contain "token-exact", "exact wire prompt", "nothing leaves your machine", "learn(s)", or "from scratch". The Research section may hold at most four list items.
- Sentences listed in the ledger must stay verbatim, or the ledger changes with them.
- Novelty words are banned until `publicClaimsApprovedOn` is set.
- Every image goes in `docs/images/MANIFEST.md`; the hygiene check fails otherwise.

Order: hero, evidence, limits, then reference. The present README spends its first third on the research and its failure numbers before the reader knows what the thing is.

### Hero (one screen, about 30 lines)

```markdown
<p align="center">
  <img src="docs/images/onyx-icon.png" width="96" alt="Onyx" />
</p>

<h1 align="center">Onyx</h1>

<p align="center">
  <b>Your machine. Your code. Your call.</b><br/>
  A local-first AI code editor for macOS. <i>Experimental alpha.</i>
</p>

<p align="center">
  <img src="docs/images/onyx-changes.png" width="900"
       alt="Onyx Changes: two proposed hunks drawn with dashed gold rules, and one accepted hunk drawn solid" />
</p>
<p align="center"><sub>The packaged build, driven by the end-to-end suite. The model in this picture is a scripted mock, not a real one (docs/images/MANIFEST.md).</sub></p>

By default, the model runs on this Mac. What it writes is a proposal, drawn in
pencil, and reaches your editor buffer (for a new file, the disk) only when you accept a hunk. What you accept is
drawn in ink. Every shell command the agent proposes asks before it runs, with
Run Once or Deny.

**Status: experimental alpha, not yet released.** There is no download yet.
[Build from source](#build-from-source) is the only route today. A fork of
[Code - OSS](https://github.com/microsoft/vscode). One reference machine, an
Apple M4 Pro with 24 GB ([what is supported](./docs/SUPPORT.md)).

[Download](#download) · [What the agent can do](./docs/SUPPORT.md#tool-capability-contract-b3-dec-03) · [Research](#research) · [Report](./docs/research/REPORT.md) · [Status](../ROADMAP.md)
```

The picture is the existing Changes screenshot, retaken in the Onyx build. It shows the idea in one frame and is honest about its mock model. The CI badges move below the fold so the hero stays calm.

Record for each hero sentence:

| Sentence | Record |
|---|---|
| "By default, the model runs on this Mac." | C-61 ("By default, Onyx runs models on this machine."): keep the ledger's wording where it appears, or add a new entry for this one with the same support. |
| "What it writes is a proposal ... reaches your editor buffer (for a new file, the disk) only when you accept a hunk." | C-03 (verbatim sentence: "An accepted hunk changes your editor buffer, and the file on disk changes when you save; a proposed new file is the exception, and accepting it creates the file on disk at once."). The hero version is a paraphrase: new entry, same support. |
| "What you accept is drawn in ink." | docs/brand/IDENTITY.md, C-48 (the gold accent sentence). A description of the interface; no behavioural claim. |
| "Every shell command the agent proposes asks before it runs, with Run Once or Deny." | C-01, verbatim. |
| "There is no download yet." | docs/ROADMAP.md ("Not released. There is no download."). New entry. |
| "Build from source is the only route today." | README "Building from source". The steps have never been run on a clean machine: docs/RUNBOOK-clean-install.md is "waiting" in docs/ROADMAP.md. Needs a record before it says "the only route works". Say "is the route today" and link the section. |
| "A fork of Code - OSS." | C-24. |
| "An Apple M4 Pro with 24 GB." | docs/SUPPORT.md ("Every run recorded in this repository is on one machine: an Apple M4 Pro with 24 GB, macOS 26.5.1."). New entry. |
| "Local-first" | **Carries only C-61 and C-62.** Do not expand it. |

### Sections after the hero

| Heading | What it holds | Source in the current README |
|---|---|---|
| `## What it does` | Three short blocks with one picture each: **Proposals** (edits stage, per-hunk accept, exact-or-refuse; C-02, C-03), **Commands that ask** (approval card; C-01, C-04, C-05), **Models on this Mac** (runtimes, where inference happens, strictLocal; C-08, C-09, C-10, C-11). Each block ends with its limit in one sentence. | "What you get", cut to the three ideas that are the product; the long lists move to `docs/FEATURES.md` or stay under details. |
| `## Evidence` | The pre-registration idea in two sentences; the research-glance figure; the generated outcome tally (verbatim, generated block); the one measured effect; the reproduce command. At most four list items. | "Research" |
| `## Limits` | What the results do not show, as a list the reader meets before the install steps: no model reproduced a real task (C-17); the agent's usefulness with 7B and smaller is not established (ROADMAP "What the measurements say about usefulness"); one machine, one runtime, four models, three repositories (C-49); the known failure cases with their screenshot; what the verification status can and cannot say (C-12, C-13); extension signatures are not verified (docs/SUPPORT.md). | "Known failure cases", scope notes spread through "Research", "Benchmark results" and "What you get" |
| `## Download` | There is none, and why. One short paragraph (rewrite 3). | "Download" |
| `## Build from source` | The existing commands, unchanged. | "Building from source" |
| `## Benchmarks` | Charts with scope table, as now, collapsed by default. | "Benchmark results" |
| `## How Onyx compares` | The table, re-read before ship. | unchanged |
| `## Documentation`, `## Testing`, `## Who built what` | As now. | same |

The "Contents" table goes: a README this size needs it, but the shorter one proposed here does not.

### Evidence section: draft

```markdown
## Evidence

Onyx treats the model as an untrusted component and measures it. Ten
hypotheses were registered with their thresholds before their data existed
([PREREGISTRATION.md](./docs/research/PREREGISTRATION.md)).

<!-- generated:outcome-tally -->  (unchanged generated block)

- **The tool-call protocol changed whether the 7B edits.** It staged an edit in 0 of 40 runs under the product's constrained envelope, 9 of 40 under repaired text and 15 of 40 under the envelope with no answer until an edit is staged. A staged edit is not a solved task. (REPORT 6.11; the README's existing sentence.)
- **No model reproduced a real task.** 0 of 3,739 attempts, or 0 of 3,379 without the two superseded campaigns. (C-17 covers the benchmark form; the 3,739 figure is REPORT section 1.)
- **The harness's guarantees held in simulation. The mutation test fell short.** 50,000 of 50,000 seeded episodes ran with no violation; 37 of 41 hand-written mutants were killed, so H-1 is not supported as registered (C-44).
- **Exact placement beat fuzzy placement on silent errors, but neither was clean.** (rewrite 4; REPORT 6.3.)

Every number here regenerates from committed data with no model:
`node test/onyx/reproduce.mts` ([REPRODUCE.md](./docs/research/REPRODUCE.md)).
```

Four items, which the README check allows. Each figure above is the report's, not a new one. The campaigns before Amendment 6 predate the harness changes of 2026-11-26 and 2026-12-01; that sentence stays beside the figures, as it does now.

## 5. Draft copy for the surfaces

All of these are proposals. Applying any of them to a repository setting, the About dialog, or a post is the owner's act.

### Social card (1280 x 640, text on the image)

> **Onyx**
> Your machine. Your code. Your call.
> A local-first AI code editor for macOS. Experimental alpha.

The card has no room for a separate "by default" line, so "local-first" is the only claim on it and "experimental alpha" limits it. Records: C-61 (local-first, in the by-default sense). The card's art is the design session's.

### Repository description

> Experimental local-first AI code editor for macOS, a fork of Code - OSS. Edits are proposals until you accept them; shell commands ask first. Alpha, not released.

159 characters. Records: C-24, C-03, C-01, ROADMAP. This replaces the current description, which the launch README says over-claims ("every model runs on your machine"). The owner applies it; no session changes repository settings.

### About text (the app's About dialog)

> Onyx is an experimental code editor, a fork of Code - OSS. By default its models run on this Mac, through a runtime you choose. What they write is a proposal until you accept it.
>
> Onyx is a banded stone. Its band is drawn in pencil, then ink.

Records: C-24, C-61, C-03. The second paragraph is the name story, once. Whether the dialog has room for it is the UI session's call; the first paragraph stands alone. The dialog also carries version and commit, which are the product's data, not copy.

### First-run welcome line

> Onyx runs models on this Mac by default. What they propose waits in pencil until you decide.

Records: C-61, C-62 ("By default, models run on this machine — there is no account to create", which is in `onboardingTypes.ts` and is ledger-pinned in the source: the rename session changes it, and a welcome change that drops it also drops the "no account" fact, which the first-run screen has been shown to carry). If both lines fit, use both: the C-62 sentence first, then the idea line.

### Launch post draft (`docs/launch/ONYX-POST.md`, beside the existing SHOW-HN draft)

Drafted under the launch README's rules: fork stated early, no novelty words, the unflattering result leads, every number points to a committed file, nothing is posted before a signed release exists and its links resolve.

> **Onyx: a local-first AI code editor, and what I measured about it**
>
> I built an AI code editor that runs its model on your own Mac, then measured it. The measurement is not flattering, so it goes first: on tasks taken from real commits, no model reproduced the author's change. 0 of 3,739 attempts. The agent's usefulness with models of 14B and under is not established, and the evidence so far leans the other way.
>
> Onyx is a fork of Code - OSS for Apple-silicon Macs. By default, models run through a local runtime on this machine (Ollama is the supported one), and there is no account. The idea I built around is that a small local model is an untrusted component. So the editor is the part you can check:
>
> - What the model writes is a proposal. It reaches your editor buffer when you accept a hunk (a new file is created on disk at once), and the file on disk changes when you save, and it is placed only where its quoted text matches your file exactly, once.
> - Every shell command asks before it runs. There is no "always allow", and a file in your repository cannot grant one.
> - The design is tested by a simulator and a written contract, and by ten pre-registered hypotheses: two supported, one refuted, seven inconclusive. The report says which of them depend on how strictly the registered rule is read.
>
> The one clear effect: the tool-call protocol decides whether the 7B model edits at all. Under the product's constrained envelope it staged an edit in 0 of 40 runs, against 15 of 40 for the version with no answer until an edit is staged. A staged edit is not a solved task. On original easy tasks scored by tests, the 7B solved 0, 10 and 13 of 33 under the three protocols.
>
> What this does not show: that anything holds on other hardware, on larger models, or on LM Studio. One laptop, one runtime, four models from 1.5B to 14B, three repositories, one person. Seven hypotheses are inconclusive, several at a floor of zero.
>
> Onyx is a banded stone. Its band is drawn in pencil, then ink, which is the whole idea of the editor.
>
> Onyx is an experimental alpha. [Download link, once there is one.] Every number here comes from a committed file, and one command regenerates them with no model: `node test/onyx/reproduce.mts`. I would most like to hear from people who run local models daily about where the method is wrong.

Records: each number appears in the current SHOW-HN.md, THREAD.md and README with the report as source; C-17, C-44, C-49 cover three of the sentences; the 0/10/13 of 33 and 0 of 40 / 15 of 40 are REPORT 6.11 and 6.13 and appear in the generated block. **Check each against `docs/research/data/numbers.json` before use**, as the launch README requires. The "[Placeholder: results of the Amendment 6 campaigns...]" in SHOW-HN.md is stale: the report has them in 6.13, and the post above uses them.

## 6. Credibility: the first sixty seconds

### What a professional engineer looks for

1. **What is it, in one sentence, and can I install it?** Today the README's first sentence runs to about fifty words and the download section says there is no download. The honest answer is "not yet", and it has to be on the first screen, not in the status block at line 34.
2. **A picture that shows the idea.** The first image is the workbench with an empty chat (`docs/images/onyx-workbench.png`). The idea (dashed hunks) is first shown after about 180 lines (`onyx-changes.png`).
3. **What it won't do to my tree.** Staging, exact placement and command approval are all present (C-01 to C-03), but they are inside a bullet that also holds the research numbers (README.md line 30 to 32).
4. **Is it alive, and does CI pass?** CI badges are on the first screen and good. The workflow names still say "Onyx" (`.github/workflows/onyx-*.yml`), and the badge URLs point at the `Onyx` repository.
5. **Where do I report a bug?** `.github/ISSUE_TEMPLATE/` exists. `.github/SECURITY.md` is good and says where upstream bugs go.

### What an ML researcher looks for

1. **Is the claim falsifiable, and was it registered?** Yes: ten hypotheses, thresholds before data, errata kept (PREREGISTRATION.md). This is the project's best asset and it is introduced at line 74 of the README, after the status block.
2. **The sample, the baseline, the interval.** REPORT.md has them. The README's figure carries the intervals. The first sentence of the abstract is long enough that the thesis arrives late.
3. **One command to reproduce.** `node test/onyx/reproduce.mts`, line 99. Strong. A researcher also wants a pinned environment: model digests are in docs/SUPPORT.md, and the Node and pnpm pins are in package.json.
4. **What failed.** Very well covered, arguably too deep: the README gives the same 0 of 3,739 figure in four places.
5. **Authorship and conflicts.** "The same people wrote the mutants and the checkers" is stated; "one person" is stated in the launch drafts but the README does not have a plain line saying that the pre-registration and the tool have one author. Add one under Evidence: it strengthens, not weakens, the account.

### Where the current docs fall short

| Gap | Where | What to do in phase 3 |
|---|---|---|
| The first screen cannot be skimmed: a single bold run-on of about fifty words, then three bullets of mixed claims and internal study names | README.md lines 7 to 34 | Replace with the hero in section 4 |
| Internal vocabulary reaches the reader: H-2, R-01, B3, L11, "wave", "Amendment 6", "Erratum 2", anchors like `#tool-capability-contract-b3-dec-03` | README.md lines 30 to 32, 77, 86, 94, 127 and throughout SUPPORT.md | Gloss on first use or move behind a link; rename the anchor when SUPPORT.md's heading is touched, and fix every link to it |
| The same finding is told four times in four registers (0 of 3,739, 0 of 320 envelope runs, "no model reproduced a task", the 7B 0 of 40) | README lines 31, 32, 80, 86, 512, SHOW-HN.md, THREAD.md | One statement in Evidence; the other places link to it |
| No plain answer to "so is it useful today?" | README, docs/ROADMAP.md section "What the measurements say about usefulness" has it, and it is not linked from the first screen | Put the sentence in Limits, linked from the hero's status line |
| Launch drafts carry a stale placeholder and unchecked numbers | docs/launch/SHOW-HN.md ("[Placeholder: results of the Amendment 6 campaigns...]"), docs/launch/THREAD.md post 8, docs/launch/README.md ("not checked beyond the entries") | Replace with the post above; check numbers against `numbers.json` |
| `docs/images/badges.svg` says "No telemetry" and "168 unit tests and 45 end-to-end checks", with no ledger record. DEC and D6 removed it from the README, but the file is still in the tree | docs/images/badges.svg | Delete, or give "no telemetry" a record (ROADMAP "Not planned" says no telemetry is planned, which is not a measurement; the egress audit, C-47, is the closest record) |
| docs/TRADEMARK.md says the name has no registration and was not reviewed by a lawyer; no clearance search for "Onyx" exists, and other software already uses the name | docs/TRADEMARK.md, docs/ROADMAP.md "Name and logo" | Say so once in each; do not add rights claims |

## 7. Claims to keep out until a record exists

Each of these has appeared, or is likely to appear, in a draft. None has a record.

- "Private", "secure", "safe" as bare adjectives.
- "Your code never leaves your machine." (false once an opt-in is set).
- "No telemetry" as a feature claim. The egress audit (C-47) supports "no direct connection to a non-loopback address in any phase" on one machine, not "no telemetry".
- "Works offline." Models run locally; extension install and update checks need the network. The README's docs-mirror sentence is the only offline claim with a record (C-14).
- Any speed claim (tok/s, latency) in the hero. The 1.49x speculative-decoding figure has a record (C-18) and is a benchmark result, not a product promise.
- "As good as", "alternative to" or any named competitor in a headline.
- "Production-ready", "stable", "enterprise", "audited".
- "Fast", "lightweight", "responsive" for the editor itself. No measurement covers it.
- A star count, a user count or an adoption prediction.

## 8. Product strings: proposals for the UI sessions

These are text only. They live in `src/` and `extensions/`, which phase 3 does not edit. Each ledger-pinned string changes together with its ledger entry.

| Where | Today | Proposal | Note |
|---|---|---|---|
| About dialog | none | "Onyx is an experimental code editor, a fork of Code - OSS. By default its models run on this Mac, through a runtime you choose. What they write is a proposal until you accept it." (one more paragraph with the name story, if there is room) | Records: C-24, C-61, C-03 |
| First-run welcome, lede | the walkthrough description in `extensions/theme-onyx/package.nls.json` (C-68 is a different string) | "Onyx runs models on this Mac by default. What they propose waits in pencil until you decide." | Keep the C-62 sentence ("By default, models run on this machine — there is no account to create") as the line after it, so the first-run screen still says there is no account |
| Accepted state | wherever a string says an accepted hunk is "verified" or "ok" | "In ink" for acceptance; "verified" only for the verification status (C-13) | Design review rule (decision 5) |
| `onyxEmptyState.ts` (C-61), `onboardingTypes.ts` (C-62), `gettingStarted.ts` (C-63), `onyxChatAgent.ts` (C-64), `onyxRuntimeStep.ts` (C-60) | already say "by default" | no change proposed | These already follow the voice rules |

## 9. Figures the README references that do not exist yet (phase 4)

| Path | What it shows | Mode |
|---|---|---|
| `docs/images/onyx-changes.png` | The hero. Onyx Changes with two proposed hunks of one file, each with its dashed gold rule and its accept and reject controls, and one hunk accepted and drawn solid, in the packaged build driven by the end-to-end suite (scripted mock model, said in the caption). Replaces `onyx-changes.png` as the hero image | Dark first; a light variant if the README adopts a `<picture>` element |

Every other image keeps its `onyx-*` file name in this phase. Phase 4 retakes them under those names (the hygiene check requires each in `docs/images/MANIFEST.md`), and `docs/images/onyx-changes.png` needs its own MANIFEST row when it is added.
