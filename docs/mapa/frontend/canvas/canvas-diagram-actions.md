---
domain: frontend
module: canvas
feature: canvas-diagram-actions
summary: Mermaid action panel logic (EP-21.14): pure actions for sequence and ER diagrams, forms read from the code.
paths: [ui/web/src/features/diagram/actions/*.ts, tests/diagram-actions*.test.js, docs/features/diagram-actions/**]
keywords: [painel de acoes, action panel, mermaid, sequencia, sequence, er, entidade, relacionamento, cardinalidade, participante, mensagem, nota, loop, alt, 21.14]
updated: 2026-11-26
---
# Mermaid action panel (story 21.14)

Every action is a pure function over the diagram TEXT, `(text, values) -> { text, changedLines, explanation }` or `{ message }` when refused. The text stays the single source of truth, so the panel, the chat (21.05) and typing by hand cannot disagree: the lists of the forms are read from the code each time. Only sequence and ER have a panel. The panel UI is not built yet (prototype awaiting approval).

| File | Responsibility |
|---|---|
| `ui/web/src/features/diagram/actions/types.ts` | `ActionSpec`, `FieldSpec`, `ActionResult`. |
| `ui/web/src/features/diagram/actions/text.ts` | Automatic quotes, ids for names with accents or spaces, line insertion that reports the changed lines. |
| `ui/web/src/features/diagram/actions/sequence.ts` | Participants of the code; add participant, message, note; wrap the last items (a whole block counts as one) in alt, loop, opt or par. |
| `ui/web/src/features/diagram/actions/er.ts` | Entities of the code; add entity (with attributes), attribute, relationship from two questions in plain Portuguese. |
| `ui/web/src/features/diagram/actions/catalog.ts` | The forms: fields, choices, icons and hints of each action. |
| `ui/web/src/features/diagram/actions/index.ts` | `actionsFor(type)`, element choices, initial values, field questions. |
| `tests/diagram-actions.test.js` | CP-01 to CP-07, CP-09 and the pure part of CP-08. |
| `tests/diagram-actions-browser.test.js` | Every action produces valid text for the real Mermaid, in Chrome (CP-05, CP-08). |
| `docs/features/diagram-actions/` | Dossier: status, BDD, `03-prototype.html` and `build-prototype.js`, which regenerates `prototype-logic/*.js` from the real modules. |
