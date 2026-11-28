// @ts-check
// EP-22 side menu: markup of the shell. Strings only; the page slots are moved into it by app-shell.js.
import { renderBrand, renderNav } from "./app-header.js";
import { esc } from "./dom.js";

const icon = (/** @type {string} */ name) => `<i class="fa-solid ${name}" aria-hidden="true"></i>`;

/**
 * Top bar (phones), veil and side panel. "Nesta tela" exists only when the page has actions of its own.
 * @param {{ current?: string, hasActions?: boolean }} [options]
 */
export function renderShell({ current = "", hasActions = false } = {}) {
  const actions = hasActions ? '<div class="sb-screen"><div class="sb-sec">Nesta tela</div></div>' : "";
  return `<div class="sb-bar">
    <button type="button" class="sb-btn sb-open" aria-label="Abrir menu" aria-expanded="false" aria-controls="appSidebar">${icon("fa-bars")}</button>
    <a class="sb-bar-logo" href="/funcionalidades" aria-label="Harness: Início"><img src="/img/harness-logo.png" alt="" width="28" height="28"></a>
    <div class="sb-bar-project"></div>
    <span class="sb-dots" role="img" aria-label="Motores em atividade"></span>
    <button type="button" class="sb-btn sb-talk" aria-label="Conversar" hidden>${icon("fa-message")}</button>
  </div>
  <div class="sb-veil" aria-hidden="true"></div>
  <div class="sb-panel" id="appSidebar">
    <div class="sb-brand">${renderBrand()}<button type="button" class="sb-btn sb-collapse" aria-controls="appSidebar"></button></div>
    <div class="sb-project"></div>
    <div class="sb-scroll"><div class="sb-sec">Painéis</div>${renderNav(current)}${actions}</div>
    <div class="sb-foot"></div>
  </div>`;
}

/** Content of the menu's own button for the current view. @param {{ icon: string }} toggle */
export const renderToggleIcon = (toggle) => icon(toggle.icon);

/** Compact engine state for the top bar: one dot per engine, the words in the label. @param {{ state: string, title: string }[]} engines */
export function renderEngineDots(engines) {
  const dots = engines.map((e) => `<span class="sb-dot sb-dot--${esc(e.state)}"></span>`).join("");
  const label = engines.map((e) => e.title).join(". ") || "Motores em atividade";
  return { dots, label };
}
