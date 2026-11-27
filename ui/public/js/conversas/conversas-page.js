// @ts-check
// Chat manager page controller: pick a source project, browse or see suggestions, select chats, move them.
import { loadProjects, loadChats, loadSuggestions, moveChats } from "./conversas-api.js";
import { renderChats, renderOptions, esc } from "./conversas-view.js";

/** @param {Document} doc */
export function startConversasPage(doc = document) {
  const $ = (/** @type {string} */ id) => /** @type {any} */ (doc.getElementById(id));
  const state = { slugs: /** @type {string[]} */ ([]), mode: "all", chats: /** @type {any[]} */ ([]), selected: /** @type {Set<string>} */ (new Set()), total: 0 };
  let timer = 0;

  const say = (/** @type {string} */ text, error = false) => { $("cvStatus").textContent = text; $("cvStatus").classList.toggle("is-error", error); };

  function paint() {
    $("cvList").innerHTML = renderChats(state.chats, state.selected);
    $("cvCount").textContent = String(state.selected.size);
    $("cvMove").disabled = !state.selected.size || !$("cvTarget").value;
    $("cvFoot").textContent = state.total > state.chats.length ? `Mostrando ${state.chats.length} de ${state.total}. Use o filtro para refinar.` : `${state.chats.length} conversa(s).`;
  }

  async function refresh() {
    const project = $("cvProject").value;
    if (!project) return;
    state.selected.clear();
    $("cvList").innerHTML = `<p class="c-empty">${state.mode === "sug" ? "Calculando sugestões..." : "Carregando..."}</p>`;
    const r = state.mode === "sug" ? await loadSuggestions(project) : await loadChats(project, $("cvSearch").value);
    if (!r.ok) { $("cvList").innerHTML = `<p class="c-empty">${esc(r.error)}</p>`; return; }
    state.chats = r.data.chats;
    state.total = r.data.total;
    if (state.mode === "sug") {
      const q = $("cvSearch").value.trim().toLowerCase();
      if (q) state.chats = state.chats.filter((c) => c.title.toLowerCase().includes(q));
    }
    paint();
  }

  function setMode(/** @type {string} */ mode) {
    state.mode = mode;
    $("cvTabAll").setAttribute("aria-selected", String(mode === "all"));
    $("cvTabSug").setAttribute("aria-selected", String(mode === "sug"));
    refresh();
  }

  function fillTarget() {
    const keep = $("cvTarget").value;
    $("cvTarget").innerHTML = '<option value="">Escolha o destino</option>' + renderOptions(state.slugs, keep, $("cvProject").value);
  }

  async function doMove() {
    const from = $("cvProject").value, to = $("cvTarget").value, files = [...state.selected];
    if (!to || !files.length) return;
    $("cvMove").disabled = true;
    say("Movendo...");
    const r = await moveChats(from, to, files);
    if (!r.ok) { say(r.error, true); paint(); return; }
    const failed = r.data.results.filter((/** @type {any} */ x) => !x.ok);
    say(`${r.data.moved} movida(s) para ${to}.${failed.length ? ` ${failed.length} falharam: ${failed[0].error}` : ""}`, failed.length > 0);
    await refresh();
  }

  (async () => {
    const r = await loadProjects();
    if (!r.ok) { $("cvList").innerHTML = `<p class="c-empty">${esc(r.error)}</p>`; return; }
    const all = r.data.projects;
    const withChats = all.filter((/** @type {any} */ p) => p.count > 0).sort((/** @type {any} */ a, /** @type {any} */ b) => b.count - a.count);
    state.slugs = all.map((/** @type {any} */ p) => p.slug).sort();
    const wanted = new URL(location.href).searchParams.get("p") || withChats[0]?.slug || "";
    $("cvProject").innerHTML = withChats.map((/** @type {any} */ p) => `<option value="${esc(p.slug)}"${p.slug === wanted ? " selected" : ""}>${esc(p.slug)} (${p.count})</option>`).join("");
    fillTarget();
    refresh();
  })();

  $("cvProject").addEventListener("change", () => { fillTarget(); refresh(); });
  $("cvTarget").addEventListener("change", paint);
  $("cvTabAll").addEventListener("click", () => setMode("all"));
  $("cvTabSug").addEventListener("click", () => setMode("sug"));
  $("cvSearch").addEventListener("input", () => { clearTimeout(timer); timer = window.setTimeout(refresh, 250); });
  $("cvMove").addEventListener("click", doMove);
  $("cvList").addEventListener("change", (/** @type {any} */ e) => {
    const t = e.target;
    if (t.id === "cvAll") state.chats.forEach((c) => (t.checked ? state.selected.add(c.file) : state.selected.delete(c.file)));
    else if (t.dataset?.file) { if (t.checked) state.selected.add(t.dataset.file); else state.selected.delete(t.dataset.file); }
    paint();
  });
}
