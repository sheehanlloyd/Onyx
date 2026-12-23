# Security policy

> **Note:** the `SECURITY.md` in the repository root belongs to upstream Visual
> Studio Code and routes reports to the Microsoft Security Response Center. That
> is the right destination for vulnerabilities in VS Code itself. This file takes
> precedence on GitHub and covers Onyx's own code.

## Reporting a vulnerability

**Do not open a public issue for a security bug.**

Use GitHub's [private vulnerability
reporting](https://github.com/sheehanlloyd/Onyx/security/advisories/new) on
this repository. Expect an acknowledgement within a week. If a report is valid I
will tell you the fix timeline and credit you in the advisory unless you prefer
otherwise.

If the bug is in upstream VS Code rather than in Onyx code, report it to
[MSRC](https://msrc.microsoft.com/create-report) instead — they own that code and
have the resources to handle it. Onyx's own surface is the paths listed in
[`NOTICE.md`](../NOTICE.md); when in doubt, report to me and I will route it.

## Threat model

Onyx's security posture is different from a cloud AI editor's, and the
differences run in both directions.

**What being local removes.** Onyx has no vendor account, no server-side prompt
log, no retention policy to read, and no service of its own that your code is
sent to. The hosts it contacts, by default, are: model runtime endpoints (the
ones it discovers on `127.0.0.1` and the ones you configure); open-vsx.org and its file host, openvsx.eclipsecontent.org, when
you open the Extensions view, search it or install from it; and api.github.com
when you run `Onyx: Check for Updates`. The egress audit (`R-60`,
`test/onyx/run-egress-audit.mts`) recorded connections by host on the reference
machine, and found none to another host at startup or while the window was idle;
`docs/progress/production-readiness.md` has the table and says what the method
could not see. The audit was last run on 2026-12-18, on the packaged Onyx build of
`12c719ce566` (`docs/progress/egress-audit.json`). Code under `src/` has changed since that
build. In that run, it found no direct connection to a
non-loopback address in any phase (the hosts above were reached through the audit's proxy,
and no host outside that list in the default phases), and with the shipped defaults no request for
a JSON schema or a package record; each of those two went out only after its
opt-in was turned on. Opt-ins widen the list: an
endpoint on your network (`onyx.inference.allowLan`), a cloud-backed or unknown
runtime (`onyx.inference.strictLocal` off), a remote endpoint you configure, and
the agent's network tools (`onyx.agent.networkTools`); each sends prompts or
page requests to the host you chose.

**Signing in to GitHub is not signing in to Copilot.** The built-in Git and
GitHub features can ask you to sign in to GitHub. Onyx's product configuration
names no Copilot account address: the entitlement, token, managed-settings and
MCP-registry addresses that upstream's carries are empty, core skips each of
those requests when its address is empty, and the Copilot Free sign-up has no
address to send to. With a GitHub Enterprise sign-in, core derives those paths
on the enterprise server you configured instead.

**Two built-in extensions can reach other hosts, and are off until you turn
them on.** Both ship in upstream VS Code, and Onyx changes their defaults to off
(`json.schemaDownload.enable` and `npm.fetchOnlinePackageInfo`); a settings file
that sets either to `true` turns it back on, and then:

| Setting | Host | When it is contacted | What leaves the machine |
|---|---|---|---|
| `json.schemaDownload.enable` | the host of a `$schema` URL in a JSON file you open; `www.schemastore.org` for the schemas built in for `package.json`, `tsconfig.json`, `bower.json` and OpenAPI files | such a file is opened and its schema is not cached | the schema's URL, which names the host and the path; no file content |
| `npm.fetchOnlinePackageInfo` | `registry.npmjs.org` and `registry.npmjs.com` | package names are completed, hovered or resolved in a `package.json` | the name you have typed so far, in the search URL; for a hover or a version completion, the package name |

An earlier build contacted these hosts without the setting being on in some
paths (the registry search and `npm view`); that was a defect, and every online
path now checks the setting. `test/onyx/run-egress-audit.mts` records both
features with the defaults and with the settings on, and the second recording is
what shows the first one is not blind. It sees the host of each connection, not
the content, so the "what leaves" column comes from the extensions' code, not
from a capture. With the JSON setting on, opening a `package.json` also asks
`www.schemastore.org`, so the npm phase of that audit allows it.

**Extensions are code you install.** They come from Open VSX over HTTPS. This
build cannot verify an extension's signature (the verifier is not
redistributable), there is no malicious-extension blocklist, and an extension
runs with your permissions and can make its own network requests. Onyx's
approval and staging gates do not cover an extension's own behaviour.

**What that does and does not establish.** With the default settings, Onyx sends
prompts only to a runtime on this machine, and only for models that runtime
identifies and reports as ones it runs itself; it does not use a model the
runtime reports as cloud-backed, a server that does not say what it is, an
endpoint on the internet, or (without a separate opt-in) one on your network.
The location fixtures and R-17 test these rules. All of it rests on what the
runtime reports. Onyx cannot establish what a runtime, or
anything between Onyx and it, does with a request after receiving it, and a
loopback address is evidence of where a request was sent and of nothing else.
The "Where inference happens" section of [docs/SUPPORT.md](../docs/SUPPORT.md) lists exactly which fields are read.

**What being local does not remove.** Onyx runs a language model's output against
your machine, and a model is not a trusted party:

- **A model can propose a destructive command.** The terminal tool asks before
  each invocation (tests R-01 to R-04), with Run Once or Deny, and an answer covers that one
  invocation: its exact command bytes, its working directory and its timeout.
  There is no "for this session" and no "always" in this release. Nothing a
  repository contains confers authority: a `terminalAllowlist` in
  `.onyx/config.json` is read as suggestions, a check task named there asks
  before each run, and Workspace Trust changes none of this. The
  commands in the pipeline, including the ones inside substitutions and
  subshells, are classified by their executable and arguments as destructive,
  privilege, remote code, network egress, persistence or unseen code, and each
  finding is named in the dialog as what the command looks like. The classifier
  is a set of patterns that is meant to over-warn rather than under-warn,
  including on quoted strings and comments, because a parser gap is an evasion
  path; it has not been shown to cover all shell syntax. It warns; it does not decide, and a command it is
  silent about has not been shown to be harmless. It is an honesty mechanism
  for the approval prompt, **not a sandbox**: a shell command can hide its intent, the dialog cannot show what
  a script it starts will do, and you are the last line of defence. Read what
  you approve.

- **An approved command runs as you.** It is started with `/bin/sh -c` in the
  workspace folder, or in a directory inside it that the model named and the
  dialog showed, with your user's permissions. The limits Onyx puts on it are
  these:
  - It is killed, with its whole process group, when its timeout passes
    (60 seconds unless the model asks for more, 10 minutes at most), when you
    stop it, when the window closes, and when Onyx's runtime process ends. A
    process that deliberately leaves its group (`setsid`, a daemon) is not
    reached. If the window crashes instead of closing, the timeout is what
    ends the command.
  - Its output is bounded on the way in: the first and last parts are kept,
    200,000 characters at most, of which the model sees 12,000; the rest is
    counted and discarded. What the command writes to disk is not bounded.
  - Environment variables whose names contain `TOKEN`, `SECRET`, `KEY`,
    `PASSWORD` or `CREDENTIAL` are not passed to it, unless you turn on
    `onyx.terminal.passEnvironment` (a user setting; a workspace cannot set
    it). This is defense in depth only. A credential under another name, in a
    file such as `~/.aws/credentials` or `~/.npmrc`, in your keychain or behind
    a credential helper is as reachable as it is from any shell you open.
  - There is no sandbox, no network restriction and no file-system
    restriction. The working directory is where the command starts, not a
    boundary on what it can touch.
  - On Windows, commands are refused: there is no tested way to end a process
    tree there in this release, so nothing is started.

- **A model can propose a bad edit.** The agent's `editFile` tool does not write to
  disk: edits are staged into a review surface where you see each hunk and accept
  or reject it, and accepting edits the open buffer, which reaches disk when you
  save. (The terminal tool, once you approve a command, can change files.) If the
  underlying file changed while an edit was staged, a hunk is found again by its
  own lines or becomes a conflict that is not applied; a strict matcher refuses to
  guess placement. Conflicts are kept across a reload. Stop cancels a stage that
  has not yet published its proposal. A path whose real location cannot be
  resolved is refused, so the agent's file tools refuse virtual workspaces.

- **Content you feed the model is untrusted input.** Retrieved files, indexed
  documentation, and command output can all contain text aimed at steering the
  model. Onyx's mitigation is structural: the model cannot act without a tool
  call, and the consequential tools are gated behind human approval. Workspace
  context goes into the user message, labelled as data gathered by Onyx, and
  repository strings in it are reduced to one sanitised line each; that removes
  system-role authority and line structure, and does not stop a model from
  obeying an instruction written in a file name. A tool call written as text runs
  only when it is the whole reply or an unfenced call that ends it; elsewhere it
  is shown with a note. Treat a repository you did not write like a web page you
  did not write.

- **Model weights are code you are choosing to trust.** Onyx does not verify what
  you pull from a model registry, any more than your package manager verifies the
  intent of a dependency. Get weights from sources you trust.

**Local endpoints are unauthenticated.** Ollama and LM Studio listen without
authentication by design. Onyx defaults to loopback addresses. If you point it at
a runtime on your network, anything on that network can use that runtime too —
that is a property of the runtime, not of Onyx, but it is worth knowing before
you change the default.

**An endpoint's API key is kept in the system's secret storage**, not in
`settings.json`. Set it with `Onyx: Set Endpoint API Key`. A key that an earlier
build let you write into `onyx.endpoints` is moved to the secret storage and
removed from the setting the next time Onyx reads its endpoints; if the setting
cannot be rewritten, the key stays in plain text in `onyx.endpoints`, keeps
working, and Onyx shows a warning once a session with an **Open User Settings
(JSON)** button. While Onyx
runs, the key is in memory, and it is sent to the endpoint you configured as a
bearer token on each request.

**`Onyx: Export Diagnostics` writes a file and uploads nothing.** By default the
bundle says what happened and how long it took, and carries none of the
content: prompt text, tool parameters and results, command text and output,
file paths, run titles and log messages are replaced by their lengths. You can
opt in to that content; read the bundle before you send it to anyone if you do.
Redaction is pattern-based: it covers configured endpoint API keys (including
short ones, by whole-token match), credential query parameters and headers
(`Authorization`, `x-api-key`, `Cookie`, any query name containing key, token,
secret, password, signature or credential), and the credentials inside a URL.
A credential in a shape none of those patterns knows, inside content you opted
in to, can still leave, and the broad query-name rule also redacts innocent
parameters. Fields are an allowlist: a field the exporter has not heard of is
left out (`OnyxDiagnosticsExport` tests). Names are kept as they are (tool names, model ids, runtime names,
statuses), so a model you named after a client is in the bundle under that name.

## Supported versions

Onyx is a single-developer project without a release train. Security fixes land
on `main`. If you are running a build, rebuild from `main`.
