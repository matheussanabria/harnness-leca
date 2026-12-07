// @ts-check
"use strict";
/** EP-35.06: the lines a game profile adds to the suggestion request, and the answer fields it asks for. */

const FORMAT = "{\"momentos\":[{\"inicio\":<segundo>,\"fim\":<segundo>,\"premissa_em\":<segundo em que a pergunta ou premissa comeca>,\"titulo\":\"<titulo gancho, ate 80 caracteres>\",\"gancho\":\"<frase de abertura ou acao dos 3 primeiros segundos>\",\"por_que_viraliza\":\"<uma ou duas frases>\",\"categoria\":\"<numero da categoria do catalogo, ex 3.7>\",\"partes\":[{\"inicio\":<segundo>,\"fim\":<segundo>,\"titulo\":\"<titulo gancho da parte>\"}],\"entidades\":[{\"nome\":\"<nome na fala>\",\"tipo\":\"pessoa|regiao|simbolo|conceito\"}],\"notas\":{\"surpresa\":<0-10>,\"impacto_visual\":<0-10>,\"narrativa\":<0-10>,\"raridade\":<0-10>,\"compartilhamento\":<0-10>,\"busca\":<0-10>}}]}";

/**
 * @param {import("./video-suggest-game.service").GameProfile} game
 * @returns {{ context: string[], grading: string[], format: string }} lines before the criteria, the lines that replace the single grade, and the answer format
 */
function gamePromptParts(game) {
  return {
    context: [
      `O jogo da live e ${game.name}. Catalogo de momentos que costumam render corte (referencia, nao lista fechada):`,
      game.catalog.trim(),
      ...(game.rules.trim() ? ["Regras editoriais do jogo:", game.rules.trim()] : []),
      "",
    ],
    grading: [
      "Escolha em categoria o numero da secao do catalogo que melhor descreve o momento (use so numeros que existem no catalogo; sem encaixe, nao devolva o momento).",
      "De seis notas de 0 a 10 em notas, sem calcular nota final (o sistema calcula): surpresa, impacto_visual, narrativa, raridade, compartilhamento (chance de ser enviado a alguem) e busca (chance de alguem procurar por isso). Voce so le texto: impacto_visual e uma suposicao, nunca acima de 6. Seja severo: a maioria dos trechos fica abaixo de 5.",
    ],
    format: FORMAT,
  };
}

module.exports = { gamePromptParts };
