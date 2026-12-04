# Video script (plan)

**This is a plan for a recording that does not exist yet.** No take has been made. None of the timings below was observed, and the plan does not say what the take will show: that depends on what the model does on the day.

Intended length 60 to 90 seconds, one take of one real task on the signed release build, recorded by the owner. If a wait is shortened, a caption states the real figure ("cut: 40 s"). A timer is visible.

**On-screen caption, bottom left:** `<Mac model, memory> · Ollama <version> · qwen2.5-coder:7b · real time`

Fill the bracketed parts from the machine the video is recorded on.

| Time (target) | Picture | Voice |
|---|---|---|
| 0:00 | The editor, title bar showing "Experimental Alpha". | "This is Rockling, a fork of Code - OSS, the open-source project behind VS Code. This is a [Mac model] with [memory], Ollama [version], and a seven-billion-parameter model, qwen2.5-coder." |
| 0:10 | A small repository open (pilot repository A). The agent chat. The prompt of pilot task A2 is typed in full. | "One real task: a bug fix in a small repository. The timer is real." |
| 0:18 | The control plane: the tool calls the agent makes, as they happen. | "The control plane lists the tool calls as they happen." |
| 0:30 | If a proposal appears: it opens in the diff editor. | "It proposes an edit. Nothing has been written to my file yet." |
| 0:40 | One hunk is accepted (and one rejected, if the proposal has two). | "I accept this hunk. Only an accepted hunk is written." |
| 0:48 | The approval dialog for the test command: the command, the folder, the timeout, Run Once and Deny. Run Once is clicked. | "It wants to run the tests. The command asks before it runs." |
| 0:58 | The verification line on the timeline, whatever it says. | "This is the verification status for the file I accepted. It says 'verified' only when diagnostics arrived after my acceptance and reported no problems; otherwise it says 'not checked'." |
| 1:05 | The README's Research section, scrolled to the first finding. | "Now the part most demos leave out. The research section reports that no attempt reproduced the author's change in the campaigns so far. The figures are in the report as of the recording date. This take took [N] attempts." |
| 1:18 | Three links on screen: the release, docs/SUPPORT.md, docs/research/REPORT.md. | "What is supported, the tool list and the raw results are linked below." |

## Notes for the recording

- **Count the attempts and say the number.** Record how many attempts it took to get a take where the agent read the file and proposed an edit, and put that number in the 1:05 line. If no take succeeds in a reasonable number of tries, record the inline edit path instead (select the function, Cmd+I, the instruction) and say in the voice-over that the agent proposed nothing and this is the single-turn path.
- If the proposal has only one hunk, say "I accept it" and drop the rejection.
- Do not record against the mock runtime.
- Do not show a feature outside the supported workflow.
- Read the figures for the 1:05 line from `docs/research/REPORT.md` on the day, including any Amendment 6 results.
- Description text under the video: the Mac, the runtime version, the model and digest, the release link, `docs/SUPPORT.md`, `docs/research/REPORT.md`, and the raw benchmark report `docs/benchmarks/2026-11-24/report.json`.
