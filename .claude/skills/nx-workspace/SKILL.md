---
name: nx-workspace
description: Explore Détour’s Nx projects, targets and dependencies, or diagnose a failing Nx task.
---

# Explore the workspace

Run from the repository root with Node 24 and the pnpm version in package.json.

1. Find the owning project with `pnpm nx show projects --json`. Filter by target with `pnpm nx show projects --withTarget test`.
2. Run `pnpm nx show project <name> --json` for its root, tags and resolved targets, including inferred tasks. Check target inputs, outputs and dependencies before choosing a task.
3. For dependency questions, use `pnpm nx graph --file=workspace/graph.json` after creating the ignored workspace directory. Inspect the relevant entries under `graph.dependencies`. For deployment questions, also read docs/ci.md.
4. For failures, reproduce the smallest failing target from docs/verification.md. Check the first failing dependency and its output. Use the Nx MCP CI tools when available for remote failures.

If the daemon or plugin worker reports a socket permission error, retry the same command with `NX_DAEMON=false NX_ISOLATE_PLUGINS=false` in that shell. Keep normal defaults for other environments. For unfamiliar options use `pnpm nx <command> --help` and consult nx_docs when available.
