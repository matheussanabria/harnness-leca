// @ts-check
// Move, copy and undo actions of the Canvas catalog (EP-25.13), split out of design-canvas-catalog.js to keep that file
// small. It owns no markup: it drives the dialog and updates the catalog state through the callbacks it receives.
import { openOwnershipDialog } from "./design-canvas-ownership.js";
import { errorMessage, ownerLabel } from "./design-canvas-ownership-view.js";

/** Slug of the personal workspace (ui/server/scope/reserved.js); the dialog itself learns it from /api/state. */
const PERSONAL = "_pessoal";

/**
 * @param {{ ownership: ReturnType<typeof import("./design-canvas-ownership-api.js").createOwnershipApi> | undefined,
 *   slug: string,
 *   state: { error: string, refs: Map<string, { id: string }>, notice: { text: string, undo: { id: string, logId: number } | null } | null },
 *   getSelectedId: () => string | null, onSelect: (id: string | null) => void,
 *   onChange: (change: { type: string, id: string }) => void,
 *   load: () => Promise<void>, renderList: () => void }} deps
 */
export function createCatalogOwnership({ ownership, slug, state, getSelectedId, onSelect, onChange, load, renderList }) {
  /** Opens the dialog for the item behind a move or copy button. @param {Element} el */
  async function open(el) {
    if (!ownership) return;
    const mode = el.hasAttribute("data-canvas-move") ? "move" : "copy";
    const artifactId = String(el.getAttribute(mode === "move" ? "data-canvas-move" : "data-canvas-copy") || "");
    const boardId = [...state.refs.entries()].find(([, ref]) => ref.id === artifactId)?.[0].split(":").pop() || "";
    try {
      await openOwnershipDialog({
        mode, api: ownership, opener: /** @type {HTMLElement} */ (el),
        item: { artifactId, title: String(el.getAttribute("data-canvas-title") || ""), owner: slug },
        onDone: async (result) => {
          const wasSelected = getSelectedId() === boardId;
          state.notice = mode === "move"
            ? { text: `Item movido para ${ownerLabel(result.to, PERSONAL)}.`, undo: result.logId ? { id: result.id, logId: result.logId } : null }
            : { text: `Cópia criada em ${ownerLabel(result.to, PERSONAL)}.`, undo: null };
          await load();
          if (mode === "move") {
            onChange({ type: "moved", id: boardId });
            if (wasSelected) onSelect(null);
          }
        },
      });
    } catch (error) {
      state.error = (error instanceof Error && error.message) || "Não foi possível abrir o diálogo.";
      renderList();
    }
  }

  async function undo() {
    const last = state.notice && state.notice.undo;
    if (!last || !ownership) return;
    try {
      await ownership.undo(last.id, last.logId);
      state.notice = { text: "Movimento desfeito.", undo: null };
      state.error = "";
      onChange({ type: "moved-back", id: last.id });
    } catch (error) {
      state.notice = null;
      state.error = errorMessage(/** @type {any} */ (error));
    }
    await load();
  }

  return { open, undo };
}
