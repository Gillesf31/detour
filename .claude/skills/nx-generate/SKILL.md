---
name: nx-generate
description: Scaffold a project, library, component or other generated code in Détour with the installed Nx plugins.
---

# Generate code in Détour

1. Read docs/technical-readme.md and the relevant product or design docs in AGENTS.md. Start with the smallest failing test for the requested change.
2. Use the nx-workspace skill to inspect a nearby project with the same role. Check its name, root, tags and imports against eslint.config.mjs.
3. Discover installed generators with `pnpm nx list` and `pnpm nx list <plugin>`. Read the plugin's PLUGIN.md if present and check `pnpm nx g <plugin>:<generator> --help` for required arguments and defaults.
4. Preview the command with `--dry-run --no-interactive`. For a screen, use a feature library under `libs/website/<scope>/feature-*` with both scope and type tags. Check paths, public exports and workspace edits before running the same command without `--dry-run`.
5. Inspect the diff and untracked files. Verify the resolved targets and run the relevant checks in docs/verification.md. Fix boundary failures by moving code.
