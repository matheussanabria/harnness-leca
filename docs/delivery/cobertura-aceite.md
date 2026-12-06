# Cobertura das historias aguardando aceite

Gerado em 2026-12-04 por leitura estatica do branch test/testes-navegador-sem-pulo (base 6120f60e; a main esta a frente). Nenhum teste foi executado para este levantamento.
Ligacao historia/teste: cabecalho do arquivo de teste cita a historia ou o dossie. Pode haver roteiro ou teste nao localizado. Ligacao cenario/teste: arquivos citados pelo dossie, pela historia ou que citam o dossie.
Nao verificado: tela alcancavel pela navegacao, capturas de tela e se os erros de console sao de fato cobrados.

## Achado

`tests/bdd-traceability.test.js` procura o id `CP-nn` em qualquer teste do repositorio. Como os ids se repetem entre funcionalidades, ele nao garante cobertura por historia.

Corrigido para os 10 dossies de nivel A sem passo manual: a lista `STRICT` do mesmo teste exige cada cenario nos arquivos do proprio dossie. Os demais entram na lista antes de serem aceitos.

## Por historia

| Historia | Nivel | Cenarios | Roteiros de navegador | O que falta |
|---|---|---|---|---|
| 20.01 | B | - | - | sem cenarios; roteiro de navegador nao localizado |
| 21.03 | A | diagram-model | 1 | nenhuma pela leitura |
| 21.04 | B | diagram-editor | 1 | falta largura 320 e 768; nao observa erros de console; 1 manual |
| 21.05 | B | diagram-chat | 2 | falta largura 320 e 768; nao observa erros de console; 1 manual |
| 21.07 | A | flow-model | - | nenhuma pela leitura |
| 21.08 | B | flow-island | 1 | falta largura 320 e 768; nao observa erros de console; 1 manual |
| 21.09 | A | flow-layout | 1 | 1 manual |
| 21.14 | B | diagram-actions | 1 | falta largura 320 e 768; 1 manual |
| 26.01 | B | carrossel-editor | 1 | falta largura 320 e 768; 1 manual |
| 26.02 | C | perfil-negocio | 1 | 1 manual |
| 26.03 | B | carrossel-briefing | 1 | falta largura 320 e 768; 1 manual |
| 26.04 | C | - | - | sem cenarios |
| 26.05 | B | carrossel-revisor | 1 | falta largura 320 e 768; 1 manual |
| 26.06 | B | carrossel-ganchos | 1 | falta largura 320 e 768; 1 manual |
| 26.07 | B | - | - | sem cenarios; roteiro de navegador nao localizado |
| 26.08 | B | carrossel-resultados | 1 | falta largura 320 e 768; 1 manual |
| 26.09 | B | - | 1 | sem cenarios; falta largura 320 e 768; nao observa erros de console |
| 26.10 | B | carrossel-elementos | 1 | falta largura 320 e 768; 1 manual |
| 26.11 | B | - | 1 | sem cenarios; falta largura 320 e 768; nao observa erros de console |
| 26.12 | B | - | 1 | sem cenarios; falta largura 320 e 768 |
| 26.13 | C | - | - | sem cenarios |
| 26.14 | B | carrossel-camadas | 1 | falta largura 320 e 768; 1 manual |
| 26.15 | B | carrossel-dock | 1 | cenarios sem teste localizado: CP-03 CP-05; falta largura 320 e 768; 1 manual |
| 26.16 | B | carrossel-propriedades | 1 | falta largura 320 e 768; 1 manual |
| 27.00 | A | - | - | sem cenarios |
| 27.01 | A | video-edit-contrato | - | nenhuma pela leitura |
| 27.02 | A | video-doctor | - | nenhuma pela leitura |
| 27.03 | A | video-sonda | - | nenhuma pela leitura |
| 27.04 | A | video-transcricao | - | 1 manual |
| 27.05 | A | video-cortes | - | nenhuma pela leitura |
| 27.06 | A | video-legendas | 1 | nenhuma pela leitura |
| 27.07 | A | video-composicao | - | nenhuma pela leitura |
| 27.08 | A | video-conferencia | - | nenhuma pela leitura |
| 27.09 | B | video-ferramentas | - | roteiro de navegador nao localizado; 1 manual |
| 27.11 | B | video-painel | - | roteiro de navegador nao localizado; 6 manual |
| 30.09 | B | - | - | sem cenarios; roteiro de navegador nao localizado |
| 30.14 | A | - | - | sem cenarios |
| 30.15 | B | - | - | sem cenarios; roteiro de navegador nao localizado |
| 30.16 | C | - | - | sem cenarios |
| 35.03 | C | video-inicio-premissa | - | 1 manual |
| 35.04 | C | video-titulo-gancho | - | nenhuma pela leitura |
| 35.05 | A | video-ajuste-sinal | - | nenhuma pela leitura |
| 37.01 | B | video-passos-ajuste, video-editor-card | - | roteiro de navegador nao localizado; 2 manual |
| 37.02 | B | video-editor-card | - | roteiro de navegador nao localizado; 2 manual |
| 37.04 | B | video-editor-card | - | roteiro de navegador nao localizado; 2 manual |
