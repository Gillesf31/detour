# shared-theme

Light or dark, for the whole site; see [docs/technical-readme.md](../../../docs/technical-readme.md#light-and-dark).

- `Theme`: the effective `scheme` (`'light'` or `'dark'`) as a signal, the visitor's pick or else the device's setting; `toggle()` picks the other one and remembers it on the device.
- `ColorScheme`: the type of a scheme, for components that draw in either.
- `contrast.spec.ts` checks the light and dark colour tokens of `apps/website/src/styles.css` against the design system's contrast pairs.

Run `pnpm nx test shared-theme` to execute the unit tests.
