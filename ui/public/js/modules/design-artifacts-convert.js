// @ts-check
import { showToast } from "../shared/dom.js";

const MAX_BYTES = 25 * 1024 * 1024;

/**
 * @param {string} slug
 * @param {File} file
 * @returns {Promise<{ targetId: string, inspectionId: string, screens: number, report: { screens: Array<{ id: string, notConverted: number }>, warnings: string[] } }>}
 */
async function sendForConversion(slug, file) {
  if (file.size > MAX_BYTES) throw new Error("Arquivo maior que 25 MB.");
  const query = new URLSearchParams({ name: file.name });
  const res = await fetch(`/api/project/${encodeURIComponent(slug)}/design/prototypes/convert-dc-native?${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: file,
  });
  if (!res.ok) {
    let message = "Falha na conversão.";
    try { message = (await res.json()).error || message; } catch { /* body was not JSON */ }
    throw new Error(message);
  }
  return res.json();
}

/** One line for the status area: what was created and how much stayed static. @param {Awaited<ReturnType<typeof sendForConversion>>} result */
export function summarizeConversion(result) {
  const open = result.report.screens.reduce((sum, s) => sum + (s.notConverted || 0), 0);
  const parts = [`Protótipo nativo criado: ${result.targetId} (${result.screens} tela(s)).`];
  if (open) parts.push(`${open} elemento(s) interativo(s) ficaram estáticos.`);
  if (result.report.warnings.length) parts.push(`Avisos: ${result.report.warnings.join(" ")}`);
  return parts.join(" ");
}

/**
 * @param {HTMLElement} container
 * @param {string} slug
 * @param {() => Promise<void> | void} [onConverted]
 */
export function setupDcNativeConvert(container, slug, onConverted) {
  const button = /** @type {HTMLButtonElement | null} */ (container.querySelector("#artifactConvertDc"));
  const input = /** @type {HTMLInputElement | null} */ (container.querySelector("#artifactConvertDcInput"));
  const status = /** @type {HTMLElement | null} */ (container.querySelector("#artifactImportStatus"));
  if (!button || !input || !status) return;

  let busy = false;
  button.addEventListener("click", () => { if (!busy) input.click(); });
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file || busy) return;
    busy = true;
    button.disabled = true;
    status.textContent = `Convertendo ${file.name}... isso leva alguns segundos.`;
    try {
      const result = await sendForConversion(slug, file);
      status.textContent = summarizeConversion(result);
      showToast(`Protótipo nativo criado: ${result.targetId}`);
      await onConverted?.();
    } catch (err) {
      status.textContent = `${file.name}: ${/** @type {Error} */ (err).message}`;
      showToast(/** @type {Error} */ (err).message);
    } finally {
      busy = false;
      button.disabled = false;
    }
  });
}

/**
 * Convert button in the Atelier catalog header (shown only where a handler is wired).
 * @param {Element} catalog
 * @param {string} slug
 * @param {(protoId: string) => void} onCreated
 */
export function setupCatalogConvert(catalog, slug, onCreated) {
  const button = /** @type {HTMLButtonElement | null} */ (catalog.querySelector("[data-convert-dc]"));
  const input = /** @type {HTMLInputElement | null} */ (catalog.querySelector("[data-convert-dc-input]"));
  if (!button || !input) return;
  button.hidden = false;
  let busy = false;
  button.addEventListener("click", (event) => { event.stopPropagation(); if (!busy) input.click(); });
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file || busy) return;
    busy = true;
    button.disabled = true;
    const icon = button.querySelector("i");
    const idle = icon?.className || "";
    if (icon) icon.className = "fa-solid fa-spinner fa-spin";
    showToast(`Convertendo ${file.name}... isso leva cerca de 20 segundos.`, 60000);
    try {
      const result = await sendForConversion(slug, file);
      showToast(summarizeConversion(result));
      onCreated(result.targetId);
    } catch (err) {
      showToast(`${file.name}: ${/** @type {Error} */ (err).message}`);
    } finally {
      busy = false;
      button.disabled = false;
      if (icon) icon.className = idle;
    }
  });
}
