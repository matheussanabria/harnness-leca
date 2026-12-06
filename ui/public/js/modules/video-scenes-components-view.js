// @ts-check
// HTML of the component library of the scene editor (EP-30.24, approved prototype docs/features/video-componentes/prototipo.html).
const esc = (/** @type {unknown} */ v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] || c);
const ICON = { "file-window": "fa-window-maximize", "icon-list": "fa-list-check", "icon-flow": "fa-diagram-project", "icon-badge": "fa-star" };

/** @param {any[]} components @param {string} selected */
function libraryHtml(components, selected) {
  return `<ul class="vs__blocks" aria-label="Biblioteca de componentes">${components.map((c) => `<li><button type="button" class="vs__block${c.id === selected ? " is-sel" : ""}" data-vs-comp="${esc(c.id)}" aria-pressed="${c.id === selected}">
    <span><i class="fa-solid ${/** @type {Record<string, string>} */ (ICON)[c.type] || "fa-shapes"}"></i> ${esc(c.name)}</span><small>${c.native ? "nativo" : "salvo no projeto"}</small></button></li>`).join("")}</ul>`;
}

/** @param {any} scene @param {any[]} components @param {string} selected @param {any} block the selected block or undefined @returns {string} */
export function componentsHtml(scene, components, selected, block) {
  const comp = components.find((c) => c.id === selected);
  const slots = scene.freeSlots;
  const apply = comp ? `<div class="vs__adjust"><label class="vs__field"><span>Slot livre</span><select data-vs-slot ${slots.length ? "" : "disabled"}>${slots.length ? slots.map((/** @type {string} */ s) => `<option>${esc(s)}</option>`).join("") : "<option>nenhum</option>"}</select></label>
      <button type="button" class="btn-proto-vp" data-vs-act="apply"><i class="fa-solid fa-plus"></i> Aplicar na cena</button></div>` : '<p class="vs__hint">Escolha um componente para aplicar na cena. A cópia é independente do componente.</p>';
  const manage = comp && !comp.native ? `<div class="vs__adjust"><label class="vs__field"><span>Nome</span><input type="text" data-vs-compname value="${esc(comp.name)}" maxlength="40" /></label>
      <div class="vs__seg"><button type="button" class="btn-proto-vp" data-vs-act="rename-comp"><i class="fa-solid fa-pen"></i> Renomear</button><button type="button" class="btn-proto-vp" data-vs-act="delete-comp"><i class="fa-solid fa-trash"></i> Excluir</button></div></div>` : "";
  const blockTools = block ? `<div class="vs__adjust">
      <label class="vs__field"><span>Mover para o slot</span><select data-vs-blockslot ${slots.length ? "" : "disabled"}><option value="">${slots.length ? "Escolha" : "nenhum livre"}</option>${slots.map((/** @type {string} */ s) => `<option>${esc(s)}</option>`).join("")}</select></label>
      <button type="button" class="btn-proto-vp" data-vs-act="remove-block" ${block.focal ? "disabled" : ""} title="${block.focal ? "O destaque da cena não pode ser removido" : "Remover o elemento"}"><i class="fa-solid fa-xmark"></i> Remover elemento</button>
      ${block.componentizable ? `<label class="vs__field"><span>Salvar como componente</span><input type="text" data-vs-savename placeholder="Nome do componente" maxlength="40" /></label>
      <button type="button" class="btn-proto-vp" data-vs-act="save-comp"><i class="fa-solid fa-floppy-disk"></i> Salvar como componente</button>` : '<p class="vs__hint">Só elementos sem texto do roteiro viram componente.</p>'}</div>` : "";
  return `<div class="vs__elements"><h3><i class="fa-solid fa-shapes"></i> Componentes <small>copiar para a cena ou guardar um elemento</small></h3>${libraryHtml(components, selected)}${apply}${manage}${blockTools}</div>`;
}
