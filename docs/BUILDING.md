# Building from source



```bash
# Node 24.22.1 or a newer 24.x, and the pnpm that package.json pins.
# The repo's preinstall check refuses another major, an older 24.x, or npm.
git clone https://github.com/sheehanlloyd/Onyx.git && cd Onyx
corepack enable pnpm                      # ships with Node 24; reads the pin from package.json
GIT_LFS_SKIP_SMUDGE=1 pnpm_config_frozen_lockfile=true pnpm install --frozen-lockfile
pnpm run compile
./scripts/code.sh
```

Install frozen. An unfrozen `pnpm install` can rewrite `pnpm-lock.yaml` in place.

You also need a local model runtime. The supported one is Ollama with `qwen2.5-coder:7b` and `qwen2.5-coder:1.5b`, at the versions in [docs/SUPPORT.md](./SUPPORT.md). On first run Onyx probes the default local addresses for a runtime.

To build the application bundle yourself, `pnpm run gulp vscode-darwin-arm64-min` writes `../VSCode-darwin-arm64/Onyx.app`. It is not signed for distribution; do not hand it to someone else.
