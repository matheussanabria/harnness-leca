// @ts-check
"use strict";
/**
 * EP-28.10 spike: the blind review page. Receives only { n, startMs, endMs, reason } per clip, never a mode name.
 * Self-contained (inline CSS and JS); only the FontAwesome icons come from a CDN.
 */

/** @param {string} s */
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));

const CSS = `
:root{--bg:#10131a;--card:#1a1f2b;--line:#2b3244;--tx:#e8ecf4;--mut:#9aa5bd;--ok:#2e9e6a;--no:#c0504d;--ac:#4c8dff}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.45 system-ui,sans-serif}
header{padding:14px 20px;border-bottom:1px solid var(--line)}h1{margin:0;font-size:18px}p.sub{margin:4px 0 0;color:var(--mut)}
main{display:grid;grid-template-columns:minmax(420px,1.4fr) minmax(360px,1fr);gap:16px;padding:16px 20px}
.player{position:sticky;top:12px;align-self:start}video{width:100%;background:#000;border-radius:8px}
.list{display:flex;flex-direction:column;gap:10px}
.clip{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px}
.clip.on{border-color:var(--ac)}.clip h2{margin:0 0 4px;font-size:15px;display:flex;justify-content:space-between}
.meta{color:var(--mut);font-size:13px}.row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
button{background:#252c3d;color:var(--tx);border:1px solid var(--line);border-radius:6px;padding:7px 12px;cursor:pointer;font:inherit}
button:hover{border-color:var(--ac)}button.good.sel{background:var(--ok);border-color:var(--ok)}button.bad.sel{background:var(--no);border-color:var(--no)}
input[type=text]{flex:1;min-width:160px;background:#0e1118;color:var(--tx);border:1px solid var(--line);border-radius:6px;padding:7px}
details{margin-top:8px;color:var(--mut)}summary{cursor:pointer}
.bar{position:sticky;bottom:0;background:var(--bg);padding:12px 20px;border-top:1px solid var(--line);display:flex;gap:12px;align-items:center}
.save{background:var(--ac);border-color:var(--ac);font-weight:600}
@media(max-width:900px){main{grid-template-columns:1fr}.player{position:static}}`;

const SCRIPT = `
const video=document.getElementById('v');let stopAt=null,current=null;
const KEY='avaliacao-spike-rascunho';
const state=JSON.parse(localStorage.getItem(KEY)||'{}');
const fmt=ms=>{const s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
function persist(){localStorage.setItem(KEY,JSON.stringify(state));count()}
function count(){const n=Object.values(state).filter(x=>x.avaliacao).length;document.getElementById('cnt').textContent=n+' de '+CLIPS.length+' avaliados'}
function paint(n){const box=document.querySelector('[data-n="'+n+'"]');const st=state[n]||{};
 box.querySelector('.good').classList.toggle('sel',st.avaliacao==='good');box.querySelector('.bad').classList.toggle('sel',st.avaliacao==='bad')}
function play(n){const c=CLIPS.find(x=>x.n===n);current=n;stopAt=c.endMs/1000;video.currentTime=c.startMs/1000;video.play();
 document.querySelectorAll('.clip').forEach(e=>e.classList.toggle('on',e.dataset.n==n))}
video.addEventListener('timeupdate',()=>{if(stopAt!==null&&video.currentTime>=stopAt){video.pause();stopAt=null}});
video.addEventListener('pause',()=>{if(stopAt!==null&&video.currentTime<stopAt-0.5)stopAt=null});
document.querySelectorAll('.clip').forEach(box=>{const n=Number(box.dataset.n);paint(n);
 const note=box.querySelector('input');note.value=(state[n]||{}).nota||'';
 box.querySelector('.play').onclick=()=>play(n);
 box.querySelector('.good').onclick=()=>{state[n]={...state[n],avaliacao:'good'};paint(n);persist()};
 box.querySelector('.bad').onclick=()=>{state[n]={...state[n],avaliacao:'bad'};paint(n);persist()};
 note.oninput=()=>{state[n]={...state[n],nota:note.value};persist()}});
document.getElementById('save').onclick=()=>{const out={};
 for(const c of CLIPS){const s=state[c.n]||{};out[c.n]={avaliacao:s.avaliacao||null,nota:s.nota||''}}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));
 a.download='avaliacao-spike.json';a.style.display='none';document.body.appendChild(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href)},10000)};
count();`;

const FALLBACK_HTML = `<section id="fb" style="display:none;padding:12px 20px"><p class="meta">Se o download não chegou à pasta Downloads, copie o JSON abaixo e salve num arquivo.</p><textarea id="fbtxt" readonly rows="10" style="width:100%;background:#0e1118;color:#e8ecf4;border:1px solid #2b3244;border-radius:6px"></textarea><div class="row"><button id="copy" type="button"><i class="fa-regular fa-copy"></i> Copiar</button><span class="meta" id="copied"></span></div></section>`;
const FALLBACK_JS = `
document.getElementById("save").addEventListener("click",()=>{const out={};for(const c of CLIPS){const s=state[c.n]||{};out[c.n]={avaliacao:s.avaliacao||null,nota:s.nota||""}}
 const t=JSON.stringify(out,null,2);document.getElementById("fb").style.display="block";const ta=document.getElementById("fbtxt");ta.value=t;ta.scrollIntoView()});
document.getElementById("copy").onclick=async()=>{const ta=document.getElementById("fbtxt");ta.select();let ok=false;try{await navigator.clipboard.writeText(ta.value);ok=true}catch{ok=document.execCommand("copy")}document.getElementById("copied").textContent=ok?"Copiado":"Selecione o texto e copie com Ctrl+C"};`;

/**
 * @param {{ n: number, startMs: number, endMs: number, reason: string }[]} clips
 * @param {string} videoRel path of the video relative to the page
 * @param {{ storageKey?: string, fileName?: string, fallback?: boolean }} [opts] round 2: own draft key, file name and a copyable textarea
 */
function renderReview(clips, videoRel, opts = {}) {
  const fmt = (ms) => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  const cards = clips.map((c) => `
    <section class="clip" data-n="${c.n}">
      <h2><span>Trecho ${c.n}</span><span class="meta">${fmt(c.startMs)} a ${fmt(c.endMs)} (${Math.round((c.endMs - c.startMs) / 1000)} s)</span></h2>
      <div class="row">
        <button class="play" type="button"><i class="fa-solid fa-play"></i> Ver este trecho</button>
        <button class="good" type="button"><i class="fa-solid fa-thumbs-up"></i> Bom corte</button>
        <button class="bad" type="button"><i class="fa-solid fa-thumbs-down"></i> Não serve</button>
      </div>
      <div class="row"><input type="text" placeholder="Nota opcional" aria-label="Nota do trecho ${c.n}"></div>
      <details><summary><i class="fa-regular fa-eye"></i> Mostrar o motivo (só depois de decidir)</summary><p>${esc(c.reason)}</p></details>
    </section>`).join("\n");
  const script = SCRIPT.replace("avaliacao-spike-rascunho", opts.storageKey || "avaliacao-spike-rascunho").replace("avaliacao-spike.json", opts.fileName || "avaliacao-spike.json");
  const data = JSON.stringify(clips.map((c) => ({ n: c.n, startMs: c.startMs, endMs: c.endMs })));
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Revisão cega de trechos</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
<style>${CSS}</style></head>
<body>
<header><h1><i class="fa-solid fa-scissors"></i> Revisão cega de trechos</h1>
<p class="sub">Veja cada trecho e marque se daria um bom corte. A ordem é embaralhada e a origem de cada sugestão não aparece.</p></header>
<main>
  <div class="player"><video id="v" src="${esc(videoRel)}" controls preload="metadata"></video></div>
  <div class="list">${cards}
  </div>
</main>
<div class="bar"><button class="save" id="save" type="button"><i class="fa-solid fa-download"></i> Salvar avaliação</button><span class="meta" id="cnt"></span></div>
${opts.fallback ? FALLBACK_HTML : ""}
<script>const CLIPS=${data};${script}${opts.fallback ? FALLBACK_JS.replace("__FILE__", opts.fileName || "avaliacao-spike.json") : ""}</script>
</body></html>
`;
}

module.exports = { renderReview };
