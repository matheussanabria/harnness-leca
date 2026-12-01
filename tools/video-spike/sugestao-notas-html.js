// @ts-check
"use strict";
/**
 * EP-28.12 follow-up: blind review page with a grade from 1 to 5 per clip (a yes/no judgement saturated). Receives only
 * { n, startMs, endMs, reason } per clip, never a model name. Self-contained; only the FontAwesome icons come from a CDN.
 */

const esc = (/** @type {string} */ s) => s.replace(/[&<>"']/g, (c) => /** @type {any} */ ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clock = (/** @type {number} */ ms) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const GRADES = ["Não serve", "Fraco", "Razoável", "Bom", "Publicaria já"];

const CSS = `
:root{--bg:#10131a;--card:#1a1f2b;--line:#2b3244;--tx:#e8ecf4;--mut:#9aa5bd;--ac:#4c8dff}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.45 system-ui,sans-serif}
header{padding:14px 20px;border-bottom:1px solid var(--line)}h1{margin:0;font-size:18px}.meta{color:var(--mut);font-size:13px}
main{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px;padding:16px 20px}
.player{position:sticky;top:12px;align-self:start}video{width:100%;background:#000;border-radius:8px}
.clip{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px;margin-bottom:10px}.clip.on{border-color:var(--ac)}
h2{margin:0;font-size:15px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
.row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
button{background:#252c3d;color:var(--tx);border:1px solid var(--line);border-radius:6px;padding:7px 11px;cursor:pointer;font:inherit}
button:hover{border-color:var(--ac)}button[aria-pressed=true],.save{background:var(--ac);border-color:var(--ac);color:#fff;font-weight:600}
input,textarea{width:100%;background:#0e1118;color:var(--tx);border:1px solid var(--line);border-radius:6px;padding:7px}
details{margin-top:8px;color:var(--mut)}summary{cursor:pointer}
.bar{position:sticky;bottom:0;background:var(--bg);padding:12px 20px;border-top:1px solid var(--line);display:flex;gap:12px;align-items:center;flex-wrap:wrap}
@media(max-width:900px){main{grid-template-columns:minmax(0,1fr)}.player{position:static}}`;

/** Browser side. `CLIPS`, `KEY` and `FILE` are declared before it. */
const SCRIPT = `
const video=document.getElementById('v');let stopAt=null;
let state={};try{state=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{}
function paint(){let n=0;for(const c of CLIPS){const box=document.querySelector('[data-n="'+c.n+'"]'),st=state[c.n]||{};if(st.grade)n++;
 box.querySelectorAll('[data-g]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.g)===st.grade)))}
 document.getElementById('cnt').textContent=n+' de '+CLIPS.length+' com nota'}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}paint()}
video.addEventListener('timeupdate',()=>{if(stopAt!==null&&video.currentTime>=stopAt){video.pause();stopAt=null}});
video.addEventListener('pause',()=>{if(stopAt!==null&&video.currentTime<stopAt-0.5)stopAt=null});
document.querySelectorAll('.clip').forEach(box=>{const n=Number(box.dataset.n),c=CLIPS.find(x=>x.n===n),note=box.querySelector('input');
 note.value=(state[n]||{}).note||'';note.oninput=()=>{state[n]={...state[n],note:note.value};persist()};
 box.querySelector('.play').onclick=()=>{stopAt=c.endMs/1000;video.currentTime=c.startMs/1000;video.play();
  document.querySelectorAll('.clip').forEach(e=>e.classList.toggle('on',e===box))};
 box.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{state[n]={...state[n],grade:Number(b.dataset.g)};persist()})});
document.getElementById('save').onclick=()=>{const out={};for(const c of CLIPS){const s=state[c.n]||{};out[c.n]={grade:s.grade||null,note:s.note||''}}
 const text=JSON.stringify(out,null,2),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
 a.download=FILE;document.body.appendChild(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href)},10000);
 const fb=document.getElementById('fb');fb.hidden=false;fb.querySelector('textarea').value=text};
paint();`;

/**
 * @param {{ n: number, startMs: number, endMs: number, reason: string }[]} clips
 * @param {{ videoRel: string, storageKey: string, fileName: string }} opts
 */
function renderGrades(clips, { videoRel, storageKey, fileName }) {
  const cards = clips.map((c) => `
    <section class="clip" data-n="${c.n}">
      <h2><span>Trecho ${c.n}</span><span class="meta">${clock(c.startMs)} a ${clock(c.endMs)} (${Math.round((c.endMs - c.startMs) / 1000)} s)</span></h2>
      <div class="row"><button class="play" type="button"><i class="fa-solid fa-play" aria-hidden="true"></i> Ver este trecho</button></div>
      <div class="row" role="group" aria-label="Nota do trecho ${c.n}">${GRADES.map((label, i) => `<button type="button" data-g="${i + 1}" aria-pressed="false">${i + 1}. ${label}</button>`).join("")}</div>
      <div class="row"><input type="text" placeholder="Comentário opcional" aria-label="Comentário do trecho ${c.n}"></div>
      <details><summary><i class="fa-regular fa-eye" aria-hidden="true"></i> Mostrar o motivo (só depois da nota)</summary><p>${esc(c.reason)}</p></details>
    </section>`).join("\n");
  const data = JSON.stringify(clips.map((c) => ({ n: c.n, startMs: c.startMs, endMs: c.endMs })));
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Notas dos trechos</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
<style>${CSS}</style></head>
<body>
<header><h1><i class="fa-solid fa-scissors" aria-hidden="true"></i> Revisão cega com nota</h1>
<p class="meta">Dê uma nota de 1 a 5 a cada trecho. A ordem é embaralhada e a origem de cada sugestão não aparece.</p></header>
<main><div class="player"><video id="v" src="${esc(videoRel)}" controls preload="metadata"></video></div><div>${cards}
<section id="fb" hidden><p class="meta">Se o download não chegou à pasta Downloads, copie o texto abaixo.</p><textarea readonly rows="8"></textarea></section></div></main>
<div class="bar"><button class="save" id="save" type="button"><i class="fa-solid fa-download" aria-hidden="true"></i> Salvar notas</button><span class="meta" id="cnt" role="status"></span></div>
<script>const CLIPS=${data},KEY=${JSON.stringify(storageKey)},FILE=${JSON.stringify(fileName)};${SCRIPT}</script>
</body></html>
`;
}

module.exports = { renderGrades };
