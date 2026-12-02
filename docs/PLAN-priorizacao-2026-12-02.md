---
tags: [plano, priorizacao, scrum, governanca, ep-22, ep-35, ep-36]
atualizado: 2026-12-02
---

# Plano de priorização (2026-12-02)

Decidido com o usuário em 2026-12-02. Três frentes correm em paralelo, cada uma no seu worktree, para não colidir.

| Frente | Quem | Worktree e branch | Escopo |
|---|---|---|---|
| A. EP-35 Qualidade dos recortes | outra sessão (contexto fresco do EP-35) | a criar pela sessão | 35.05, depois 35.04 e 35.03, depois 35.02 e 35.01 |
| B. EP-36 Governança e rastreabilidade (fases 1 e 2) | esta sessão; plano em Opus, execução em Sonnet, Haiku ou combos OpenCode | `.claude/worktrees/scrum-index-sync` (`feat/ep-36-scrum-index-sync`) e `.claude/worktrees/ep-36-plano` (`docs/ep-36-plano`) | 36.01 a 36.06 |
| C. EP-22 Navegação de projetos | esta sessão; plano em Opus, execução em motor econômico | `.claude/worktrees/ep-22` (`feat/ep-22-navegacao`) | 22.05 e 22.06 (22.01 a 22.04 já estão na `main`) |

## Por que esta ordem
1. **Tudo no Scrum (36.01).** O quadro tem 83 cartões e o índice tem 251 histórias; 58 abertas e as 161 concluídas não aparecem no quadro, e os épicos do quadro não são os EP-xx. Sem isso não há visão do todo nem base para o mapa em camadas.
2. **Governança (36.02 a 36.06).** As regras estão em cinco lugares, com contradições (mapa, idioma, limite de linhas, stack). Não há contrato de quando uma skill do projeto sobrescreve a do DAI. O Harness não tem `rastreio.config.json`, adapter `node:test` nem perfil Node para o `layer-map-exporter`; sem isso o mapa em camadas, como no saude-dispensacao, não roda aqui.
3. **EP-22 em paralelo.** Não toca arquivos do EP-35 nem do EP-36. O índice dizia 0/6, mas 22.01 a 22.04 já estão na `main`; esse desencontro é exatamente o que a 36.01 passa a detectar.
4. **EP-35 na outra sessão**, que já tem o contexto carregado.

## Restrições que valem para todas as frentes
- Projetos com snapshot do Jira (saude-dispensacao) não podem mudar de comportamento. A 36.01 recusa qualquer projeto com `doc/scrum/_jira-dis.json` e usa chaves `EP-NN.NN`, que não colidem com `DIS-*`.
- `projects/harness-leca/scrum.json` está no `.gitignore`: a importação é local, com backup datado antes de gravar.
- Nenhuma história importada como concluída ganha histórico de transição com ator humano inventado. Ela leva `origin: "index-import"`.
- Merge na `main` só depois de verificado (`npm test`, `node tools/mapa.js check`, `node tools/verify-index.js`) e com o aceite do usuário onde a história exige.

## Pendências de decisão do usuário
| # | Decisão | Bloqueia |
|---|---|---|
| 1 | Aprovar o protótipo da aba Projetos e as 5 recomendações de `docs/features/projects-tab/03-prototype.md` | 22.05 (implementação segue com as recomendações; merge depende do aceite) |
| 2 | Validar a tabela de categorias (seção 1.9 de `02-epics/EP-22-navegacao-projetos/00-spec-ba-ux.md`), incluindo os projetos novos: saude-dispensacao-legado, afiliacao-digital, ai-fluency-course, _pessoal | comando `seed` da 22.06 |
| 3 | Destino dos 43 cartões sem épico do quadro (ligar, juntar ou descartar) | fechamento da 36.01; descarte só com confirmação |
| 4 | Destino dos épicos-modelo EPIC-1, EPIC-2 e EPIC-3 e dos épicos por área (Dashboard, Ateliê, Geral...) | fechamento da 36.01 |

## Depois destas frentes
Ordem de valor sugerida: EP-17 (SQLite, base da 28.09 e do EP-31), EP-25 (Docker e abertura do repositório), depois EP-21, EP-31, EP-32 e EP-33. Os aceites pendentes do EP-27 (10 histórias) e do EP-28 (28.01, 28.02, 28.11) podem ser feitos a qualquer momento.
