const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const toggle = (label, on, data) => `<button aria-pressed="${on}" ${data}="${esc(label)}">${esc(label)}</button>`;
const card = (title, body) => `<div class="card"><h3>${title}</h3>${body}</div>`;
const field = (label, key) => `<label>${label}<textarea data-key="${key}">${esc(state.agent[key])}</textarea></label>`;
const chips = list => list.length ? list.map(x => `<span class="chip">${esc(x)}</span>`).join("") : `<span class="warn">falta preencher</span>`;
const input = (label, key) => `<label>${label}<input data-key="${key}" value="${esc(state.agent[key])}"></label>`;
const select = (label, options) => `<label>${label}<select>${options.map(o => `<option>${o}</option>`).join("")}</select></label>`;
const state = { mode:"Agentes", agent:AGENTS[0], tab:"Identidade", level:"L2", rules:[...PRESETS.L2],
  lessons:["Em formulários grandes, signals por seção evitaram redesenhar a tela."] };
const missing = a => Object.entries(REQUIRED).filter(([k]) => !a[k].length).map(([,v]) => v);

const TABS = {
  "Identidade": a => `<div class="grid">${card("Quem é", input("Nome","name") + input("Identificador","id") + field("Descrição (usada no roteamento)","description") +
      select("Escopo",["Global","Projeto 57multimarcas"]) + `<p class="mute">Versão ${a.version} · ${a.status} · origem ${a.origin}</p>`)}
    ${appearance(a)}${modelSlot(a,0,"Modelo principal")}${modelSlot(a,1,"Modelo reserva")}</div>`,
  "Contrato DAI": () => `<div class="grid">${card("Por quê e o quê", field("Propósito","purpose") + field("Responsabilidades","responsibilities") + field("Capacidades","capabilities") + field("Não é responsável por","not"))}
    ${card("Quando", field("Gatilhos","triggers") + field("Quando não usar","avoid") + field("Quando escalar","escalate"))}
    ${relations(state.agent)}${places(state.agent)}
    ${card("Instruções (AGENT.md)", `<textarea>Como você trabalha, decisões do papel e anti-padrões.</textarea>`)}</div>`,
  "Capacidades": a => `<div class="grid">${card("Skills", chips(a.skills))}${card("Regras", chips(a.rules))}${card("Ferramentas", chips(a.tools))}
    ${card("Workflows de que participa", chips(a.workflows))}${card("Apps e MCP", chips(["harness-browser"]) + ` <button data-say="Abriria o catálogo de MCP">Adicionar</button>`)}
    ${card("Arquivos e tabelas", `<button data-say="Abriria a escolha de arquivo">Anexar arquivo</button> <button data-say="Abriria a criação de tabela">Nova tabela</button>`)}
    ${card("Navegador próprio", `<p>Perfil separado por agente.</p><p class="mute">Sessões salvas dependem do cofre (31.03).</p>`)}</div>`,
  "Memória": a => `<div class="grid">${card(`Lições aguardando aprovação (${state.lessons.length})`, state.lessons.map((l,i) =>
      `<p>${esc(l)}<br><span class="mute">Origem: 57multimarcas</span></p><button data-lesson="${i}">Aprovar</button> <button data-lesson="${i}">Recusar</button>`).join("") || "Nada pendente.")}
    ${card("Projetos em que trabalhou", a.origin === "DAI" ? chips(["57multimarcas","harness-leca"]) : "Nenhum ainda.")}${memoryMap(a)}</div>`,
  "Permissões": () => `${card("Autonomia", Object.keys(PRESETS).map(l => toggle(l, l===state.level, "data-level")).join(" "))}
    <div class="grid"><div class="card scroll"><table>${ACTIONS.map((x,i) => `<tr><td>${x}</td><td><select data-rule="${i}" aria-label="${x}" ${i>7?"disabled":""}>${[A,P,N].map(o => `<option ${o===state.rules[i]?"selected":""}>${o}</option>`).join("")}</select></td></tr>`).join("")}</table>
      <p class="mute">Commit e deploy sempre perguntam. O projeto só restringe.</p></div>
    ${card("Dados que o agente pode receber", `<table><tr><td>Tier 1</td><td>Público ou fictício: design system, dados inventados, código aberto</td><td><input type="checkbox" checked aria-label="Tier 1" style="width:auto"></td></tr>
      <tr><td>Tier 2</td><td>Interno sem identificadores: diagramas, estrutura, código do projeto sem segredos</td><td><input type="checkbox" checked aria-label="Tier 2" style="width:auto"></td></tr>
      <tr><td>Tier 3</td><td>Sensível: dados de clientes, senhas, chaves, código de terceiros sem autorização</td><td><input type="checkbox" disabled aria-label="Tier 3 nunca permitido" style="width:auto"></td></tr></table>`)}
    ${card("Limites de gasto e tempo", `<p class="mute">São tetos: ao atingir, o agente para.</p><label>Por execução (US$)<input value="1.00"></label><label>Por dia (US$)<input value="5.00"></label><label>Por mês (US$)<input value="60.00"></label><label>Tokens por execução (mil)<input value="400"></label><label>Duração máxima (min)<input value="20"></label>${select("Ao atingir o limite",["Parar e avisar","Pedir aprovação para continuar"])}<label>Pastas liberadas<textarea>projects/&lt;projeto&gt;/</textarea></label>`)}</div>`,
  "Rotinas": () => `<div class="grid">${card("Rotina", `<label>Nome<input value="Pauta diária"></label>` + select("Frequência",["Diária 08:00","Semanal","Manual"]) + select("Fuso",["America/Sao_Paulo"]) + select("Se perder o horário",["Rodar uma vez","Ignorar"]) + `<button data-say="Rotina criada (simulação)">Salvar rotina</button>`)}
    ${card("Webhook", `<p class="mute">Chamada assinada dispara o agente.</p><button data-say="Geraria URL e segredo">Gerar</button>`)}
    ${card("Fila", `<button data-say="Fila pausada (simulação)">Pausar fila</button>`)}${card("Notificações", ["Entrega pronta","Falha","Aprovação pendente"].map(x => `<label><input type="checkbox" checked style="width:auto;display:inline"> ${x}</label>`).join(""))}</div>`,
  "Entregas": a => `<div class="grid">${card("Aguardando revisão", `<p>Rascunho da listagem de veículos</p><button data-say="Aprovada">Aprovar</button> <button data-say="Aberta para edição">Editar</button> <button data-say="Descartada">Descartar</button>`)}
    ${card("Saídas declaradas", chips(a.outputs))}${card("Critérios de qualidade", field("Sucesso","quality"))}</div>`,
  "Uso": () => usageView(),
  "Publicar": a => { const m = missing(a); return `<div class="grid">${card("Validação do contrato", m.length ? `<p class="warn">Falta: ${m.join(", ")}</p>` : "<p>Contrato completo.</p>")}
    ${card("Sincronização", `<ol><li>Salvar no Harness</li><li>Validar com o validador do DAI</li><li>Gravar no harness-dai em uma branch (você aprova o commit)</li><li>Exportar do DAI para o Claude Code</li></ol>
      <button data-say="Publicado e sincronizado (simulação)" ${m.length?"disabled":""}>Publicar e sincronizar</button>`)}</div>`; },
};
