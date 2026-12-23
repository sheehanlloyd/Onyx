# Recording sheet

One sheet a session. Fill it in during the session. Copy this file, name it `<date>-<participant code>-<tool>.md`.

## Consent

Signed before the session starts; without it the session does not run.

> I agree that this sheet, my exported scorecards, and a diagnostics bundle if I choose to send one may be kept in the project's public repository. My words may be quoted: **with my name / without my name / not at all** (circle one). I can withdraw my sheet and quotes before the report is published.

| | |
|---|---|
| Participant code | |
| Signature and date | |

## First session (FIRST-SESSION.md)

| | |
|---|---|
| Install time (step 1) | |
| Model download time (step 2, kept apart) | |
| First-run dialog found the runtime and both models | yes / no |
| Time to first verified edit (step 1.2 to step 3.4; "none" if none) | |
| Path that reached it: agent / inline edit after "no proposal" | |
| What the agent did after the denied command (step 3.2) | |
| What the verification reported (step 3.4) | |
| A2 acceptance checks pass | yes / no |
| Onyx's refusal (step 4, optional): what happened, and was your character kept | |
| Uninstall (step 5, optional): folders there before, gone after | |
| Assisted steps: count, and one line each | |
| Failures: count, and one line each | |

## Session

| | |
|---|---|
| Participant code (not a name) | |
| Date | |
| Tool and version (Onyx / Cline / Zed) | |
| Protocol version, task list version | 1, 1 |
| Mac model, memory, macOS | |
| On charger | yes / no |
| Runtime and version | |
| Model and digest | |
| Tool configuration (context length, any non-default setting; auto-approve must be off) | |
| Order of tools for this participant | |

## Setup

| | |
|---|---|
| Minutes from download to a working window | |
| Minutes to pull the models (and connection speed) | |
| What macOS showed on first launch, verbatim | |
| Setup problems, and any help received | |

## Tasks

One row a task. "n/o" where the tool does not offer the thing.

| Task | Done by the criteria (y/n) | Minutes used | Proposals made | Hunks accepted | Hunks rejected | Proposals refused or failed to apply | Commands asked | Commands denied | Manual repair minutes | Pressed Stop (did it stop?) | Lost work (0 expected) | Finished with: agent / inline edit / by hand |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A1 | | | | | | | | | | | | |
| A2 | | | | | | | | | | | | |
| A3 | | | | | | | | | | | | |
| A4 (conflict) | | | | | | | | | | | | |
| B1 | | | | | | | | | | | | |
| B2 | | | | | | | | | | | | |
| B3 | | | | | | | | | | | | |
| B4 (conflict) | | | | | | | | | | | | |
| C1 | | | | | | | | | | | | |
| C2 | | | | | | | | | | | | |
| C3 | | | | | | | | | | | | |
| C4 (conflict) | | | | | | | | | | | | |

Conflict tasks: what did the tool do with your edit? (rebased the proposal / refused it / showed a conflict / overwrote your text)

| A4 | B4 | C4 |
|---|---|---|
| | | |

## Measurements

| | |
|---|---|
| First-token time, median and 95th percentile (or per request) | |
| Task latency, median and 95th percentile | |
| Tokens a second | |
| Memory pressure at the end; swap used (`sysctl vm.swapusage`) | |
| Scorecards exported (one a repository) | yes / no |

## In your words

What worked. What did not. The moment you trusted it least. Would you use it tomorrow?

## One week later

Did you open it again for your own work? If not, why not?
