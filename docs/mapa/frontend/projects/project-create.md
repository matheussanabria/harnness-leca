---
domain: frontend
module: projects
feature: project-create
summary: Create a project from the Projetos tab, Ctrl+K and the launcher: dialog, POST /api/projects, structure.
paths: [ui/server/services/project-create.service.js, ui/public/js/shared/project-create-dialog.js, ui/public/css/project-create.css, ui/web/src/features/launcher/create.ts, tests/project-create.test.js, tests/project-create-browser.test.js]
keywords: [novo projeto, criar projeto, create project, scaffold, estrutura de pastas, EP-22.07]
updated: 2026-12-04
---
# Create a project (EP-22.07)

| File | Responsibility |
|---|---|
| `ui/server/services/project-create.service.js` | Slug rules and the standard structure of `projects/<slug>` for `POST /api/projects`; never overwrites. |
| `ui/public/js/shared/project-create-dialog.js` | The "Novo projeto" dialog used by every entry point; resolves with the new slug. |
| `ui/public/css/project-create.css` | Dialog styles, loaded by the dialog module itself. |
| `ui/web/src/features/launcher/create.ts` | Bridge from the launcher island to the shared dialog. |
| `tests/project-create.test.js`, `tests/project-create-browser.test.js` | CP-01 to CP-03 of `docs/features/project-create/02-bdd.feature`. |
