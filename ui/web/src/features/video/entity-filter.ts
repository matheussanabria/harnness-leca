// Filter of the suggested clips by entity (EP-35.02): the names to offer and which suggestions stay visible.
import type { Clip, Entity } from "./clips-model.ts";

/** A suggestion the person has not decided on yet; accepted and manual clips are never filtered. */
const isPendingSuggestion = (c: Clip): boolean => c.origin === "suggested" && c.state === "pending";

const sameName = (a: string, b: string): boolean => a.localeCompare(b, "pt-BR", { sensitivity: "base" }) === 0;

/** Entity names of the pending suggestions, one per name (case and accents ignored), in alphabetical order. */
export function entityNames(items: readonly Clip[]): string[] {
  const names: string[] = [];
  for (const c of items) {
    if (!isPendingSuggestion(c)) continue;
    for (const e of c.suggestion?.entities ?? []) if (!names.some((n) => sameName(n, e.name))) names.push(e.name);
  }
  return names.sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** The clips to list: with an `active` name, the pending suggestions that do not cite it are hidden. */
export function visibleItems(items: readonly Clip[], active: string | null): Clip[] {
  if (active === null) return [...items];
  return items.filter(
    (c) => !isPendingSuggestion(c) || (c.suggestion?.entities ?? []).some((e) => sameName(e.name, active)),
  );
}

/** FontAwesome icon of an entity type. */
export function entityIcon(type: Entity["type"]): string {
  return (
    { pessoa: "fa-user", regiao: "fa-location-dot", simbolo: "fa-shapes", conceito: "fa-lightbulb" }[type] ??
    "fa-lightbulb"
  );
}

/** "Mostrando 2 de 5 sugestões com Newton." */
export function filterSummary(items: readonly Clip[], active: string | null): string {
  const all = items.filter(isPendingSuggestion).length;
  const shown = visibleItems(items, active).filter(isPendingSuggestion).length;
  return `Mostrando ${shown} de ${all} sugestões${active === null ? "." : ` com ${active}.`}`;
}
