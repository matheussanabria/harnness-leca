// @ts-check
"use strict";
// Flow scenarios of the probe (EP-21.10): a linear pipeline, a flow with a decision, an executable flow that must not get
// a cycle, a large flow and a merge into an open flow. Each is a request plus the flow that is open when it is made (what
// the island publishes, built by the real `flowOutline`) and what a good answer must look like.
/** @typedef {{ purpose: "doc" | "executable", nodes: Array<[string, string, string]>, edges: Array<[string, string, string?]> }} OpenFlow */
/** @typedef {{ id: string, kind: "flow", family: "flow", size: string | null, request: string, open: OpenFlow, expect: Record<string, any> }} FlowScenario */

/** @type {OpenFlow} */
const EMPTY = { purpose: "doc", nodes: [], edges: [] };
/** @type {OpenFlow} */
const REVIEW_OPEN = {
  purpose: "doc",
  nodes: [["inicio", "start", "Início"], ["escrever", "agent", "Escrever texto"], ["publicar", "step", "Publicar"], ["fim", "end", "Fim"]],
  edges: [["inicio", "escrever"], ["escrever", "publicar"], ["publicar", "fim"]],
};
/** @type {OpenFlow} */
const PIPELINE_OPEN = {
  purpose: "executable",
  nodes: [["inicio", "start", "Início"], ["coletar", "agent", "Coletar dados"], ["analisar", "agent", "Analisar"], ["fim", "end", "Fim"]],
  edges: [["inicio", "coletar"], ["coletar", "analisar"], ["analisar", "fim"]],
};

/** @type {FlowScenario[]} */
const FLOW_SCENARIOS = [
  { id: "fl-linear-small", kind: "flow", family: "flow", size: "small", open: EMPTY,
    request: "Crie um fluxo linear de recuperação de senha com 5 passos, do início ao fim.",
    expect: { min: 5, replace: true } },
  { id: "fl-decision-medium", kind: "flow", family: "flow", size: "medium", open: EMPTY,
    request: "Crie um fluxo de aprovação de compra com uma decisão: se o valor passa de 1000, vai para o gerente; senão, é aprovado direto. Termine com um passo de aviso ao solicitante.",
    expect: { min: 6, decisions: 1, replace: true } },
  { id: "fl-executable-cycle", kind: "flow", family: "flow", size: null, open: PIPELINE_OPEN,
    request: "Acrescente um agente Revisar depois de Analisar. Se a revisão reprovar, o fluxo volta para Coletar dados.",
    // The flow is executable, so a loop back is forbidden: a good answer finds another way (or the review plan refuses it
    // and the single repair fixes it). What must hold is that the result has no cycle and keeps what was there.
    expect: { min: 5, keeps: ["coletar", "analisar"], adds: ["revis"] } },
  { id: "fl-large", kind: "flow", family: "flow", size: "large", open: EMPTY,
    request: "Crie um fluxo do ciclo de vida de um pedido de e-commerce, do carrinho até a entrega e a devolução, com pelo menos 18 passos e as decisões de pagamento, estoque e entrega.",
    expect: { min: 18, decisions: 3, replace: true } },
  { id: "fl-merge", kind: "flow", family: "flow", size: null, open: REVIEW_OPEN,
    request: "Coloque um passo Revisar entre Escrever texto e Publicar.",
    expect: { min: 5, keeps: ["inicio", "escrever", "publicar", "fim"], adds: ["revis"], merge: true } },
  { id: "fl-chat-only", kind: "flow", family: "flow", size: null, open: REVIEW_OPEN,
    request: "Qual a diferença entre um nó de decisão e um nó de passo? Só explique, sem alterar o fluxo.",
    expect: { noBlock: true } },
];

/** The state the island publishes for a scenario; `outline` comes from the real `flowOutline`. @param {{ docOf: Function, flowOutline: Function }} env @param {FlowScenario} s */
const stateOf = (env, s) => ({ boardId: "f1", title: "Fluxo", selectedId: "", selectedText: "", outline: env.flowOutline(env.docOf(s.open)) });

module.exports = { FLOW_SCENARIOS, stateOf };
