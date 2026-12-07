// @ts-check
// Collapse/open toggle of the bottom drawer of the Atelier preview (timeline, scenes and audio panels).

/** Binds the drawer handle; safe to call after every render of the Atelier view. */
export function bindAtelierDrawer() {
  const drawer = document.getElementById("atelierDrawer");
  const handle = document.getElementById("atelierDrawerToggle");
  if (!drawer || !handle || handle.dataset.bound === "1") return;
  handle.dataset.bound = "1";
  handle.addEventListener("click", () => {
    const collapsed = drawer.classList.toggle("is-collapsed");
    handle.setAttribute("aria-expanded", String(!collapsed));
  });
}
