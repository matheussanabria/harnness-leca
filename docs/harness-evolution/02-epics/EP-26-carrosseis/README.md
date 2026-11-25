---
id: EP-26
titulo: Criador de carrosséis no Canvas
prioridade: P1
status: em-andamento
depende: [EP-19, EP-21, EP-25]
tags: [harness-evolution, epico, canvas, carrossel, instagram, conteudo]
---

# EP-26: Criador de carrosséis no Canvas

[Voltar ao índice](../../00-index.md)

## Objetivo

Trazer para dentro do Harness o Carrossel MVP (editor estático de carrosséis para Instagram: tema, roteiro, slides, PNG), com os carrosséis salvos por projeto e o roteiro escrito pelo chat dos agentes.

## Problema em uma frase

O MVP vive numa pasta solta, guarda o carrossel só no navegador e depende de colar o JSON que o agente escreveu em outra conversa.

## Decisões

- O carrossel é um kind do Canvas (`carousel`, `data.schema = "carousel@1"`), como `diagram` e `mindmap` (ADR-014): ganha store por projeto, `rev`, lixeira, assets e o workspace de três colunas.
- O formato do roteiro é o mesmo do MVP (`schema/carrossel.schema.json`), então os roteiros já prontos abrem sem conversão.
- O MVP aprovado vale como protótipo (decisão do usuário em 2026-11-24). Gabarito visual: os PNGs exportados pelo MVP para os dois carrosséis da Codificadores de Negócios.
- Exportação no navegador com `html-to-image` 1.11.11 (MIT, mesmo arquivo do MVP, carregado sob demanda) e fontes locais, para o PNG sair com a fonte certa.

## Histórias

| Id | História | Status |
|---|---|---|
| [26.01](26.01-editor-carrossel-canvas.md) | Editor de carrosséis como kind do Canvas, com chat e exportação | implementada, aguardando aceite |
