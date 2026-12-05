// @ts-check
// EP-31.11: "Navegador" switch in the chat settings popover.
import { $, showToast } from "../shared/dom.js";
import { state } from "../shared/state.js";

const url = () => `/api/project/${encodeURIComponent(state.P.slug)}/chat-browser`;

function paint(info) {
  const button = $("chatBrowserSwitch");
  const note = $("chatBrowserNote");
  if (!button || !note) return;
  button.disabled = false;
  button.setAttribute("aria-pressed", info.enabled ? "true" : "false");
  button.dataset.enabled = info.enabled ? "1" : "";
  button.innerHTML = `<i class="fa-solid ${info.enabled ? "fa-toggle-on" : "fa-toggle-off"}"></i> ${info.enabled ? "Ligado" : "Desligado"}`;
  note.textContent = info.blocked
    ? `Indisponível: ${info.blocked}.`
    : info.enabled && !info.hostUp
      ? "O engine host está parado: rode npm run host."
      : "Só o Claude. Cliques pedem sua confirmação.";
}

/** The personal area has no project folder to store the switch: say so instead of leaving a dead button. */
function paintUnavailable() {
  paint({ enabled: false, blocked: "só em conversas de um projeto" });
  const button = $("chatBrowserSwitch");
  if (button) button.disabled = true;
}

export async function loadChatBrowserSwitch() {
  if (!state.P) return;
  try {
    const res = await fetch(url());
    if (res.ok) paint(await res.json());
    else if (res.status === 404) paintUnavailable();
  } catch {}
}

export async function toggleChatBrowser() {
  if (!state.P) return;
  const enabled = !$("chatBrowserSwitch")?.dataset.enabled;
  try {
    const res = await fetch(url(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled }) });
    const info = await res.json();
    if (!res.ok) return showToast(info.error || "Não foi possível alterar o navegador.");
    paint(info);
  } catch {
    showToast("Não foi possível alterar o navegador.");
  }
}
