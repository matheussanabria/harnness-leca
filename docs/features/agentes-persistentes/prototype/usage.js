// Usage with filters, charts and audit trail. All values are invented demo data.
const RUNS = [
  ["03/12 09:12","harness-leca","Pauta semanal","Relatório","harness-browser","navegou","buscou fontes da pauta","rotina diária","rotina","você","Claude Code",1.20,310,"ok"],
  ["03/12 14:40","57multimarcas","feature-delivery","Código","terminal","rodou testes","validar a listagem de veículos","qa-engineer","pedido no chat","você","Claude Code",0.80,220,"ok"],
  ["02/12 11:05","57multimarcas","feature-delivery","Código","git","editou 3 arquivos","corrigir estado vazio","ux-ui-designer","entrega reprovada","qa-engineer","Codex",0.35,95,"ok"],
  ["02/12 08:00","harness-leca","Pauta semanal","Áudio","Google Flow","gerou narração","resumo em áudio","sozinho","rotina diária","você","Gemini",0.15,40,"falhou"],
  ["28/11 16:20","57multimarcas","feature-delivery","Relatório","read","leu o design system","planejar a tela","software-architect","estado dev","software-developer","Claude Code",0.55,130,"ok"],
].map(([when,project,workflow,artifact,tool,what,why,withWho,trigger,forWho,model,cost,tokens,result]) => ({when,project,workflow,artifact,tool,what,why,withWho,trigger,forWho,model,cost,tokens,result}));
const FILTERS = { project:"Projeto", workflow:"Workflow", artifact:"Artefato", tool:"Tool ou MCP", model:"Motor", result:"Resultado" };
const usage = { filters:{}, by:"project", metric:"cost", open:null };
const metricValue = r => usage.metric === "runs" ? 1 : r[usage.metric];
const fmt = v => usage.metric === "cost" ? "US$ " + v.toFixed(2) : usage.metric === "tokens" ? v + " mil" : String(v);
function bars(rows, key){
  const sum = {}; rows.forEach(r => sum[r[key]] = (sum[r[key]] || 0) + metricValue(r));
  const max = Math.max(...Object.values(sum), 0.01);
  return Object.entries(sum).sort((a,b) => b[1]-a[1]).map(([k,v]) => `<div class="bar"><span>${esc(k)}</span><i style="width:${v/max*100}%"></i><b>${fmt(v)}</b></div>`).join("") || "Sem dados.";
}
function usageView(){
  const rows = RUNS.filter(r => Object.entries(usage.filters).every(([k,v]) => !v || r[k] === v));
  const total = k => rows.reduce((s,r) => s + r[k], 0);
  const filters = Object.entries(FILTERS).map(([k,l]) => `<label>${l}<select data-filter="${k}">${opt([["","Todos"], ...[...new Set(RUNS.map(r => r[k]))].map(v => [v,v])], usage.filters[k]||"")}</select></label>`).join("");
  const detail = r => `<tr><td colspan="7"><dl><dt>Quando</dt><dd>${r.when}</dd><dt>O que fez</dt><dd>${r.what}</dd><dt>Como</dt><dd>${r.tool}, ${r.model}</dd><dt>Onde</dt><dd>${r.project}, ${r.workflow}</dd><dt>Por quê</dt><dd>${r.why} (origem: ${r.trigger})</dd><dt>Com quem</dt><dd>${r.withWho}</dd><dt>Para quem</dt><dd>${r.forWho}</dd><dt>Gerou</dt><dd>${r.artifact}</dd><dt>Permissão aplicada</dt><dd>exemplo: Perguntar, aprovada por você</dd><dt>Custo e resultado</dt><dd>US$ ${r.cost.toFixed(2)}, ${r.tokens} mil tokens, ${r.result}</dd></dl></td></tr>`;
  return `<div class="card"><div class="row"><label>Período<select><option>Últimos 30 dias</option><option>Hoje</option><option>7 dias</option><option>Personalizado</option></select></label>${filters}</div></div>
    <div class="grid">${card("Execuções", `<h1>${rows.length}</h1>`)}${card("Custo", `<h1>US$ ${total("cost").toFixed(2)}</h1>`)}${card("Tokens", `<h1>${total("tokens")} mil</h1>`)}${card("Falhas", `<h1>${rows.filter(r => r.result!=="ok").length}</h1>`)}</div>
    <div class="card"><div class="row"><label>Agrupar por<select data-by>${opt(Object.entries(FILTERS), usage.by)}</select></label><label>Medida<select data-metric>${opt([["cost","Custo"],["tokens","Tokens"],["runs","Execuções"]], usage.metric)}</select></label></div>${bars(rows, usage.by)}</div>
    <div class="grid">${card("Por dia", bars(rows.map(r => ({...r, day:r.when.slice(0,5)})), "day"))}${card("Por tool e MCP", bars(rows, "tool"))}</div>
    <div class="card scroll"><h3>Auditoria</h3><button data-say="Exportaria CSV com os filtros atuais">Exportar</button><table><tr><th>Quando</th><th>O que</th><th>Onde</th><th>Para quem</th><th>Custo</th><th>Resultado</th><th></th></tr>
    ${rows.map(r => { const i = RUNS.indexOf(r); return `<tr><td>${r.when}</td><td>${r.what}</td><td>${r.project}</td><td>${r.forWho}</td><td>US$ ${r.cost.toFixed(2)}</td><td>${r.result}</td><td><button data-run-detail="${i}" aria-expanded="${usage.open===i}">Detalhar</button></td></tr>${usage.open===i?detail(r):""}`; }).join("")}</table></div>`;
}
