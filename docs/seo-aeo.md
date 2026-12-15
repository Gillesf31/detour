# SEO and AEO requirements

Decision note. Status: proposed. Technology-neutral on purpose: it states what search engines and answer engines need. How to deliver it (static generation, server rendering, framework, hosting) is decided afterwards, against these requirements.

AEO = answer engine optimization: being found, understood and cited by AI assistants and answer engines (chat assistants, AI search, voice), not only ranked in a list of links.

## Goal

When someone asks "where can I eat/stay/visit in Brome-Missisquoi?" (or in another area of Québec that has places), or searches a place by name, in French or English, our pages are found, understood, and cited with correct information.

## Requirements

### R1. Complete content in the first response

Every page returns its full meaning (name, description, address, hours, links) in the initial HTML, with no script execution needed.

- Many AI crawlers and link-preview bots do not run JavaScript. Search engines that do run it index it later and less reliably.
- Content that exists only after client-side rendering is, for these readers, absent.
- The map is a presentation layer. The information on it must also exist as plain text on the page.

### R2. One stable, indexable URL per place (and per list)

- Each place has its own URL, per language, that never changes once published. Slugs are stable; a renamed place keeps its old URL with a permanent redirect.
- Browse pages (by category, by town) exist as real URLs too, with text, not only as map filters.
- Every URL has a canonical address; no duplicate content across variants.

### R3. Fresh, accurate data

- What a crawler reads must match the truth. A closed or moved place that still shows old details hurts ranking and gets wrong answers cited by assistants.
- Define a maximum acceptable delay between a data change and the public page reflecting it. Proposed: hours, not days.
- Pages show a "last updated" date, in both the text and the structured data.

### R4. Bilingual done properly

- FR and EN versions live on separate URLs, each fully in its language (content and UI), declared with `hreflang` including `x-default`.
- No language chosen by cookie or script alone: a crawler must reach both versions through plain links.
- Place content is genuinely written in both languages, not machine-mirrored.

### R5. Structured data

- Every place page carries machine-readable data (schema.org `Place` or the right `LocalBusiness` subtype): name, address, geo, hours, phone, website, images, category, language.
- The data in markup equals the visible text. Never markup information the page does not show.
- Site-level data: organisation or website entity, breadcrumb, list pages as item lists.

### R6. Answer-ready content (AEO)

- Each place page opens with a short, factual, self-contained summary (what it is, where, why it is worth a visit) that can be quoted on its own.
- Facts are explicit and consistent: one canonical name, address and category wording, identical across pages, structured data and any outside listing.
- Pages answer likely questions directly ("Is it open on Sunday?", "Is it family friendly?", "What is nearby?") in plain sentences, not only in icons or map pins.
- Clear provenance: who curates the places and why they are hand-picked. This supports trust signals for both search and AI citation.

### R7. Discovery and crawl control

- Sitemap listing all indexable URLs in both languages, with last-modified dates, updated when data changes.
- The About page is in the sitemap in both languages, rendered with its text from Directus ([about-page-plan.md](about-page-plan.md)).
- Pages with nothing to find, such as the form to suggest a place, are left out of the sitemap and marked `noindex`; they keep their `hreflang` pair, so each language opens the other.
- A page behind a release flag, such as the chat page, is not prerendered, so the sitemap never lists it whatever the flag says; it is also marked `noindex`.
- `robots` rules that allow search and AI crawlers deliberately. Decide the policy on AI crawlers explicitly (allow citation, decide on training use) rather than by default.
- Optional: an `llms.txt` style summary of the site for AI tools. Low cost, unproven impact.
- Internal links between related places (same town, same category) so every page is reachable in a few clicks without the map.

### R8. Speed and usability

- Good Core Web Vitals on a mid-range phone on mobile data. Mobile-first is both a product rule and a ranking factor.
- Images sized and compressed, with descriptive alt text in the page language.
- Accessible markup (headings in order, landmarks, labels): it helps assistive tech and also helps machines parse the page.

### R9. Social and sharing

- Each page has title, description and preview image so a shared link looks right on messaging apps and social networks.

## What the requirements imply for delivery

Technology-neutral conclusions:

- **R1 and R3 together decide the rendering approach.** Pages must be complete HTML at request time, and fresh within the agreed delay.
  - If data changes rarely, pages may be built ahead of time and rebuilt on change (a data change triggers a rebuild and publish, within the freshness delay).
  - If data changes often, or there are too many pages to rebuild quickly, pages must be produced on demand with caching.
  - A page that needs client-side script to show its content fails R1, whatever the stack.
- **The data source is replaceable.** The same place data must feed the page, the structured data, the sitemap, the URL list and the language alternates, from one source of truth, so none of them drifts apart.
- **The map stays optional.** The page content never depends on the map loading.

## How to choose the delivery approach later

Answer these, then pick the cheapest approach that satisfies R1 to R3:

1. How often do places change, and how many places will there be?
2. What freshness delay is acceptable (R3)?
3. Who edits the data, and can a publish step trigger a rebuild?

## Verification (applies to any technology)

- Fetch a place page with a plain HTTP client and no script execution: name, summary, address, hours and structured data are all present, in the right language.
- Structured data passes a validator and matches the visible text.
- Every page is reachable from the sitemap and by plain links, in both languages, with correct `hreflang` pairs.
- Change a place, then measure the time until the public page and the sitemap reflect it. It must be within the agreed delay.
- Lighthouse (or equivalent) on a throttled phone: performance, accessibility and SEO checks pass.
- Ask two or three assistants about sample places and check the answers and the cited sources.

## Out of scope for now

- Analytics and search-console automation (no analytics until the roadmap step that needs them).
- Paid search, link building, review management.

## Open questions

- Slug scheme: derived from the name, or an explicit stable field? What happens on rename?
- Target freshness delay and expected update frequency.
- Policy for AI crawlers: allow citation, allow training, or neither.
- Which place subtypes need specific structured data (restaurant, lodging, attraction, farm shop...)?
- Who writes and reviews the bilingual summaries and Q&A content?
