// Generated from ui/web/src/features/diagram/actions/catalog.ts by build-prototype.js. Do not edit.
window.__m = window.__m || {};
__m.catalog = (() => {
// The forms of the action panel (EP-21.14): which actions each diagram type offers and what each one asks. Pure data
// plus the `run` of each action. Fields of kind `element` are filled from the code (see index.ts), never typed twice.
const { addAttribute, addEntity, addRelationship, CARDINALITY } = __m.er;
const { addMessage, addNote, addParticipant, wrapLast } = __m.sequence;
                                                     

const cap = (text        )         => text.charAt(0).toUpperCase() + text.slice(1);
const CARDINALITY_CHOICES                    = Object.entries(CARDINALITY).map(([value, c]) => ({
  value,
  label: cap(c.words),
}));

const SEQUENCE_ACTIONS                        = [
  {
    id: "sequence.participant",
    type: "sequence",
    label: "Adicionar participante",
    icon: "fa-solid fa-user-plus",
    hint: "Quem ou o que troca mensagens: uma pessoa, um sistema, um serviço.",
    fields: [
      { name: "name", kind: "text", label: "Nome", placeholder: "Servidor de autenticação" },
      {
        name: "kind",
        kind: "choice",
        label: "Desenho",
        initial: "participant",
        choices: [
          { value: "participant", label: "Caixa (sistema ou serviço)" },
          { value: "actor", label: "Bonequinho (pessoa)" },
        ],
      },
    ],
    run: addParticipant,
  },
  {
    id: "sequence.message",
    type: "sequence",
    label: "Adicionar mensagem",
    icon: "fa-solid fa-arrow-right-long",
    hint: "Uma seta de um participante para outro, no fim do diagrama.",
    fields: [
      { name: "from", kind: "element", source: "participants", label: "Quem envia" },
      { name: "to", kind: "element", source: "participants", label: "Quem recebe" },
      { name: "label", kind: "text", label: "Texto da mensagem", placeholder: "Pede o token" },
      {
        name: "arrow",
        kind: "choice",
        label: "Tipo de seta",
        initial: "call",
        choices: [
          { value: "call", label: "Chamada (espera a resposta)" },
          { value: "reply", label: "Resposta" },
          { value: "async", label: "Assíncrona (não espera)" },
          { value: "fail", label: "Falha (a mensagem se perde)" },
        ],
      },
    ],
    run: addMessage,
  },
  {
    id: "sequence.note",
    type: "sequence",
    label: "Adicionar nota",
    icon: "fa-regular fa-note-sticky",
    hint: "Um comentário no desenho, ao lado ou sobre os participantes.",
    fields: [
      {
        name: "side",
        kind: "choice",
        label: "Onde",
        initial: "over",
        choices: [
          { value: "over", label: "Sobre" },
          { value: "left", label: "À esquerda de" },
          { value: "right", label: "À direita de" },
        ],
      },
      { name: "a", kind: "element", source: "participants", label: "Participante" },
      {
        name: "b",
        kind: "element",
        source: "participants",
        label: "Até o participante",
        optional: true,
        hint: "Só para uma nota sobre dois participantes.",
      },
      { name: "text", kind: "text", label: "Texto da nota", placeholder: "Token vale 15 minutos" },
    ],
    run: addNote,
  },
  {
    id: "sequence.block",
    type: "sequence",
    label: "Envolver em um bloco",
    icon: "fa-solid fa-layer-group",
    hint: "Põe os últimos itens (mensagens, notas ou outros blocos) dentro de um alt, loop, opt ou par.",
    fields: [
      {
        name: "kind",
        kind: "choice",
        label: "Tipo de bloco",
        initial: "loop",
        choices: [
          { value: "loop", label: "loop: repete" },
          { value: "opt", label: "opt: só se a condição valer" },
          { value: "alt", label: "alt: caminhos alternativos" },
          { value: "par", label: "par: ao mesmo tempo" },
        ],
      },
      { name: "label", kind: "text", label: "Condição ou nome", placeholder: "Tentar até 3 vezes" },
      {
        name: "count",
        kind: "number",
        label: "Quantos itens ficam dentro",
        initial: "1",
        hint: "Mensagem, nota ou bloco inteiro; conta a partir do último.",
      },
      {
        name: "elseLabel",
        kind: "text",
        label: "Segundo caminho (else)",
        optional: true,
        hint: "Só para alt: a condição do outro caminho.",
      },
      {
        name: "elseCount",
        kind: "number",
        label: "Itens do segundo caminho",
        optional: true,
        hint: "Só para alt: os últimos desses itens vão para o else.",
      },
    ],
    run: wrapLast,
  },
];

const ER_ACTIONS                        = [
  {
    id: "er.entity",
    type: "er",
    label: "Adicionar entidade",
    icon: "fa-solid fa-table",
    hint: "Uma tabela ou conceito do modelo, com atributos se quiser.",
    fields: [
      { name: "name", kind: "text", label: "Nome", placeholder: "PRODUTO" },
      {
        name: "attributes",
        kind: "textarea",
        label: "Atributos",
        optional: true,
        placeholder: "int id PK\nstring nome",
        hint: "Um por linha: tipo, nome e, se houver, PK, FK ou UK.",
      },
    ],
    run: addEntity,
  },
  {
    id: "er.attribute",
    type: "er",
    label: "Adicionar atributo",
    icon: "fa-solid fa-list",
    hint: "Uma coluna dentro de uma entidade que já existe.",
    fields: [
      { name: "entity", kind: "element", source: "entities", label: "Entidade" },
      { name: "type", kind: "text", label: "Tipo", initial: "string", placeholder: "string" },
      { name: "name", kind: "text", label: "Nome", placeholder: "nome" },
      {
        name: "key",
        kind: "choice",
        label: "Chave",
        initial: "",
        choices: [
          { value: "", label: "Nenhuma" },
          { value: "PK", label: "PK: chave primária" },
          { value: "FK", label: "FK: chave estrangeira" },
          { value: "UK", label: "UK: valor único" },
        ],
      },
      { name: "comment", kind: "text", label: "Comentário", optional: true },
    ],
    run: addAttribute,
  },
  {
    id: "er.relationship",
    type: "er",
    label: "Ligar entidades",
    icon: "fa-solid fa-link",
    hint: "Diz quantos de cada lado se relacionam, em português.",
    fields: [
      { name: "from", kind: "element", source: "entities", label: "Primeira entidade" },
      { name: "to", kind: "element", source: "entities", label: "Segunda entidade" },
      {
        name: "perFrom",
        kind: "choice",
        label: "Quantos da segunda",
        question: "Quantos {to} cada {from} pode ter?",
        initial: "zeroMany",
        choices: CARDINALITY_CHOICES,
      },
      {
        name: "perTo",
        kind: "choice",
        label: "Quantos da primeira",
        question: "Quantos {from} cada {to} pode ter?",
        initial: "one",
        choices: CARDINALITY_CHOICES,
      },
      { name: "label", kind: "text", label: "O que a relação significa", placeholder: "faz" },
      {
        name: "identifying",
        kind: "choice",
        label: "Dependência",
        initial: "yes",
        choices: [
          { value: "yes", label: "Forte: um depende do outro (linha cheia)" },
          { value: "no", label: "Fraca: independentes (linha pontilhada)" },
        ],
      },
    ],
    run: addRelationship,
  },
];

return { SEQUENCE_ACTIONS, ER_ACTIONS };
})();
