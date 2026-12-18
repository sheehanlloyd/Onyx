---
name: release-preflight
description: Run the full Onyx pre-release verification
when-to-use: Before building a DMG or calling a milestone done
tools: terminal, docs
---

1. Gates, in order: `pnpm run typecheck-client`, `pnpm run valid-layers-check`, `pnpm run oxlint src/vs/platform/onyxRuntime src/vs/workbench/contrib/onyx test/onyx`, `pnpm run stylelint`, `./scripts/test.sh --grep Onyx`.
2. Run the end-to-end suite against the mock runtimes: `node test/onyx/run-e2e.mts` — every check must pass. It refuses to start if a real runtime holds :11434 or :1234 (LM Studio) — stop those first, or set `ONYX_MOCK_PORT` / `ONYX_MOCK_LMSTUDIO_PORT`.
3. Follow "Each release" in docs/RELEASING.md step by step, including the clean-install run on a fresh macOS user account (docs/RUNBOOK-clean-install.md); do not skip the fresh-profile checks (onboarding starts on "Connect a Local Runtime", no other vendor's assistant anywhere).
4. Check all four themes — Onyx Dark, Onyx Light, and both High Contrast variants — on the control plane, chat, inline edit and the empty states.
5. Confirm REBASE.md still lists every touched upstream file, and docs/ROADMAP.md matches reality.
