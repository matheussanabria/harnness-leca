// @ts-check
// Markup of the audio panel (EP-30.26). Approved prototype: docs/features/video-audio/prototipo.html. Pure functions.
import { esc } from "../shared/dom.js";

const pct = (/** @type {number} */ ms, /** @type {number} */ total) => `${((ms / Math.max(1, total)) * 100).toFixed(2)}%`;
const seconds = (/** @type {number} */ ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
/** @type {Record<string, string>} */
const LICENCE_LABEL = { own: "É minha", cc0: "Domínio público (CC0)", generated: "Gerada por mim" };

/** @param {any} data @param {{ scene: string, index: number } | null} cue */
function lanes(data, cue) {
  const total = data.totalMs;
  const voice = data.scenes.map((/** @type {any} */ s) => `<button type="button" class="va__clip va__clip--voice${s.muted ? " is-muted" : ""}" style="left:${pct(s.start, total)};width:${pct(Math.max(0, s.dur - 100), total)}" data-va-mute="${esc(s.id)}" aria-pressed="${s.muted}" title="${s.hasVoice ? `Clique para ${s.muted ? "reativar" : "silenciar"} a voz` : "Esta cena não tem narração gerada"}"${s.hasVoice ? "" : " disabled"}>${esc(s.id)}</button>`).join("");
  const cues = data.scenes.flatMap((/** @type {any} */ s) => s.sfx.map((/** @type {any} */ c, /** @type {number} */ i) => {
    const sel = Boolean(cue && cue.scene === s.id && cue.index === i);
    return `<button type="button" class="va__clip va__clip--sfx${sel ? " is-sel" : ""}" style="left:${pct(s.start + (c.t ?? 0), total)}" data-va-cue="${esc(s.id)}:${i}" aria-pressed="${sel}" aria-label="Efeito ${esc(c.name)} na cena ${esc(s.id)}" title="${esc(c.name)} em ${seconds(s.start + (c.t ?? 0))}"><i class="fa-solid fa-bell"></i></button>`;
  })).join("");
  const music = data.settings.music
    ? `<span class="va__clip va__clip--music" style="left:0;width:100%">${esc(data.settings.music.file)} · ${data.settings.music.licence ? `licença: ${esc(LICENCE_LABEL[data.settings.music.licence] || data.settings.music.licence)}` : "sem licença: não entra no vídeo"}</span>`
    : `<span class="va__none">Sem música</span>`;
  const row = (/** @type {string} */ icon, /** @type {string} */ name, /** @type {string} */ inner, /** @type {string} */ attrs = "") => `<div class="va__track"><span class="va__name"><i class="fa-solid ${icon}"></i> ${name}</span><div class="va__lane"${attrs}>${inner}</div></div>`;
  const ruler = [0, 1, 2, 3, 4].map((k) => `<span>${seconds((total * k) / 4)}</span>`).join("");
  return `<div class="va__ruler" aria-hidden="true">${ruler}</div>${row("fa-microphone", "Voz", voice)}${row("fa-bell", "Efeitos", cues, ' data-va-sfxlane="1" title="Clique no espaço vazio para marcar um efeito nesse instante"')}${row("fa-music", "Música", music)}`;
}

/** @param {any} data @param {string} key @param {string} label @param {number[]} range */
function slider(data, key, label, range) {
  const value = key === "duck" ? data.settings.duck : data.settings.gains[key];
  return `<div class="vs__field"><label><span>${label} <output data-va-out="${key}">${value} dB</output></span><input type="range" data-va-gain="${key}" min="${range[0]}" max="${range[1]}" step="1" value="${value}"></label></div>`;
}

/** @param {any} data @param {{ scene: string, index: number } | null} cue @param {{ scene: string, time: number }} draft the scene and time of the next new effect */
function side(data, cue, draft) {
  const o = data.options;
  const scene = cue && data.scenes.find((/** @type {any} */ s) => s.id === cue.scene);
  const picked = scene && scene.sfx[cue.index];
  const sounds = o.effects.map((/** @type {string} */ n) => `<option${picked && n === picked.name ? " selected" : ""}>${esc(n)}</option>`).join("");
  const files = o.music.files.map((/** @type {string} */ f) => `<option value="${esc(f)}"${data.settings.music && data.settings.music.file === f ? " selected" : ""}>${esc(f)}</option>`).join("");
  const licences = o.licences.map((/** @type {string} */ l) => `<option value="${l}"${data.settings.music && data.settings.music.licence === l ? " selected" : ""}>${esc(LICENCE_LABEL[l] || l)}</option>`).join("");
  const chosen = scene ? scene.id : draft.scene;
  const scenes = data.scenes.map((/** @type {any} */ s) => `<option value="${esc(s.id)}"${chosen === s.id ? " selected" : ""}>${s.index + 1}. ${esc(s.id)}</option>`).join("");
  const anchored = picked && typeof picked.at === "string";
  return `<h3>Volumes</h3>
    ${slider(data, "voice", "Voz", o.limits.voice)}${slider(data, "sfx", "Efeitos", o.limits.sfx)}${slider(data, "music", "Música", o.limits.music)}${slider(data, "duck", "Rebaixo da música sob a voz", o.limits.duck)}
    <h3>Música</h3>
    <div class="vs__field"><label><span>Arquivo</span><select data-va-music="file"><option value="">Sem música</option>${files}</select></label></div>
    <div class="vs__field"><label><span>Licença</span><select data-va-music="licence"><option value="">Escolha</option>${licences}</select></label></div>
    <p class="vs__hint">${o.music.problem ? esc(o.music.problem) : "A música sai da sua pasta de músicas (arquivos WAV). Sem licença declarada ela não entra no vídeo."}</p>
    <h3>${picked ? "Efeito selecionado" : "Novo efeito"}</h3>
    <div class="vs__field"><label><span>Som</span><select data-va-sound>${sounds}</select></label></div>
    <div class="vs__field"><label><span>Cena</span><select data-va-scene${picked ? " disabled" : ""}>${scenes}</select></label></div>
    <div class="vs__field"><label><span>Instante na cena (ms)${anchored ? ` <small>ancorado: ${esc(picked.at)}</small>` : ""}</span><input type="number" min="0" step="50" data-va-time value="${picked ? (picked.t ?? 0) : draft.time}"></label></div>
    <div class="vs__actions">${picked
    ? `<button type="button" class="btn-proto-vp" data-va-act="apply"><i class="fa-solid fa-check"></i> Aplicar</button><button type="button" class="btn-proto-vp" data-va-act="remove"><i class="fa-solid fa-trash"></i> Remover</button><button type="button" class="btn-proto-vp" data-va-act="deselect">Novo efeito</button>`
    : `<button type="button" class="btn-proto-vp" data-va-act="add"><i class="fa-solid fa-plus"></i> Adicionar efeito</button>`}</div>`;
}

/** @param {{ data: any, error: string, listening: boolean, mix: any, cue: { scene: string, index: number } | null, draft: { scene: string, time: number } }} m */
export function audioHtml(m) {
  if (!m.data) return `<p class="vs__empty">${m.error ? esc(m.error) : "Carregando o áudio..."}</p>`;
  const lufs = m.mix && typeof m.mix.lufs === "number" ? ` a ${String(Math.round(m.mix.lufs * 10) / 10).replace(".", ",")} LUFS` : "";
  const mix = m.mix ? `<span class="vs__hint">Mixagem de ${seconds(m.mix.durationMs)}${lufs}${m.mix.music ? "" : ", sem música"}.</span>` : "";
  return `<div class="va__main">
      <div class="va__top"><h3><i class="fa-solid fa-wave-square"></i> Áudio <small>${seconds(m.data.totalMs)}</small></h3>
        <button type="button" class="btn-proto-vp" data-va-act="listen"${m.listening ? " disabled" : ""}><i class="fa-solid ${m.listening ? "fa-spinner fa-spin" : "fa-play"}"></i> Ouvir mixagem</button>${mix}</div>
      ${lanes(m.data, m.cue)}
      ${m.error ? `<div class="vs__alert" role="alert">${esc(m.error)}</div>` : ""}
      <audio data-va-player controls hidden></audio>
      <p class="vs__hint"><i class="fa-solid fa-circle-info"></i> A voz vem da narração: aqui você ajusta o volume e silencia a voz de uma cena. Efeitos mudam a cena (entram no histórico); volumes e música valem para a exportação.</p>
    </div>
    <div class="va__side">${side(m.data, m.cue, m.draft)}</div>`;
}
