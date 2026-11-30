---
id: EP-34
titulo: "Sinais de audiencia para escolher recortes de lives"
prioridade: P2
status: backlog
depende: [EP-28]
tags: [harness-evolution, epico, video, recortes, audiencia, backlog]
---

# EP-34: Sinais de audiencia para escolher recortes

[Voltar ao indice](../../00-index.md)

Status: **backlog**. Ainda sem historias detalhadas: o epico registra o pedido e o que o spike da EP-28.10 mostrou. Detalhar so depois do MVP do EP-28 (marcacao manual e recortes em lote entregues).

## Por que existe
No spike da EP-28.10 (2026-11-30), nenhum dos quatro modos de sugestao baseados no texto da transcricao (regras, regras com volume, Ollama local e Claude Haiku) achou trechos que a pessoa considerasse virais numa live de gameplay de 2 h. Numa live com pouca fala, o que viraliza costuma estar na reacao, na imagem e na resposta do publico. O sinal mais direto e o da propria audiencia. O EP-28 deixou "cortes baseados em audiencia ou metricas das plataformas" fora do escopo; este epico guarda esse caminho para depois do MVP.

## Objetivo
Usar sinais de audiencia de uma live ja publicada para apontar os trechos que mais prenderam o publico, como mais uma fonte de candidatos na lista de recortes da EP-28.04, sempre com revisao da pessoa.

## Sinais candidatos (nao avaliados)
| Sinal | Origem provavel | Observacao |
|---|---|---|
| Trechos mais reproduzidos | Grafico "Mais reproduzidos" do YouTube | Verificar se ha acesso oficial (API ou exportacao) e os termos de uso antes de qualquer desenho |
| Pico de mensagens no chat | Replay do chat da live | Mesmo cuidado com API, termos e dados de terceiros |
| Reacoes no audio | Local, sem plataforma | Ja testado em parte na rodada 2 da EP-28.10 |
| Metricas dos recortes publicados | EP-33 do roadmap original (campanhas e desempenho), ainda a criar | Fecha o ciclo: o que funcionou ensina o proximo corte |

## Regras
- Nenhum dado de terceiros (mensagens do chat, contas) e guardado alem do necessario para marcar o tempo do trecho.
- Acesso a plataformas so por meios oficiais e com credencial no cofre existente, nunca por raspagem que viole os termos de uso.
- Um sinal de audiencia nunca e apresentado como previsao de viralizacao; e um indicio, e a pessoa decide.

## Historias candidatas (nao detalhadas)
| Candidata | Descricao |
|---|---|
| Spike de acesso | Quais sinais da plataforma estao disponiveis por meio oficial, com que limites e termos |
| Importar sinais | Trazer a curva de retencao ou de chat de uma live para o indice por tempo |
| Candidatos por audiencia | Picos viram candidatos "Sugerido (audiencia)" na lista da EP-28.04 |
