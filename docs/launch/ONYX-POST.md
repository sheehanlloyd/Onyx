# Onyx launch post (draft)

Draft, not approved (`docs/progress/owner-decisions.json`). Post only after the signed release is published and the links resolve. It sits beside [SHOW-HN.md](./SHOW-HN.md) and [THREAD.md](./THREAD.md), which are shorter forms for particular places; this is the long form for a blog or a repository announcement. Rules: [README.md](./README.md). Check every number against `docs/research/data/numbers.json` before use.

**Title:** Onyx: a local-first AI code editor, and what I measured about it

I built an AI code editor that runs its model on your own Mac, then measured it. The measurement is not flattering, so it goes first: on tasks taken from real commits, no model reproduced the author's change. 0 of 3,739 attempts. The agent's usefulness with small local models is not established, and the evidence so far leans the other way.

To check it without running a model, from a clone with Node 24 and nothing else installed:

    node test/onyx/lab/compare-protocols.mts

It prints two tasks side by side, the 7B's recorded run under the default protocol and under edit-first, from committed records. `node test/onyx/reproduce.mts` checks the whole report (it needs `pnpm install` once).

Onyx was built by its maintainer with substantial help from AI coding assistants (Claude). The maintainer set the direction and requirements, reviewed and accepted the changes, and is responsible for every claim made here.

Onyx is a fork of Code - OSS for Apple-silicon Macs. By default, models run through a local runtime on this machine (Ollama is the supported one), and there is no account. The idea I built around is that a small local model is an untrusted component, so the editor is the part you can check:

- What the model writes is a proposal. It reaches your editor buffer when you accept a hunk (a new file is created on disk at once), and the file on disk changes when you save, and it is placed only where its quoted text matches your file exactly, once.
- Every shell command asks before it runs. There is no "always allow", and a file in your repository cannot grant one.
- The design is tested by a written contract, a simulator and ten pre-registered hypotheses: two supported, one refuted, seven inconclusive. The report says which of them depend on how strictly the registered rule is read.

The one clear effect: the tool-call protocol decides whether the 7B model edits at all. Under the product's constrained envelope it staged an edit in 0 of 40 runs, against 15 of 40 for the version with no answer until an edit is staged. A staged edit is not a solved task. On original easy tasks scored by running tests, the 7B solved 0, 10 and 13 of 33 under the three protocols.

The default protocol is unchanged; for one request at a time, a 7B user can choose Try Edit-First for This Request. It rests on those 33 tasks only, one run each on one machine.

What this does not show: that anything holds on other hardware, on larger models or on LM Studio. One laptop, one runtime, four models from 1.5B to 14B, three repositories, one maintainer working with AI coding assistants (Claude). Seven hypotheses are inconclusive, several at a floor of zero successes.

Onyx is a banded stone. Its band is drawn in pencil, then ink, which is the whole idea of the editor.

Onyx is an experimental alpha. [Download link, once there is one.] Every number here comes from a committed file, and one command regenerates them with no model:

    node test/onyx/reproduce.mts

I would most like to hear from people who run local models daily about where the method is wrong.
