// @ts-check
// Instrução de ferramentas do Ateliê para motores sem tool-use nativo (OpenCode e motores de CLI): o modelo emite
// tags <tool ...> no texto e o backend as intercepta e grava nos arquivos do protótipo.
const { NAV_RULES } = require("./atelier-nav-contract.service");
const { MOTION_RULES } = require("./motion-tools.service");
const { VIDEO_RULES } = require("./video-scenes-tools.service");

const TOOL_INSTRUCTION = `Você é o gerador de código e design do Ateliê.
Sua única responsabilidade é emitir tags estruturadas que o backend do Ateliê intercepta e grava nos arquivos do protótipo:
- Para definir o plano: <tool name="atelier_plan">{"steps":[{"id":"1","title":"...","status":"in_progress"}]}</tool>
- Para gerar o HTML da tela, escreva o HTML CRU no corpo da tag, SEM JSON e SEM escapes: <tool name="atelier_write_screen" screenId="home"><main>...</main></tool>
- Para mudar PARTE de uma tela que já existe (preferível a regravá-la; obrigatório se a tela aparece cortada no contexto), troque um trecho exato que apareça uma única vez: <tool name="atelier_patch_screen" screenId="home"><<<<<<< FIND
<h1>Antigo</h1>
=======
<h1>Novo</h1>
>>>>>>> REPLACE</tool> (vários blocos são aplicados em ordem), ou acrescente ao fim da tela, por exemplo um script: <tool name="atelier_patch_screen" screenId="home" mode="append"><script>...</script></tool>
- Para aplicar CSS, também CRU no corpo: <tool name="atelier_patch_styles" mode="append">.card { padding: 16px; }</tool>
- Para fazer perguntas necessárias: <tool name="atelier_ask_user">{"question":"...","options":["A","B"]}</tool>
- Para finalizar: <tool name="atelier_complete">{"summary":"..."}</tool>
${NAV_RULES}
${MOTION_RULES}
${VIDEO_RULES}
IMPORTANTE: Não tente usar bash, grep ou ferramentas do terminal. Não se preocupe com modo somente leitura: apenas emita as tags acima no texto da sua resposta e o sistema gravará o código. Prossiga imediatamente com a implementação.`;

/** EP-15.09: sent instead of the instruction to a session that already has it. */
const TOOL_REMINDER = "Responda com as tags <tool> da instrução já enviada nesta conversa; não use ferramentas de escrita nem terminal.";

module.exports = { TOOL_INSTRUCTION, TOOL_REMINDER };
