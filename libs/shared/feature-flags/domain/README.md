# shared-feature-flags-domain

The rule of feature flags ([docs/feature-flags-plan.md](../../../../docs/feature-flags-plan.md)). Plain TypeScript: no Angular, Leaflet or HTTP (see [docs/technical-readme.md](../../../../docs/technical-readme.md)).

- **Two kinds of flags.** `releaseFlag(name)` hides a feature until it is ready: off unless `flags.json` says on. `killSwitch(name)` turns a live feature off in an emergency: on unless `flags.json` says off. `name` is the flag's name in Directus and in `flags.json`.
- **The rule**, `isOn(flag, flagsFile)`, says whether the feature a flag guards is on. `flagsFile` is the content of `flags.json`, `{"<name>": true | false}`, or `undefined` when it could not be read. Only a `true` or `false` under the flag's name counts. A missing flag, any other value, or no file gives the flag its fallback. Flags in the file that nobody asks about are ignored.

Only the rule lives here. Each flag is declared in the domain lib of the scope that uses it, and the shell hands `flags.json` on without knowing the flags (decision 8 of the plan), so adding a flag affects only its scope.

Run `pnpm nx test shared-feature-flags-domain` to execute the unit tests.
