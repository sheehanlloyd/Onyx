# Thread (draft)

Draft, not approved. Eight posts. Numbers point to committed files; the base for the links is the repository at the release tag. Check each number against `docs/research/data/numbers.json` before use.

**1.**
I built a local-model code editor and then measured it. On real tasks from its own git history, no attempt reproduced the author's change: 0 of 3,739 attempts across every campaign (0 of 3,379 without two superseded campaigns). Here is what I built, what I measured, and why I am publishing it anyway.
→ docs/research/REPORT.md

**2.**
It is a fork of Code - OSS (the open-source base of VS Code) for Apple-silicon Macs. By default models run through a local runtime; Ollama is the supported one. The premise: a small local model is an untrusted component, so the editor around it has to be the part you can check.

**3.**
So an edit is a proposal until you accept it, per hunk, and it is placed only where its quoted text matches your file exactly, once. I tested the alternative, a fuzzy applier, and report it as an observation (H-3 is inconclusive read strictly): it placed 28.7 points more edits, and 53.8% of attempts under it ended silently wrong. Exact-or-refuse had 26.9% silently wrong under the same definition.
→ docs/research/results/2026-11-22-edit-mechanisms/

**4.**
Every shell command asks before it runs. There is no "always allow", and a repository file cannot grant one. The harness has a written contract of fourteen invariants and a simulator that attacks them: 50,000 of 50,000 seeded episodes without a violation on the second run, and 37 of 41 test-only mutants killed at a seed, 4 only by scripted scenarios, so H-1 is not supported as registered.
→ docs/research/results/2026-11-22-assurance/

**5.**
The unflattering part. In the campaign that compared edit protocols, the constrained-envelope runs (four configurations of 80, one with the product's configuration hash) produced no edit entry in 320 agent runs on real tasks; in 18 the edit call was rejected for its arguments. Of the ten registered hypotheses, two are supported, one is refuted and seven are inconclusive (H-1, H-3 and H-5 read strictly; Errata 1 and 2). Those campaigns predate harness changes of 2026-11-26 and 2026-12-01; the Amendment 6 campaigns ran after them (REPORT.md, section 6.13).
→ docs/progress/L13.md · docs/research/REPORT.md

**6.**
With temperature 0 and a fixed seed, 160 of 160 repeated agent runs on a local runtime were identical, on one machine, in runs of two or three turns with no edit proposed. The first attempt at that study failed, 146 of 160, and the cause was a bug in my own harness that the study found.
→ docs/research/results/2026-11-22-determinism-2/

**7.**
One machine, four models from 1.5B to 14B, three repositories (two of real commits, one of original tasks with tests), one maintainer working with AI coding assistants (Claude). I have not measured any model larger than 14B. If you run local models on a Mac and want to try it or tear the method apart: the supported matrix and the commands for the report's numbers are here.
→ [release link] · docs/SUPPORT.md · docs/research/REPRODUCE.md

**8.**
The reruns after the harness changes, on original easy tasks scored by running tests: the 7B solved 0, 10 and 13 of 33 under the product's protocol and two alternatives, the 14B 14, 16 and 13. Which protocol is better is inconclusive at a floor, and the product keeps its default.
→ docs/research/REPORT.md, section 6.13
