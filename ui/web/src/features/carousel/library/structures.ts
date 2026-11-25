// Narrative structures of the carousel briefing (EP-26.03). Each one fixes the role of every slide (one idea per
// slide), the funnel stages and awareness levels it serves, and the CTAs that fit. Guides are written for the writer
// (chat) in Portuguese; numbers are only allowed when real, so no guide asks for one unconditionally.
import type { BlockLayout, SlideType } from "../types.ts";
import type { CtaId, StageId } from "./funnel.ts";

export interface StructureStep {
  role: string;
  tipo: SlideType;
  layout?: BlockLayout;
  /** The step repeats; min counts towards the default skeleton. */
  repeat?: { min: number; max: number };
  guide: string;
}

export interface Structure {
  id: string;
  name: string;
  summary: string;
  stages: StageId[];
  awareness: number[];
  ctas: CtaId[];
  steps: StructureStep[];
}

const hook = (guide: string): StructureStep => ({ role: "gancho", tipo: "capa", guide });
const cta = (guide: string): StructureStep => ({ role: "cta", tipo: "cta", guide });
const step = (role: string, guide: string, extra: Partial<StructureStep> = {}): StructureStep => ({
  role,
  tipo: "conteudo",
  guide,
  ...extra,
});
const many = (min: number, max: number) => ({ repeat: { min, max } });
const PROOF = "Prova real: fato, caso ou número que existe no perfil; sem isso, um exemplo concreto sem número.";

export const STRUCTURES: readonly Structure[] = Object.freeze([
  {
    id: "pas",
    name: "PAS: problema, agitação, solução",
    summary: "Para quem sente a dor e ainda não vê saída: nomeie, mostre o custo, apresente o caminho.",
    stages: ["atrair", "capturar"],
    awareness: [1, 2],
    ctas: ["salvar", "comentar", "seguir", "compartilhar"],
    steps: [
      hook("Gancho ligado à dor central, até 70 caracteres."),
      step("problema", "O problema nas palavras que o público usa no dia a dia."),
      step("tensao", "Um custo por slide: tempo, dinheiro ou cliente perdido se nada mudar.", many(1, 2)),
      step("virada", "A virada: existe um jeito mais simples, mostrado em uma ideia."),
      step("prova", PROOF),
      cta("Um único próximo passo."),
    ],
  },
  {
    id: "aida",
    name: "AIDA: atenção, interesse, desejo, ação",
    summary: "Para levar do primeiro olhar à decisão em poucos slides.",
    stages: ["atrair", "qualificar"],
    awareness: [2, 3],
    ctas: ["salvar", "comentar", "seguir", "chamar-whatsapp"],
    steps: [
      hook("Afirmação ou pergunta forte que pare o scroll."),
      step("interesse", "Um fato que sustente a curiosidade, um por slide.", many(1, 2)),
      step("desejo", "O ganho concreto que o leitor passa a ter."),
      step("prova", PROOF),
      cta("Uma única ação, coerente com o desejo criado."),
    ],
  },
  {
    id: "lista-sinais",
    name: "Lista: N sinais de que...",
    summary: "Para o leitor se reconhecer no problema e perceber que precisa agir.",
    stages: ["atrair", "capturar"],
    awareness: [1, 2],
    ctas: ["comentar", "salvar", "compartilhar"],
    steps: [
      hook('Título "N sinais de que..." com o problema do leitor.'),
      step("sinal", "Um sinal por slide, como situação reconhecível do dia a dia.", many(3, 5)),
      step("virada", "Se você se reconheceu, existe caminho: diga qual."),
      cta("Pergunte quantos sinais a pessoa reconheceu, ou peça para salvar."),
    ],
  },
  {
    id: "passo-a-passo",
    name: "Passo a passo",
    summary: "Para ensinar um processo simples e ganhar autoridade pela utilidade.",
    stages: ["atrair", "qualificar"],
    awareness: [2, 3],
    ctas: ["salvar", "compartilhar", "seguir"],
    steps: [
      hook("Prometa o resultado e diga quantos passos são."),
      step("contexto", "O que é preciso ter ou saber antes de começar."),
      step("passo", "Um passo por slide, começando por verbo.", { layout: "linha", ...many(3, 5) }),
      step("resultado", "Como fica quando os passos são seguidos."),
      cta("Peça para salvar ou mandar para quem precisa."),
    ],
  },
  {
    id: "mito-verdade",
    name: "Mito e verdade",
    summary: "Para quebrar crenças que travam a decisão; cada slide traz o mito e a verdade juntos.",
    stages: ["atrair", "qualificar"],
    awareness: [1, 2, 3],
    ctas: ["comentar", "salvar", "seguir"],
    steps: [
      hook("Anuncie que vai desmontar crenças comuns sobre o tema."),
      step(
        "mito-verdade",
        "No mesmo slide: o mito riscado (como o público diz) e a verdade no título, com uma razão curta.",
        {
          layout: "riscados",
          ...many(2, 4),
        },
      ),
      cta("Pergunte em qual mito a pessoa acreditava."),
    ],
  },
  {
    id: "erro-comum",
    name: "Erro comum",
    summary: "Para mostrar erros que custam caro e dar a correção como valor imediato.",
    stages: ["atrair", "qualificar"],
    awareness: [2, 3],
    ctas: ["salvar", "compartilhar", "comentar"],
    steps: [
      hook("O erro caro que muita gente comete sem perceber."),
      step("erro-correcao", "No mesmo slide: o erro riscado e a forma certa no título.", {
        layout: "riscados",
        ...many(2, 3),
      }),
      step("resultado", "O que muda quando o erro para de acontecer."),
      cta("Peça para salvar ou mandar para quem comete o erro."),
    ],
  },
  {
    id: "antes-depois",
    name: "Antes e depois",
    summary: "Para tornar a transformação visível e aumentar a vontade de mudar.",
    stages: ["atrair", "qualificar", "pitch"],
    awareness: [2, 3, 4],
    ctas: ["comentar", "chamar-whatsapp", "link-bio"],
    steps: [
      hook("A mudança em uma frase, sem prometer o que não aconteceu."),
      step("antes-depois", "Antes e depois lado a lado: uma dimensão por slide (tempo, controle, venda).", {
        layout: "colunas",
        ...many(2, 3),
      }),
      step("virada", "O que mudou, em uma ideia só."),
      step("prova", PROOF),
      cta("Convide a conversar sobre o mesmo resultado."),
    ],
  },
  {
    id: "comparacao-caminhos",
    name: "Comparação de caminhos",
    summary: "Para quem já vê o problema e compara saídas (papel, planilha, sistema).",
    stages: ["qualificar", "pitch"],
    awareness: [3, 4],
    ctas: ["comentar", "chamar-whatsapp", "link-bio"],
    steps: [
      hook("Pergunte qual caminho faz sentido para o leitor."),
      step("caminho", "Um caminho por slide: ponto forte e limite, sem atacar ninguém.", many(2, 3)),
      step("criterio", "O critério que decide: para qual situação cada caminho serve."),
      cta("Convide a conversar para escolher o caminho certo."),
    ],
  },
  {
    id: "caso-real",
    name: "Caso real",
    summary:
      "Para gerar confiança com uma situação concreta, do problema ao resultado. Só com caso verdadeiro e permissão.",
    stages: ["qualificar", "pitch", "fechar"],
    awareness: [3, 4, 5],
    ctas: ["chamar-whatsapp", "link-bio"],
    steps: [
      hook("O resultado do caso em uma frase, sem identificar ninguém sem permissão."),
      step("contexto", "Quem era e como era a situação no início."),
      step("obstaculo", "O problema ou o obstáculo enfrentado."),
      step("passo", "O que foi feito, em passos curtos.", { layout: "linha" }),
      step("resultado", "O resultado; número e prazo só se forem reais."),
      step("licao", "O que o leitor pode aplicar na realidade dele."),
      cta("Convide a conversar sobre um resultado parecido."),
    ],
  },
  {
    id: "bastidor",
    name: "Bastidor",
    summary: "Para humanizar a marca mostrando como o trabalho é feito.",
    stages: ["atrair", "reter"],
    awareness: [2, 3, 4],
    ctas: ["seguir", "comentar", "salvar"],
    steps: [
      hook("Convide a ver algo que o público não costuma ver."),
      step("momento", "Um momento concreto por slide do que acontece por trás.", many(2, 4)),
      step("licao", "O que isso revela sobre o jeito de trabalhar."),
      cta("Convide a seguir e a dizer o que quer ver depois."),
    ],
  },
  {
    id: "objecoes",
    name: "Objeções respondidas",
    summary: "Para destravar a decisão; cada slide traz a objeção e a resposta juntas.",
    stages: ["pitch", "fechar"],
    awareness: [4, 5],
    ctas: ["chamar-whatsapp", "link-bio"],
    steps: [
      hook("A dúvida mais comum que impede a decisão."),
      step(
        "objecao-resposta",
        "No mesmo slide: a objeção no título, entre aspas, e a resposta honesta no texto.",
        many(2, 4),
      ),
      step("risco", "O que reduz o risco: teste, garantia ou condição real da oferta."),
      cta("Convide a tirar as dúvidas que sobraram direto com você."),
    ],
  },
]);

export function findStructure(id: unknown): Structure | undefined {
  return STRUCTURES.find((s) => s.id === id);
}

/** Slides of the default skeleton (each repeated step at its minimum). */
export function skeletonLength(s: Structure): number {
  return s.steps.reduce((n, st) => n + (st.repeat?.min ?? 1), 0);
}
