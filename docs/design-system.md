# Design system

How the website looks: colours, type, spacing and shapes. The full brand book, with usage rules and examples, lives in the [Détour design system](https://claude.ai/artifact/GeUjPWbUQ3GocE3ZAwgHNs). This page is the developer's summary of the tokens and how they map to Tailwind.

The look is a forest trail map: a deep green that belongs to the Eastern Townships, warm paper around it, and a touch of autumn rust for what deserves attention.

## Where the tokens live

All tokens are declared once, in `@theme` in [apps/website/src/styles.css](../apps/website/src/styles.css). Tailwind turns each one into utility classes (`--color-primary` gives `bg-primary`, `text-primary`, `border-primary`…).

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
| `on-map`         | `#ffffff` | `#e8ebe6` | Light edge that stands out on the map: the ring around the visitor's position dot    |
| `scrim`          | `#101814` | `#101814` | Dims the page behind a sheet, at 45% (`bg-scrim/45`); never text                     |

Each family of places has its own colour, for its pins and for a place's category on its card:

| Token                | Light     | Dark      | Family                            |
| -------------------- | --------- | --------- | --------------------------------- |
| `pin-nature`         | `#1f4d36` | `#7fc39a` | Nature and outdoors, as `primary` |
| `pin-food-and-drink` | `#8a2c4f` | `#e8a0bb` | Food and drink, wine red          |
| `pin-culture`        | `#2b4c7e` | `#9fbde8` | Culture and heritage, slate blue  |
| `pin-hidden-gem`     | `#5e3f8f` | `#c4aef0` | Hidden gems, violet               |

None of them is close to `accent`, so the selected pin still stands out.

Every text pair meets WCAG AA (4.5:1) in both themes: `ink` and `ink-muted` on `surface`, `surface-raised` and `primary-soft`; `on-primary` on `primary` and `primary-strong`; `primary`, `accent` and each `pin-*` on `surface-raised`; each `pin-*` on `primary-soft`, for a search suggestion's category on the row reached; `on-primary` on each `pin-*`, for the pin's icon. A unit test in `shared/theme` checks them against `styles.css`.

## Dark mode

Every colour token has a dark value (table above): a forest at night, not pure black. Templates use the same classes in both themes (`bg-surface-raised`, `text-primary`…); only the token values change, so never add a `dark:` class to pick a colour.

- The site follows the device's light or dark setting. The "Dark theme" switch in the header's menu overrides it, and the choice is remembered on that device.
- `primary` turns a light sage green in dark, so pins and links stay the strongest thing on screen; `on-primary` turns deep green. `primary-strong` gets lighter on hover, not darker.
- The `dark:` variant exists only for what a token cannot do, such as swapping one icon for another. Nothing uses it today.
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

## Pointer

On a computer, everything a visitor can press shows the pointing hand: links, buttons, pins, lists to pick from. Text fields keep the text cursor, and the map itself keeps the hand that grabs. One rule in `styles.css` gives buttons the hand, so no component sets `cursor-pointer` itself.

## Header

The header floats over the map, which fills the whole screen. The logo and menu are two pills, `space-4` from the edges on phones and `space-6` from `md:`, each `rounded-full`, `surface-raised` with a shadow (`shadow-md`), 44px tall:

- The left pill shows the logo in `primary` (28px) followed by "Détour" as the `<h1>` in `text-heading` weight 700 in `primary` on all screens.
- **Right**: the menu button, in the corner.
- The menu button is round (`size-11`), `primary-soft` on hover and while the menu is open, with a 20px icon of three lines in `primary`. It is named "Menu" for screen readers, which also say whether the menu is open.
- **The menu on phones** is a sheet from the bottom, over the page dimmed by `scrim` at 45%, header included: full width, `rounded-t-md`, `surface-raised` with `shadow-lg`. Its first line is "Menu" in `text-heading` and a 44px round close button with a 24px cross in `primary`. Then the languages, "Français" and "English" in full, share the width in a `primary-soft` `rounded-full` track: each 44px tall, in `text-body-sm` weight 600. Then the theme row, 56px tall. The sheet fades in while rising 24px over 200ms (`ease-out`), with no movement for visitors who ask for less. It closes at once.
- **The menu from `md:`** opens `space-2` under its button, lined up with its right edge: a 256px panel, `rounded-md`, `surface-raised` with a `line` border and `shadow-lg`, with no dimming, title or close button. Its rows are 44px tall. The language row comes first: a 20px globe in `primary`, "Language", then "FR" and "EN" in `text-label`, each 36px tall and at least 44px wide.
- In both, the current language is filled `primary` with `on-primary` text; the other is in `primary`, `primary-soft` on hover. Both are links, named "Français" and "English" for screen readers, with the focus ring 2px off so it shows around the filled one. The theme row is a 20px moon in `primary`, "Dark theme" in `text-body` `ink`, `primary-soft` on hover, then a 40 × 24px switch: `ink-muted` with its dot on the left while off, `primary` with its dot on the right while on, the dot in `on-primary`.
- **About**, last, once its flag is on: a row like the theme's, a 20px "i" in a circle in `primary` and "About" in `text-body` `ink`, `primary-soft` on hover. Pressing it closes the menu.

The header sits at `z-6`: over the map, under a place card, which covers it. While its menu is open it rises to `z-11`, so the menu comes over everything on the page, the filters' list (`z-10`) included. The map keeps its first framing and the place cards clear of the header, the search bar and the filter row under them: 188px from the top. On a window too short for a whole card under the row, the map's own framing may lift a card over the bar and the chips, never over the header. A visitor's drag can take it anywhere: from `md:` the card over its pin sits at `z-7`, so a card dragged up covers the header and the bar (`z-6`), the chips and the map's other pills (`z-5`) and the zoom buttons. The bar rises to `z-9` while it shows suggestions, so they come over the card. On phones the card covers the whole screen (`z-10`).

Whatever floats over a map takes the `no-page-zoom` utility on its outermost element, so a pinch or a double tap on it never zooms the page on a phone, while what scrolls inside still does. It holds for everything inside, so it never goes around a place card, which visitors may enlarge to read. It lets go while the page is zoomed in (`<html data-page-zoomed>`, set by the shell), so they can pinch it back.

The map page's hint ("Pick a pin…") floats at the bottom centre, 40px up so the credits stay readable: a `rounded-full` pill in `surface-raised` with a shadow, `text-body-sm` `ink-muted`. When the places could not be loaded, a notice takes its place: the same pill, at least 44px tall, with the message and a "Try again" button inside it, 36px tall, `rounded-full`, `text-label` in `on-primary` on `primary`, `primary-strong` on hover, its focus ring 2px off the button so it shows against the same colour.

On a place card, the category sits on its own line above the name, in `text-label` and its family's `pin-*` colour.

On a place card, sections are `space-4` apart and always in the same order: the "why go" line in `text-body` on a `primary-soft` box (`rounded-md`), the quick facts as a two-column grid of `text-body-sm` with a 20px outline icon in `primary` each, the directions, the description in `text-body`, then "Good to know" as a `text-heading` over a `text-body-sm` bulleted list. On computers the card is at most 480px tall (`max-h-120`) and scrolls inside, with the name and close button pinned at the top. Its scrollbar is thin, an `ink-muted` thumb on no track (`thin-scrollbar`), so it fits the small card in both themes.

The directions are a `primary` button with `on-primary` text in `text-label`, `rounded-md`, at least 44px tall (`min-h-11`), `primary-strong` on hover, filling the width of the card. Where a device gets two links, they share the row in equal columns, `space-2` apart, at the same height as one button, so nothing jumps when the page comes alive.

A place with several photos shows them in a carousel at the top of the card, in the same 16:9 frame as a single photo. The previous and next buttons sit on either side, vertically centred, `space-2` from the edge: 44px round buttons (`size-11 rounded-full`) in `surface-raised` at 80% with a shadow, a 24px chevron in `primary`, full `surface-raised` on hover. The dots sit at the bottom centre on a `rounded-full` pill in `surface-raised` at 80%: 8px each, `primary` for the photo showing, `ink-muted` at 40% for the others. A photo slides in over 300ms (`ease-out`), with no movement for visitors who ask for less.

From `md:` up, a 44px round button sits in the photo's top-right corner, `space-2` from the edges, styled like the carousel's arrows, with a 20px outward-arrows icon in `primary`. It opens the photos over the whole window, above everything (the browser's top layer): `surface` behind them, the photo centred at no more than its own size (`object-contain`, `rounded-md`), `space-4` from the edges on phones and 80px from the sides from `md:` (`md:px-20`), clear of the arrows, the same round buttons for the close cross (top right, `space-4` in) and the arrows (vertically centred, `space-4` from the sides), and "2 of 3" at the bottom centre in `text-body-sm` `ink-muted` on a `surface-raised` pill at 80%. No new token.

The place card eases in over 200ms (`ease-out`): it fades in while rising 24px on phones, or 8px and from 95% size out of its pin on computers. Closing plays the same in reverse over 150ms (`ease-in`) before the card goes. Visitors who ask their device for less motion get no movement (`motion-reduce:transition-none`). On computers, the card glides with its pin while the map eases a zoom (250ms, `ease-out`, as close as Tailwind gets to Leaflet's own curve).

## Filters

Visitors hide kinds of places from a row of chips under the header (functional README, "Hiding kinds of places"). The approved mockups are on the [Category filters](https://claude.ai/artifact/DRKVjFiHpw83vQyR4G2HTv) canvas.

- **The row** sits under the search bar, `space-2` below it (`top-32`, `md:top-36`), from `space-4` on phones and `space-6` from `md:`, at `z-5`. On phones it stops short of the zoom buttons and scrolls sideways, without a scrollbar. Chips are `space-2` apart.
- **Every chip** is 44px tall (`h-11`), `rounded-full`, `pl-3 pr-4`, with `space-2` between its 20px icon and its label in `text-label` `uppercase`, on one line.
- **The Filters chip** comes first: `surface-raised` with a shadow (`shadow-md`), a 20px sliders outline icon and its label in `primary`, `primary-soft` while its list is open. When single categories are hidden, a badge follows the label: a 24px `rounded-full` in `primary` with the number in `on-primary`.
- **A shown family** is `surface-raised` with a shadow and an `ink` label. Its icon is the pin's: a 20px disc in its `pin-*` colour with the family's mark in `on-primary`.
- **A hidden family** goes flat: `surface` with a 1px `line` border, no shadow, an `ink-muted` label, and its disc becomes a 1.5px `ink-muted` ring with the mark in `ink-muted`. Shown and hidden differ in lightness and shadow, not colour alone; the chip is a toggle button (`aria-pressed`).
- **The list, on phones**, is a bottom sheet over the map at `z-10`, like a place card, leaving the search bar, the filter row and a strip of map above it: `surface-raised`, `rounded-t-md`, a `line` top border and an upward shadow. At the top, "Filters" in `text-heading` and a 44px round close button with a 24px cross in `primary`, then one `text-body-sm` `ink-muted` line saying what to do. Then the families, `space-6` apart, scrolling inside the sheet. A footer with a `line` top border holds two buttons sharing the row in equal columns, `space-2` apart, each `rounded-md`, at least 44px tall, in `text-label`: "Show all" in `primary` on `primary-soft`, "See 16 places" in `on-primary` on `primary`.
- **The list, on computers**, opens under the Filters chip, `space-2` below it: a 360px panel (`w-90`), `rounded-md`, `surface-raised` with a `line` border and `shadow-lg`, at most 600px tall and scrolling inside. Same content, no footer: the map behind already shows the result.
- **A family in the list**: a row with its 24px disc and its name in `text-body` weight 600, and a "Hide all" text button in `text-label` `primary` on the right; under it, its categories wrapping `space-2` apart.
- **A category in the list** is a toggle chip, `rounded-full`, 44px tall on phones and 40px from `md:` (`h-11 md:h-10`), in `text-body-sm`. Shown: `ink` on `primary-soft` with an 18px check in `primary` before the name. Hidden: `ink-muted` on `surface-raised` with a 1px `line` border, crossed out (`line-through`), no check.
- **The count** replaces the map's hint while anything is hidden: the same pill, now 44px tall, with "12 of 17 places" in `text-body-sm` `ink-muted` and a "Show all" button inside it: 36px tall, `rounded-full`, `text-label` in `primary` on `primary-soft`. When nothing is left, the line says so and the button turns `primary` with `on-primary` text.
- **Motion**: the sheet slides up over 200ms (`ease-out`) and back down over 150ms (`ease-in`), like a place card, with no movement for visitors who ask for less. The panel on computers fades in the same way.

No new token: the filters use only the tokens on this page.

## Search

Visitors find a place by its name from a bar under the header (functional README, "Searching"). There is no approved mockup yet: the bar reuses the header's pills and the filters' panel.

- **The bar** sits under the header at the zoom buttons' height (`top-19`, `md:top-23`), above the filter row, at `z-6`, and `z-9` while it shows suggestions, so they cover the chips and a place card. On phones it runs from `space-4` and stops short of the zoom buttons, like the filter row; from `md:` it is 360px wide (`w-90`), from `space-6`.
- **The field** is a pill like the header's: 44px tall (`h-11`), `rounded-full`, `surface-raised` with a shadow (`shadow-md`), its text in `text-body` `ink` (16px, so phones do not zoom in) and its hint in `ink-muted`. The focus ring is 2px in `primary`.
- **The clear button** sits inside the pill on the right once the bar holds text: 36px round (`size-9`), a 20px cross in `primary`, `primary-soft` on hover.
- **The suggestions** open `space-2` under the bar: `rounded-md`, `surface-raised` with a `line` border and `shadow-lg`, like the filters' panel. Each one is at least 56px tall (`min-h-14`) and starts with the disc of its pin, 28px (`size-7`): its family's colour with its mark in `on-primary`, as on the filter chips, or plain `primary` with no mark for a place nobody has categorised yet. `space-3` to its right come two lines: the name in `text-body` `ink`, and under it the category in `text-body-sm` in its family's colour, as on the place's card. The letters of the name that match what was typed are bold (`font-bold`) in the same `ink`, with no background. Screen readers hear one line, "name · category". `primary-soft` on hover and for the one the arrow keys reached.
- **"Nothing matches"** takes the list's place in the same box, one line in `text-body-sm` `ink-muted`.

No new token.

## About page

The page about Détour (functional README, "About Détour"). No approved mockup yet: it reuses the suggestion page's back arrow and the place card's look.

- **The back arrow** sits first, at the top left under the header's pills, as on the suggestion page.
- **The text** is a card `space-4` under it: `rounded-md`, `surface-raised` with a shadow (`shadow-md`), `space-6` padding, `space-4` from the edges on phones and `space-6` from `md:`, at most 640px wide (`md:max-w-160`) and centred on a computer. Its title is `text-heading` `ink`, its content `space-4` apart. The text written in Directus is `text-body` `ink`, its paragraphs `space-4` apart, bold in `font-semibold`, its links like the GitHub link below.
- **The GitHub link** is in `text-body` `primary`, underlined, `primary-strong` on hover.
- **Contact** follows the GitHub link after a thin divider. It uses the suggestion form’s fields, button and Turnstile disclosure. Each input has a muted outline so its edges remain visible on the raised card in both themes.

No new token.

## Suggestion page

Visitors suggest a place on a page of its own (functional README, "The suggestion page"). There is no approved mockup yet: the page reuses the search bar's field and the directions button.

- **The pill on the map** ("Suggest a place"): a 44px `rounded-full` pill in `primary` with `on-primary` text in `text-label`, a 20px plus and a shadow (`shadow-md`), `primary-strong` on hover, its focus ring 2px off it. Bottom right, above the credits: `space-4` in on phones and `bottom-22`, above the hint's line; `space-6` in and `bottom-10`, beside the hint, from `md:`. Only on the map, never over a place's own page.
- **The back arrow** sits first, at the top left under the header's pills: a 44px round button (`size-11 rounded-full`) in `surface-raised` with a shadow, a 24px left arrow in `primary`, `primary-soft` on hover, named "Back to the map" for screen readers.
- **The page** starts `space-4` under the back arrow, `space-4` from the edges on phones and `space-6` from `md:`. On a computer the map takes the left and the form a 480px column on the right (`md:w-120`), `space-6` apart; on a phone each step fills the width. Each part has a `text-heading` title in `ink`, "Where is it?" and "Tell us more".
- **The map** fills its area (at least 256px tall, `min-h-64`) with `rounded-md` corners, on the Détour forest base map with the region's border and faded surroundings, as on the map page. Until it loads in the browser, a `rounded-md` box in `surface-raised` with a `line` border holds its place.
- **The pin** stays in the middle of the map, its tip on the centre: a 44px (`size-11`) plain pin in `primary` with an `on-primary` dot and a soft drop shadow, like a place without a category. Drags go through it.
- **On the map**: the zoom buttons, top right, `space-4` in (`top-4 right-4`), as on the map page. "Use my position" sits bottom left, `space-4` in and above the credits: a 44px `rounded-full` pill in `surface-raised` with a shadow, the map page's 20px crosshair and the label in `text-label` `primary`, `primary-soft` on hover; the crosshair pulses while the browser answers (`motion-safe:animate-pulse`). "Your position isn't available." shows top centre, `space-4` in, on the map's loading pill: `rounded-full`, `surface-raised` with a shadow, `text-body-sm` `ink-muted`. The credits sit bottom right, as on the map page.
- **Fields** are `space-4` apart, each with its label above it, `space-2` away, in `text-body-sm` weight 600 `ink`. A one-line field (the name, the kind) is the search bar's pill: 44px tall (`h-11`), `rounded-full`, `surface-raised` with a shadow (`shadow-md`), `text-body` `ink`, a 2px `primary` focus ring. A field on several lines (why go, 2 lines; more details, 6) is the same box with `rounded-md` corners.
- **Under a field**: how many characters are left, in `text-body-sm` `ink-muted`; what is missing, in `text-body-sm` weight 600 `ink`, and the field is marked invalid for screen readers, who hear both after its label. Not `accent`: several fields can be missing at once, and `accent` is one per screen at most.
- **Buttons**: "Next", "Send" and "Suggest another place" are the directions button: `primary` with `on-primary` text in `text-label`, `rounded-md`, at least 44px tall (`min-h-11`), `primary-strong` on hover. "Back to the map" is the same shape in `primary` on `primary-soft`, like the filters' "Show all". "Change", in the "Pin placed · Change" line (`text-body-sm` `ink-muted`), is an underlined `primary` text button.
- **Optional sign-in** sits immediately above Send on a `primary-soft` panel. The envelope, action and chevron use `primary`. The shared sign-in dialog uses `surface-raised`, `rounded-md`, a half-opacity `primary` border and `shadow-2xl`. A 70% scrim and a 4px blur soften the menu and map behind it. The title uses `text-title` in `primary` (`text-heading` below 360px), instructions and action buttons use `text-body`, and the secondary note uses `text-body-sm` in `ink-muted`. Its email and code fields reuse the form’s pill shape and focus ring. A check mark and a short confirmation replace the invitation on success. A checked box below them links the suggestion, with a 44px label row and a `text-body-sm` hint about anonymous sending. After expiry the panel explains both choices and the button reads “Send anonymously”. Only the menu offers Sign out, as a row after About.
- **Under "Send"**: "Protected by Cloudflare Turnstile · Cloudflare's privacy policy" in `text-caption` `ink-muted`, the link underlined, `ink` on hover, opening in a new tab.
- **After "Send"**: "We couldn't send…" and the day's limit show under the button in `text-body-sm` `ink`. The thanks take the form's place: a `rounded-md` `surface-raised` card with a shadow, the message in `text-body` and its two buttons sharing a row, `space-2` apart.

No new token.

## Shared form controls

The email field on the AI guide and contact form places the label above a 44px input. A hint stays below the field even when an error appears. For an invalid address, a rust outline and a warning icon accompany the message. The message uses semibold `text-body-sm` in `ink` on `surface-raised`. The sign-in dialog uses the same warning for its email and code steps.

## Chat answer

The itinerary page reuses the card and pill shapes. Before sign-in, explain that chat requires paid access above the email invitation. Keep the free map link below, in `text-label` and `primary`, underlined with a 44px tap target. Without paid access, keep the explanation and map link visible and hide the message field. Tester codes belong on the private screen.

- **The thread**: each message the visitor sent, then its answer, `space-4` below; exchanges are `space-6` apart, the newest last. The visitor's message sits on the right, at most 4/5 of the width, in a `rounded-md` `primary-soft` box with `space-4` side and `space-2` top and bottom padding, in `text-body` `ink`.
- **No answer**: under the field, in `text-body-sm` `font-semibold` `ink`, like a form's problem; the message stays in the field.
- **The sentence** appears with overlapping 150ms fades on new words only. It comes first, in `text-body` `ink`, then the cards, `space-4` below.
- **Waiting** shows a visible status in `text-body-sm` with three staggered dots in `primary`. With reduced motion, the dots stay still and words appear as received.
- **Each card** links to the place page. Cards sit one per row, two from `sm:`, with `space-4` between them. Each has a `surface-raised` background, `rounded-md` corners, `shadow-md` and a 2px `primary` focus ring.
- **Its number** sits over the first photo at the top left, in a 32px round `primary` badge with a light ring and `text-label` in `on-primary`.
- **Its text** follows the map card with `space-4` padding, the category in its family's colour, the name in `text-title`, the why go box and the quick facts.
- **None fits**: the fixed sentence alone, in `text-body` `ink`.

No new token.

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

A map style needs plain colour values, so these live in `DETOUR_FOREST` and `DETOUR_NIGHT` in [detour-forest-style.ts](../libs/website/places/ui-web/src/lib/places-map/detour-forest-style.ts) rather than in `@theme`. Change them there and here together.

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
- **The visitor's position** is a 16px `rounded-full` dot in `primary` with a shadow and a 2px `on-map` ring, light in both themes: night `surface-raised` is almost the night `land`, so a ring in it would vanish.
- **Guide IA / AI guide** sits directly below the location control. Its 44px round button shows only the 24px forest green pin with a gold rim and sparkles in both themes. The menu and sample replies pair the same mark with the guide’s name.
- **Zoom buttons** sit on the right, under the menu button (`top-19`, `md:top-23`): 44px round buttons (`size-11 rounded-full`), `surface-raised` with a shadow, `primary-soft` on hover.
- **Loading message** sits top centre, `space-2` under the filter row (`top-45`, `md:top-49`), while the base map loads: a `rounded-full` pill in `surface-raised` with a shadow, `text-body-sm` `ink-muted`.
- **Credits** sit bottom right in `text-caption` `ink-muted`, on `surface-raised` at 80% opacity, with underlined links.

## Logo

A `primary` map pin at the end of a dotted `accent` trail: the walk to a place worth the trip. The SVG files live in [apps/website/public](../apps/website/public):

| File          | Use                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `logo.svg`    | Full logo, 48px and up                                                                           |
| `favicon.svg` | Browser tab and other sizes of 32px and under: a bigger pin, with the trail cut down to two dots |

- Both SVG files switch to the dark `primary` and `accent` on a device set to dark, so the browser tab icon stays visible on dark tabs.
- Inside the app, for example in a header, draw the whole logo in `primary` (or `on-primary` on a `primary` background). That keeps `accent` free for the selected pin, since a screen gets one accent element at most.
- Next to the name, the logo goes left of "Détour" set in `text-heading` weight 700, with `space-2` between them.

The home-screen icons in `icons/` are PNGs of `favicon.svg`, light theme, on a full `surface` square, since a phone draws a home-screen icon on its own background and crops it to its own shape: `icon-192.png`, `icon-512.png` and the iPhone's `apple-touch-icon.png` (180px) with the glyph at 72% of the side, and `icon-maskable-512.png` at 56%, so Android's round crop (the inner 80% circle) never cuts it. They were rendered once with Playwright's Chromium; redraw them the same way if the logo changes. The `theme-color` tags in `index.html` are `surface` in each theme, so the phone's status bar matches the map's edges; when the visitor picks a theme, `shared/theme` turns that theme's tag on and the other off. The manifest's colours (the splash screen while the app opens) are the light `surface`.

## Changing a token

1. Change it in the design system first, so the brand book and the code agree.
2. Update `@theme` in `styles.css` and the tables above.
3. Keep text pairs at 4.5:1 contrast or more.
4. For `surface`, also update the `theme-color` tags in `apps/website/src/index.html`, the colours in `manifest.json`, the expected colours in `apps/website-e2e/src/home-screen.spec.ts`, and redraw the home-screen icons (see "Logo").
