---
domain: backend
module: content
feature: business-profile
summary: Project business profile (perfil-negocio.json): schema, secret refusal, rev conflicts, GET/POST route.
paths: [ui/server/services/business-profile/*.js, ui/server/controllers/business-profile.controller.js, ui/server/routes/business-profile.routes.js, tests/business-profile.test.js]
keywords: [perfil, negocio, business, profile, marca, brand, tom de voz, ep-26, carrossel, context]
updated: 2026-11-24
---
# Business profile (story 26.02)

The profile from the sales guide (`docs/conteudo/guia-completo.md`, "Perfil do negocio") lives in `projects/<slug>/context/perfil-negocio.json`, so every engine sees it as a context file. `GET /api/business-profile?project=` returns `{ profile, rev, template }`; `POST` takes `{ profile, baseRev }` (null creates, stale rev answers 409). Placeholders like `[a confirmar]` are valid in any field; PII rules are not applied because phone and handle are expected.

| File | Responsibility |
|---|---|
| `ui/server/services/business-profile/profile-schema.js` | Version 1 contract (allowed keys, sizes, `#rrggbb` colours, numbers, placeholders, up to 8 brand variations in `marca.variacoes`), secret check and `PROFILE_TEMPLATE`. |
| `ui/server/services/business-profile/profile-store.js` | Reads and writes the file atomically; rev is a sha256 prefix of the bytes; create and update conflicts. |
| `ui/server/controllers/business-profile.controller.js` | GET and POST handlers, 64 KB body limit, Canvas error shape. |
| `ui/server/routes/business-profile.routes.js` | Route table registered in `ui/server/routes/index.js`. |
| `tests/business-profile.test.js` | CP-01 to CP-04: read and template, create/update/conflict, validation, secrets. |
