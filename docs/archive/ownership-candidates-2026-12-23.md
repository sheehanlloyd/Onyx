# Working note, 2026-12-23: what the public record shows about who did what

A dated working note, kept for the owner. It is not linked from the README or the docs index, and nothing on it is a statement about who did what: the record shows that work exists and where, not who decided or reviewed it. The owner writes any such account.

Every candidate below comes from the public record. The record shows that the work exists and where; it does not show who made which decision, who read which diff, or who chased which bug. Each item is marked "for the owner to confirm or replace". Nothing here is to be published as written until the owner has done that. Do not publish an item the owner cannot speak to in their own words.

The README carries this sentence, and it is an owner slot too, for the owner to confirm or replace: "Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). The maintainer set the direction and requirements, reviewed and accepted the changes, and is responsible for every claim made here." It is also in [docs/FORK.md](../FORK.md) and has no ledger entry because no record can support a statement about who did what.

## Structure of the section

The section has four paragraphs, one for each of these, in this order. Each starts with what the record shows and ends with the owner's own words in a marked slot.

1. A design decision, with the alternatives that were rejected and the evidence that decided it.
2. A change the owner reviewed closely: what it changed, what the review found or asked for, and what the tests did not cover.
3. A bug the owner chased: the symptom, what was ruled out, where it was found and what kept it from coming back.
4. What the assistants did and what the owner did, in the owner's words, with no adjectives.

## Candidates

### 1. A design decision with rejected alternatives

For the owner to confirm or replace.

| Candidate | What the record shows | Alternatives the record names as rejected | Where |
|---|---|---|---|
| Exact-or-refuse is the only edit applier | An edit is placed only where its quoted text matches exactly and once (DEC-07). The comparison with a fuzzy applier placed 28.7 points more blocks, and 53.8% of attempts under it ended silently wrong | A fuzzy applier; constrained anchors (kept as a lab arm only) | [DESIGN.md](../DESIGN.md), "What Module 4's studies decided"; [REPORT.md](../research/REPORT.md) H-3 and H-4; [PREREGISTRATION.md](../research/PREREGISTRATION.md), Erratum 2 |
| The tool loop assumes the native tool-call channel will fail | Both pinned 7B and 1.5B models used the native channel in 0 of 6 requests on Ollama; the loop reads tool calls from text and constrains a turn to a schema where the runtime enforces one | Sending tools only through the runtime's tool-call channel, as OpenAI-compatible clients do | [DESIGN.md](../DESIGN.md), decision 1; [benchmark report](../benchmarks/2026-11-21/report.json) |
| A fork, not an extension | Staging every edit behind its own review surface, gating every shell invocation, and removing sign-in surfaces are properties of the host | An extension beside the stock editor | [DESIGN.md](../DESIGN.md), "Why a fork, and what it costs" |

### 2. A change reviewed closely

For the owner to confirm or replace. Only the owner knows which of these they read line by line.

| Candidate | What it changed | Where |
|---|---|---|
| #12, "Change set: new-file accept recheck, Stop at publication, conflicts across reload, refactor counting" | The review surface's handling of Stop, of conflicts that survive a reload, and of accepting a new file | [PR 12](https://github.com/sheehanlloyd/Onyx/pull/12) |
| #54, "Tool-argument checker, refactor staging and routing reason fixes" | The check on a tool call's arguments enforces more of a schema, and a refactoring that also renames or deletes a file stages its text edits | [PR 54](https://github.com/sheehanlloyd/Onyx/pull/54) |
| #43, "Agent: Try Edit-First for This Request" | A per-request choice of protocol for the 7B, with the figures it rests on | [PR 43](https://github.com/sheehanlloyd/Onyx/pull/43) |
| #16, "Gate and research integrity: filtered gates, H-1 as registered, generated A5 prose, exact bench result, separated counts" | Corrected how H-1 was reported, and separated counts that had been run together | [PR 16](https://github.com/sheehanlloyd/Onyx/pull/16); [PREREGISTRATION.md](../research/PREREGISTRATION.md), Erratum 1 |

### 3. A bug that was chased

For the owner to confirm or replace.

| Candidate | What the record shows | Where |
|---|---|---|
| The determinism campaign's first run was invalid | 146 of 160 repetitions matched. The other 14 differed at turn 1, in the request and in no response, which meant the harness was the cause. The runtime service kept the list of recently committed files for a minute, so prompts after a checkout still named the previous task's files. The campaign was run again with the fix | [PREREGISTRATION.md](../research/PREREGISTRATION.md), Amendment 4; [REPORT.md](../research/REPORT.md) H-6 |
| H-1 was reported as supported when 4 of 41 mutants were killed only by a script | The outcome file says "supported"; read against the registered rule it is not | [PREREGISTRATION.md](../research/PREREGISTRATION.md), Erratum 1 |
| Two commands had no warning | A bare redirection and `xargs rm` got no warning when an outside review re-ran its commands; both now do, and are asserted as a regression set. The review's other commands are not in this repository | [PR 41](https://github.com/sheehanlloyd/Onyx/pull/41); [BENCHMARKS.md](../BENCHMARKS.md), "Terminal classification" |

### 4. What the assistants did and what the owner did

For the owner to write. The questions it must answer, in plain sentences:

- Which parts of the code did the owner write or rewrite by hand?
- Which decisions did the owner make against an assistant's first proposal, and why?
- What did the owner run, read or measure personally before accepting a change?
- What did the owner leave to the assistants without reading it closely?

An honest answer to the last question helps a reader more than an omission.
