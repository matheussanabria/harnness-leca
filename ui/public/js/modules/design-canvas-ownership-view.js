// @ts-check
// Pure markup and rules of the move/copy dialog (EP-25.13). No DOM access and no network: unit-tested directly.
import { esc } from "../shared/dom.js";

/** @typedef {"move" | "copy"} Mode */

/** Human name of an owner: the personal workspace reads "Sem projeto". @param {string} slug @param {string} personalSlug */
export const ownerLabel = (slug, personalSlug) => (slug === personalSlug ? "Sem projeto" : slug);

/**
 * Whether the confirm button is enabled: a preview must exist, nothing may collide and a move needs the checkbox.
 * @param {{ mode: Mode, preview: { canProceed?: boolean } | null, confirmed: boolean, busy: boolean }} state
 */
export function canSubmit({ mode, preview, confirmed, busy }) {
  if (busy || !preview || preview.canProceed === false) return false;
  return mode === "copy" || confirmed;
}

/** Message for a server error code; unknown codes keep the server text. @param {{ code?: string, message?: string }} error */
export function errorMessage(error) {
  const known = {
    COLLISION: "O destino já tem um item com o mesmo nome de arquivo. Nada foi alterado.",
    CONFIRMATION_REQUIRED: "Marque a confirmação para mover.",
    SAME_OWNER: "O item já pertence a este projeto.",
    UNSUPPORTED_TYPE: "Ainda não é possível mover ou copiar este tipo de item.",
    UNDO_NOT_ALLOWED: "Não foi possível desfazer: o item mudou depois do movimento.",
    REGISTRY_OFF: "O registro de itens está desligado.",
  };
  return known[/** @type {keyof typeof known} */ (error.code || "")] || error.message || "Não foi possível concluir. Nada foi alterado.";
}

/**
 * @param {{ mode: Mode, from: string, to: string, files?: string[], collisions?: string[],
 *   brokenReferences?: Array<{ title: string }>, derivatives?: Array<{ title: string, owner: string }> }} preview
 * @param {string} personalSlug
 */
export function previewHtml(preview, personalSlug) {
  const from = esc(ownerLabel(preview.from, personalSlug));
  const to = esc(ownerLabel(preview.to, personalSlug));
  const lines = preview.mode === "move"
    ? [`O item e seus arquivos saem de <b>${from}</b> e vão para <b>${to}</b>.`, "O histórico de dono guarda a mudança e permite desfazer."]
    : [`Uma cópia nova vai para <b>${to}</b>; o original continua em <b>${from}</b>.`, "A cópia lembra de qual item veio."];
  const parts = [`<div class="own-sec"><h3>O que muda</h3><ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul></div>`];
  const broken = preview.brokenReferences || [];
  if (preview.mode === "move" && broken.length) {
    parts.push(`<div class="own-sec own-warn"><h3><i class="fa-solid fa-link-slash" aria-hidden="true"></i> Links que vão quebrar</h3><ul>${
      broken.map((r) => `<li>“${esc(r.title)}” cita este item e ficará apontando para um lugar vazio.</li>`).join("")}</ul></div>`);
  }
  const derived = preview.derivatives || [];
  if (preview.mode === "move" && derived.length) {
    parts.push(`<div class="own-sec"><h3>Cópias derivadas</h3><ul>${
      derived.map((d) => `<li>${esc(d.title)} (${esc(ownerLabel(d.owner, personalSlug))}): não muda.</li>`).join("")}</ul></div>`);
  }
  if ((preview.collisions || []).length) {
    parts.push(`<div class="own-sec own-bad" role="alert"><h3><i class="fa-solid fa-ban" aria-hidden="true"></i> Não é possível continuar</h3><p>O destino já tem arquivos com o mesmo nome. Nada será sobrescrito.</p></div>`);
  } else if (preview.mode === "move") {
    parts.push(`<label class="own-sec own-confirm"><input type="checkbox" data-own-confirm /> <span>Entendo que o item sai de <b>${from}</b></span></label>`);
  }
  return parts.join("");
}

/**
 * Whole dialog markup. The preview area is filled separately when the destination changes.
 * @param {{ title: string, mode: Mode, destinations: Array<{ slug: string, titulo: string }> }} options
 */
export function dialogHtml({ title, mode, destinations }) {
  const verb = mode === "move" ? "Mover" : "Copiar";
  const options = destinations.map((d) => `<option value="${esc(d.slug)}">${esc(d.titulo)}</option>`).join("");
  return `
    <div class="own-overlay" data-own-overlay>
      <div class="own-dialog" role="dialog" aria-modal="true" aria-labelledby="ownTitle">
        <h2 id="ownTitle">${verb} “${esc(title)}”</h2>
        <label for="ownDest">Destino</label>
        <select id="ownDest" data-own-dest>${options}</select>
        <div class="own-preview" data-own-preview aria-live="polite"></div>
        <div class="own-actions">
          <button type="button" class="own-btn" data-own-cancel>Cancelar</button>
          <button type="button" class="own-btn own-primary" data-own-go disabled>${verb}</button>
        </div>
      </div>
    </div>`;
}
