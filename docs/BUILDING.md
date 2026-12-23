# Building from source

Onyx builds on Apple-silicon Macs. These commands were checked on 2026-12-23 from a fresh worktree of `main` at `11f5765fc2f`, on an Apple M4 Pro with macOS 26.5.1: the install and the compile passed. The launch and the packaging steps were not run that day, because both download Electron and the built-in extensions (below); they ran on the same machine for the records of 2026-12-18.

## Prerequisites

| Needs | Pinned or required | Version that built it on 2026-12-23 | Check |
|---|---|---|---|
| An Apple-silicon Mac | arm64 | Apple M4 Pro, macOS 26.5.1 | `uname -m` prints `arm64` |
| Xcode or the Command Line Tools (C and C++ compiler for the native modules) | any recent | Xcode 26.6, Apple clang 21.0.0 | `clang --version` |
| Python 3 (node-gyp uses it to build native modules) | any recent 3.x | 3.14.7 | `python3 --version` |
| Git | any recent | 2.51.0 | `git --version` |
| Node.js | 24.22.1 or a newer 24.x (`.nvmrc`) | 24.22.3 | `node --version` |
| pnpm | 12.16.0 (`packageManager` in `package.json`) | 12.16.0, through corepack | `pnpm --version` prints `12.16.0` |

Git LFS is not needed for a build: the install below skips LFS files. The repository's preinstall check refuses another Node major, an older 24.x, npm, and a pnpm of another major or older than the pinned one, and says which.

## Install and compile

```bash
git clone https://github.com/sheehanlloyd/Onyx.git && cd Onyx
corepack enable pnpm                      # ships with Node 24; reads the pin from package.json
pnpm --version                            # must print 12.16.0
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run compile
```

`corepack enable pnpm` puts a `pnpm` next to `node`. If another `pnpm` comes first on your `PATH` (a Homebrew one, for example), `pnpm --version` prints its version instead, and the install is refused if that version is of another major or older; put Node's directory first. Install frozen: an unfrozen `pnpm install` can rewrite `pnpm-lock.yaml` in place. On 2026-12-23 the install took 43 seconds and the compile 16 seconds on the machine above; both exited 0 and left the working tree unchanged.

## Run it

```bash
./scripts/code.sh
```

The first run downloads Electron and the built-in extensions into `.build/` (`build/lib/preLaunch.ts`), so it needs a network connection once.

You also need a local model runtime. The supported one is Ollama 0.33.0 with `qwen2.5-coder:7b` and `qwen2.5-coder:1.5b`, at the digests in [SUPPORT.md](./SUPPORT.md#supported-matrix). On first run Onyx probes the default local addresses for a runtime. Other runtimes are experimental ([SUPPORT.md](./SUPPORT.md#experimental-runtimes-and-models-not-supported)).

## Package it

```bash
pnpm run gulp vscode-darwin-arm64-min
```

This writes `../VSCode-darwin-arm64/Onyx.app` and also downloads Electron if it is not already cached. It is not signed for distribution; do not hand it to someone else. A release is built, signed and notarized by the `Onyx release` workflow ([RELEASING.md](./RELEASING.md)).
