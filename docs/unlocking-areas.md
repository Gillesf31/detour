# Unlocking an area

Détour started with Brome-Missisquoi, but places elsewhere in Québec are welcome. This page says what happens to the map when a place is published outside Brome-Missisquoi: its area unlocks, like Brome-Missisquoi today.

Decided in a workshop on 2 December 2026 ([issue #8](https://github.com/Gillesf31/detour/issues/8)). It changes some of [Areas outside Brome-Missisquoi](locked-areas.md), decided on 1 November: see "What this changes" below.

**Built so far:** the rule that says which areas are Coming soon (rule 4) is written, the borders of every Québec area and which areas touch are in the code (step 2), and each published place gets its area at publish, a place outside Québec being refused (step 3, rules 2 and 3). The map's labels, and the Coming soon names in the screen-reader sentence, now follow the unlocked areas, which each page carries from the last publish (step 4, first part, rule 7). The fade and a border line for each unlocked area are drawn from the official borders, which each page carries too (step 4, second part). Brome-Missisquoi's line moved a little: it now follows the official border, not OpenStreetMap's. Every other Québec area has a label at a point computed inside it (but the one the official dataset has not named yet), and the map shows only the labels near where it looks (step 4, third part). The map opens on all the unlocked areas together, and visitors can go anywhere from there (step 5, rule 5). The title, the description and the screen-reader sentence name the unlocked areas, and the docs describe Détour as covering Québec, starting with Brome-Missisquoi (step 6, rule 6). The suggestion page refuses a pin outside Québec, opens on the unlocked areas and says Québec in its description (step 7, rule 8). The land outside Québec has no label (step 8, open question 7).

## Words used on this page

- **Area**: a Québec MRC (a group of towns, like a county), or a city that does an MRC's job, such as Sherbrooke, Longueuil, Montréal or Laval. Outside Québec, a province or a US state.
- **Unlocked**: the area is not faded, has its own border line and has no label, like Brome-Missisquoi today.
- **Locked**: the area is faded and has a label ("Coming soon to Détour" or "No places here yet"). The land outside Québec is faded with no label (open question 7).

## Rules

### 1. One published place unlocks its area; none locks it again

An area is unlocked as soon as it has one published place, and locks again when it has none. The site works this out from the published places at each publish. Nothing else is remembered.

Examples:

- Memphrémagog shows "Coming soon to Détour". A content manager publishes "Abbaye de Saint-Benoît-du-Lac". After that publish, Memphrémagog is no longer faded, its border is drawn and its label is gone.
- The abbey is the only place in Memphrémagog and goes back to draft. After that publish, Memphrémagog is faded again with "Memphrémagog · Coming soon to Détour" (it still borders Brome-Missisquoi). The abbey's old link behaves like the link of any unpublished place.
- Brome-Missisquoi is no exception. If its last place goes back to draft, it locks like any other area (decided on 2 December 2026).
- A visitor hides "Culture" with the filters, so Memphrémagog shows no pin. It stays unlocked: the filters never change the areas, the opening view or the wording. The bottom line already says "17 of 18 places · Show all".

### 2. The exact borders decide which area a place is in

At publish, each place's area is found with the precise official borders and stored with the place. The map draws simpler borders that are lighter to load, which can be off by tens of metres, but they never decide.

Examples:

- "Vignoble du Domaine Pinnacle" in Frelighsburg is 60 m north of the US border. On the simpler border drawn on the map its pin looks like it is in Vermont. It is in Brome-Missisquoi, because the exact border decides.
- A pin on the water of Lake Memphrémagog, or on the line between two MRCs, gets the area the exact border gives it.

### 3. Only places in Québec can be published

Every area of Québec has a border on file, so a place outside all of them is outside Québec. The website update is refused, and the editing tool shows the failed-update notice, naming the place and saying it is outside Québec. The site stays as it was. US states never unlock.

Examples:

- A content manager publishes "Jay Peak" in Vermont: the update is refused, and the notice names Jay Peak.
- A content manager drops a Frelighsburg vineyard's pin 300 m south of the border by mistake: the update is refused the same way, which catches the mistake.
- A place in Ontario or New Brunswick is refused the same way (confirmed on 2 December 2026).

### 4. Coming soon = a Québec area next to an unlocked area

A locked Québec area is "Coming soon to Détour" when it borders at least one unlocked area. The list follows the unlocked areas by itself: nobody keeps it by hand. Provinces and US states are never Coming soon.

Examples:

- Today, with only Brome-Missisquoi unlocked: La Haute-Yamaska, Le Haut-Richelieu, Memphrémagog and Rouville are Coming soon, named in that order (French alphabetical order).
- Memphrémagog unlocks: Sherbrooke, Coaticook and Le Val-Saint-François go from "No places here yet" to "Coming soon to Détour". La Haute-Yamaska, Le Haut-Richelieu and Rouville stay Coming soon.
- Memphrémagog locks again: Sherbrooke, Coaticook and Le Val-Saint-François go back to "No places here yet".
- Vermont borders both Brome-Missisquoi and Memphrémagog and is never Coming soon. It has no label (open question 7): it is faded like all the land outside Québec.
- Montréal unlocks: Longueuil and Laval, across the river, become Coming soon (open question 10).

### 5. The map's view follows the unlocked areas

The map opens on all unlocked areas together. Visitors can then drag and zoom out anywhere, as on any map: the land without places is faded and labelled, but never out of reach (decided on 4 December 2026, after a zoom-out limit was built and felt like a lock).

Examples:

- Brome-Missisquoi and Memphrémagog are unlocked. A visitor opens detour.quebec on a phone, with no link to a place: both areas are on the screen.
- A lookout in Percé is published: Le Rocher-Percé unlocks, and the map opens on Brome-Missisquoi and Le Rocher-Percé together.
- As long as only Brome-Missisquoi is unlocked, the view is as today.

### 6. The texts name the unlocked areas

The page title, the description search engines show, and the sentence screen readers hear name the unlocked areas. They are updated at each publish. When the list gets long, it is cut short.

Examples:

- "Places cover Brome-Missisquoi and Memphrémagog. Coming soon to Détour: Coaticook, La Haute-Yamaska, Le Haut-Richelieu, Le Val-Saint-François, Rouville, Sherbrooke."
- The description says "in Brome-Missisquoi and Memphrémagog".
- With many areas: "Brome-Missisquoi, Memphrémagog and 3 more areas" (where to cut is still open).

### 7. A slow connection does not change the areas

The page arrives with the areas as they were at the last publish. If the places then fail to load, the borders, fade, labels and view stay as they arrived; only the pins are missing until "Try again" works.

Example:

- A visitor in Sutton on a weak connection opens the home page. Loading the places fails: Memphrémagog stays unlocked, with no pins, and the bottom line offers "Try again".

### 8. Visitors can suggest a place anywhere in Québec

A suggestion is accepted in any Québec area, locked or not: a good suggestion is how a new area gets its first place. A pin outside Québec is refused before sending.

Examples:

- A visitor suggests a café in Granby (La Haute-Yamaska, locked): it is sent and thanked as today.
- A visitor puts the pin in Burlington, Vermont: the form says "Détour covers Québec only: move the pin into Québec" ("Détour couvre seulement le Québec : placez l'épingle au Québec", decided on 4 December 2026), nothing is sent, and what they wrote is kept.
- A visitor puts the pin on Lake Memphrémagog, 300 m north of the border: it is sent. A pin less than 1 km outside Québec's outline goes through, since the outline the form checks against is a lighter drawing of the border (open question 5).

## What this changes in "Areas outside Brome-Missisquoi"

- **Coming soon** is no longer "the four MRCs that border Brome-Missisquoi" but rule 4 above.
- **Rule 6** ("the map stays around the region") is dropped: the map opens on the unlocked areas (rule 5 above), and visitors can go anywhere from there.
- **"When a second region opens"** (not decided yet) is decided: rule 4.
- **Open question 4** (cities that act as an MRC) is answered: each one is one area, named as in the official list.
- **Open question 9** (where the shapes come from) is answered: see "Where the borders come from" below.
- The content rule "Places outside Brome-Missisquoi, for now" becomes "Places outside Québec are not allowed".

## Questions asked in the workshop

Each question, the answer chosen, and the other options that were turned down. Kept so we know why, if a choice is questioned later.

| #   | Question                                                                                       | Chosen                                                                                             | Turned down, and why                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | How many places unlock an area?                                                                | One place                                                                                          | A minimum such as 5: the "Coming soon" label would contradict the pins, and the number is arbitrary. A content manager opens the area by hand: one more field, and a step people forget. Places hidden until the area unlocks: a published place could stay invisible without anyone noticing. |
| 2   | A place is published in an area whose border is not in the code yet. What happens?             | Ship the borders first, so this cannot happen                                                      | Pin on faded land, area stays locked: the map contradicts itself. Refuse the publish: blocks the content manager until a developer ships the border. Borders for the 4 neighbours only: leaves the problem for every other area.                                                               |
| 3   | A place is published in Vermont (on purpose, or by a pin dropped on the wrong side).           | Refused, the content manager is told                                                               | Pin on faded land: contradicts "Détour stays in Québec". Vermont unlocks like any area: drops the Québec-only promise. Place silently left off the map: it goes missing and nobody knows.                                                                                                      |
| 4   | Once Memphrémagog unlocks, what do its own neighbours show?                                    | They become Coming soon, by themselves                                                             | A list kept by hand: it runs out and goes stale. No more Coming soon at all: we lose the message that the map is growing.                                                                                                                                                                      |
| 5   | Where does the map open once two areas are unlocked?                                           | On all unlocked areas                                                                              | Always Brome-Missisquoi: a newly unlocked area is easy to miss. Fit all the pins: the view moves with every publish, and one far-away place stretches it.                                                                                                                                      |
| 6   | What replaces "Brome-Missisquoi" in the title, the description and the screen-reader sentence? | A list of the unlocked areas, cut short when long                                                  | "Eastern Townships": wrong for Le Haut-Richelieu and Rouville, in Montérégie. "Southern Québec": loses the local search words. Keep "Brome-Missisquoi": the texts stop matching the map.                                                                                                       |
| 7   | An area's last place goes back to draft.                                                       | The area locks again                                                                               | Stays unlocked once opened: needs a record of the areas kept outside the places. Refuse to unpublish the last place: blocks taking down a private or unsafe place.                                                                                                                             |
| 8   | The places fail to load on a weak connection.                                                  | Keep the areas as the page arrived                                                                 | Fall back to Brome-Missisquoi only: areas flash back to faded. Hide all labels and fades: the map looks unfinished on every slow connection.                                                                                                                                                   |
| 9   | A place is published in Sherbrooke, which has no border on file.                               | Ship the border of every Québec MRC (about 90) and of every city that does an MRC's job            | Refuse it like Vermont: blocks real Québec places. Pin on faded land: the map contradicts itself.                                                                                                                                                                                              |
| 10  | What is one area for Sherbrooke, Longueuil, Montréal?                                          | One area each, as in the official list (Montréal is the whole island, Longueuil the agglomeration) | Merge each city into a neighbouring MRC: hand-made borders, and the label would cover Sherbrooke without naming it. Use the 22 tourism regions: goes back on the 1 November decision, and one place would unlock all of the Eastern Townships.                                                 |
| 11  | A pin sits a few metres from a border. Which area is it in?                                    | The exact borders decide, at publish                                                               | Simpler borders with a tolerance of about 200 m: the tolerance is a guess, and a pin between two MRCs could get the wrong one. The content manager picks the area: one more field, which can contradict the pin.                                                                               |
| 12  | The filters hide every place of an area.                                                       | The area stays unlocked                                                                            | The area fades while its places are hidden: borders blink as visitors use the filters. A "All places here are hidden" message: repeats the count in the bottom line.                                                                                                                           |
| 13  | Where may visitors suggest a place?                                                            | Anywhere in Québec; refused outside it                                                             | Unlocked areas only: no area could ever get its first place from a suggestion. Anywhere, as today: a visitor in Vermont is thanked for a place that can never be published.                                                                                                                    |
| 14  | Rule 6 stops the map at "southern Québec", but places are now allowed anywhere in Québec.      | The limit follows the unlocked areas. Changed on 4 December 2026: no limit at all, see rule 5      | A fixed limit at all of Québec: visitors can zoom out to a mostly faded province. Keep southern Québec: a place in Gaspésie could only be reached by a link.                                                                                                                                   |

## Open questions

1. ~~**Where the lists are cut short** in the title, the description and the screen-reader sentence, and the French wording ("et 3 autres territoires"?).~~ Answered on 4 December 2026: up to three areas are all named; from four, the first two, then "and 2 more areas" / "et 2 autres territoires". The areas with the most places come first, ties in French alphabetical order. In French, no preposition before the names, which would differ by area (en Brome-Missisquoi, dans La Haute-Yamaska, à Sherbrooke): "Lieux à découvrir : Brome-Missisquoi et Memphrémagog", "Carte : Brome-Missisquoi et Memphrémagog". With no area unlocked, the texts say Québec.
2. ~~**The margin** around the unlocked areas for how far the map can be zoomed out.~~ No longer asked: answered on 3 December 2026 with half their size beyond each edge, then on 4 December 2026 the limit was taken away, as it made the map feel locked.
3. ~~**Which official dataset** gives the borders, its licence, and how often it is refreshed.~~ Answered on 2 December 2026: see "Where the borders come from".
4. ~~**Where each of the ~100 labels sits**, now that the list is no longer picked by hand (question 5 of "Areas outside Brome-Missisquoi").~~ Answered on 3 December 2026: at a point the border script computes inside each area; Vermont and New Hampshire keep hand-picked points, moved close to the border on 3 December 2026 so they show from the region. Ontario and New Brunswick have no label until question 7 is answered. (Vermont and New Hampshire's labels were removed on 4 December 2026, question 7.)
5. ~~**How the suggestion form knows a pin is in Québec** without refusing a real pin near the border.~~ Answered on 4 December 2026: against a light outline of Québec, never more than about 550 m off the official border, with 1 km of margin, so a pin in Québec is never refused; one up to 1 km outside is taken, and a content manager sorts it out.
6. ~~**Two unlocked areas that touch**: one outline around both, or the line between them drawn too?~~ Answered on 3 December 2026: each area keeps its own line.
7. ~~**Ontario and New Brunswick**: refused like Vermont? Do they still show a label?~~ Refused: answered on 2 December 2026 (rule 3). Labels: answered on 4 December 2026, no province or state has a label, Vermont and New Hampshire included. The fade alone shows that everything outside Québec is outside Détour (step 8).
8. ~~**Brome-Missisquoi with no place.** By rule 1 it would lock too. Is that wanted?~~ Answered on 2 December 2026: yes, it locks like any other area (rule 1).
9. **French wording** of the new sentences. The suggestion form's refusal is decided (4 December 2026, rule 8). The refusal notice in the editing tool keeps the reason in English, like every other refusal (decided on 2 December 2026).
10. ~~**Areas that touch across water.** The official borders run through rivers and lakes, so Montréal touches Longueuil and Laval across the water, and would make them Coming soon. Is that wanted? The same goes for the Îles-de-la-Madeleine, which touch Le Golfe-du-Saint-Laurent, Le Rocher-Percé and Minganie across the gulf.~~ Answered on 4 December 2026: yes, touching across water counts everywhere, the gulf included. Bridges and ferries link these areas, and nobody keeps a list of exceptions. Nothing to build: it works this way today.
11. **Areas that meet at a single point** do not count as touching (for example Longueuil and Le Haut-Richelieu). Is that right?

## Where the borders come from

Decided on 2 December 2026 (open question 3).

- **The dataset**: "Découpages administratifs", published by Québec's Ministère des Ressources naturelles et des Forêts on [Données Québec](https://www.donneesquebec.ca/recherche/fr/dataset/decoupages-administratifs). Its MRC layer has 104 areas: the MRCs, and the cities that do an MRC's job, such as Sherbrooke, Longueuil, Montréal and Laval (listed there as "Municipalité régionale de comté géographique").
- **Licence**: CC-BY 4.0, free to use if the source is named. The map's credits say "Source : MRNF, Découpages administratifs (CC-BY 4.0)".
- **Two versions of the same borders**: the precise one (1:20 000) decides at publish which area a place is in (rule 2). A lighter copy with fewer points draws the map. Which areas touch is worked out from the same data, not written by hand.
- **Kept up to date**: the ministry updates the dataset monthly when something changes. We keep the version we use in the code (first one: November 2026) and take a new one by hand when its list of changes shows an MRC border moved, which is rare.
- **Not in it**: Vermont, New Hampshire, Ontario and the other neighbours. None of the rules needs their borders: a place outside every Québec border is refused, and their labels only need a point, as today. If we want to draw them one day, Natural Earth is a public-domain source.
- **Turned down**: Statistics Canada's census divisions. Nearly the same areas, but updated only every 5 years.

## In what order it gets built

1. Which areas are Coming soon, from the unlocked areas and which areas touch (rule 4). Written; the site still passes Brome-Missisquoi as the only unlocked area.
2. The borders of every Québec area, from "Découpages administratifs", and which areas touch. Done: version of November 2026, 104 areas. Brome-Missisquoi's neighbours in the official data are the same four as before.
3. At publish, each place gets its area, and a place outside Québec is refused (rules 2 and 3). Done: the pull finds the area with the exact borders, which each release now carries. The 32 published places and the 12 development places are all in Brome-Missisquoi. The development file `places.json` has no areas yet: step 4 adds them when the map starts reading them.
4. The map: fade, borders and labels from the unlocked areas (rules 1 and 7). In three parts: (a) the unlocked areas come from the places' areas and arrive with each page, the app shell included, and the labels and the screen-reader sentence follow them (done); (b) the fade and the border lines of the unlocked areas, each area with its own line (open question 6), from light borders each page carries (done); (c) a label for every area, at a point computed inside it (open question 4); the map shows only the labels near where it looks, and places them again each time it stops moving (done).
5. The opening view (rule 5). Done: the map opens on the box around the unlocked areas' borders that each page carries. A zoom-out limit was built too, then taken away on 4 December 2026. The suggestion page's map opens on them too, since step 7.
6. The texts (rule 6), and the product description in `README.md`, `AGENTS.md` and the functional README ("places across Québec, starting with Brome-Missisquoi"), so the docs and the site change together. Done: the server works the unlocked areas out from the places it renders each page with, so the title and description are in the published HTML. The sentence drops "only": "Places cover Brome-Missisquoi." The suggestion page's own description says Québec since step 7, as a suggestion is welcome anywhere in Québec (rule 8).
7. Suggestions (rule 8). Done: the suggestion page checks the pin against Québec's outline, a lighter drawing of the official borders (`tools/areas/write-outline.mjs`) that comes with that page only, and refuses one more than 1 km outside it. Its map opens on the unlocked areas, and its description says "a place in Québec" ("un lieu du Québec").
8. No labels outside Québec (open question 7). Done: Vermont and New Hampshire lost "Détour stays in Québec", and the map labels Québec's areas only.

## To update in the functional README once built

- ~~"Suggest a place": a pin outside Québec is refused (step 7).~~ Done.
- ~~"Explore the map": no "Détour stays in Québec" label on Vermont and New Hampshire (step 8).~~ Done.
