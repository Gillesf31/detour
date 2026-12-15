/**
 * The places of a day out, in the order to visit them: those the AI proposed
 * that are published on the map, in the AI's order, each once, where it first
 * named it. A place the AI made up, or one still a draft, never reaches a
 * visitor (docs/ai-chat-plan.md, decision 1). None left means none fits.
 */
export function stopsOnTheMap(
  proposed: readonly string[],
  published: readonly string[],
): readonly string[] {
  const onTheMap = new Set(published);
  return [...new Set(proposed)].filter((id) => onTheMap.has(id));
}
