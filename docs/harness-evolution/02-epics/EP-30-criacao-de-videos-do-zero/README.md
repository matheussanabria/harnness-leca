---
id: EP-30
titulo: "Criacao de videos do zero: animacao de conteudo no estilo dos reels de referencia"
prioridade: P2
status: backlog
depende: [EP-24, EP-27]
tags: [harness-evolution, epico, video, motion, referencias, backlog]
---

# EP-30: Criacao de videos do zero

[Voltar ao indice](../../00-index.md)

Status: **backlog**. Sem historias detalhadas: o epico registra o pedido e o plano de pesquisa. Detalhar so depois de estudar as referencias (abaixo).

## Objetivo
Criar videos curtos que nao partem de uma gravacao, como os conteudos animados que circulam no Instagram, pedindo pelo chat: roteiro, cenas, texto animado, imagens, musica e voz, com aprovacao antes de qualquer saida. A base e o motion do Atelier ([EP-24](../EP-24-motion-design/README.md)), que ja anima telas e exporta video, e a composicao, a conferencia e a aprovacao da [EP-27](../EP-27-edicao-video-gravado/README.md).

## Decisao do usuario (2026-11-28)
Ficou para depois do EP-28. Antes de escrever historias, **pesquisar mais conteudos no Instagram para replicar** o estilo.

## Plano de pesquisa de referencias
Replicar o **estilo** (ritmo, tipo de cena, texto na tela, transicoes), nunca copiar o conteudo de outras pessoas.

1. **Quem escolhe:** o usuario envia 5 a 10 links ou arquivos de videos que quer replicar, de preferencia de formatos diferentes (texto animado, infografico, explicacao com imagens, tela de app).
2. **Como analisar:** por video, anotar duracao, numero de cenas, ritmo de troca, tipografia, cores, uso de movimento, musica e voz. A EP-27.10 ja preve extrair numeros de estilo de referencias.
3. **O que o agente nao faz:** raspar o Instagram em massa, baixar conteudo sem o usuario indicar, nem republicar material de terceiros. Baixar um video para estudo so por pedido do usuario e respeitando os termos da plataforma (ferramenta opcional `yt-dlp`, ja no doctor).
4. **Resultado da pesquisa:** um relatorio de padroes (quantos formatos, o que se repete) e uma lista de blocos reaproveitaveis (titulo animado, lista, contagem, comparacao, citacao).

## Reaproveita
- Motion do Atelier: timeline declarativa, player, ferramentas do agente e exportacao ([ADR-018](../../03-decisions/ADR-018-motion-timeline-format.md)).
- Composicao, legenda, conferencia e aprovacao por arquivo da EP-27 ([ADR-021](../../03-decisions/ADR-021-recorded-video-editing.md)).
- Destinos e formatos da EP-28.01.

## O que ainda nao existe
| Necessidade | Situacao |
|---|---|
| Roteiro e divisao em cenas | O chat pode propor; falta contrato de cenas |
| Biblioteca de blocos animados (titulo, lista, contagem) | Nao existe; o motion anima telas, nao blocos prontos |
| Imagens e videos de apoio | Sem origem definida (banco gratuito, geracao por IA, arquivos do usuario); direitos de uso a decidir |
| Voz e musica | Sem decisao: gravar a propria voz, voz sintetica ou so musica; licenca da musica |
| Exportar o motion com som | O motion hoje exporta sem audio (EP-24 deixou audio fora) |

## Regras
- Nada e publicado, enviado ou aprovado sem a pessoa.
- Conteudo de terceiros so como estudo de estilo, nunca republicado.
- Servico pago ou de terceiros so com consentimento explicito e segredo no cofre existente.
