## Measure before you trust

**Rockling: Measure This Model** runs a short set of probes against the model on this machine: whether its tool calls arrive on the tool channel, whether the runtime holds a schema, how much context it really keeps, whether it honours an output cap and a stop sequence, and how fast it is.

The result is a datasheet, kept on this machine. Each line leads with its mark: ● measured and passed, ○ measured and failed, ◌ not measured. The harness uses what was measured and labels what it still takes from defaults.

A datasheet is used until the model's weights or the runtime's version change.

## Then tune

- Pick **Auto** in the model picker and Rockling routes each request to a local model, using what was measured on this machine.
- **Manage Models** compares each model's memory needs with this machine's memory.
- Set `onyx.verification.task` to `build` or `test` and Rockling runs your project's own checks after the agent edits code.
