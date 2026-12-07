// @ts-check
import { $, esc, showToast } from "../shared/dom.js";

/**
 * Compartilhar protótipo: links somente leitura (abrem em qualquer navegador ou agente) e túnel público para
 * quem está fora da rede. Os links vivem no servidor; aqui só se lista, cria, copia e revoga.
 */

const TTL_LABEL = { 1: "1 hora", 24: "24 horas", 168: "7 dias" };

export function renderShareMenu() {
  return `
    <button type="button" id="btnAtelierShare" class="btn-proto-vp" title="Compartilhar este protótipo por link somente leitura" aria-expanded="false"><i class="fa-solid fa-share-nodes"></i> Compartilhar</button>`;
}

export function renderSharePanel() {
  return `
    <div id="atelierSharePanel" class="proto-export proto-share" hidden>
      <div class="proto-export__head"><i class="fa-solid fa-share-nodes"></i> Compartilhar protótipo<button type="button" class="proto-panel-action-btn" data-share-close title="Fechar" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="proto-export__hint">O link abre o protótipo só para ver: ninguém edita nem acessa o resto do Harness. Serve para um agente testar ou para enviar a outra pessoa.</div>
      <div class="proto-share__row">
        <label class="proto-share__label" for="shareTtl">Vale por</label>
        <select id="shareTtl" class="proto-share__select"></select>
        <button type="button" id="btnShareCreate" class="btn-proto-vp is-primary"><i class="fa-solid fa-link"></i> Criar link</button>
      </div>
      <ul id="shareLinks" class="proto-share__list" aria-live="polite"></ul>
      <div class="proto-share__tunnel" id="shareTunnel"></div>
    </div>`;
}

/** @param {string} url @param {RequestInit} [init] */
async function call(url, init) {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Não foi possível concluir a ação.");
  return body;
}

/** @param {unknown} body */
const post = (body = {}) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** @param {string} iso */
function until(iso) {
  const left = Date.parse(iso) - Date.now();
  if (left < 3600000) return `expira em ${Math.max(1, Math.round(left / 60000))} min`;
  if (left < 86400000) return `expira em ${Math.round(left / 3600000)} h`;
  return `expira em ${Math.round(left / 86400000)} dias`;
}

/** @param {{ slug: string, protoId: string }} context */
export function mountShareMenu(context) {
  const button = $("btnAtelierShare");
  const panel = $("atelierSharePanel");
  if (!button || !panel) return;
  const api = `/api/project/${encodeURIComponent(context.slug)}/design/prototypes/${encodeURIComponent(context.protoId)}/share`;
  /** @type {any} */
  let data = { links: [], tunnel: { state: "off" }, ttlHours: [1, 24, 168], defaultTtlHours: 24 };
  /** @type {ReturnType<typeof setInterval> | null} */
  let poll = null;

  const base = () => data.tunnel.state === "on" && data.tunnel.url ? data.tunnel.url : location.origin;

  function draw() {
    const select = /** @type {HTMLSelectElement} */ ($("shareTtl"));
    if (!select.options.length) {
      select.innerHTML = data.ttlHours.map((h) => `<option value="${h}"${h === data.defaultTtlHours ? " selected" : ""}>${TTL_LABEL[h] || `${h} h`}</option>`).join("");
    }
    $("shareLinks").innerHTML = data.links.length
      ? data.links.map((l) => `<li class="proto-share__item"><input class="proto-share__url" readonly value="${esc(base() + l.path)}" aria-label="Link de visualização"><span class="proto-share__meta">${until(l.expiresAt)}</span><button type="button" class="proto-panel-action-btn" data-share-copy="${esc(l.path)}" title="Copiar link" aria-label="Copiar link"><i class="fa-regular fa-copy"></i></button><button type="button" class="proto-panel-action-btn" data-share-revoke="${esc(l.id)}" title="Revogar link" aria-label="Revogar link"><i class="fa-solid fa-ban"></i></button></li>`).join("")
      : `<li class="proto-share__empty">Nenhum link ativo.</li>`;
    const t = data.tunnel;
    const text = { off: "Sem acesso remoto: o link só abre neste computador ou na sua rede.", starting: "Abrindo túnel seguro...", on: "Acesso remoto ativo: o link abre de qualquer lugar.", error: t.error || "O túnel falhou." }[t.state];
    const action = t.state === "on" || t.state === "starting"
      ? `<button type="button" class="btn-proto-vp" data-tunnel="stop"><i class="fa-solid fa-plug-circle-xmark"></i> Fechar acesso remoto</button>`
      : `<button type="button" class="btn-proto-vp" data-tunnel="start"><i class="fa-solid fa-globe"></i> Abrir acesso remoto</button>`;
    $("shareTunnel").innerHTML = `<div class="proto-export__hint">${esc(text)}</div>${action}`;
  }

  async function run(/** @type {() => Promise<any>} */ action) {
    try {
      const body = await action();
      data = { ...data, ...body, tunnel: body.tunnel || data.tunnel };
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 5000);
    }
    draw();
    watchTunnel();
  }

  /** While the tunnel is starting, ask the server until it connects or fails. */
  function watchTunnel() {
    if (data.tunnel.state !== "starting") { if (poll) clearInterval(poll); poll = null; return; }
    if (poll) return;
    poll = setInterval(async () => {
      try { data.tunnel = (await call("/api/share/tunnel")).tunnel; } catch { return; }
      draw();
      if (data.tunnel.state !== "starting") watchTunnel();
    }, 1500);
  }

  const setOpen = (/** @type {boolean} */ open) => {
    panel.hidden = !open;
    button.classList.toggle("active", open);
    button.setAttribute("aria-expanded", String(open));
    if (open) run(() => call(api));
    else if (poll) { clearInterval(poll); poll = null; }
  };
  button.onclick = () => setOpen(panel.hidden);
  panel.onclick = async (event) => {
    const el = /** @type {HTMLElement} */ (event.target).closest("button");
    if (!el) return;
    if (el.hasAttribute("data-share-close")) return setOpen(false);
    if (el.id === "btnShareCreate") return run(() => call(api, post({ ttlHours: Number(/** @type {HTMLSelectElement} */ ($("shareTtl")).value) })));
    const copy = el.getAttribute("data-share-copy");
    if (copy) {
      try { await navigator.clipboard.writeText(base() + copy); showToast("Link copiado."); } catch { showToast("Não foi possível copiar; selecione o link e use Ctrl+C.", 5000); }
      return;
    }
    const revoke = el.getAttribute("data-share-revoke");
    if (revoke) return run(() => call(`${api}/${encodeURIComponent(revoke)}/revoke`, post()));
    const tunnel = el.getAttribute("data-tunnel");
    if (tunnel) return run(() => call(`/api/share/tunnel/${tunnel}`, post()));
  };
}
