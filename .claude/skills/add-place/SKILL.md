---
name: add-place
description: 'Add or edit a Détour place in Directus from chat. Use when the user wants to add, enter, create, edit, fix, update or publish a place, gives photos of a place ("here are photos of …", a folder of pictures), asks to put a place on the map, or wants to see the drafts or the places in the CMS. Looks the place up on the web, writes its text in French and English, shows the draft and asks what it cannot settle, then sends it to the hosted Directus as a draft through the API. Publishes only when the user says so. Never deletes a place, never uses the admin password, never prints the token.'
---

# Add a place

Turn a few photos and a place name into a place in Directus (`https://cms.detour.quebec`), in both languages, as a draft; publish it when the user says so. Run the scripts from the repository root. `--env local` targets the run-detour Directus instead, only when the user asks for it.

## Steps

1. **Check access.** Run `.claude/skills/add-place/scripts/add-place.sh list`. Done when it lists the places. If `cms/editor.env` is missing, stop and point the user at "Enter places with Claude" in `cms/README.md`.
2. **Find the place.** Search the web (several searches in one turn) for its exact location, what it is, the seasons it is open, whether it costs anything, how long a visit takes and how hard it is. Look at each photo with Read. Keep the source URL of each fact. Done when each fact has a source or is marked unknown.
3. **Ask what you cannot settle**, in one AskUserQuestion call (up to 4 questions, your recommended answer first): which place it is when several match, a fact the sources disagree on or do not give, which photos to keep and which one opens the place, the `id` when the name gives no obvious slug. Never ask what a source answers. Done when nothing is guessed.
4. **Prepare the photos.** Run `.claude/skills/add-place/scripts/prepare-photos.sh <id> <photos or folder>`. Done when it prints `N photos ready in cms/drafts/<id>/`.
5. **Write the draft** to `cms/drafts/<id>.json`, in the shape of one entry of `libs/website/places/adapters/static/places.json`; photo `src` is the file name in `<id>/` (`"<id>/sunset.jpg"`), best photo first. Follow the rules in "What every place tells" (`docs/functional-readme.md`). Run `.claude/skills/add-place/scripts/add-place.sh check cms/drafts/<id>.json`. Done when it says `follows the rules`.
6. **Show the draft** in chat: name, why go, description and tips in FR then EN; the facts, each with its source; the coordinates with `https://www.openstreetmap.org/?mlat=<lat>&mlon=<lon>#map=17/<lat>/<lon>` so the user checks the pin; the category and any other ones; the arrival point, if there is one, with the same link; the photo order with their captions. Ask for an OK or changes. Done when the user says yes; apply their changes and show again until then.
7. **Send it.** Run `.claude/skills/add-place/scripts/add-place.sh push cms/drafts/<id>.json --yes`. Done when it prints `created as a draft` or `updated (status unchanged)` with the Directus link; give the user the link.
8. **Publish only when asked** ("publish it", "put it online"): run `.claude/skills/add-place/scripts/add-place.sh publish <id> --yes`. Done when it prints `<id> is published`; tell the user the website shows it a few minutes later.

To edit a place: `add-place.sh show <id> > cms/drafts/<id>.json`, change the file, then steps 5 to 7. Its photos stay Directus file ids; new photos go through step 4.

## Writing the text

- French is Québec French (`stationnement`, `chemin`, `traversier`), in the tone of the places in `places.json`.
- `highlight` is one sentence on why the trip is worth it, under 90 characters, no "Discover" or "Découvrez".
- `description` is 2 to 4 sentences of what is there, from the sources, without opening hours, prices or phone numbers.
- At most 3 tips, practical (parking, best time of day, what to bring), each in both languages.
- Photo captions say what the photo shows, for screen readers: "Le pont couvert vu de la rive, en automne".
- `arrivalPoint` (`{ "latitude": …, "longitude": … }`, like `coordinates`) is for a place whose pin isn't where to drive: a summit with its parking elsewhere, a view with nowhere legal to stop. Leave it out when the pin works; directions then end at the pin.
- `category` is what the place mainly is, and gives its pin: one value from `CATEGORIES` in `libs/website/places/domain/src/lib/categories.ts` (`lookout`, `vineyard`, `restaurant`, `coveredBridge`…). Always give one; ask in step 3 when two fit equally. `otherCategories` lists what else it is, for filters (a summit reached by a trail: `"category": "summit", "otherCategories": ["trail"]`); leave it out when nothing else fits.
- Facts take only these values, and stay out when unconfirmed: `visitLength` `short` (under 30 min), `hour`, `halfDay`, `day`; `seasons` any of `spring`, `summer`, `fall`, `winter`; `cost` `free`, `someFees` (free to get in, but parking, rentals or tastings cost money: say which in a tip) or `paid` (paying to get in); `effort` `easy`, `moderate`, `hard`.

## Gotchas

- Never run `push`, `publish` or `unpublish` with `--yes` before the user approved that exact draft or said to publish; without `--yes` they only print what they would do.
- Never delete a place or a photo: the script cannot, and the user does it in Directus.
- Never print, copy or commit `cms/editor.env`; never sign in with the admin password from `cms/.env` or SSM.
- Every save, drafts included, starts a website build; only the last one of a series finishes, and a draft changes nothing on the site. Push once per approved draft, not after each small change.
- Changing the `id` in a draft makes a new place instead of renaming it. Renaming is done in Directus.
- `push` writes the uploaded file ids back into the draft: push the same file again instead of the photos, or the photos are uploaded twice.
- A place found in the sources outside Brome-Missisquoi: ask before adding it; the map only covers this MRC.

Last verified: 2026-11-03 with Directus 12.4.1 on the local instance (draft push, publish, re-push of an edit keeping status and photos, pull-places, rule and URL checks); hosted run pending.
