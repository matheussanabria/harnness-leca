// Funnel vocabulary of the carousel briefing (EP-26.03), distilled from docs/conteudo/guia-completo.md: stages with
// the triggers that help there, Schwartz awareness levels, angles with fill-in hooks, CTA types and ethical limits.

export type StageId = "atrair" | "capturar" | "qualificar" | "pitch" | "fechar" | "reter";
export type CtaId = "salvar" | "compartilhar" | "comentar" | "seguir" | "chamar-whatsapp" | "link-bio";

export interface Stage {
  id: StageId;
  name: string;
  triggers: string;
}

export const STAGES: readonly Stage[] = Object.freeze([
  { id: "atrair", name: "Atrair (ser notado)", triggers: "identificação, curiosidade, contraste" },
  { id: "capturar", name: "Capturar (ganhar o contato)", triggers: "reciprocidade, facilidade, compromisso pequeno" },
  { id: "qualificar", name: "Qualificar (é para mim?)", triggers: "afinidade, coerência, boas perguntas" },
  { id: "pitch", name: "Apresentar (resolve meu problema?)", triggers: "concretização, prova social real, autoridade" },
  { id: "fechar", name: "Fechar (vale o risco?)", triggers: "redução de risco, facilidade, prazo verdadeiro" },
  { id: "reter", name: "Reter e indicar", triggers: "reciprocidade, coerência, prova social real" },
]);

export interface Awareness {
  level: number;
  name: string;
  says: string;
}

/** Eugene Schwartz; the carousel speaks one level above the reader, never two. */
export const AWARENESS: readonly Awareness[] = Object.freeze([
  {
    level: 1,
    name: "1. Inconsciente",
    says: "histórias e perguntas que revelam o custo do problema, sem falar de solução",
  },
  { level: 2, name: "2. Sabe do problema", says: "valide a dor e mostre que existe saída" },
  { level: 3, name: "3. Sabe que há solução", says: "compare os caminhos com honestidade" },
  { level: 4, name: "4. Conhece a oferta", says: "prova, demonstração, garantia ou teste" },
  { level: 5, name: "5. Quer comprar", says: "oferta clara e próximo passo" },
]);

export interface Angle {
  id: string;
  name: string;
  promise: string;
  hooks: string[];
}

export const ANGLES: readonly Angle[] = Object.freeze([
  {
    id: "dinheiro",
    name: "Dinheiro perdido",
    promise: "parar de perder venda e de gastar à toa",
    hooks: ["Você já [erro que custa dinheiro] sem perceber?", "Quanto você perde quando falta [item]?"],
  },
  {
    id: "tempo",
    name: "Tempo",
    promise: "menos horas em tarefa repetitiva",
    hooks: ["Quanto tempo você gasta [tarefa chata] todo [período]?", "[Tarefa] em [tempo] em vez de [tempo atual]"],
  },
  {
    id: "tranquilidade",
    name: "Tranquilidade",
    promise: "saber o que está acontecendo sem esforço",
    hooks: ["E se você soubesse [informação] só abrindo o celular?", "Você sabe [métrica] do último mês?"],
  },
  {
    id: "lucro",
    name: "Lucro real",
    promise: "descobrir o que de fato dá retorno",
    hooks: ["Qual [item] dá mais lucro? Você sabe de cabeça?", "O que [cliente real] mudou para [resultado real]"],
  },
  {
    id: "profissionalizar",
    name: "Profissionalizar",
    promise: "negócio pequeno com cara de negócio grande",
    hooks: [
      "[Qualidade do negócio] por fora e [problema] por dentro",
      "3 sinais de que sua [loja] precisa de [solução]",
    ],
  },
  {
    id: "risco",
    name: "Risco do jeito atual",
    promise: "o método de hoje falha, e a falha custa",
    hooks: ["O que acontece com [coisa importante] se [risco]?", "Mito: [crença comum]. Verdade: [correção]"],
  },
]);

export interface Cta {
  id: CtaId;
  name: string;
  ask: string;
}

export const CTAS: readonly Cta[] = Object.freeze([
  { id: "salvar", name: "Salvar", ask: "peça para salvar o post para usar depois" },
  { id: "compartilhar", name: "Compartilhar", ask: "peça para mandar para alguém que precisa" },
  { id: "comentar", name: "Comentar", ask: "faça uma pergunta simples para a pessoa responder nos comentários" },
  { id: "seguir", name: "Seguir", ask: "convide a seguir o perfil para a próxima parte" },
  {
    id: "chamar-whatsapp",
    name: "Chamar no WhatsApp",
    ask: "convide a chamar no WhatsApp com uma palavra ou pergunta",
  },
  { id: "link-bio", name: "Link na bio", ask: "aponte o link na bio para o próximo passo" },
]);

/** Ethical limits from the sales guide, sent with every briefing. */
export const ETHICS =
  "Sem urgência ou escassez falsa, sem depoimento ou número inventado, sem prometer o que a oferta não faz, sem vergonha ou comparação que humilha.";

export const findStage = (id: unknown): Stage | undefined => STAGES.find((s) => s.id === id);
export const findAngle = (id: unknown): Angle | undefined => ANGLES.find((a) => a.id === id);
export const findCta = (id: unknown): Cta | undefined => CTAS.find((c) => c.id === id);
export const findAwareness = (level: unknown): Awareness | undefined => AWARENESS.find((a) => a.level === level);
