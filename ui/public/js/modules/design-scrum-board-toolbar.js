// @ts-check
// Barra de ferramentas de visualizacao do quadro: raias, modo dos cards e densidade.
import { ds } from "./design-scrum-store.js";

function segmented(label, action, current, options) {
  const buttons = options.map(({ value, icon, text }) => `<button type="button" class="${current === value ? "is-active" : ""}" aria-pressed="${current === value}" title="${text}" onclick="${action}('${value}')"><i class="fa-solid fa-${icon}" aria-hidden="true"></i><span>${text}</span></button>`).join("");
  return `<div class="scrum-segmented" role="group" aria-label="${label}">${buttons}</div>`;
}

export function renderBoardToolbar() {
  const prefs = ds.viewPrefs;
  return `<div class="scrum-board-toolbar" role="toolbar" aria-label="Visualização do quadro">
    <div class="scrum-segmented" role="group" aria-label="Raias">
      <button type="button" onclick="setAllScrumLanes(false)" title="Expandir todas as raias"><i class="fa-solid fa-angles-down" aria-hidden="true"></i><span>Expandir raias</span></button>
      <button type="button" onclick="setAllScrumLanes(true)" title="Recolher todas as raias"><i class="fa-solid fa-angles-up" aria-hidden="true"></i><span>Recolher raias</span></button>
    </div>
    ${segmented("Modo dos cards", "setScrumCardMode", prefs.cardMode, [{ value: "compact", icon: "bars", text: "Compacto" }, { value: "expanded", icon: "table-list", text: "Expandido" }])}
    ${segmented("Densidade", "setScrumDensity", prefs.density, [{ value: "comfortable", icon: "expand", text: "Confortável" }, { value: "compact", icon: "compress", text: "Densa" }])}
  </div>`;
}
