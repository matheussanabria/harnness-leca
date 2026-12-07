// @ts-check
// Painel lateral da historia: recolher e redimensionar. A largura e o estado ficam nas preferencias de tela.
import { ds } from "./design-scrum-store.js";
import { persistScrumState } from "./design-scrum-state.js";
import { DRAWER_MIN, DRAWER_MAX } from "./design-scrum-prefs-model.js";

/** Aplica largura e estado recolhido ao elemento do painel. */
export function applyDrawerLayout(drawer) {
  if (!drawer) return;
  drawer.style.setProperty("--drawer-w", `${ds.viewPrefs.drawerWidth}px`);
  drawer.classList.toggle("is-collapsed", ds.viewPrefs.drawerCollapsed);
}

/** Acrescenta a alca de redimensionar e o botao de recolher ao painel recem-montado. */
export function decorateDrawer(drawer) {
  if (!drawer) return;
  drawer.insertAdjacentHTML("afterbegin", '<div class="story-drawer-resize" role="separator" aria-orientation="vertical" aria-label="Redimensionar painel" tabindex="0" onpointerdown="startDrawerResize(event)"></div>');
  drawer.querySelector(".story-drawer-close")?.insertAdjacentHTML("beforebegin",
    '<button type="button" class="story-drawer-collapse" onclick="toggleStoryDrawerCollapse()" aria-label="Recolher ou expandir painel" title="Recolher ou expandir painel"><i class="fa-solid fa-angles-right" aria-hidden="true"></i></button>');
  applyDrawerLayout(drawer);
}

export function registerDrawerLayout() {
  const w = /** @type {any} */ (window);
  w.toggleStoryDrawerCollapse = () => {
    ds.viewPrefs = { ...ds.viewPrefs, drawerCollapsed: !ds.viewPrefs.drawerCollapsed };
    applyDrawerLayout(document.getElementById("scrumStoryDrawer"));
    void persistScrumState({ prefs: ds.viewPrefs });
  };
  w.startDrawerResize = (event) => {
    const drawer = document.getElementById("scrumStoryDrawer");
    if (!drawer) return;
    event.preventDefault();
    const move = (/** @type {PointerEvent} */ e) => {
      const right = drawer.parentElement?.getBoundingClientRect().right ?? window.innerWidth;
      const width = Math.min(DRAWER_MAX, Math.max(DRAWER_MIN, right - e.clientX));
      drawer.style.setProperty("--drawer-w", `${Math.round(width)}px`);
    };
    const up = () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      const width = parseInt(drawer.style.getPropertyValue("--drawer-w"), 10);
      if (Number.isFinite(width)) {
        ds.viewPrefs = { ...ds.viewPrefs, drawerWidth: width };
        void persistScrumState({ prefs: ds.viewPrefs });
      }
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  };
}
