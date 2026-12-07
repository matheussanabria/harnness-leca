---
id: EP-35
titulo: "Qualidade dos recortes: cortes em serie, por entidade, com premissa e titulo gancho"
prioridade: P1
status: planejado
depende: [EP-28]
tags: [harness-evolution, epico, video, recortes, qualidade]
---

# EP-35: Qualidade dos recortes

[Voltar ao indice](../../00-index.md)

## Objetivo
Fazer o sugeridor da [EP-28.03](../EP-28-recortes-de-videos-longos/28.03-sugestao-de-trechos.md) entregar cortes que a pessoa publicaria: series de verticais a partir de um trecho denso, cortes guiados por entidades, inicio que carrega a premissa e um titulo gancho junto com cada corte.

## Por que existe
Na revisao cega da [EP-28.12](../EP-28-recortes-de-videos-longos/28.12-spike-outros-modelos.md) (2026-12-02), a pessoa deu nota de 1 a 5 a 6 trechos e anotou o que faltava. A soma e 25, media geral 4,17: trechos 3 e 4 com 5, trecho 6 com 3. Por modelo (chave aberta em 2026-12-02; so 3 trechos por modelo e um trecho repetido conta para cada modelo que o sugeriu): mimo-v2.6-flash 4,67; deepseek-v4.1-flash 4,00; Claude Haiku 3,67 (o padrao da 28.03); nemotron sem trecho. Amostra pequena demais para trocar o modelo padrao. As notas apontam quatro melhorias de arquitetura, aceitas pela pessoa como criterios deste epico. A quinta (35.05) nasce da pergunta de 2026-12-02 sobre a tela de revisao nao editar a duracao, que o painel edita.

| Trecho | Nota | Anotacao que originou criterio |
|---|---|---|
| 1 | 4 | Varios verticais em sequencia (cerca de 7 min de conteudo rico) e um horizontal para o YouTube |
| 2 | 4 | Somar ao trecho 1 e cortar por contexto: personalidades, regioes e simbolos (Euclides, Newton, Galileu, Gauss, "Mecanica Newtoniana", os 7 grandes problemas) |
| 3 | 5 | Titulo sugerido: "Isaac Newton, um Genio alem de sua epoca" |
| 4 | 5 | Titulo sugerido: "O Russo que resolveu um dos maiores problemas da matematica contemporanea" |
| 5 | 4 | O corte perdeu o inicio (a abstracao do que sao numeros). Titulo: "A MELHOR abstracao do que sao os NUMEROS" |
| 6 | 3 | Sem comentario |

## Decisao do usuario (2026-12-02)
Os quatro criterios abaixo foram aceitos e viram este epico, separado da EP-28 para nao reabrir um epico em andamento.

## Historias
| ID | Historia | Prioridade | Depende de |
|---|---|---|---|
| [35.01](35.01-cortes-em-serie.md) | Cortes em serie: varios verticais e um horizontal de um trecho denso | P1 | EP-28.03, EP-28.05 |
| [35.02](35.02-corte-por-entidade.md) | Cortar por entidade: nomes, regioes e simbolos | P1 | EP-28.03 |
| [35.03](35.03-inicio-com-premissa.md) | Inicio do corte recua para incluir a pergunta ou a premissa | P1 | EP-28.03 |
| [35.04](35.04-titulo-gancho.md) | Titulo gancho junto com cada corte | P2 | EP-28.03 |
| [35.05](35.05-ajuste-da-pessoa-como-sinal.md) | O ajuste que a pessoa faz no corte vira medida e exemplo | P1 | EP-28.03, EP-28.04 |
| [35.06](35.06-perfil-de-jogo-no-pedido.md) | Perfil de jogo no pedido: catalogo, regras e Content Score calculado pelo servidor | P1 | EP-28.03, EP-35.04 |

Ordem sugerida: 35.05 primeiro (cria a medida para comparar as demais), 35.04 e 35.03 (mexem so no pedido e na validacao), depois 35.02 e por ultimo 35.01 (aproveita o resultado das duas).

## Fora do epico
Sinais de audiencia ([EP-34](../EP-34-sinais-de-audiencia/README.md)), troca do modelo padrao (decidida na 28.12) e publicacao automatica.

## Achado no codigo (2026-12-02)
O teto de 3 min (`MAX_MS` em `video-suggest-select.service.js`) encurta o trecho 1, de cerca de 7 min; a 35.01 precisa tratar isso. O titulo ja existe no pedido, entao a 35.04 e criterio e exemplos, nao campo novo.

## Criterio de pronto do epico
Numa nova rodada tendo os 6 trechos como referencia, a pessoa avalia de novo e a media geral sobe de 4,17, sem trecho abaixo de 4. Revisao cega, um avaliador.

## Riscos
- **Avaliador unico e uma so live:** a media nao generaliza; repetir com uma live de outro tipo antes de fechar.
- **Entidades alucinadas:** o modelo pode inventar nomes; a 35.02 exige que a entidade conste na transcricao.
- **Mais cortes, mais revisao:** a serie da 35.01 aumenta a lista; limitar a quantidade de partes por trecho.
