# shared-feature-flags-data-access

`FLAGS_FILE`: the content of the published `data/flags.json`, as a promise the shell binds (`libs/website/shell`). A feature reads it with the flags it declares and `isOn` from `@detour/shared/feature-flags/domain`. It never rejects: `undefined` when there is no file, which gives every flag its fallback. Without the shell, there is no file. See [docs/feature-flags-plan.md](../../../../docs/feature-flags-plan.md).
