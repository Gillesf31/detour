# The About page

Visitors get an About page that says why Détour exists, links to the GitHub repository and, later, has a contact form. Its text is written in Directus, in French and English. A menu in the top bar leads to it.

Decided in a workshop on 6 December 2026 ([issue #5](https://github.com/Gillesf31/detour/issues/5)). It ships behind the first release flag, `about`, which finishes the [feature flags plan](feature-flags-plan.md) ([issue #3](https://github.com/Gillesf31/detour/issues/3)); see "What this changes in the feature flags plan" below.

Split into three issues on 6 December 2026: the menu ([#6](https://github.com/Gillesf31/detour/issues/6), live with no flag, rules 1 and 2), the About page ([#5](https://github.com/Gillesf31/detour/issues/5), behind `about`, rules 3, 4 and 6) and the contact form ([#7](https://github.com/Gillesf31/detour/issues/7), behind its own release flag `contact`, rule 5). The GitHub link remains available with either setting.

**Built so far:** the menu with the language and theme switches (part 1, #6), the `about` release flag (part 2): `aboutIsOn` in `libs/website/about/domain`, turned on by `nx serve` only; and the page (part 3), at `/en/about` and `/fr/a-propos`, with its title and GitHub link from the translation files, listed last in the menu once `flags.json` says `about` is on. And the About entry in Directus (part 4): the `about` singleton with `title_fr`, `body_fr`, `title_en` and `body_en`, the "Publish the About page" Flow (`about-published`, which `publish.yml` answers like a place edit), and the `about` row in `feature_flags`, off (`cms/README.md`, "The About page"). And the publish (part 5): while `about` is on, it pulls the entry and refuses a missing language (`aboutTextOf` in `about/domain`, `pull-about` in `about/adapters/directus`), with a notice to whoever saved; it publishes the text as `data/about.json`, prerenders `/en/about` and `/fr/a-propos` with it and lists them in the sitemap. While `about` is off it reads nothing, and the published site has no About page, file or sitemap entry. The page's title and text come from Directus (the browser reads `data/about.json` before the page shows); without them, as in `nx serve`, it shows its title from the translation files. What is left: the PO writes both texts in the hosted Directus and switches `about` on.

**Live, flag removed** (10 December 2026, [#8](https://github.com/Gillesf31/detour/issues/8)): the PO wrote both texts and switched `about` on, then the flag went. About is always in the menu, the page is always routed, prerendered and in the sitemap, and every publish reads the entry and refuses a missing language. What rules 1, 3 and 4 say about `about` being off, and open question 9, no longer apply; they stay below as the record of the decision. The admin deletes the `about` row from the hosted `feature_flags` once this is live.

## Words used on this page

- **The menu**: a button in the top bar that opens a short list. It holds the language switch and the light/dark switch today, and About once the `about` flag is on. Other controls may move into it later to free space in the top bar.
- **The About entry**: the one item in Directus that holds the About text, a title and a body for each language.
- **A message**: what a visitor sends with the contact form, kept in a "Messages" collection in Directus.

## Rules

### 1. The menu is always there; About joins it only when its flag is on

The menu goes live with the next deploy, with no flag. The light/dark switch moves into it, so the menu is never empty. About is listed only once `flags.json` says `about` is on.

Examples:

- `about` is off. A visitor on the map opens the menu: they see "Language" and "Dark theme", and no About item.
- `about` is on. The menu lists About ("À propos" in French), which opens `/en/about` or `/fr/a-propos`.
- A page comes from an old cache just after `about` was switched off. The menu opens before `flags.json` arrives: About is not listed. It appears only once the file says on (flags plan, decision 9).
- `flags.json` cannot be read. About is missing, since a release flag falls back to off, and the theme switch still works.

### 2. The theme switch works as it does today, inside the menu

One on/off row, "Dark theme". The look changes at once, the menu stays open, and the choice is remembered on the device.

Examples:

- A phone in light mode, menu open. The visitor turns "Dark theme" on: the map turns dark behind the menu, which stays open.
- Dark was chosen yesterday on this phone. The visitor comes back: the site opens dark. "Follow my device" is not offered (turned down in the workshop).

### 3. The About page is hidden from everyone while `about` is off

While the flag is off, the page shows "page not found", no link leads to it, the published HTML does not hold its text, and the sitemap does not list it. The publish reads the flags: it prerenders the About text and lists the page in `sitemap.xml` only while `about` is on.

Examples:

- `about` is on. A crawler without JavaScript fetches `/en/about`: the HTML holds the English title and text, and `sitemap.xml` lists `/en/about` and `/fr/a-propos` as each other's language versions.
- `about` is off and both texts are written. A content manager switches it on: the "Publish the flags" Flow starts a publish, and within about a minute the page is prerendered and in the sitemap, with no code release.
- `about` is on and is switched off. The next publish puts the not-found page in its place and drops it from the sitemap.
- `about` is on, but the browser cannot read `flags.json`. The visitor sees "page not found" over HTML that holds the text, which is the release-flag fallback (open question 9).

### 4. The About text is complete in French and English before it goes live

The About entry holds a title and a rich-text body (paragraphs, bold, links) for each language. The GitHub link and the contact form belong to the page itself, with their texts in the translation files. A missing language refuses the publish, but only while `about` is on.

Examples:

- Both languages are filled in and `about` is on. A content manager edits the French body: `/fr/a-propos` shows it within a minute.
- `about` is off and the hosted entry is still empty. A content manager saves a change to Round Top: the publish goes through. Place edits never wait for the About text.
- `about` is on and the English text is left empty. The publish is refused, the site stays as it was, and the notice reads "About page: the English text is missing".
- The English text is empty and someone switches `about` on. The publish is refused, and whoever saved the flag gets the notice.

### 5. Contact goes through a form that stores the message in Directus

Built in [#7](https://github.com/Gillesf31/detour/issues/7), after the About page, behind its own release flag `contact`. While `contact` is off, the About page shows only the GitHub link.

The form asks for a message and an email address, both required, with no name field. It says "We keep your email only to answer you." Messages land in a "Messages" collection in Directus, with no alert: content managers check it as they check suggestions, and delete a message by hand once it is answered. Sending follows the suggestion form's rules: Turnstile, "Sending…", what was written kept when sending fails, a missing field flagged under it, and a daily limit of its own, counted apart from suggestions.

Examples:

- `contact` is on. Marie sends "Is Round Top open in winter?" with marie@example.com: the form gives way to a thank-you, and the message waits in Directus.
- She leaves the email empty and presses Send. A message shows under that field, the cursor goes there, and nothing is sent.
- The connection drops as she sends. "We couldn't send your message…" shows, and what she wrote is kept.
- She has reached the form's daily limit (for example 3). She is told she can write again tomorrow, and her text is kept.
- "Sending…" is showing and she taps Send again. Nothing more is sent.

**Decisions for #7, 30 December 2026.** The form stops at 2,000 characters and shows the count below 20 remaining. A reply address can have up to 254 characters and needs a dotted domain. Plus addresses are welcome. Both fields survive a language change. Each IP address has three successful sends per rolling 24 hours, independently of suggestions. The endpoint refuses submissions as soon as a manager switches contact off. An open form explains that and keeps both fields. Show the short email sentence and the Turnstile disclosure with its privacy link. Confirm the mailbox, handling of spam and any further privacy requirements before public activation.

### 6. Leaving About keeps the visitor's place and their message

A "Back to the map" arrow at the top left goes back to the map where it was, like the suggestion page. The message and email are kept while the visitor moves around the site, and gone when the page reloads.

Examples:

- A half-written message on a phone. The visitor taps the back arrow, then comes back to About: the message and email are still there.
- A half-written message, then the page reloads: the form is empty.

## What this changes in the feature flags plan

- **Decision 5 and step 3.** A hidden page is no longer always prerendered. The publish renders About's text, and lists it in the sitemap, only while `about` is on. So the publish job uses the flags it pulls when it renders, which decision 10 (rendering gets no flags file) did not plan for. Update `feature-flags-plan.md` with the part that builds it.
- **Step 4** is finished by part 1 below: the in-memory flags of `nx serve` and the e2e flags helper.
- **Decision 14.** The "Remove flag `about`" issue is opened together with the flag.

## Questions asked in the workshop

| Question                                      | Answer                                                                |
| --------------------------------------------- | --------------------------------------------------------------------- |
| Where does a visitor find About?              | In a menu, with room to move other controls into it later.            |
| What does the menu show while `about` is off? | The light/dark switch moves into it, so the menu always shows.        |
| How does the theme work in the menu?          | One switch; the menu stays open.                                      |
| How does a visitor make contact?              | A contact form.                                                       |
| How is the form delivered?                    | Its own part, under the same `about` flag.                            |
| What does the form ask for?                   | A message and an email, both required. No name.                       |
| Where do messages go?                         | Directus only, with no alert.                                         |
| How long are messages kept?                   | Deleted by hand once answered.                                        |
| Which sending rules apply?                    | The suggestion form's, with a daily limit of its own.                 |
| What if a language is missing?                | The publish is refused, with a notice.                                |
| How does a visitor leave the page?            | A back arrow; the message is kept.                                    |
| When is About in the sitemap?                 | Only while `about` is on; the publish reads the flag.                 |
| What is in the HTML while `about` is off?     | The not-found page; the text is rendered only while on.               |
| What do editors write in Directus?            | A title and rich text per language; links and form fixed in the page. |
| Does an empty About block place publishes?    | No: the check runs only while `about` is on.                          |

## Open questions

1. The addresses `/fr/a-propos` and `/en/about` and the menu label "À propos" were built as assumed (part 3, 8 December 2026); they can still change while `about` is off. The form's wording was assumed, never confirmed.
2. Answered for #7 in rule 5 above, including the email limit.
3. Answered on 6 December 2026 (#6): the menu button sits in the top right corner on a phone and on a computer, and FR/EN, first left outside, moved into the menu the same day.
4. Answered on 6 December 2026 (#6): the menu is in the header of every page, About included. On a phone, a place's page covers the header, as before.
5. Answered with #6: Escape closes the menu and the focus goes back to its button, whose open or closed state is announced. It also closes when the visitor presses or moves the focus elsewhere.
6. Answered for #7. The endpoint requires `contact` to be on.
7. Answered for #7. See the address rules in rule 5.
8. Answered on 9 December 2026: a language is missing when its title is empty or its body has no visible text (empty paragraphs, line breaks and non-breaking spaces count as none), and an entry nobody saved misses both. The page keeps what the editor offers (paragraphs, line breaks, bold, italics and links), and its links look like the site's other links. The page's description for search engines stays in the translation files; only its title and text come from Directus.
9. With `about` on, a browser that cannot read `flags.json` shows "page not found" over HTML that holds the text. Accepted as the release-flag fallback; to confirm.
10. Answered for #7. Switching languages keeps the draft.
11. Who answers messages and from which mailbox, and who deletes spam and unanswered ones, since nobody is alerted.
12. Whether the form needs a privacy notice, or a link to one, under Law 25.

## In what order it gets built

Each part is its own commit on `main`, ending with `Refs` and its issue number; the last commit of an issue ends with `Closes` and its number.

1. **The menu, live** (built, [#6](https://github.com/Gillesf31/detour/issues/6)). A menu button in the top bar with the light/dark switch moved into it (rules 1 and 2, flag off).
2. **The `about` release flag** (built, #5). Its declaration, the in-memory flags of `nx serve`, a test that the production config still reads `data/flags.json`, and the e2e flags helper. Opens "Remove flag `about`".
3. **The page** (built, #5). The About page, with its GitHub link, and its item in the menu, hidden while the flag is off (rules 1, 3 and 6).
4. **The About entry in Directus** (built, #5). The singleton with a title and a body per language, `cms/setup.mjs`, the schema snapshot, and the publish Flow watching it. `setup.mjs` also adds the `about` row to `feature_flags`, off, since content managers switch flags but cannot add them.
5. **The publish** (built, #5). It pulls the entry, checks both languages while `about` is on, prerenders the page and lists it in the sitemap only while on (rules 3 and 4).

Then the PO writes both texts in the hosted Directus and switches `about` on, which finishes #3 and #5 (done on 10 December 2026). Then the flag is removed (built, [#8](https://github.com/Gillesf31/detour/issues/8)): the menu item, the route and the publish no longer check it, `nx serve` fixes no flag, and `setup.mjs` no longer adds the row; the admin deletes the hosted row.

6. **The contact form** ([#7](https://github.com/Gillesf31/detour/issues/7)). The `contact` release flag, the "Messages" collection, its endpoint next to `/suggest`, and the form on the About page (rule 5).

## To update once built

- `functional-readme.md`: a section on the About page and contact; "Explore the map" (About in the menu); "Add and edit places" (the About publish rule); "Turn a feature on or off" (the `about` flag, gone since #8).
- `feature-flags-plan.md`: decision 5 and step 3 (render while on), step 4 finished.
- `seo-aeo.md`: the sitemap follows the flag.
- `cms/README.md`: the About entry and the Messages collection.
