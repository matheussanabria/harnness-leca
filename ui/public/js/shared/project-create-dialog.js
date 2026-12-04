// @ts-check
// EP-22.07: the "Novo projeto" dialog shared by the Projetos tab, the Ctrl+K picker and the launcher.
import { esc } from "./dom.js";

const CSS_HREF = "/css/project-create.css";
const TREE = "agents/        canvas/        chats/\ncontext/       coordination/  design/\nmemory/        scheduled/     skills/\nui-state/      video/         workflows/\nAGENTS.md      instructions.md   memory.md\nproject-meta.json  project.json  scrum.json";
const icon = (/** @type {string} */ cls) => `<i class="${esc(cls)}" aria-hidden="true"></i>`;

/** Preview of the folder name; the server decides the final one with the same rule. @param {string} name */
export const previewSlug = (name) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** @param {{ id: string, label: string, icon?: string }[]} taxonomy */
export function renderCategories(taxonomy) {
  const radio = (/** @type {string} */ id, /** @type {string} */ inner, /** @type {boolean} */ checked) =>
    `<label class="pc-radio"><input type="radio" name="category" value="${esc(id)}"${checked ? " checked" : ""}><span>${inner}</span></label>`;
  return taxonomy.map((c) => radio(c.id, `${icon(c.icon || "fa-regular fa-circle")} ${esc(c.label)}`, false)).join("") + radio("", "Sem categoria", true);
}

export function renderForm(name = "") {
  return `<form class="pc-form" novalidate><div class="pc-head"><h2 id="pc-title">Novo projeto</h2><button type="button" class="pc-btn pc-btn--icon" data-pc="cancel" aria-label="Fechar">${icon("fa-solid fa-xmark")}</button></div>`
    + `<div class="pc-body"><label class="pc-label" for="pc-name">Nome</label><input id="pc-name" name="name" maxlength="60" autocomplete="off" spellcheck="false" value="${esc(name)}" aria-describedby="pc-folder pc-error">`
    + `<p class="pc-muted" id="pc-folder"></p><p class="pc-error" id="pc-error" role="alert"></p>`
    + `<fieldset><legend class="pc-label">Categoria (opcional)</legend><div class="pc-radios">${renderCategories([])}</div></fieldset>`
    + `<p class="pc-label">Será criado</p><pre class="pc-tree">${TREE}</pre></div>`
    + `<div class="pc-foot"><button type="button" class="pc-btn" data-pc="cancel">Cancelar</button><button type="submit" class="pc-btn pc-btn--primary">Criar projeto</button></div></form>`;
}

/** @param {(url: string, init?: any) => Promise<any>} fetchImpl @param {{ name: string, category: string }} input */
export async function postProject(fetchImpl, { name, category }) {
  try {
    const response = await fetchImpl("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, category: category || null }) });
    const body = await response.json().catch(() => ({}));
    return response.ok && body.slug ? { ok: true, slug: String(body.slug) } : { ok: false, message: body.error || `Falha ao criar o projeto (${response.status}).` };
  } catch {
    return { ok: false, message: "Não foi possível falar com o servidor." };
  }
}

/**
 * @param {{ name?: string, doc?: Document, fetchImpl?: (url: string, init?: any) => Promise<any> }} [options]
 * @returns {Promise<string | null>} the new slug, or null when the user cancels
 */
export function openProjectCreate({ name = "", doc = document, fetchImpl = (url, init) => fetch(url, init) } = {}) {
  if (doc.querySelector("dialog.pc-dialog")) return Promise.resolve(null);
  if (!doc.querySelector(`link[href="${CSS_HREF}"]`)) {
    const link = doc.createElement("link");
    link.rel = "stylesheet";
    link.href = CSS_HREF;
    doc.head.append(link);
  }
  const dialog = doc.createElement("dialog");
  dialog.className = "pc-dialog";
  dialog.setAttribute("aria-labelledby", "pc-title");
  dialog.innerHTML = renderForm(name);
  doc.body.append(dialog);
  const find = (/** @type {string} */ selector) => /** @type {any} */ (dialog.querySelector(selector));
  const input = find("#pc-name");
  const sync = () => {
    find("#pc-folder").textContent = `Pasta: projects/${previewSlug(input.value) || "…"}/`;
    find("#pc-error").textContent = "";
  };
  sync();
  void Promise.resolve(fetchImpl("/api/projects")).then((r) => r.json()).then((body) => {
    if (Array.isArray(body?.taxonomy)) find(".pc-radios").innerHTML = renderCategories(body.taxonomy);
  }).catch(() => {}); // without the list, the project is created with no category

  return new Promise((resolve) => {
    let created = /** @type {string | null} */ (null);
    let sending = false;
    input.addEventListener("input", sync);
    // Page shortcuts must not react to typing inside the dialog.
    dialog.addEventListener("keydown", (event) => event.stopPropagation());
    dialog.addEventListener("click", (event) => {
      if (/** @type {HTMLElement} */ (event.target).closest('[data-pc="cancel"]')) dialog.close();
    });
    dialog.addEventListener("close", () => { dialog.remove(); resolve(created); });
    find("form").addEventListener("submit", async (/** @type {Event} */ event) => {
      event.preventDefault();
      if (sending) return;
      if (!previewSlug(input.value)) {
        find("#pc-error").textContent = "Informe um nome com letras ou números.";
        return input.focus();
      }
      sending = true;
      find('[type="submit"]').disabled = true;
      const result = await postProject(fetchImpl, { name: input.value.trim(), category: find('[name="category"]:checked')?.value || "" });
      sending = false;
      if (result.ok) {
        created = /** @type {string} */ (result.slug);
        return dialog.close();
      }
      find('[type="submit"]').disabled = false;
      find("#pc-error").textContent = result.message;
      input.focus();
    });
    dialog.showModal();
    input.focus();
  });
}
