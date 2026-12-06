// Search and "essential" mark of the Memory tab (EP-33.19). Every value from the server is escaped.
import { esc } from "./agentes-view.js";

const LAYERS = { craft: "Ofício do agente", agent: "Agente no projeto", project: "Projeto", global: "Global" };
const MARKABLE = ["craft", "agent"];

// same length as the input, so positions found here are valid in the original text
const plain = (s) => Array.from(String(s), (c) => c.normalize("NFD")[0].toLowerCase()).join("");

function highlight(text, query) {
  const word = plain(query.trim().split(/\s+/)[0] || "");
  const at = word ? plain(text).indexOf(word) : -1;
  if (at < 0) return esc(text);
  return `${esc(text.slice(0, at))}<mark>${esc(text.slice(at, at + word.length))}</mark>${esc(text.slice(at + word.length))}`;
}

function row(item, query) {
  const star = MARKABLE.includes(item.layer)
    ? `<button type="button" class="btn-row" data-mark="${esc(item.name)}" data-layer="${item.layer}" aria-pressed="${item.essential}"><i class="fa-${item.essential ? "solid" : "regular"} fa-star" aria-hidden="true"></i> ${item.essential ? "Essencial" : "Marcar essencial"}</button>`
    : "";
  return `<div class="c-card ag-item"><div><b>${esc(item.name)}</b> <span class="ag-chip">${LAYERS[item.layer]}</span><p>${highlight(item.description, query)}</p></div>${star}</div>`;
}

const options = (list) => list.map(([value, label]) => `<option value="${value}">${label}</option>`).join("");

export async function mountSearch(box, { base, api, say }) {
  box.innerHTML = `<h2>Memória</h2><p class="sub" data-count></p>
    <div class="ag-bar ag-filters">
      <input type="search" data-q maxlength="200" placeholder="Buscar na memória (com ou sem acento)" aria-label="Buscar na memória">
      <select data-by-layer aria-label="Camada">${options([["", "Todas as camadas"], ...Object.entries(LAYERS)])}</select>
      <select data-by-mark aria-label="Marca">${options([["", "Essenciais e pesquisáveis"], ["1", "Só essenciais"], ["0", "Só pesquisáveis"]])}</select>
      <button type="button" class="btn-row" data-reindex><i class="fa-solid fa-rotate" aria-hidden="true"></i> Reconstruir índice</button>
    </div><p class="ag-warn" data-down hidden>Índice indisponível: a busca está desligada, a memória continua listada.</p><div data-list></div>`;
  const find = (name) => box.querySelector(`[${name}]`);
  let data = { items: [], essential: { used: 0, cap: 0 }, available: true };
  let latest = 0;
  let timer;

  function draw() {
    const layer = find("data-by-layer").value;
    const mark = find("data-by-mark").value;
    const query = data.available ? find("data-q").value : "";
    const list = data.items.filter((i) => (!layer || i.layer === layer) && (!mark || i.essential === (mark === "1")));
    find("data-count").textContent = `${data.essential.used} de ${data.essential.cap} essenciais.`;
    find("data-down").hidden = data.available;
    find("data-q").disabled = !data.available;
    find("data-list").innerHTML = list.map((i) => row(i, query)).join("") || '<p class="c-empty">Nada encontrado.</p>';
  }

  async function load() {
    const turn = ++latest;
    try {
      const answer = await api(`${base}/memory/search?q=${encodeURIComponent(find("data-q").value)}`);
      if (turn !== latest) return;
      data = answer;
      draw();
    } catch (err) {
      if (turn === latest) say(err.message, true);
    }
  }

  async function act(button, work) {
    button.disabled = true;
    try {
      say(await work());
      await load();
    } catch (err) {
      say(err.message, true);
    } finally {
      button.disabled = false;
    }
  }

  box.addEventListener("input", (e) => {
    if (!e.target.matches("[data-q]")) return draw();
    clearTimeout(timer);
    timer = setTimeout(load, 200);
  });
  box.addEventListener("click", (e) => {
    const star = e.target.closest("[data-mark]");
    if (star) {
      const essential = star.getAttribute("aria-pressed") !== "true";
      return act(star, async () => {
        await api(`${base}/memory/essential`, { name: star.dataset.mark, layer: star.dataset.layer, essential });
        return essential ? "Marcado como essencial no arquivo." : "Voltou a ser pesquisável.";
      });
    }
    const reindex = e.target.closest("[data-reindex]");
    if (reindex) {
      act(reindex, async () => {
        const done = await api(`${base}/memory/reindex`, {});
        if (!done.available) throw new Error("Não foi possível reconstruir o índice.");
        return `Índice reconstruído a partir de ${done.count} arquivo(s).`;
      });
    }
  });
  await load();
}
