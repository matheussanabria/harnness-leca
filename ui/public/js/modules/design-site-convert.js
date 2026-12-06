// @ts-check
import { showToast } from "../shared/dom.js";

const MAX_RAW = 16 * 1024 * 1024; // base64 grows by a third and the server limit is 25 MB

/** @param {File} file @returns {Promise<string>} base64 without the data: prefix */
function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error(`Falha ao ler ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

/** @param {string} slug @param {File[]} files */
async function sendFolder(slug, files) {
  const first = /** @type {any} */ (files[0]).webkitRelativePath || "";
  const folder = first.split("/")[0] || "site";
  const total = files.reduce((sum, f) => sum + f.size, 0);
  if (total > MAX_RAW) throw new Error("A pasta passa de 16 MB. Remova vídeos e imagens grandes e tente de novo.");
  const payload = [];
  for (const f of files) payload.push({ path: /** @type {any} */ (f).webkitRelativePath || f.name, data: await toBase64(f) });
  const res = await fetch(`/api/project/${encodeURIComponent(slug)}/design/prototypes/convert-site-native`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder, files: payload }),
  });
  if (!res.ok) {
    let message = "Falha na conversão.";
    try { message = (await res.json()).error || message; } catch { /* body was not JSON */ }
    throw new Error(message);
  }
  return res.json();
}

/**
 * Folder button in the Atelier catalog header: converts a static site (index.html + css + js + images).
 * @param {Element} catalog
 * @param {string} slug
 * @param {(protoId: string) => void} onCreated
 */
export function setupCatalogSiteConvert(catalog, slug, onCreated) {
  const button = /** @type {HTMLButtonElement | null} */ (catalog.querySelector("[data-convert-site]"));
  const input = /** @type {HTMLInputElement | null} */ (catalog.querySelector("[data-convert-site-input]"));
  if (!button || !input) return;
  button.hidden = false;
  let busy = false;
  button.addEventListener("click", (event) => { event.stopPropagation(); if (!busy) input.click(); });
  input.addEventListener("change", async () => {
    const files = [...(input.files || [])];
    input.value = "";
    if (!files.length || busy) return;
    busy = true;
    button.disabled = true;
    const icon = button.querySelector("i");
    const idle = icon?.className || "";
    if (icon) icon.className = "fa-solid fa-spinner fa-spin";
    showToast("Convertendo a pasta... isso pode levar até 3 minutos. Não feche esta tela.", 600000);
    try {
      const result = await sendFolder(slug, files);
      const open = result.report.screens.reduce((/** @type {number} */ sum, /** @type {any} */ s) => sum + (s.notConverted || 0), 0);
      showToast(`Protótipo nativo criado: ${result.targetId} (${result.screens} tela(s)${open ? `, ${open} elemento(s) interativo(s) estáticos` : ""}).`, 10000);
      onCreated(result.targetId);
    } catch (err) {
      showToast(/** @type {Error} */ (err).message);
    } finally {
      busy = false;
      button.disabled = false;
      if (icon) icon.className = idle;
    }
  });
}
