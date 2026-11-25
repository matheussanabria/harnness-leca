// @ts-check
/**
 * Gerenciador de Layout e Redimensionamento das 4 Áreas do Workspace de Protótipos.
 * Painéis: Catálogo (1), Chat IA (2), Preview Central (3) e Inspetor (4).
 */
const DEFAULTS = {
  widths: { catalog: 220, chat: 380, inspector: 290 },
  collapsed: { catalog: false, chat: false, inspector: false },
};

const LIMITS = {
  catalog: { min: 160, max: 340 },
  chat: { min: 280, max: 620 },
  inspector: { min: 220, max: 460 },
};

const PANELS = Object.freeze(Object.keys(DEFAULTS.widths));

/**
 * Normaliza larguras e recolhimento dos painéis, aplicando os limites canônicos.
 * @param {unknown} raw
 * @returns {{ widths: Record<string, number>, collapsed: Record<string, boolean> } | undefined}
 */
export function normalizeWorkspaceLayout(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const data = /** @type {Record<string, any>} */ (raw);
  const sourceWidths = data.widths && typeof data.widths === "object" ? data.widths : {};
  const sourceCollapsed = data.collapsed && typeof data.collapsed === "object" ? data.collapsed : {};
  /** @type {Record<string, number>} */ const widths = {};
  /** @type {Record<string, boolean>} */ const collapsed = {};
  const limites = /** @type {Record<string, { min: number, max: number }>} */ (LIMITS);
  const padroes = /** @type {Record<string, number>} */ (DEFAULTS.widths);
  for (const panel of PANELS) {
    const { min, max } = limites[panel];
    const value = sourceWidths[panel];
    widths[panel] = typeof value === "number" && Number.isFinite(value)
      ? Math.max(min, Math.min(max, Math.round(value)))
      : padroes[panel];
    collapsed[panel] = sourceCollapsed[panel] === true;
  }
  return { widths, collapsed };
}

let layoutState = JSON.parse(JSON.stringify(DEFAULTS));
const layoutListeners = new Set();

function notifyLayoutChange() {
  const snapshot = getWorkspaceLayout();
  for (const listener of layoutListeners) {
    try {
      listener(snapshot);
    } catch {}
  }
}

/** Cópia do layout atual (larguras e recolhimento) para persistência. */
export function getWorkspaceLayout() {
  return {
    widths: { ...layoutState.widths },
    collapsed: { ...layoutState.collapsed },
  };
}

/**
 * Aplica um layout vindo do estado da tela, com limites canônicos.
 * @param {HTMLElement} root
 * @param {unknown} layout
 * @returns {boolean}
 */
export function applyWorkspaceLayout(root, layout) {
  const normalized = normalizeWorkspaceLayout(layout);
  if (!root || !normalized) return false;
  layoutState = normalized;
  applyAllWidths(root);
  return true;
}

/**
 * Observa mudanças de layout feitas por arraste ou recolhimento.
 * @param {(layout: { widths: Record<string, number>, collapsed: Record<string, boolean> }) => void} listener
 * @returns {() => void}
 */
export function onWorkspaceLayoutChange(listener) {
  if (typeof listener !== "function") return () => {};
  layoutListeners.add(listener);
  return () => layoutListeners.delete(listener);
}

/**
 * Inicializa os manipuladores de drag e colapso no container do workspace.
 * O colapso é delegado no root (um botão injetado depois da ligação continua funcionando) e a ligação é
 * idempotente: chamar de novo não duplica drag nem clique.
 * @param {HTMLElement} root
 */
export function initWorkspaceLayout(root) {
  if (!root) return;

  applyAllWidths(root);

  root.querySelectorAll(".proto-resizer").forEach((resizer) => {
    const el = /** @type {HTMLElement} */ (resizer);
    // Wiring is idempotent: a second call would otherwise bind the drag twice.
    if (el.dataset.resizeWired === "1") return;
    el.dataset.resizeWired = "1";
    const target = el.dataset.target;
    const direction = el.dataset.dir || "left";
    if (target) setupResizer(root, el, target, direction);
  });

  // Delegated on purpose: a panel may inject its own header after this wiring runs (the Canvas catalog does, which
  // left its collapse button dead). One listener on the root also survives re-rendered buttons.
  if (root.dataset.layoutWired !== "1") {
    root.dataset.layoutWired = "1";
    root.addEventListener("click", (event) => {
      const target = /** @type {HTMLElement | null} */ (event.target);
      const btn = target && typeof target.closest === "function"
        ? target.closest(".btn-collapse-panel, .btn-expand-panel")
        : null;
      const panel = btn ? /** @type {HTMLElement} */ (btn).dataset.panel : "";
      if (panel) togglePanelCollapse(root, panel);
    });
  }
}

/**
 * Alterna estado recolhido/expandido de um painel lateral.
 * @param {HTMLElement} root
 * @param {string} panel
 */
export function togglePanelCollapse(root, panel) {
  if (!layoutState.collapsed.hasOwnProperty(panel)) return;
  layoutState.collapsed[panel] = !layoutState.collapsed[panel];
  applyAllWidths(root);
  notifyLayoutChange();
}

/**
 * Define explicitamente o estado recolhido de um painel (idempotente).
 * @param {HTMLElement} root
 * @param {string} panel
 * @param {boolean} collapsed
 */
export function setPanelCollapsed(root, panel, collapsed) {
  if (!layoutState.collapsed.hasOwnProperty(panel)) return;
  if (!!layoutState.collapsed[panel] === collapsed) return;
  togglePanelCollapse(root, panel);
}

/**
 * Aplica as larguras e classes de colapso a todos os painéis.
 * @param {HTMLElement} root
 */
export function applyAllWidths(root) {
  for (const [panel, width] of Object.entries(layoutState.widths)) {
    const el = root.querySelector(`.proto-col-${panel}`);
    if (!el) continue;

    const isCollapsed = !!layoutState.collapsed[panel];
    el.classList.toggle("collapsed", isCollapsed);

    if (isCollapsed) {
      /** @type {HTMLElement} */ (el).style.width = "36px";
      /** @type {HTMLElement} */ (el).style.flex = "0 0 36px";
    } else {
      /** @type {HTMLElement} */ (el).style.width = `${width}px`;
      /** @type {HTMLElement} */ (el).style.flex = `0 0 ${width}px`;
    }
  }
}

/**
 * Configura o comportamento de redimensionamento do splitter.
 * @param {HTMLElement} root
 * @param {HTMLElement} resizer
 * @param {string} targetKey
 * @param {string} direction
 */
function setupResizer(root, resizer, targetKey, direction) {
  let startX = 0;
  let startW = 0;
  let isDragging = false;

  function onMouseDown(e) {
    if (layoutState.collapsed[targetKey]) return;
    e.preventDefault();
    isDragging = true;
    startX = e.clientX;
    const targetEl = /** @type {HTMLElement} */ (root.querySelector(`.proto-col-${targetKey}`));
    if (!targetEl) return;
    startW = targetEl.offsetWidth;

    resizer.classList.add("dragging");
    document.body.classList.add("proto-resizing");

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }

  function onMouseMove(e) {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const delta = direction === "right" ? -dx : dx;
    let newW = startW + delta;

    const limits = LIMITS[targetKey] || { min: 180, max: 500 };
    if (newW < limits.min) newW = limits.min;
    if (newW > limits.max) newW = limits.max;

    layoutState.widths[targetKey] = Math.round(newW);
    const targetEl = /** @type {HTMLElement} */ (root.querySelector(`.proto-col-${targetKey}`));
    if (targetEl) {
      targetEl.style.width = `${newW}px`;
      targetEl.style.flex = `0 0 ${newW}px`;
    }
  }

  function onMouseUp() {
    if (!isDragging) return;
    isDragging = false;
    resizer.classList.remove("dragging");
    document.body.classList.remove("proto-resizing");
    notifyLayoutChange();

    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
  }

  resizer.addEventListener("mousedown", onMouseDown);
}
