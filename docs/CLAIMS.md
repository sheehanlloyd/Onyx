# Claims ledger

Each entry is a strong public statement that remains in a document, the sentence as it appears there, and the record or test that supports it. `test/onyx/checks/claims-ledger.test.mts` fails when a listed sentence no longer appears in its file, or when a path named under Support does not exist. It compares sentences after collapsing runs of white space, so a line wrap does not matter, and it matches the sentence as a substring of the file.

What the check does not do: it does not run the named test or read the named record, and it does not decide whether the record supports the sentence. A sentence that changes wording must be changed here too, and the support re-read by a person. Statements in `docs/research/` and the generated blocks of the README are not listed here; the report checker (`test/onyx/lab/make-report.mts --check`) covers the generated numbers there.

Format: a heading `C-nn`, a `File:` line, a `Support:` line of backticked repository paths, and the sentence in a `text` fence.

## C-01

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxTerminalApproval.test.ts`, `docs/SUPPORT.md`

```text
Every shell command the agent proposes asks before it runs, with Run Once or Deny.
```

## C-02

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSet.test.ts`

```text
It is placed only where its quoted text matches your file exactly, once; otherwise it is refused and your file is untouched.
```

## C-03

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSetService.test.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSet.test.ts`

```text
A model's edit is staged in Onyx Changes and is written to your file only when you accept a hunk.
```

## C-04

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxTerminalApproval.test.ts`

```text
There is no "for this session" and no "always" in this release, and nothing a repository contains can run a command
```

## C-05

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxTerminalApproval.test.ts`

```text
`Onyx: Show Terminal Approval History` lists past decisions, which are a record and never a permission.
```

## C-06

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/sim/onyxSim.test.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSetService.test.ts`

```text
Stop cancels a pending stage, and a dialog that Stop closed is not recorded as a denial.
```

## C-07

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxToolContract.test.ts`, `docs/progress/packaged-smoke-release.json`

```text
Core's own `editFile` and `rename` write without staging and are excluded from the agent
```

## C-08

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
By default (`onyx.inference.strictLocal`) Onyx uses a model only when the runtime identified itself and reports that it runs the model itself, and the address is this machine.
```

## C-09

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
It does not use a cloud-backed model even through a runtime on this machine, a server that does not say what it is, or an endpoint on the internet.
```

## C-10

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
An endpoint on your network needs its own opt-in (`onyx.inference.allowLan`)
```

## C-11

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
Onyx reports what it is told: its labels say what the runtime reported, not that the location was verified.
```

## C-12

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxVerification.test.ts`

```text
A clean edit to a clean file usually reads "not checked"
```

## C-13

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxVerification.test.ts`

```text
only when diagnostics for the file arrive after the acceptance and report no problems, or no new ones.
```

## C-14

File: `README.md`

Support: `src/vs/platform/onyxRuntime/test/node/onyxDocsIndexer.test.ts`

```text
The mirror is built from files already on disk; the tool makes no network request
```

## C-15

File: `README.md`

Support: `test/onyx/sim/baseline-exceptions.json`, `test/onyx/checks/module3-gate.test.mts`

```text
The table of baseline exceptions, `test/onyx/sim/baseline-exceptions.json`, is empty
```

## C-16

File: `README.md`

Support: `docs/benchmarks/2026-11-24/report.json`

```text
used the native tool-call channel in 0 of 6 requests
```

## C-17

File: `README.md`

Support: `docs/benchmarks/2026-11-24/report.json`, `docs/research/data/exact.json`

```text
No model reproduced a commit exactly.
```

## C-18

File: `README.md`

Support: `docs/benchmarks/2026-11-24/speculative.json`

```text
code went from 47.3 to 70.4 tok/s, **1.49x**
```

## C-19

File: `README.md`

Support: `docs/benchmarks/2026-11-24/report.json`

```text
the second runtime's version is null in the main report
```

## C-20

File: `README.md`

Support: `test/onyx/checks/c8-published-charts.test.mts`

```text
it does not check the plotted values, so a chart could disagree with its report without failing it.
```

## C-21

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxRepoBench.test.ts`, `docs/research/data/exact.json`

```text
Since 2026-12-01 a score of 1.0 means the proposed file equals the author's file once line endings are normalised, and any other proposal scores at most 0.99.
```

## C-22

File: `README.md`

Support: `test/onyx/checks/r43-provenance.test.mts`

```text
Each agent run journals a versioned trace header with the harness configuration hash
```

## C-23

File: `README.md`

Support: `NOTICE.md`, `REBASE.md`

```text
Onyx added no third-party dependency to the upstream set.
```

## C-24

File: `README.md`

Support: `REBASE.md`

```text
Onyx is a fork of [Code - OSS](https://github.com/microsoft/vscode) with the upstream history preserved.
```

## C-25

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxChatDefaults.test.ts`

```text
Both themes ship with high-contrast variants, pinned as the product defaults.
```

## C-26

File: `docs/SUPPORT.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxTerminalApproval.test.ts`

```text
Every shell invocation asks.
```

## C-27

File: `docs/SUPPORT.md`

Support: `docs/progress/packaged-smoke-release.json`

```text
Upstream's Agent Host is excluded.
```

## C-28

File: `docs/SUPPORT.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
Onyx reports what the runtime says about itself; it does not verify it.
```

## C-29

File: `docs/SUPPORT.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxContextBudget.test.ts`

```text
at four characters each, not counted by the model's tokenizer.
```

## C-30

File: `docs/SUPPORT.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSet.test.ts`

```text
An edit is placed exactly or not at all.
```

## C-31

File: `docs/SUPPORT.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSetService.test.ts`

```text
Several edits in one call are one proposal or none (C3).
```

## C-32

File: `docs/SUPPORT.md`

Support: `test/onyx/checks/r29-diff-performance.test.mts`

```text
This is not a linear-time diff and no such claim is made.
```

## C-33

File: `docs/SUPPORT.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxEditCertificate.test.ts`

```text
A certificate says what was checked. It does not say the edit is right.
```

## C-34

File: `docs/SUPPORT.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxVerification.test.ts`

```text
Results are not kept across a reload.
```

## C-35

File: `docs/SUPPORT.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxStreamEndings.test.ts`

```text
Tool arguments are checked before the tool is called.
```

## C-36

File: `docs/SUPPORT.md`

Support: `test/onyx/checks/r49-lab-campaign-app.test.mts`

```text
A packaged build refuses it whatever it asks for
```

## C-37

File: `.github/SECURITY.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxDiagnosticsExport.test.ts`

```text
`Onyx: Export Diagnostics` writes a file and uploads nothing.
```

## C-38

File: `.github/SECURITY.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxChatDefaults.test.ts`

```text
Both ship in upstream VS Code, and Onyx changes their defaults to off
```

## C-39

File: `.github/SECURITY.md`

Support: `extensions/npm/src/test/packageJSONContribution.test.ts`

```text
every online path now checks the setting
```

## C-40

File: `.github/SECURITY.md`

Support: `src/vs/platform/onyxRuntime/test/node/onyxCommandRunner.test.ts`

```text
A process that deliberately leaves its group (`setsid`, a daemon) is not reached.
```

## C-41

File: `.github/SECURITY.md`

Support: `docs/progress/D1.md`

```text
there is no malicious-extension blocklist
```

## C-42

File: `docs/UPDATING.md`

Support: `docs/progress/D3.md`

```text
It downloads nothing and installs nothing
```

## C-43

File: `docs/UPDATING.md`

Support: `test/onyx/run-replace-check.mts`

```text
Only a replacement and a rollback between two copies of the same build
```

## C-44

File: `docs/ROADMAP.md`

Support: `docs/research/PREREGISTRATION.md`, `test/onyx/sim/mutation-score.mts`

```text
37 of 41 mutants killed at a seed of the registered campaign and 4 only by scripted scenarios, so H-1 is not supported as registered
```

## C-45

File: `docs/progress/STATE.md`

Support: `docs/progress/gate-module-5.json`

```text
the Module 5 gate does not pass.
```

## C-46

File: `CITATION.cff`

Support: `docs/progress/owner-decisions.json`

```text
No binary release has been published, so this file gives no version or release date.
```

## C-47

File: `.github/SECURITY.md`

Support: `docs/progress/egress-audit.json`

```text
it found no direct connection to a
non-loopback address in any phase
```

## C-48

File: `README.md`

Support: `docs/images/MANIFEST.md`, `docs/brand/IDENTITY.md`

```text
Onyx Dark is a near-black and Onyx Light a warm stone, and both use one gold accent that marks what waits for your decision
```

## C-49

File: `README.md`

Support: `docs/research/results/2026-12-02-test-protocol/manifest.json`, `docs/research/results/2026-12-01-easy-tier/manifest.json`

```text
four models from 1.5B to 14B, and three repositories: two of real commits and an easy-tier repository of original tasks with tests
```

## C-50

File: `README.md`

Support: `docs/research/results/2026-12-02-test-protocol/campaign.json`

```text
the six of Amendment 6 ran on 2026-12-02 on build `9e0be2bcb1f`, which has those changes
```

## C-52

File: `docs/ROADMAP.md`

Support: `docs/naming/README.md`, `docs/TRADEMARK.md`

```text
**Waiting on the owner**: a clearance search by a person for the name Onyx (none has been done; other software already uses the name, among it an open-source AI platform and a macOS maintenance utility, and no rights in the name are claimed)
```

## C-53

File: `docs/launch/SHOW-HN.md`

Support: `docs/research/results/2026-12-02-test-protocol/manifest.json`

```text
four models from 1.5B to 14B, three repositories (two of real commits, one of original tasks with tests)
```

## C-54

File: `docs/launch/THREAD.md`

Support: `docs/research/results/2026-12-02-test-protocol/manifest.json`

```text
four models from 1.5B to 14B, three repositories (two of real commits, one of original tasks with tests)
```

## C-55

File: `docs/progress/STATE.md`

Support: `docs/research/results/2026-12-02-test-protocol/campaign.json`

```text
The six Amendment 6 campaigns ran on 2026-12-02 on build `9e0be2bcb1f`, which contains those changes
```

## C-56

File: `docs/SUPPORT.md`

Support: `docs/progress/extension-smoke.json`

```text
active on 2026-12-18, on the packaged Onyx build of `45e6120dd74`
```

## C-57

File: `docs/progress/production-readiness.md`

Support: `docs/progress/egress-audit.json`

```text
Each phase found no direct connection to a non-loopback address.
```

## C-60

File: `src/vs/workbench/contrib/onyx/browser/onboarding/onyxRuntimeStep.ts`

Support: `src/vs/workbench/contrib/onyx/common/onyxConfiguration.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`, `.github/SECURITY.md`

```text
By default, prompts go only to a runtime on this machine, and Onyx has no account. Onyx also contacts the endpoints you add, the extension gallery (open-vsx.org) when you open Extensions, and api.github.com when you check for updates; settings such as onyx.inference.allowLan send prompts further.
```

## C-61

File: `src/vs/workbench/contrib/onyx/browser/controlPlane/onyxEmptyState.ts`

Support: `src/vs/workbench/contrib/onyx/common/onyxConfiguration.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
By default, Onyx runs models on this machine.
```

## C-62

File: `src/vs/workbench/contrib/welcomeOnboarding/common/onboardingTypes.ts`

Support: `src/vs/workbench/contrib/onyx/common/onyxConfiguration.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
By default, prompts go only to a runtime on this machine, and there is no account to create.
```

## C-63

File: `src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.ts`

Support: `src/vs/workbench/contrib/onyx/common/onyxConfiguration.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
Models that run on your machine by default
```

## C-64

File: `src/vs/workbench/contrib/onyx/browser/agent/onyxChatAgent.ts`

Support: `src/vs/workbench/contrib/onyx/common/onyxConfiguration.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
Local AI agent — by default, inference runs on this machine
```

## C-65

File: `src/vs/workbench/contrib/onyx/common/onyxConfiguration.ts`

Support: `src/vs/workbench/contrib/onyx/common/onyxToolContract.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxToolContract.test.ts`, `docs/SUPPORT.md`

```text
Off by default, so the agent has no tool of its own for the web; a terminal command it proposes can still reach the network once you approve it.
```

## C-66

File: `src/vs/workbench/contrib/onyx/browser/diagnostics/onyxDiagnosticsExport.ts`

Support: `src/vs/workbench/contrib/onyx/common/onyxDiagnostics.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxDiagnosticsExport.test.ts`

```text
Stored endpoint API keys, credentials in URLs and tokens in the shapes Onyx knows are removed; a credential in another shape is not recognised, so read the file before you share it.
```

## C-67

File: `src/vs/workbench/contrib/onyx/browser/models/onyxMeasureModel.ts`

Support: `src/vs/workbench/contrib/onyx/browser/models/onyxMeasureModel.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxDatasheet.test.ts`

```text
About a minute of short requests, sent only to the model's own runtime.
```

## C-68

File: `extensions/theme-onyx/media/measure.md`

Support: `src/vs/workbench/contrib/onyx/common/onyxModelCatalog.ts`, `src/vs/workbench/contrib/onyx/browser/models/onyxModelLibrary.ts`

```text
**Manage Models** compares each model's memory needs with this machine's memory.
```

## C-69

File: `README.md`

Support: `docs/research/results/2026-12-02-test-protocol/manifest.json`, `src/vs/workbench/contrib/onyx/common/onyxConfiguration.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxInferenceLocation.test.ts`

```text
By default, models run on this Mac.
```

## C-70

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSetService.test.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxChangeSet.test.ts`

```text
What a model writes is a proposal, drawn in pencil, and reaches your file only when you accept a hunk.
```

## C-71

File: `README.md`

Support: `docs/ROADMAP.md`, `docs/RELEASING.md`

```text
There is no download yet.
```

## C-72

File: `README.md`

Support: `docs/SUPPORT.md`, `docs/research/results/2026-12-02-test-protocol/manifest.json`

```text
One reference machine, an Apple M4 Pro with 24 GB, with Ollama and two pinned models
```

## C-73

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/browser/models/onyxMeasureModel.ts`, `src/vs/workbench/contrib/onyx/test/browser/onyxDatasheet.test.ts`, `docs/research/results/2026-11-22-reference-measure/scorecard.md`

```text
Onyx measures the models you give it: a one-minute measurement on your Mac, then scores on tasks from your own git history.
```

## C-74

File: `README.md`

Support: `docs/research/REPORT.md`, `docs/research/data/numbers.json`

```text
With the editor's standard protocol the 7B staged an edit in 0 of 40 runs
```

## C-75

File: `README.md`

Support: `docs/ROADMAP.md`, `docs/research/REPORT.md`

```text
The agent's usefulness with small local models is not established.
```

## C-76

File: `README.md`

Support: `src/vs/workbench/contrib/onyx/test/browser/onyxVerification.test.ts`

```text
It means diagnostics for the file arrived after you accepted a hunk and showed no problems, or no new ones.
```

## C-77

File: `docs/launch/ONYX-POST.md`

Support: `docs/research/data/numbers.json`, `docs/research/REPORT.md`

```text
0 of 3,739 attempts.
```

## C-78

File: `docs/launch/ONYX-POST.md`

Support: `docs/research/REPORT.md`, `docs/research/PREREGISTRATION.md`

```text
two supported, one refuted, seven inconclusive
```

## C-79

File: `docs/launch/ONYX-POST.md`

Support: `docs/research/REPORT.md`, `docs/research/data/numbers.json`

```text
it staged an edit in 0 of 40 runs, against 15 of 40
```

## C-80

File: `docs/launch/ONYX-POST.md`

Support: `docs/research/REPORT.md`

```text
the 7B solved 0, 10 and 13 of 33 under the three protocols
```

## C-81

File: `README.md`

Support: `docs/research/REPORT.md`, `docs/research/data/numbers.json`, `docs/research/results/2026-12-02-test-protocol/results.jsonl`

```text
the 7B model passed the tests on 0 tasks with the editor's standard protocol, on 10 with repaired text and on 13 with edit-first
```

## C-82

File: `README.md`

Support: `docs/research/results/2026-12-02-test-protocol/results.jsonl`, `docs/research/results/2026-12-02-test-protocol/tasks.json`

```text
Those 13 span five of the eleven task families.
```

## C-83

File: `README.md`

Support: `docs/research/REPORT.md`, `docs/research/data/numbers.json`, `docs/research/results/2026-12-02-test-protocol/results.jsonl`

```text
The 14B model passed 14, 16 and 13.
```

## C-84

File: `README.md`

Support: `docs/research/REPORT.md`, `docs/research/data/numbers.json`

```text
0 of 3,739 attempts reproduced the author's change, counting two superseded campaigns.
```

## C-85

File: `README.md`

Support: `docs/research/REPORT.md`

```text
That score leaves open how many alternative fixes would have passed the tests.
```

## C-86

File: `README.md`

Support: `docs/research/REPORT.md`, `docs/ROADMAP.md`

```text
Neither study shows that the agent is useful with small local models.
```

## C-87

File: `docs/ROADMAP.md`

Support: `docs/research/REPORT.md`, `docs/research/data/numbers.json`, `docs/research/results/2026-12-02-test-protocol/results.jsonl`

```text
On the held-out half of the easy tier the 14B passed the tests on 14, 16 and 13 of 33 tasks under the three protocols.
```

## C-88

File: `.github/SECURITY.md`

Support: `test/onyx/checks/copilot-signin.test.mts`, `src/vs/workbench/services/accounts/browser/defaultAccount.ts`, `product.json`

```text
Onyx's product configuration
names no Copilot account address
```

## C-89

File: `src/vs/workbench/contrib/onyx/common/onyxEditFirst.ts`

Support: `docs/research/results/2026-12-02-test-protocol/outcome-A6.6.json`, `docs/research/REPORT.md`, `src/vs/workbench/contrib/onyx/test/browser/onyxEditFirst.test.ts`

```text
On this project's 33 held-out tasks, qwen2.5-coder:7b solved 0 with the default protocol and 13 with edit-first, on one machine.
```

## C-90

File: `docs/SUPPORT.md`

Support: `docs/research/results/2026-12-02-test-protocol/outcome-A6.6.json`, `docs/research/results/2026-12-02-test-protocol/manifest.json`

```text
on this project's 33 held-out tasks the 7B solved 0 with the default protocol and 13 with edit-first, one run each on one machine
```

## C-91

File: `docs/SUPPORT.md`

Support: `docs/research/results/2026-11-21-datasheets/summary.json`, `src/vs/workbench/contrib/onyx/common/onyxHarnessConfig.ts`

```text
The 7B's default is the constrained envelope: its datasheet measured no valid native tool call in five and a runtime that enforces a schema.
```

## C-92

File: `docs/SUPPORT.md`

Support: `docs/research/results/2026-12-02-test-protocol/outcome-A6.6.json`

```text
The 14B solved 14 under the constrained envelope and 13 with edit-first
```

## C-93

File: `README.md`

Support: `docs/research/results/2026-12-02-test-protocol/outcome-A6.6.json`, `docs/SUPPORT.md`, `src/vs/workbench/contrib/onyx/test/browser/onyxEditFirst.test.ts`

```text
The default protocol is unchanged; for one request at a time, a 7B user can choose Try Edit-First for This Request.
```

## C-94

File: `README.md`

Support: `docs/research/results/2026-12-02-test-protocol/outcome-A6.6.json`, `docs/research/results/2026-12-02-test-protocol/manifest.json`

```text
on this project's 33 held-out tasks the 7B solved 0 with the default protocol and 13 with edit-first, one run each on one machine
```

## C-95

File: `docs/ROADMAP.md`

Support: `docs/SUPPORT.md`, `src/vs/workbench/contrib/onyx/test/browser/onyxEditFirst.test.ts`

```text
The default protocol is unchanged, and for one request at a time the 7B can be run with edit-first through Try Edit-First for This Request
```
