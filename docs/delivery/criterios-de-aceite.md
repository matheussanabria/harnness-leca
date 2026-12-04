# Critérios de aceite por nível

Direção aprovada pelo usuário em 2026-12-03. Ainda não é aplicada pelo `done-check`, e a classificação abaixo é preliminar.

## Níveis

| Nível | O que é | Quem aceita |
|---|---|---|
| A | comportamento objetivo, sem fluxo de tela | automático |
| B | fluxo de tela | automático, com roteiro de navegador |
| C | gosto ou julgamento | a pessoa, em lote |

A história leva o nível do critério mais alto. A parte automatizável de uma história C continua sendo testada como A ou B.

## Condições do aceite automático

Nível A:
1. Cada critério tem um cenário `@auto` com o id `CP-nn` no título de um teste.
2. `npm test` e `npm run check` verdes no commit entregue. `npm run types`: nenhum erro novo em relação à base de 700 erros em 195 arquivos (medida local em 2026-12-04, regra aprovada pelo usuário). A dívida está na história "Zerar a dívida de tipos".
3. Nenhum teste da história pulado. Teste pulado não é teste verde.
4. Dependência real (whisper, ffmpeg, modelo): execução local registrada, com a evidência.

Nível B (tudo do A, mais):
1. Roteiro de navegador cobre o fluxo: abrir, agir, salvar, recarregar e conferir.
2. A tela é alcançada a partir da navegação do app, não só montada no teste.
3. Console sem erro e capturas de tela guardadas como evidência.
4. Tela responsiva: 320, 768 e 1440 px.
5. Passo que depende de modelo usa resposta gravada; a execução com modelo real é amostral.

Nível C: a pessoa recebe uma página com as evidências e dá nota ou aceite. Só entra na fila depois de A e B verdes.

Auditoria: a pessoa confere por amostra uma em cada cinco histórias A ou B. Uma falha na amostra devolve o lote.

## Classificação preliminar (45 histórias aguardando aceite)

Feita pela leitura de trechos das histórias e das marcas dos cenários; confirmar história por história antes de aceitar.

| Nível | Total | Histórias |
|---|---|---|
| A | 14 | 21.03, 21.07, 21.09, 27.00 a 27.08, 30.14, 35.05 |
| B | 25 | 20.01, 21.04, 21.05, 21.08, 21.14, 26.01, 26.03, 26.05 a 26.12, 26.14 a 26.16, 27.09, 27.11, 30.09, 30.15, 37.01, 37.02, 37.04 |
| C | 6 | 26.02, 26.04, 26.13, 30.16, 35.03, 35.04 |

Fora da conta: EP-22, EP-25 e EP-28, com status por reconciliar.

## Lacunas antes do primeiro aceite automático

- Testes de navegador: `npm run test:browser` e o job `browser` do CI reprovam teste pulado; o job ainda não rodou no GitHub.
- Falta o script que compara os erros de tipo com a base.
- 30.14 e 30.15: não foi achado dossiê BDD ligado a elas.
- Cenários `@manual` de "uso real" precisam virar roteiro (B) ou nota (C).

## Quem executa (a avaliar depois)

Rodar linter, testes e roteiro Playwright já escrito é trabalho de script: não precisa de modelo. Modelo só entra para escrever o roteiro e diagnosticar falha. A escolha de modelo por custo-benefício para essas duas tarefas será medida depois que estes critérios estiverem em uso.
