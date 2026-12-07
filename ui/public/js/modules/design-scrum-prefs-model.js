// @ts-check
// Preferencias de visualizacao do quadro Scrum: valores padrao, validacao e transformacoes puras.
// Sao apresentacao apenas: nunca alteram historias, raias nem o historico de transicoes.

export const CARD_MODES = Object.freeze(["compact", "expanded"]);
export const DENSITIES = Object.freeze(["comfortable", "compact"]);
export const DRAWER_MIN = 320;
export const DRAWER_MAX = 720;
const LIST_LIMIT = 200;

export const DEFAULT_PREFS = Object.freeze({
  hideCompleted: true,
  sprintOrder: "desc",
  collapsedLanes: /** @type {string[]} */ ([]),
  cardMode: "compact",
  cardOverrides: /** @type {string[]} */ ([]),
  density: "comfortable",
  drawerWidth: 480,
  drawerCollapsed: false,
});

const ids = (value) => (Array.isArray(value)
  ? [...new Set(value.filter((item) => typeof item === "string" && item && item.length <= 120))].slice(0, LIST_LIMIT)
  : []);

/** Aceita apenas campos validos; o que faltar ou vier invalido volta ao padrao. */
export function normalizePrefs(input) {
  const raw = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const width = Number(raw.drawerWidth);
  return {
    hideCompleted: typeof raw.hideCompleted === "boolean" ? raw.hideCompleted : DEFAULT_PREFS.hideCompleted,
    sprintOrder: /** @type {"asc"|"desc"} */ (raw.sprintOrder === "asc" ? "asc" : "desc"),
    collapsedLanes: ids(raw.collapsedLanes),
    cardMode: CARD_MODES.includes(raw.cardMode) ? raw.cardMode : DEFAULT_PREFS.cardMode,
    cardOverrides: ids(raw.cardOverrides),
    density: DENSITIES.includes(raw.density) ? raw.density : DEFAULT_PREFS.density,
    drawerWidth: Number.isFinite(width) ? Math.min(DRAWER_MAX, Math.max(DRAWER_MIN, Math.round(width))) : DEFAULT_PREFS.drawerWidth,
    drawerCollapsed: typeof raw.drawerCollapsed === "boolean" ? raw.drawerCollapsed : DEFAULT_PREFS.drawerCollapsed,
  };
}

const toggled = (list, id) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id].slice(-LIST_LIMIT));

export const isLaneCollapsed = (prefs, laneId) => prefs.collapsedLanes.includes(laneId);

export const toggleLane = (prefs, laneId) => ({ ...prefs, collapsedLanes: toggled(prefs.collapsedLanes, laneId) });

export const setAllLanes = (prefs, laneIds, collapsed) => ({ ...prefs, collapsedLanes: collapsed ? ids(laneIds) : [] });

/** Card expandido: o modo global vale, exceto para quem foi invertido individualmente. */
export function isCardExpanded(prefs, storyId) {
  const inverted = prefs.cardOverrides.includes(storyId);
  return prefs.cardMode === "expanded" ? !inverted : inverted;
}

export const toggleCard = (prefs, storyId) => ({ ...prefs, cardOverrides: toggled(prefs.cardOverrides, storyId) });

/** Trocar o modo global limpa as excecoes individuais. */
export const setCardMode = (prefs, mode) => ({ ...prefs, cardMode: CARD_MODES.includes(mode) ? mode : prefs.cardMode, cardOverrides: [] });

export const setDensity = (prefs, density) => ({ ...prefs, density: DENSITIES.includes(density) ? density : prefs.density });
