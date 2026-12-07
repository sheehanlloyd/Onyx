# Show HN (draft)

Draft, not approved (`docs/progress/owner-decisions.json`). Post only after the signed release is published and the links resolve.

**Title:** Show HN: Onyx, an experimental local-model code editor, and 0 of 3,739 task attempts that reproduced the author's change

**URL:** the repository

**Text:**

Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). It is a fork of Code - OSS (the open-source base of VS Code) for Apple-silicon Macs that uses coding models through local runtimes, Ollama being the supported one. The design premise is that a small local model is an untrusted component (docs/DESIGN.md). I then measured it, and the headline measurement is not flattering, so I will lead with it. To check it without running a model, from a clone with Node 24 and nothing else installed:

    node test/onyx/lab/compare-protocols.mts

It prints two tasks side by side, the 7B's recorded run under the default protocol and under edit-first, from committed records. `node test/onyx/reproduce.mts` checks the whole report.

On tasks taken from real commits of two repositories, no attempt reproduced the author's change in any campaign: 0 of 3,739 attempts (0 of 3,379 without two superseded campaigns), across three models of 7B and under in the campaigns on real commits. In the campaign that compared edit protocols, the constrained-envelope runs (four configurations of 80 runs each, one with the product's configuration hash) produced no edit entry in 320 runs, and in 18 the edit call was rejected for its arguments. Those campaigns predate harness changes of 2026-11-26 and 2026-12-01. The Amendment 6 campaigns of 2026-12-02 ran after them, on original tasks scored by running tests; their results, including a 14B model, are in REPORT.md, section 6.13. You can check the numbers in the report against the committed raw data:

    node test/onyx/lab/make-report.mts --check

On the original easy tasks scored by running tests, the 7B solved 0, 10 and 13 of 33 under the product's protocol and two alternatives, and the 14B 14, 16 and 13 (docs/research/REPORT.md, section 6.13). A staged edit is not a solved task.

The default protocol is unchanged; for one request at a time, a 7B user can choose Try Edit-First for This Request, which rests on those 33 tasks only, one run each on one machine.

What the editor does is narrower:

- A model's edit is a proposal until you accept it, per hunk, and is placed only where its quoted text matches your file exactly and once. I compared that with a fuzzy applier on the same model output (an observation; H-3 did not reach its registered sample and is inconclusive read strictly): the fuzzy one placed 28.7 points more edits, and 53.8% of attempts under it ended silently wrong. Exact-or-refuse had 26.9% (350 of 1,301) silently wrong under the same definition (docs/research/results/2026-11-22-edit-mechanisms/).
- Every shell command asks before it runs, with Run Once or Deny. There is no "always allow", and a repository file cannot grant one (tests R-01 to R-04 in docs/SUPPORT.md).
- The agent loop has a written contract of fourteen invariants and a deterministic simulator with an adversarial model, a user who edits mid-run and a faulty environment. On its second run, 50,000 of 50,000 seeded episodes ran without a violation; the first run printed two, which I judged to be the rig's. Of 41 test-only mutants, 37 were killed at a seed of the registered campaign and 4 only by scripted scenarios, so H-1 is not supported as registered. The mutants and the checkers were written by the same authors.
- With temperature 0 and a fixed seed, 160 of 160 repeated agent runs on Ollama were identical, on one machine, in runs of two or three turns in which no edit was proposed. The first run of that study got 146 of 160, and the cause was a defect in my harness that the study found.

Ten hypotheses are registered in docs/research/PREREGISTRATION.md, with its amendments. Two are supported, one is refuted and seven are inconclusive (H-1, H-3 and H-5 read strictly against their registered samples; Errata 1 and 2), several at a floor of zero successes. The outcomes are in docs/research/REPORT.md. Related work, with the sources read and the dates, is in docs/research/RELATED.md; some entries were read as abstracts only and are marked.

Limits you should know before trying it: one machine (an M4 Pro with 24 GB), one maintainer working with AI coding assistants (Claude), four models from 1.5B to 14B, three repositories (two of real commits, one of original tasks with tests). I have not measured any model larger than 14B. LM Studio is benchmarked but was in none of the research campaigns. macOS on Apple silicon only. It is an experimental alpha and says so in its title bar. The repository has a capture of what the application sent over the network on the reference machine and what that capture could not see (docs/progress/production-readiness.md); .github/SECURITY.md lists the hosts the application can contact and the opt-ins.

Being a fork has costs, listed in docs/DESIGN.md, among them that extensions come from Open VSX and that extension signatures are not verified (docs/SUPPORT.md).

I would most like to hear from people who run local models daily: where the method is wrong, and what happens with a model I could not fit.

Download, supported matrix and tool list: [release link], docs/SUPPORT.md
