---
domain: process
module: delivery
feature: rota-curta
summary: Short delivery route rule (when, stages, BDD traceability) and the stage gate of the story done-check.
paths: [scripts/run-tests.js, tests/run-tests.test.js, docs/delivery/cobertura-aceite.md, docs/delivery/criterios-de-aceite.md, scripts/test-browser.js, tests/browser-suite.test.js, docs/delivery/rota-curta.md, tools/lib/scrum-cli/done-check-stages.js, tests/done-check-stages.test.js]
keywords: [rota curta, delivery, feature-delivery, bdd, dossie, done-check, stages, gate]
updated: 2026-11-11
---
# Delivery route and stage gate

| File | Responsibility |
|---|---|
| `docs/delivery/rota-curta.md` | Rule: which route (short or full), the short route stages, BDD ids `CP-nn` with `@auto`/`@manual`, and the exit gate. Stage list itself lives in the workflow catalog. |
| `scripts/test-browser.js` | `npm run test:browser`: builds the islands, runs every browser test with concurrency 2 and fails on any skip or failure; CI job `browser`. Scenarios in `docs/features/testes-navegador/02-bdd.feature`. |
| `tests/browser-suite.test.js` | CP-01 to CP-04 of the browser suite verdict and file selection. |
| `scripts/run-tests.js` | `npm test` and pre-commit runner: parallel files first, then timing and real-render files one at a time. |
| `tests/run-tests.test.js` | Phase split, existing serial files and exit code of the runner. |
| `docs/delivery/criterios-de-aceite.md` | Acceptance levels A, B, C, conditions for automatic acceptance and preliminary classification of the stories awaiting acceptance (pt-BR). |
| `docs/delivery/cobertura-aceite.md` | Per-story coverage of the stories awaiting acceptance: scenarios, browser scripts and what is missing (pt-BR, static reading). |
| `tools/lib/scrum-cli/done-check-stages.js` | Finds the story dossier (`_status.md`, `story:` frontmatter), parses the stage table and reports each stage: done, or skipped with a reason; anything else is open. |
| `tests/done-check-stages.test.js` | Parser, done and skipped rules, and lookup by story key. |
