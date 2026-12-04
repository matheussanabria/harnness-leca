// @ts-check
// Sound controls of the export dialog (EP-30.20), only for a video made from scenes: narration status and generation,
// "with audio" and an optional music of the music folder with its licence.

const LICENCES = [["own", "É minha"], ["cc0", "Domínio público (CC0)"], ["generated", "Gerada por mim com ferramenta"]];
const POLL_MS = 1500;
const JSON_HEADERS = { "Content-Type": "application/json" };

/** Choices survive closing the dialog and are dropped when the prototype changes. */
const choice = { key: "", withAudio: /** @type {boolean | null} */ (null), music: "", licence: "", silent: false };
/** @type {{ el: HTMLElement, opts: any, narration: any, music: { folderFound: boolean, files: string[] }, format: string, error: string, timer: number } | null} */
let view = null;

const esc = (/** @type {unknown} */ v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] || c);
/** Why the server would refuse this narration, or "" (a video without narration keeps effects and music). @param {any} n */
const refusedWhy = (n) => (!n || n.state === "none" ? "" : !n.approved ? "o roteiro não está aprovado" : n.state === "stale" ? "a narração está desatualizada" : "");
const withAudio = () => !refusedWhy(view?.narration) && (choice.withAudio ?? view?.narration?.state === "ready");

/** @param {any} n @returns {{ icon: string, text: string }} */
export function narrationLabel(n) {
  if (n.running) return { icon: "fa-spinner fa-spin", text: "Gerando a narração. Pode levar alguns minutos." };
  if (n.state === "ready") return { icon: "fa-circle-check", text: "Narração pronta." };
  if (n.state === "stale") return { icon: "fa-triangle-exclamation", text: "Narração desatualizada: o texto ou os tempos mudaram. Gere de novo." };
  return { icon: "fa-microphone-slash", text: "Este vídeo ainda não tem narração." };
}

/** @param {boolean} on @param {string} format @param {string} music @param {string} licence @returns {string | null} why the export may not start */
export function soundProblem(on, format, music, licence) {
  if (!on || format === "gif" || !music || licence) return null;
  return "Escolha a licença da música. Sem licença declarada ela não entra no vídeo.";
}

/** @param {string[][]} list @param {string} selected @param {string} empty */
const options = (list, selected, empty) => `<option value="">${empty}</option>`
  + list.map(([value, text]) => `<option value="${esc(value)}" ${value === selected ? "selected" : ""}>${esc(text)}</option>`).join("");

/** @param {NonNullable<typeof view>} v */
function musicHtml(v) {
  const files = v.music.files.map((f) => [f, f]);
  const missing = v.music.folderFound
    ? "Não há arquivos WAV na pasta de música."
    : "Pasta de música não encontrada: crie Music/harness-video na sua pasta de usuário (ou defina HARNESS_MUSIC_DIR).";
  return `<div class="proto-motion-export__row">
      <label class="proto-motion-export__field"><span>Música (opcional)</span><select data-audio="music">${options(files, choice.music, "Sem música")}</select></label>
      <label class="proto-motion-export__field"><span>Licença</span><select data-audio="licence" ${choice.music ? "" : "disabled"}>${options(LICENCES, choice.licence, "Escolha")}</select></label>
    </div>${files.length ? "" : `<div class="proto-motion-export__summary">${missing}</div>`}`;
}

/** @param {NonNullable<typeof view>} v */
function html(v) {
  const n = v.narration;
  const error = v.error || n?.error?.message;
  const alert = error ? `<div class="proto-motion-export__status is-err" role="alert"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(error)}</div>` : "";
  if (!n) {
    if (!v.error || v.format === "gif") return "";
    return `${alert}<button type="button" class="btn-proto-vp" data-audio="retry"><i class="fa-solid fa-rotate-right"></i> Tentar de novo</button>
    <label class="proto-motion-export__check"><input type="checkbox" data-audio="silent" ${choice.silent ? "checked" : ""}> <span>Exportar sem áudio mesmo assim</span></label>`;
  }
  const label = narrationLabel(n);
  const gif = v.format === "gif";
  const on = withAudio() && !gif;
  const refused = refusedWhy(n);
  const voice = n.voice?.fallbackReason ? `<div class="proto-motion-export__summary">Será usada a voz do Windows (SAPI) porque ${esc(n.voice.fallbackReason)}.</div>` : "";
  const generate = n.running ? "" : n.approved
    ? `<button type="button" class="btn-proto-vp" data-audio="narrate"><i class="fa-solid fa-microphone"></i> ${n.state === "none" ? "Gerar narração" : "Gerar de novo"}</button>`
    : '<div class="proto-motion-export__summary">Aprove o roteiro no chat para gerar a narração.</div>';
  const problem = soundProblem(withAudio(), v.format, choice.music, choice.licence);
  return `<div class="proto-motion-export__narration" aria-live="polite"><i class="fa-solid ${label.icon}"></i> ${label.text}</div>
    ${voice}${generate}${alert}
    <label class="proto-motion-export__check"><input type="checkbox" data-audio="on" ${on ? "checked" : ""} ${gif || refused ? "disabled" : ""}> <span>${gif ? "GIF não tem som" : "Exportar com áudio (voz e efeitos)"}</span></label>
    ${refused && !gif ? `<div class="proto-motion-export__summary">Sem áudio porque ${refused}. Gere a narração de novo para exportar com som.</div>` : ""}
    ${on ? musicHtml(v) : ""}
    ${problem ? `<div class="proto-motion-export__status is-err" role="alert">${problem}</div>` : ""}`;
}

function paint() {
  if (!view) return;
  view.el.innerHTML = html(view);
  view.opts.setBlocked(soundRequest() === null || (withAudio() && view.format !== "gif" && Boolean(view.narration?.running)));
}

/** @param {string} url @param {RequestInit} [init] */
async function request(url, init) {
  const res = await fetch(url, init);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || res.statusText);
  return body;
}

const narrationUrl = (/** @type {any} */ opts) => `${opts.api}/prototypes/${encodeURIComponent(opts.protoId)}/narration`;

/** Polls while a narration runs and the dialog is open. @param {NonNullable<typeof view>} v */
function schedule(v) {
  clearTimeout(v.timer);
  if (!v.narration?.running) return;
  v.timer = window.setTimeout(async () => {
    if (view !== v || !v.el.isConnected || v.el.closest("[hidden]")) return;
    try {
      v.narration = (await request(narrationUrl(v.opts))).narration;
      v.error = "";
      if (!v.narration.running) v.opts.onDuration(v.narration.durationMs);
    } catch (err) { v.error = `Não foi possível consultar a narração: ${/** @type {Error} */ (err).message}`; }
    if (view !== v) return;
    paint();
    schedule(v);
  }, POLL_MS);
}

async function narrate() {
  const v = view;
  if (!v) return;
  try {
    v.narration = (await request(narrationUrl(v.opts), { method: "POST", headers: JSON_HEADERS, body: "{}" })).narration;
    v.error = "";
    choice.withAudio = true;
  } catch (err) { v.error = /** @type {Error} */ (err).message; }
  paint();
  schedule(v);
}

/** @param {Event} e */
function onChange(e) {
  const input = /** @type {HTMLInputElement} */ (e.target);
  const what = input.dataset.audio;
  if (what === "on") choice.withAudio = input.checked;
  else if (what === "music") { choice.music = input.value; choice.licence = ""; }
  else if (what === "licence") choice.licence = input.value;
  else if (what === "silent") choice.silent = input.checked;
  paint();
}

/**
 * Fills the sound section of the options form. Does nothing for a screen that is not a video made from scenes.
 * @param {HTMLElement | null} el @param {{ api: string, slug: string, protoId: string, screen: string, format: string, setBlocked: (on: boolean) => void, onDuration: (ms: number) => void }} opts
 */
export async function mountSound(el, opts) {
  clearTimeout(view?.timer);
  view = null;
  if (!el || opts.screen !== "video") return;
  const key = `${opts.slug}/${opts.protoId}`;
  if (choice.key !== key) Object.assign(choice, { key, withAudio: null, music: "", licence: "" });
  choice.silent = false; // exporting without sound after a failure is chosen each time
  const v = { el, opts, narration: /** @type {any} */ (null), music: { folderFound: true, files: /** @type {string[]} */ ([]) }, format: opts.format, error: "", timer: 0 };
  view = v;
  opts.setBlocked(true); // no export before knowing whether there is narration
  try {
    const [status, music] = await Promise.all([request(narrationUrl(opts)), request(`${opts.api}/motion/music`)]);
    if (view !== v) return;
    if (!status.narration.available) { view = null; return opts.setBlocked(false); }
    Object.assign(v, { narration: status.narration, music });
    if (!music.files.includes(choice.music)) choice.music = "";
  } catch (err) {
    v.error = `Não foi possível carregar as opções de áudio: ${/** @type {Error} */ (err).message}`;
  }
  if (view !== v) return;
  el.onchange = onChange; // properties, not listeners: a retry mounts again on the same element
  el.onclick = (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    if (target.closest('[data-audio="narrate"]')) void narrate();
    else if (target.closest('[data-audio="retry"]')) void mountSound(el, { ...opts, format: view?.format || opts.format });
  };
  paint();
  schedule(v);
}

/** @param {string} format */
export function setSoundFormat(format) {
  if (!view) return;
  view.format = format;
  if (view.narration || view.error) paint();
}

/** @returns {{ audio?: boolean, music?: { file: string, licence: string } } | null} fields of the export request; null when it may not start */
export function soundRequest() {
  if (!view || view.format === "gif") return {};
  if (!view.narration) return choice.silent ? {} : null; // not loaded: never silent without the person saying so
  if (!withAudio()) return {};
  if (soundProblem(true, view.format, choice.music, choice.licence)) return null;
  return choice.music ? { audio: true, music: { file: choice.music, licence: choice.licence } } : { audio: true };
}
