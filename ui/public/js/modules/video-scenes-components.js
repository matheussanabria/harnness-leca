// @ts-check
// Component actions of the scene editor panel (EP-30.24): choose, apply, move, remove, save, rename, delete. The panel
// passes what it owns (state, save, reload); the server decides what fits and answers with the reason when it does not.
import { saveComponent, changeComponent } from "./video-scenes-api.js";
import { showToast } from "../shared/dom.js";
import { requestConfirmation } from "../shared/confirm-dialog.js";

/**
 * @typedef {{ m: any, root: HTMLElement | null, where: () => { slug: string, protoId: string }, save: (changes: Record<string, unknown>, done: string) => Promise<void>, reload: () => Promise<void>, paint: () => void }} Ports
 */

/** @param {Ports} p @param {Promise<any>} call @param {string} done */
async function library(p, call, done) {
  const res = await call;
  if (!res.ok) { p.m.error = res.error; return p.paint(); }
  p.m.error = "";
  showToast(done);
  await p.reload();
}

/**
 * @param {HTMLElement} target the clicked element @param {Ports} p
 * @returns {boolean} true when the click was a component action
 */
export function componentClick(target, p) {
  const { m } = p;
  const pick = /** @type {HTMLElement | null} */ (target.closest("[data-vs-comp]"));
  if (pick) { m.component = pick.dataset.vsComp || ""; m.error = ""; p.paint(); return true; }
  const act = target.closest("[data-vs-act]")?.getAttribute("data-vs-act");
  const field = (/** @type {string} */ sel) => /** @type {HTMLInputElement | null} */ (p.root?.querySelector(sel) || null);
  if (act === "apply") {
    const slot = field("[data-vs-slot]")?.value || "";
    if (!m.component) { m.error = "Escolha um componente."; p.paint(); } else void p.save({ addBlock: { component: m.component, slot } }, "Componente aplicado.");
  } else if (act === "remove-block") void p.save({ removeBlock: m.block }, "Elemento removido.");
  else if (act === "save-comp") void library(p, saveComponent(p.where(), m.selected, m.block, field("[data-vs-savename]")?.value || ""), "Componente salvo na biblioteca do projeto.");
  else if (act === "rename-comp") void library(p, changeComponent(p.where(), m.component, { action: "rename", name: field("[data-vs-compname]")?.value || "" }), "Componente renomeado.");
  else if (act === "delete-comp") {
    const name = m.data.components.find((/** @type {any} */ c) => c.id === m.component)?.name || "";
    const id = m.component;
    void requestConfirmation({ title: "Excluir componente", message: `Excluir o componente "${name}"? As cenas que já o copiaram continuam como estão.`, confirmLabel: "Excluir" }).then((yes) => {
      if (!yes) return;
      m.component = "";
      void library(p, changeComponent(p.where(), id, { action: "delete" }), "Componente excluído.");
    });
  } else return false;
  return true;
}

/** @param {HTMLElement} el @param {Ports} p @returns {boolean} true when the change moved a block to another slot */
export function componentChange(el, p) {
  if (!el.dataset || el.dataset.vsBlockslot === undefined || !(/** @type {HTMLSelectElement} */ (el)).value) return false;
  void p.save({ blockSlot: { block: p.m.block, slot: /** @type {HTMLSelectElement} */ (el).value } }, "Elemento movido.");
  return true;
}
