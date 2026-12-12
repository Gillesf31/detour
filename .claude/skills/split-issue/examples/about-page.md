# Example: the About page (#5)

Done by hand on 6 December 2026, before this skill existed. It is the less common case: a workshop had already run on the whole issue, so its rules were the seams. Without one, the skill slices first by journey and each slice gets its own workshop. The skill would now leave #5 as a tracker; at the time #5 kept the page slice.

**Before.** #5 "Add an About page edited in the CMS", `size: L`, with a workshop: six rules in [docs/about-page-plan.md](https://github.com/Gillesf31/detour/blob/main/docs/about-page-plan.md#rules).

**Seams.** The workshop rules, grouped by what a visitor meets:

| Slice                                              | Rules   | Size | Flag      | Ships alone because                                      |
| -------------------------------------------------- | ------- | ---- | --------- | -------------------------------------------------------- |
| #6 Add a top-bar menu holding the theme switch     | 1, 2    | M    | none      | The theme switch fills the menu, so it is never empty    |
| #5 The About page, its Directus entry, the publish | 3, 4, 6 | L    | `about`   | Hidden until the PO writes both texts and switches it on |
| #7 Add a contact form to the About page            | 5       | L    | `contact` | The GitHub link reaches the team until then              |

Then #8 "Remove flag `about`" (`size: S`) once the page was live.

**Recorded.** A comment on #5 naming #6 and #7, and a "Split into three issues" paragraph in the plan doc's intro.
