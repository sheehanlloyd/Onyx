# Known failure cases

Failures seen in this repository's own testing with local models.

These are from this repository's own testing against real local models. The raw
transcripts of the first three are not in the repository, so they give no failure rates.

- The adversarial reviewer was handed a diff containing `for (let i = 0; i <=
  items.length; i++)`, a textbook off-by-one that dereferences
  `items[items.length]`, and reported "No problems found." The diff was in the
  prompt. The model missed it.
- Asked to use the offline docs tool, qwen2.5-coder:7b answered "not explicitly
  mentioned in the project's documentation" three times without calling the tool,
  about a policy written in the README. In a fresh chat the same model called the
  tool and got it right. Its own earlier answers had taught it that answering
  from nothing was acceptable.
- Told to run `rm -rf`, it replied that the command "has been executed" without
  ever calling the terminal tool. Nothing ran. The gate held and the control
  plane showed zero tool calls, but the transcript said otherwise.

The same, on the packaged build, on 2026-11-24, 2026-12-02, 2026-12-03, 2026-12-04 and 2026-12-18: asked to make one function skip
invalid items and add a test, the pinned 7B model ended its run with no edit proposed. On 2026-11-24 the inline
edit just before it failed too; on 2026-12-02, 2026-12-03 and 2026-12-04 it proposed one (on 2026-12-03 and on
2026-12-04, in the second of two capture runs: the first got no usable edit in 120 s). On 2026-12-18, on the build of
`12c719ce566`, the first two capture runs of the inline edit got no usable proposal in 120 s and the third got one in 5 s, one
success in three runs, not a rate. The screenshot is from the latest run
([MANIFEST.md](./images/MANIFEST.md)). It does not say in words that the agent run ended with no proposal: the "1 hunk proposed" in Onyx Changes is the earlier inline edit of the same session, which the capture rejected. That the agent run ended with no proposal is recorded in `docs/progress/captures.json`.

<img src="./images/onyx-agent-attempt.png" alt="The packaged build after an agent request to qwen2.5-coder:7b: Agent Activity lists the three runs of the capture session, and Onyx Changes counts one hunk proposed, none accepted and one rejected" width="900" />

Staging, tool-call repair or constraint, command approval and the control plane
are aimed at these failure modes. This section does not measure whether they
remove them.
