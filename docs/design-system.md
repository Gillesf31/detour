# Design system

How the website looks: colours, type, spacing and shapes. The full brand book, with usage rules and examples, lives in the [Détour design system](https://claude.ai/artifact/GeUjPWbUQ3GocE3ZAwgHNs). This page is the developer's summary of the tokens and how they map to Tailwind.

The look is a forest trail map: a deep green that belongs to the Eastern Townships, warm paper around it, and a touch of autumn rust for what deserves attention.

## Where the tokens live

All tokens are declared once, in `@theme` in [apps/web/src/styles.css](../apps/web/src/styles.css). Tailwind turns each one into utility classes (`--color-primary` gives `bg-primary`, `text-primary`, `border-primary`…).

- The Tailwind default colour palette is turned off (`--color-*: initial`): only the colours below exist, so `bg-blue-500` or `text-white` do not compile to anything.
- Never write a raw hex value or an arbitrary value (`bg-[#1f4d36]`) in a template. If a colour is missing, add a token here and in the design system first.

## Colours

| Token            | Light     | Dark      | Use                                                                                  |
| ---------------- | --------- | --------- | ------------------------------------------------------------------------------------ |
| `primary`        | `#1f4d36` | `#7fc39a` | Forest green, the brand: map pins, primary buttons, links, focus rings, page title   |
| `primary-strong` | `#163a28` | `#a3d6b5` | Hover and pressed state of `primary`                                                 |
| `primary-soft`   | `#e3efe6` | `#22362b` | Selected row, chip background, highlighted area                                      |
| `on-primary`     | `#ffffff` | `#10241a` | Text and icons on `primary` and `primary-strong`                                     |
| `accent`         | `#b8562b` | `#e07a4a` | Autumn rust, rare: selected pin, "new" badge, seasonal picks. One per screen at most |
| `surface`        | `#faf8f3` | `#141916` | Page background                                                                      |
| `surface-raised` | `#ffffff` | `#1e2521` | Place card, popup and bottom sheet over the map                                      |
| `ink`            | `#1c2320` | `#e8ebe6` | Body text and headings                                                               |
| `ink-muted`      | `#5a645e` | `#a3ada6` | Secondary text: town, author, date                                                   |
| `line`           | `#dcd8cd` | `#39413c` | Hairline borders and dividers, never text                                            |

Each family of places has its own colour, for its pins and for a place's category on its card:

| Token                | Light     | Dark      | Family                            |
| -------------------- | --------- | --------- | --------------------------------- |
| `pin-nature`         | `#1f4d36` | `#7fc39a` | Nature and outdoors, as `primary` |
| `pin-food-and-drink` | `#8a2c4f` | `#e8a0bb` | Food and drink, wine red          |
| `pin-culture`        | `#2b4c7e` | `#9fbde8` | Culture and heritage, slate blue  |
| `pin-hidden-gem`     | `#5e3f8f` | `#c4aef0` | Hidden gems, violet               |

None of them is close to `accent`, so the selected pin still stands out.

Every text pair meets WCAG AA (4.5:1) in both themes: `ink` and `ink-muted` on `surface`, `surface-raised` and `primary-soft`; `on-primary` on `primary` and `primary-strong`; `primary`, `accent` and each `pin-*` on `surface-raised`; `on-primary` on each `pin-*`, for the pin's icon. A unit test in `shared/theme` checks them against `styles.css`.

## Dark mode

Every colour token has a dark value (table above): a forest at night, not pure black. Templates use the same classes in both themes (`bg-surface-raised`, `text-primary`…); only the token values change, so never add a `dark:` class to pick a colour.

- The site follows the device's light or dark setting. The theme button in the header overrides it, and the choice is remembered on that device.
- `primary` turns a light sage green in dark, so pins and links stay the strongest thing on screen; `on-primary` turns deep green. `primary-strong` gets lighter on hover, not darker.
- The `dark:` variant exists only for what a token cannot do, such as swapping the moon and sun icons of the theme button.
- The base map switches to "Détour night" (see Map).

## Typography

One family, the device's system sans (`font-sans`), so no font download. Seven text styles, each a Tailwind `text-*` class that sets size, line height and, where listed, weight and letter spacing:

| Class          | Size / line height | Weight | Use                                        |
| -------------- | ------------------ | ------ | ------------------------------------------ |
| `text-display` | 32 / 38 px         | 700    | Site title, one per page, from `md:`       |
| `text-title`   | 24 / 30 px         | 700    | Place name on a place card                 |
| `text-heading` | 18 / 24 px         | 600    | Section headings in a card or page         |
| `text-body`    | 16 / 24 px         | 400    | Running text, set on `<body>`              |
| `text-body-sm` | 14 / 20 px         | 400    | Secondary lines, with `text-ink-muted`     |
| `text-label`   | 12 / 16 px         | 600    | Category chips and badges, add `uppercase` |
| `text-caption` | 12 / 16 px         | 400    | Fine print: the map credits                |

Body text stays at 16px so phones do not zoom into form fields.

## Header

The header floats over the map, which fills the whole screen. It holds three pills, `space-4` from the edges on phones and `space-6` from `md:`, each `rounded-full`, `surface-raised` with a shadow (`shadow-md`), 44px tall:

- **Left**: the logo in `primary` (28px), then "Détour" on phones or the full site title from `md:`, both `text-heading` weight 700 in `primary`. The full title is the page's `<h1>`, kept for screen readers and search engines on phones (`sr-only md:not-sr-only`).
- **Right**: the theme button, then the language switch, `space-2` apart.
- The theme button is round (`size-11`), `primary-soft` on hover, with a 20px moon in light and a sun in dark, in `primary`. It is named "Dark theme" for screen readers and pressed while dark is on.
- The language switch: "FR" then "EN" in `text-label`, each 36px tall and at least 44px wide. The current language is filled `primary` with `on-primary` text; the other is a link in `primary`, `primary-soft` on hover, named "Français" or "English" for screen readers.

The header sits at `z-5`: over the map and its hint, under a place card (`z-10`), which covers it on phones. The map keeps its first framing and the place cards clear of the header's 68px.

The map page's hint ("Pick a pin…") floats at the bottom centre, 40px up so the credits stay readable: a `rounded-full` pill in `surface-raised` with a shadow, `text-body-sm` `ink-muted`.

On a place card, the category sits on its own line above the name, in `text-label` and its family's `pin-*` colour.

On a place card, sections are `space-4` apart and always in the same order: the "why go" line in `text-body` on a `primary-soft` box (`rounded-md`), the quick facts as a two-column grid of `text-body-sm` with a 20px outline icon in `primary` each, the directions, the description in `text-body`, then "Good to know" as a `text-heading` over a `text-body-sm` bulleted list. On computers the card is at most 480px tall (`max-h-120`) and scrolls inside, with the name and close button pinned at the top.

The directions are a `primary` button with `on-primary` text in `text-label`, `rounded-md`, at least 44px tall (`min-h-11`), `primary-strong` on hover, filling the width of the card. Where a device gets two links, they share the row in equal columns, `space-2` apart, at the same height as one button, so nothing jumps when the page comes alive.

A place with several photos shows them in a carousel at the top of the card, in the same 16:9 frame as a single photo. The previous and next buttons sit on either side, vertically centred, `space-2` from the edge: 44px round buttons (`size-11 rounded-full`) in `surface-raised` at 80% with a shadow, a 24px chevron in `primary`, full `surface-raised` on hover. The dots sit at the bottom centre on a `rounded-full` pill in `surface-raised` at 80%: 8px each, `primary` for the photo showing, `ink-muted` at 40% for the others. A photo slides in over 300ms (`ease-out`), with no movement for visitors who ask for less.

The place card eases in over 200ms (`ease-out`): it fades in while rising 24px on phones, or 8px and from 95% size out of its pin on computers. Closing plays the same in reverse over 150ms (`ease-in`) before the card goes. Visitors who ask their device for less motion get no movement (`motion-reduce:transition-none`).

## Spacing

The design system's four steps match Tailwind's default spacing scale, so no token is needed:

| Design token | Tailwind | Value | Use                                              |
| ------------ | -------- | ----- | ------------------------------------------------ |
| `space-2`    | `*-2`    | 8px   | Icon to label, between chips                     |
| `space-4`    | `*-4`    | 16px  | Side gutter on phones, card padding              |
| `space-6`    | `*-6`    | 24px  | Between card sections, gutter on desktop (`md:`) |
| `space-8`    | `*-8`    | 32px  | Above page-level headings                        |

## Corners

| Design token  | Tailwind       | Value | Use                                     |
| ------------- | -------------- | ----- | --------------------------------------- |
| `radius-sm`   | `rounded-sm`   | 4px   | Inputs, small badges                    |
| `radius-md`   | `rounded-md`   | 8px   | Buttons, place cards, popups            |
| `radius-full` | `rounded-full` | round | Chips, round map buttons (locate, zoom) |

`rounded-md` is overridden to 8px (Tailwind's default is 6px).

## Map

The base map is "Détour forest": warm paper land, soft green woods, blue-grey water and the hills shaded in `primary`, so the pins stay the strongest thing on screen. It was picked from a side-by-side prototype over stock map styles.

In dark mode it switches to "Détour night": the same layers, as a forest at night, so the light pins stand out the same way.

A map style needs plain colour values, so these live in `DETOUR_FOREST` and `DETOUR_NIGHT` in [detour-forest-style.ts](../libs/web/places/ui-web/src/lib/places-map/detour-forest-style.ts) rather than in `@theme`. Change them there and here together.

| Colour      | Détour forest | Détour night | Use                                                               |
| ----------- | ------------- | ------------ | ----------------------------------------------------------------- |
| `land`      | `#f1eee6`     | `#1a201c`    | Land, a touch darker than `surface`                               |
| `town`      | `#e8e4da`     | `#222924`    | Built-up areas, school and hospital grounds, airfields            |
| `building`  | `#dcd6c9`     | `#2b322d`    | Buildings, when zoomed in                                         |
| `wood`      | `#b4d2b8`     | `#1f3a2a`    | Woods and forests                                                 |
| `park`      | `#c3dbc7`     | `#234030`    | Parks and nature reserves                                         |
| `parkEdge`  | `#9fc2a6`     | `#2f5a40`    | Park outlines                                                     |
| `grass`     | `#d4e6d3`     | `#22352a`    | Grass, meadows and pitches                                        |
| `wetland`   | `#c6ddd0`     | `#203833`    | Wetlands                                                          |
| `water`     | `#a6c8d4`     | `#1c3340`    | Lakes                                                             |
| `river`     | `#8cb4c3`     | `#2a4a5a`    | Rivers and streams                                                |
| `boundary`  | `#9f978a`     | `#5d655f`    | Borders between towns, regions, countries                         |
| `road`      | `#ffffff`     | `#39413c`    | Roads, paths, pedestrian areas and runways                        |
| `roadEdge`  | `#cdc8bc`     | `#252c28`    | Road outlines                                                     |
| `mainRoad`  | `#f3e4d6`     | `#4a4036`    | Highways and main roads                                           |
| `rail`      | `#b5afa3`     | `#525b55`    | Railways                                                          |
| `label`     | `#4a544e`     | `#a3ada6`    | Road, water and other names                                       |
| `townName`  | `#1c2320`     | `#e8ebe6`    | Town names (`ink`)                                                |
| `halo`      | `#f8f6f1`     | `#141916`    | Halo around names                                                 |
| `relief`    | `#1f4d36`     | `#000000`    | Hill shadows (`primary` by day, black at night), at half strength |
| `highlight` | `#ffffff`     | `#3d4a42`    | Lit side of the hills                                             |

On the map:

- **Pins** are in their family's colour (`pin-*`), with a soft drop shadow, and its icon in `on-primary` in the pin's head: a fir tree for nature, a wine glass for food and drink, a building with columns for culture, a sparkle for hidden gems. A place without a category keeps a `primary` pin with a round dot. Hover darkens a pin a little (`brightness-90`). The selected pin turns `accent`, keeps its icon and grows by a quarter, from its tip. Groups stay `primary`.
- **Region border**: a 2px line in `primary` at 60% (`stroke-primary/60`). Outside the region the map is faded under `surface` at 60% (`fill-surface/60`), so the region reads as the place to look.
- **Area labels** name each area around the region and what Détour says about it ("Rouville · Coming soon to Détour"), centred on the area: one line in `text-caption` `ink-muted`, on a `rounded-full` pill of `surface-raised` at 80% opacity, like the credits, with no shadow so they stay quieter than the pins. Night colours are still an open question (see [locked-areas.md](locked-areas.md), Q8).
- **Zoom buttons** sit on the right, under the language switch (`top-19`, `md:top-23`): 44px round buttons (`size-11 rounded-full`), `surface-raised` with a shadow, `primary-soft` on hover.
- **Loading message** sits top centre, under the header, while the base map loads: a `rounded-full` pill in `surface-raised` with a shadow, `text-body-sm` `ink-muted`.
- **Credits** sit bottom right in `text-caption` `ink-muted`, on `surface-raised` at 80% opacity, with underlined links.

## Logo

A `primary` map pin at the end of a dotted `accent` trail: the walk to a place worth the trip. The SVG files live in [apps/web/public](../apps/web/public):

| File          | Use                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `logo.svg`    | Full logo, 48px and up                                                                           |
| `favicon.svg` | Browser tab and other sizes of 32px and under: a bigger pin, with the trail cut down to two dots |

- Both files switch to the dark `primary` and `accent` on a device set to dark, so the browser tab icon stays visible on dark tabs.
- Inside the app, for example in a header, draw the whole logo in `primary` (or `on-primary` on a `primary` background). That keeps `accent` free for the selected pin, since a screen gets one accent element at most.
- Next to the name, the logo goes left of "Détour" set in `text-heading` weight 700, with `space-2` between them.

## Changing a token

1. Change it in the design system first, so the brand book and the code agree.
2. Update `@theme` in `styles.css` and the tables above.
3. Keep text pairs at 4.5:1 contrast or more.
