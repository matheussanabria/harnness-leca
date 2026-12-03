---
id: EP-30
titulo: "Criacao de videos do zero: animacao de conteudo no estilo dos reels de referencia"
prioridade: P1
status: em-andamento
depende: [EP-24, EP-27]
tags: [harness-evolution, epico, video, motion, referencias]
---

# EP-30: Criacao de videos do zero

[Voltar ao indice](../../00-index.md)

Status: **em andamento** (2026-12-03): historias 30.01 a 30.08 aceitas, marco 1 (video mudo) entregue; falta o marco 2 (30.09, com som). Planejado em 2026-12-02. As referencias foram estudadas ([relatorio](../../../../projects/harness-leca/context/ep30-visual-references.md)) e as historias 30.01 a 30.13 foram escritas. A decisao de 2026-11-28 (esperar o EP-28 e pesquisar referencias) esta cumprida; a pessoa pediu para comecar.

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

## Historias
| ID | Historia | Prioridade | Depende de |
|---|---|---|---|
| [30.01](30.01-adr-e-contrato-de-cenas.md) | ADR-023 e contrato `video-scenes@1` | P1 | EP-24.01 |
| [30.02](30.02-perfil-de-estilo.md) | Perfil de estilo e preset `editorial` | P1 | 30.01 |
| [30.03](30.03-blocos-animados-lote-1.md) | Blocos animados, lote 1 (5 blocos) | P1 | 30.01, 30.02 |
| [30.04](30.04-compilador-de-cenas.md) | Compilador: cenas para tela do Atelier e motion@1 | P1 | 30.01 a 30.03 |
| [30.05](30.05-roteiro-para-cenas-pelo-agente.md) | Roteiro e cenas pelo agente, com aprovacao | P1 | 30.04, EP-24.04 |
| [30.06](30.06-primeiro-video-mudo.md) | **Marco 1:** primeiro video do zero, sem som, em MP4 | P1 | 30.05, EP-24.05 |
| [30.07](30.07-spike-de-audio.md) | Spike: voz, efeitos e musica (ADR-024) | P1 | 30.06 |
| [30.08](30.08-sincronia-palavra-a-palavra.md) | Legenda cinetica sincronizada com a voz | P1 | 30.07, EP-27.04 |
| [30.09](30.09-exportar-motion-com-audio.md) | **Marco 2:** exportar o motion com som | P1 | 30.07, 30.08 |
| [30.10](30.10-blocos-animados-lote-2.md) | Blocos animados, lote 2 (6 blocos) | P2 | 30.06 |
| [30.11](30.11-transicoes-de-camera.md) | Transicoes: whip pan, rolagem, punch zoom | P2 | 30.06 |
| [30.12](30.12-painel-de-cenas.md) | Painel de cenas (prototipo antes do codigo) | P2 | 30.06 |
| [30.13](30.13-perfil-de-estilo-por-referencias.md) | Perfil de estilo por referencias da pessoa | P3 | 30.06, EP-27.10 |

Ordem: 30.01 a 30.06 levam ao primeiro video (mudo). 30.07 a 30.09 acrescentam voz e efeitos. O restante e polimento e pode andar em paralelo depois da 30.06.

## Decisao tecnica
O video e uma lista de cenas (`video-scenes@1`) compilada para uma tela comum do Atelier mais um `.motion.json`. Assim o player, o historico e a exportacao do EP-24 funcionam sem mudanca. Teto herdado do ADR-018: 60 s e 200 trilhas por tela; o compilador diz qual cena estoura.

## Reaproveita
- Motion do Atelier: timeline declarativa, player, ferramentas do agente e exportacao ([ADR-018](../../03-decisions/ADR-018-motion-timeline-format.md)).
- Composicao, legenda, conferencia e aprovacao por arquivo da EP-27 ([ADR-021](../../03-decisions/ADR-021-recorded-video-editing.md)).
- Destinos e formatos da EP-28.01.

## O que ainda nao existe
| Necessidade | Situacao |
|---|---|
| Roteiro e divisao em cenas | Historias 30.01 e 30.05 |
| Biblioteca de blocos animados (titulo, lista, contagem) | Historias 30.03 e 30.10 |
| Imagens e videos de apoio | Sem origem definida (banco gratuito, geracao por IA, arquivos do usuario); direitos de uso a decidir |
| Voz e musica | Spike 30.07 (ADR-024): gravar a propria voz, voz sintetica ou so musica; licenca |
| Exportar o motion com som | Historia 30.09; o motion hoje exporta sem audio (EP-24 deixou audio fora) |

## Regras
- Nada e publicado, enviado ou aprovado sem a pessoa.
- Conteudo de terceiros so como estudo de estilo, nunca republicado.
- Servico pago ou de terceiros so com consentimento explicito e segredo no cofre existente.
