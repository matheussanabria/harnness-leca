// @ts-check
// Regras puras do seletor de sprints: numero, situacao, ordenacao, agrupamento e busca. Sem DOM e sem rede.

export const SPRINT_GROUPS = Object.freeze([
  { id: "active", label: "Ativas", icon: "person-running" },
  { id: "planned", label: "Planejadas", icon: "calendar-days" },
  { id: "completed", label: "Concluídas", icon: "circle-check" },
]);

export const SPRINT_STATUS_LABEL = Object.freeze({ active: "Ativa", planned: "Planejada", completed: "Concluída" });

const fold = (value) => String(value || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Situacao canonica: tudo que nao e ativa nem planejada conta como concluida. */
export function sprintGroupId(sprint) {
  if (sprint?.status === "active") return "active";
  if (sprint?.status === "planned") return "planned";
  return "completed";
}

/** Numero da sprint pelo nome ("Sprint 42" vira 42); null quando o nome nao traz um numero isolado. */
export function sprintNumber(name) {
  const match = /(?:^|[\s_-])(\d+)(?=$|[\s_-])/.exec(String(name || ""));
  return match ? Number(match[1]) : null;
}

const dateKey = (sprint) => String(sprint?.startDate || "").slice(0, 10);

/** Compara em ordem crescente: data de inicio, depois numero, depois nome natural. Nunca lexicografico em numeros. */
export function compareSprintsAsc(a, b) {
  const dateA = dateKey(a);
  const dateB = dateKey(b);
  if (dateA !== dateB) return dateA < dateB ? -1 : 1;
  const numberA = sprintNumber(a?.name);
  const numberB = sprintNumber(b?.name);
  if (numberA !== null && numberB !== null && numberA !== numberB) return numberA - numberB;
  if ((numberA === null) !== (numberB === null)) return numberA === null ? -1 : 1;
  return String(a?.name || "").localeCompare(String(b?.name || ""), "pt-BR", { numeric: true });
}

/** @param {any[]} sprints @param {"asc"|"desc"} [order] */
export function sortSprints(sprints = [], order = "desc") {
  const sorted = [...sprints].sort(compareSprintsAsc);
  return order === "asc" ? sorted : sorted.reverse();
}

/** Busca por numero exato ("42" nao acha "Sprint 4"), parte do nome ou id, ignorando acentos e caixa. */
export function sprintMatchesQuery(sprint, query) {
  const text = fold(query);
  if (!text) return true;
  if (/^\d+$/.test(text)) return (String(sprint?.name || "").match(/\d+/g) || []).some((token) => Number(token) === Number(text));
  return fold(`${sprint?.name || ""} ${sprint?.id || ""}`).includes(text);
}

/**
 * Grupos na ordem Ativas, Planejadas, Concluidas, ja ordenados e filtrados.
 * A sprint selecionada nunca some, mesmo concluida e oculta pelo toggle.
 * @param {any[]} sprints
 * @param {{ query?: string, hideCompleted?: boolean, order?: "asc"|"desc", selectedId?: string|null }} [options]
 */
export function groupSprints(sprints = [], { query = "", hideCompleted = false, order = "desc", selectedId = null } = {}) {
  const groups = SPRINT_GROUPS.map((group) => ({ ...group, total: 0, items: /** @type {any[]} */ ([]) }));
  const byId = new Map(groups.map((group) => [group.id, group]));
  for (const sprint of sortSprints(sprints, order)) {
    const group = byId.get(sprintGroupId(sprint));
    if (!group) continue;
    group.total += 1;
    const hidden = hideCompleted && group.id === "completed" && sprint.id !== selectedId;
    if (!hidden && sprintMatchesQuery(sprint, query)) group.items.push(sprint);
  }
  return groups.filter((group) => group.items.length);
}

export function countCompleted(sprints = []) {
  return sprints.filter((sprint) => sprintGroupId(sprint) === "completed").length;
}

/** Rotulo curto da selecao atual do seletor. */
export function sprintSelectionLabel(scrum, filter) {
  if (filter === "all") return { name: "Todas as sprints", status: null };
  const id = filter === "active" ? scrum?.activeSprintId : filter;
  const sprint = (scrum?.sprints || []).find((item) => item.id === id);
  return { name: sprint?.name || "Sprint", status: sprint ? sprintGroupId(sprint) : null };
}
