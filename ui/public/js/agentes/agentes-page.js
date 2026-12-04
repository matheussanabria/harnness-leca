// Agents page (EP-33.05): pick a project and an agent, see its memory and decide lessons one at a time.
import { renderMemory, esc } from "./agentes-view.js";
import { mountSearch } from "./agentes-search.js";

const $ = (id) => document.getElementById(id);

function say(text, failed = false) {
  $("agMsg").textContent = text;
  $("agMsg").classList.toggle("is-error", failed);
}

async function api(path, body) {
  const res = await fetch(path, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const base = () => `/api/project/${encodeURIComponent($("agProject").value)}/agents`;
const agentBase = () => `${base()}/${encodeURIComponent($("agAgent").value)}`;
const failed = (err) => { $("agView").innerHTML = `<p class="c-empty">Não foi possível carregar (${esc(err.message)}).</p>`; };

let latest = 0; // an older answer must not overwrite a newer selection

async function loadMemory() {
  const turn = ++latest;
  if (!$("agAgent").value) { $("agView").innerHTML = '<p class="c-empty">Nenhum agente neste projeto.</p>'; return; }
  $("agView").innerHTML = '<p class="c-empty">Carregando...</p>';
  try {
    const data = await api(`${agentBase()}/memory`);
    if (turn !== latest) return;
    $("agView").innerHTML = renderMemory(data);
    await mountSearch($("agSearch"), { base: agentBase(), api, say });
  } catch (err) {
    if (turn === latest) failed(err);
  }
}

async function loadAgents() {
  say("");
  $("agAgent").innerHTML = "";
  try {
    const { agents } = await api(base());
    $("agAgent").innerHTML = agents.map((a) => `<option value="${esc(a.id)}">${esc(a.name || a.id)}</option>`).join("");
    if (agents.some((a) => a.id === "frontend-engineer")) $("agAgent").value = "frontend-engineer";
    await loadMemory();
  } catch (err) {
    failed(err);
  }
}

async function send(path, body, done) {
  try {
    await api(path, body);
    await loadMemory();
    say(done);
  } catch (err) {
    say(err.message, true); // the typed text stays on screen
  }
}

function onClick(event) {
  const button = event.target.closest("[data-decide]");
  if (!button) return;
  const card = button.closest("[data-lesson]");
  const field = (name) => card.querySelector(`[data-field="${name}"]`).value;
  const decision = button.dataset.decide;
  card.querySelectorAll("button").forEach((b) => { b.disabled = true; });
  send(`${agentBase()}/lessons/${card.dataset.lesson}`, { decision, description: field("description"), body: field("body") },
    decision === "approve" ? "Lição aprovada." : "Lição recusada.")
    .finally(() => card.querySelectorAll("button").forEach((b) => { b.disabled = false; }));
}

function onSubmit(event) {
  if (event.target.id !== "agPropose") return;
  event.preventDefault();
  send(`${agentBase()}/lessons`, Object.fromEntries(new FormData(event.target)), "Lição proposta. Ela aguarda a sua aprovação.");
}

export async function startAgentesPage() {
  $("agView").addEventListener("click", onClick);
  $("agView").addEventListener("submit", onSubmit);
  $("agAgent").addEventListener("change", () => { say(""); loadMemory(); });
  $("agProject").addEventListener("change", loadAgents);
  try {
    const state = await api("/api/projects");
    const list = (Array.isArray(state) ? state : state.projects || []).map((p) => (typeof p === "string" ? p : p.slug));
    if (!list.length) { $("agView").innerHTML = '<p class="c-empty">Nenhum projeto ainda.</p>'; return; }
    $("agProject").innerHTML = list.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
    const wanted = new URLSearchParams(location.search).get("project");
    if (list.includes(wanted)) $("agProject").value = wanted;
    await loadAgents();
  } catch (err) {
    failed(err);
  }
}
