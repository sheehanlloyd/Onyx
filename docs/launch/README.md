# Launch material (E3): drafts

Drafted on 2026-11-22 and revised on 2026-12-01 to match the corrected research tallies and the wave-1 behaviour changes. These are drafts. No owner approval is recorded in `docs/progress/owner-decisions.json`, and this repository does not record whether anything was posted. Treat every figure in them as needing a check against `docs/research/data/numbers.json` and [docs/CLAIMS.md](../CLAIMS.md) before use.

| File | What it is |
|---|---|
| [VIDEO-SCRIPT.md](./VIDEO-SCRIPT.md) | A plan for a 60 to 90 second video. No recording exists |
| [THREAD.md](./THREAD.md) | A short thread; numbers point to committed files, to be checked before posting |
| [SHOW-HN.md](./SHOW-HN.md) | A Show HN post that leads with one measured result and the command that checks it |

Rules these drafts follow, and that an edit must keep:

- No "from scratch": it is a fork of Code - OSS and says so in the opening lines.
- No novelty words, and no superlatives. The owner has not approved any (DEC-09 is open), and `docs/research/RELATED.md` lists related work for the techniques it covers.
- No feature montage and no predictions about stars or adoption.
- A quoted number should link to the committed file that holds it. If a number changes in `docs/research/data/numbers.json`, change it here. The drafts have not been checked against this rule beyond the entries in [docs/CLAIMS.md](../CLAIMS.md).
- The unflattering result is the lead, not a footnote.
- All campaign figures predate the harness changes of 2026-11-26 and 2026-12-01. Campaigns under Amendment 6 of the pre-registration are running; their results belong in `docs/research/REPORT.md`, and no draft states one until it is there.
- Links assume the repository's current name. A rename is planned; redo the links and the name after it, and add "formerly Lodvane" only then.
- Nothing is posted before a signed release exists and its links resolve.

## Repository description and social card: proposal

These are proposed texts only. No repository setting was changed and no image was regenerated; the owner applies them, if wanted, after the rename.

| Where | Proposed text |
|---|---|
| GitHub repository description | Experimental code editor for macOS, a fork of Code - OSS. Agent edits are staged for review and shell commands ask first. Models run through local runtimes by default. Alpha, not released. |
| Social card (text on the image) | Lodvane, experimental alpha. A fork of Code - OSS for local coding models. Edits are proposals until you accept them. |

The current description and card say that every model runs on your machine. That is not what the product does when an opt-in is set (`onyx.inference.allowLan`, `onyx.inference.strictLocal`, `onyx.agent.networkTools`), so the proposals say "by default".
