# Design system

How the website looks: colours, type, spacing and shapes. The full brand book, with usage rules and examples, lives in the [BM Map design system](https://claude.ai/artifact/GeUjPWbUQ3GocE3ZAwgHNs). This page is the developer's summary of the tokens and how they map to Tailwind.

The look is a forest trail map: a deep green that belongs to the Eastern Townships, warm paper around it, and a touch of autumn rust for what deserves attention.

## Where the tokens live

All tokens are declared once, in `@theme` in [apps/web/src/styles.css](../apps/web/src/styles.css). Tailwind turns each one into utility classes (`--color-primary` gives `bg-primary`, `text-primary`, `border-primary`…).

- The Tailwind default colour palette is turned off (`--color-*: initial`): only the colours below exist, so `bg-blue-500` or `text-white` do not compile to anything.
- Never write a raw hex value or an arbitrary value (`bg-[#1f4d36]`) in a template. If a colour is missing, add a token here and in the design system first.

## Colours

| Token            | Value     | Use                                                                                     |
| ---------------- | --------- | --------------------------------------------------------------------------------------- |
| `primary`        | `#1f4d36` | Dark forest green, the brand: map pins, primary buttons, links, focus rings, page title |
| `primary-strong` | `#163a28` | Hover and pressed state of `primary`                                                    |
| `primary-soft`   | `#e3efe6` | Selected row, chip background, highlighted area                                         |
| `on-primary`     | `#ffffff` | Text and icons on `primary` and `primary-strong`                                        |
| `accent`         | `#b8562b` | Autumn rust, rare: selected pin, "new" badge, seasonal picks. One per screen at most    |
| `surface`        | `#faf8f3` | Page background                                                                         |
| `surface-raised` | `#ffffff` | Place card, popup and bottom sheet over the map                                         |
| `ink`            | `#1c2320` | Body text and headings                                                                  |
| `ink-muted`      | `#5a645e` | Secondary text: town, author, date                                                      |
| `line`           | `#dcd8cd` | Hairline borders and dividers, never text                                               |

Every text pair meets WCAG AA (4.5:1): `ink` and `ink-muted` on `surface`, `surface-raised` and `primary-soft`; `on-primary` on `primary`; `primary` and `accent` on `surface-raised`.

## Typography

One family, the device's system sans (`font-sans`), so no font download. Six text styles, each a Tailwind `text-*` class that sets size, line height and, where listed, weight and letter spacing:

| Class          | Size / line height | Weight | Use                                        |
| -------------- | ------------------ | ------ | ------------------------------------------ |
| `text-display` | 32 / 38 px         | 700    | Site title, one per page                   |
| `text-title`   | 24 / 30 px         | 700    | Place name on a place card                 |
| `text-heading` | 18 / 24 px         | 600    | Section headings in a card or page         |
| `text-body`    | 16 / 24 px         | 400    | Running text, set on `<body>`              |
| `text-body-sm` | 14 / 20 px         | 400    | Secondary lines, with `text-ink-muted`     |
| `text-label`   | 12 / 16 px         | 600    | Category chips and badges, add `uppercase` |

Body text stays at 16px so phones do not zoom into form fields.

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

## Logo

A `primary` map pin at the end of a dotted `accent` trail: the walk to a place worth the trip. The SVG files live in [apps/web/public](../apps/web/public):

| File          | Use                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `logo.svg`    | Full logo, 48px and up                                                                           |
| `favicon.svg` | Browser tab and other sizes of 32px and under: a bigger pin, with the trail cut down to two dots |

- Inside the app, for example in a header, draw the whole logo in `primary` (or `on-primary` on a `primary` background). That keeps `accent` free for the selected pin, since a screen gets one accent element at most.
- Next to the name, the logo goes left of "BM Map" set in `text-heading` weight 700, with `space-2` between them.

## Changing a token

1. Change it in the design system first, so the brand book and the code agree.
2. Update `@theme` in `styles.css` and the tables above.
3. Keep text pairs at 4.5:1 contrast or more.
