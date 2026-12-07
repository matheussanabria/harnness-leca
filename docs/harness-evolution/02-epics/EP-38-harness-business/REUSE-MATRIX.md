---
tags: [harness-evolution, business, discovery]
atualizado: 2026-12-07
---

# EP-38: matriz de reutilizacao (38.00, RF1)

Evidencia lida no codigo em 2026-12-07. Decisoes: Reuse, Extend, Integrate, Build, Defer.

| Capacidade | Decisao | Evidencia (arquivo e simbolo) | Nota |
|---|---|---|---|
| SQLite e migracoes | Reuse | `ui/server/db/migrate.js` (`listMigrations`, `migrate`), `ui/server/db/connection.js` (`getDb`, `createTestDatabase`) | Migracao 031 usa o runner existente |
| Repositorios | Reuse | `ui/server/db/repo-base.js` (`createRepoBase`: `prepare`, `transaction`) | `business-scan.repo.js` segue o padrao de `browser-jobs.repo.js` |
| Estados de job | Extend | `ui/server/services/browser/browser-job-state.js` (tabela de transicoes) | Mesma ideia em `scan-state.js`; nao compartilha codigo porque os estados diferem |
| Fila e worker de jobs | Build (leve) | `030-browser-jobs.js` e `027-video-jobs.js` sao tabelas por dominio; o worker de browser executa passos de Playwright | Nao existe fila generica. Reutilizar a do browser exigiria falsificar um `browser-job`. Executor em processo, com recuperacao no boot (`recoverInterrupted`). Reavaliar ao mover para o engine host |
| Rotas HTTP | Reuse | `ui/server/routes/index.js` (um arquivo `*.routes.js` por dominio), `ui/server/config.js` (`send`, `readJsonBody`, `postOk`) | So GET e POST: o portao 405 bloqueia PUT e DELETE |
| Ilhas React e pagina | Reuse | `ui/web/src/shared/island.ts` (`createIsland`), `ui/public/js/shared/island-loader.js`, `ui/public/launcher.html` | Pagina `negocios.html` copia o molde do launcher |
| Catalogo de funcionalidades | Reuse | `ui/server/features/manifest.js` (`FEATURES`), `validate.js` | Entrada `negocios`, escopo opcional |
| Prototipo antes da tela | Reuse | `docs/features/*/03-prototype.html`, `quality/biome-prototype/biome.json` | Lint do prototipo com a configuracao dedicada |
| Mapa na tela | Build | Nao ha biblioteca de mapa em `ui/web/package.json` | Sem tiles: pinos sao botoes sobre um circulo; evita dependencia e licenca de tiles |
| Chaves de provedor (BYOK) | Defer | O Overpass nao usa chave | Entra se um provedor com chave for adotado (ex.: Geoapify) |
| Protecao SSRF | Defer | Nenhum codigo SSRF encontrado; o EP-31 tem politica propria em `browser-policy.js` | Este slice so chama enderecos fixos de provedor, nunca URLs vindas de dados. Obrigatorio na auditoria de sites |
| Agentes e memoria (Dai, EP-33) | Defer | `projects/dai`, EP-33 | Fora do motor de localizacao |
| Multi-tenant e RBAC | Defer | ADR-028 | Sem SaaS; `workspace_id` fica nas tabelas |
