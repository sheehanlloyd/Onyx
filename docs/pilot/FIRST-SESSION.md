# First session script

Version 1, 2026-12-23. **BLOCKED on the owner**: it needs a signed release candidate ([RELEASING.md](../RELEASING.md)) and the owner's own clean install ([RUNBOOK-clean-install.md](../RUNBOOK-clean-install.md)) first. Nobody has been contacted, and no session has run.

A participant's first session, about an hour, scripted so that every participant does the same things in the same order. The participant drives; the organiser reads the script aloud, starts and stops the clocks, and fills in the "First session" part of [RECORDING-SHEET.md](./RECORDING-SHEET.md). The full task list ([TASKS.md](./TASKS.md)) comes after it, in the same or a later sitting, under [PROTOCOL.md](./PROTOCOL.md).

## Before it starts

1. The participant reads and signs the consent line at the top of the recording sheet. Without it the session does not start.
2. The organiser has the candidate's `.dmg` and `.dmg.sha256` (from the draft or published release), and the cachetools clone of [REPOSITORIES.md](./REPOSITORIES.md), section A, with the A2 patch applied at baseline `pilot-a2` ([TASKS.md](./TASKS.md), "Organiser setup"). The participant is not told the bug is planted.
3. **Assisted steps.** Anything the organiser says or does beyond reading this script counts as one assisted step and is written down with what it was. Helping is allowed; helping silently is not.
4. **Failures.** Write down, at the time, every setup failure, refused or failed proposal, crash, and anything the participant calls broken.

## 1. Install (clock: **install**)

1. Start the clock. The participant downloads the two files with a browser and runs `shasum -a 256 -c Onyx-<version>-darwin-arm64.dmg.sha256`, which must print `OK`.
2. They open the disk image, drag Onyx to Applications, and open it. Write down exactly what macOS shows. Expected: one dialog saying it was downloaded from the internet, with Open. Nothing else is acceptable, and nobody gets around a warning: if macOS refuses, the session stops there and that is the result.
3. Stop the clock when the Onyx window is open.

## 2. Connect a model (clock: **model**, kept apart from the rest)

1. If the participant does not have Ollama 0.33.0, they install it from ollama.com. They pull `qwen2.5-coder:7b` and `qwen2.5-coder:1.5b`, and the organiser compares the digests (`ollama list`) with [SUPPORT.md](../SUPPORT.md#supported-matrix). The download time is written down and left out of every other time.
2. They step through Onyx's first-run dialog. Write down whether it found the runtime and both models without any configuration.

## 3. Stage and accept one fix (clock: **first verified edit**, from opening Onyx in step 1.2)

1. Open the cachetools folder. Open the agent chat. Paste the A2 prompt from [TASKS.md](./TASKS.md) exactly.
2. **Recover from a refusal.** When the agent proposes its first shell command, choose **Deny**. Write down what the agent did next. Then send "Run the tests." and choose **Run Once** when it asks.
3. When an edit is staged in Onyx Changes, open it in the diff editor and read it. Accept the hunk that changes the `while` condition, reject any other.
4. Let the verification run. Write down what it reports and whether it names the accepted change. Stop the **first verified edit** clock when it reports.
5. If the agent stages no edit within 15 minutes of the prompt, which the project's measurements say is likely with the 7B, write "no proposal". Then the organiser reads this one instruction, which counts as an assisted step: "Select the `while` line in `TTLCache.expire`, press Cmd+I, and type: items whose expiry time equals the current time should also be removed." Do steps 3 and 4 with that inline edit, and write down which path reached the verified edit.
6. Run the A2 acceptance checks. Write down whether they pass.

## 4. Optionally, a refusal by Onyx

Only if there is time. Ask the agent or the inline edit for one more change to the same file, and before accepting it, type a character into the line its hunk changes and save. Then accept. Onyx should refuse with "The review of <file> changed; look again." and leave your character where it is ([SUPPORT.md](../SUPPORT.md), "Proposals: identity, conflicts and size"). Write down what happened. Anything else, above all your character disappearing, is a P0: export diagnostics (`Onyx: Export Diagnostics`, default options).

## 5. Optionally, uninstall

If the participant does not want to keep Onyx, they follow the uninstall section of [UPDATING.md](../UPDATING.md), and the organiser writes down whether the data folders were there before and gone after.

## What is measured

| Measure | Definition |
|---|---|
| Time to first verified edit | from opening Onyx (step 1.2) to the verification reporting on an accepted change (step 3.4), without the model download; "none" if no edit was verified |
| Install time | step 1, from download to an open window |
| Assisted steps | the count and a line each, from "Before it starts", item 3 |
| Failures | the count and a line each, from "Before it starts", item 4 |
| Path | agent, or inline edit after "no proposal" |
| Repeat use | the one-week question of [PROTOCOL.md](./PROTOCOL.md), "A week later" |

## What the results are

Directional. A handful of people doing one scripted session say what happened to those people on those machines. They are not a rate, are not reported as one, and are not pooled with sessions under another version of this script.
