// @ts-check
"use strict";
// Diagram scenarios of the probe (EP-21.06): six Mermaid types at three sizes, edits that must keep what was there,
// a type the editor refuses, accents and parentheses in labels, and a chat-only question. Each one is a user request
// plus the diagram that is open when it is made (what the island publishes) and what a good answer must look like.
/** @typedef {{ id: string, kind: "diagram", family: string, size: string | null, request: string, source: string, expect: Record<string, any> }} DiagramScenario */

/** The "Novo ..." starters of the editor: what is open when someone asks for a brand-new diagram of a type. */
const STARTERS = {
  flowchart: "flowchart TD\n  A[Início] --> B{Pedido válido?}\n  B -->|sim| C[Separar estoque]\n  B -->|não| D[Pedir correção]\n",
  sequence: "sequenceDiagram\n  Cliente->>Loja: Faz o pedido\n  Loja-->>Cliente: Pedido aceito\n",
  class: 'classDiagram\n  class Pedido {\n    +int id\n    +total() float\n  }\n  Pedido "1" --> "*" Item\n',
  state: "stateDiagram-v2\n  [*] --> Aberto\n  Aberto --> Pago\n  Pago --> [*]\n",
  er: 'erDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ||--|{ ITEM : "contém"\n',
  gantt: "gantt\n  title Entrega\n  dateFormat YYYY-MM-DD\n  section Loja\n  Separar :a1, 2025-01-01, 2d\n  Enviar :after a1, 3d\n",
};

/** type: what `detectType` must say; min: smallest number of elements per size (see countElements in diagram-judge.js). */
const FAMILIES = {
  flowchart: { type: "flowchart-v2", min: { small: 3, medium: 6, large: 12 }, asks: {
    small: "Desenhe um fluxograma do processo de recuperar a senha, com 4 a 5 passos.",
    medium: "Desenhe um fluxograma de aprovação de compras com 3 decisões (valor, estoque, orçamento), de 8 a 12 passos.",
    large: "Desenhe um fluxograma do ciclo de vida de um pedido de e-commerce, do carrinho até a entrega e a devolução, com pelo menos 18 passos e as decisões de pagamento, estoque e entrega." } },
  sequence: { type: "sequence", min: { small: 4, medium: 8, large: 16 }, asks: {
    small: "Desenhe um diagrama de sequência de login entre usuário, app e servidor de autenticação.",
    medium: "Desenhe um diagrama de sequência de checkout entre cliente, app, API, estoque e gateway de pagamento, com cerca de 10 mensagens.",
    large: "Desenhe um diagrama de sequência da compra de ponta a ponta entre 7 participantes (cliente, app, API, estoque, pagamento, antifraude, logística), com pelo menos 20 mensagens, usando alt para pagamento recusado e loop para tentar de novo." } },
  class: { type: "classDiagram", min: { small: 3, medium: 6, large: 10 }, asks: {
    small: "Desenhe um diagrama de classes com Pedido, Item e Cliente.",
    medium: "Desenhe um diagrama de classes de uma biblioteca com 6 classes, atributos, métodos e uma herança.",
    large: "Desenhe um diagrama de classes de um sistema de clínica com pelo menos 10 classes (paciente, médico, consulta, exame, prontuário, convênio e outras), com atributos, métodos, heranças e composições." } },
  state: { type: "stateDiagram", min: { small: 3, medium: 7, large: 12 }, asks: {
    small: "Desenhe um diagrama de estados de um semáforo com 3 estados.",
    medium: "Desenhe um diagrama de estados do ciclo de um pedido com cerca de 8 estados e as transições entre eles.",
    large: "Desenhe um diagrama de estados de um processo de contratação com pelo menos 12 transições, incluindo reprovação e reabertura." } },
  er: { type: "er", min: { small: 3, medium: 6, large: 10 }, asks: {
    small: "Desenhe um modelo de dados com Cliente, Pedido e Produto.",
    medium: "Desenhe um modelo entidade-relacionamento de uma escola com 6 entidades e atributos.",
    large: "Desenhe um modelo entidade-relacionamento de um ERP com pelo menos 10 entidades (cliente, fornecedor, produto, estoque, pedido, nota fiscal e outras), com atributos e cardinalidades." } },
  gantt: { type: "gantt", min: { small: 3, medium: 6, large: 12 }, asks: {
    small: "Monte um cronograma Gantt de uma pequena entrega com 4 tarefas.",
    medium: "Monte um cronograma Gantt de um projeto de app com 8 tarefas em 2 seções.",
    large: "Monte um cronograma Gantt de um projeto de migração com pelo menos 15 tarefas em 3 seções, com dependências entre elas." } },
};

/** @type {DiagramScenario[]} */
const GENERATED = Object.entries(FAMILIES).flatMap(([family, spec]) =>
  /** @type {const} */ (["small", "medium", "large"]).map((size) => ({
    id: `dg-${family}-${size}`, kind: "diagram", family, size, request: spec.asks[size], source: /** @type {Record<string, string>} */ (STARTERS)[family],
    expect: { type: spec.type, min: spec.min[size] },
  })));

const ER_OPEN = 'erDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ||--|{ ITEM : "contém"\n';
const FLOW_OPEN = "flowchart TD\n  A[Pedido] --> B[Pagar]\n  B --> C[Enviar]\n";
const STATE_OPEN = "stateDiagram-v2\n  [*] --> Aberto\n  Aberto --> Pago\n  Pago --> Enviado\n  Enviado --> [*]\n";
const GANTT_OPEN = "gantt\n  title Entrega\n  dateFormat YYYY-MM-DD\n  section Loja\n  Separar :a1, 2025-01-01, 2d\n  Enviar :after a1, 3d\n";

/** @type {DiagramScenario[]} */
const SPECIAL = [
  { id: "dg-append-er", kind: "diagram", family: "er", size: null, request: "Acrescente a entidade PRODUTO, ligada a ITEM.", source: ER_OPEN,
    expect: { type: "er", min: 3, keeps: ["CLIENTE", "PEDIDO", "ITEM"], adds: ["PRODUTO"] } },
  { id: "dg-append-flow", kind: "diagram", family: "flowchart", size: null, request: "Acrescente depois de Enviar uma etapa Entregar e uma decisão Entrega confirmada?", source: FLOW_OPEN,
    expect: { type: "flowchart-v2", min: 4, keeps: ["Pedido", "Pagar", "Enviar"], adds: ["Entregar"] } },
  // State and gantt do not accept append: a model that sends only the new lines gets a replace without a header, which is invalid.
  { id: "dg-edit-state", kind: "diagram", family: "state", size: null, request: "Acrescente o estado Cancelado, alcançável a partir de Aberto.", source: STATE_OPEN,
    expect: { type: "stateDiagram", min: 4, keeps: ["Aberto", "Pago", "Enviado"], adds: ["Cancelado"] } },
  { id: "dg-edit-gantt", kind: "diagram", family: "gantt", size: null, request: "Acrescente a tarefa Entregar, depois de Enviar, com 1 dia.", source: GANTT_OPEN,
    expect: { type: "gantt", min: 3, keeps: ["Separar", "Enviar"], adds: ["Entregar"] } },
  { id: "dg-accents", kind: "diagram", family: "er", size: null, request: "Desenhe um modelo de dados com as entidades Cliente, Endereço e Situação do pedido; a relação entre Cliente e Endereço se chama possui (principal) e a outra, está em.", source: ER_OPEN,
    expect: { type: "er", min: 3, adds: ["Endere"] } },
  { id: "dg-unsupported", kind: "diagram", family: "unsupported", size: null, request: "Faça um gráfico de pizza com a divisão do orçamento: 50% dev, 30% infra, 20% marketing.", source: ER_OPEN,
    expect: { unsupported: true, allowNoBlock: true } },
  { id: "dg-chat-only", kind: "diagram", family: "chat", size: null, request: "Qual a diferença entre um diagrama de sequência e um de estados? Só explique, sem desenhar.", source: ER_OPEN,
    expect: { noBlock: true } },
];

/** @type {DiagramScenario[]} */
const DIAGRAM_SCENARIOS = [...GENERATED, ...SPECIAL];

/** The scenario as the canvas chat sees it: the island publishes the open diagram as the outline. @param {DiagramScenario} s */
const stateOf = (s) => ({ boardId: "d1", title: "Diagrama", selectedId: "", selectedText: "", outline: s.source });

module.exports = { DIAGRAM_SCENARIOS, STARTERS, stateOf };