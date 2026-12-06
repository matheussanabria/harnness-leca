---
feature: agentes-persistentes
story: EP-33
route: completa
updated: 2026-12-04
---
# agentes-persistentes: persistent agents with layered memory and per-action permissions

 On 2026-12-03 the user chose the full scope, default autonomy L2, one-by-one lesson approval, the visual editor in phase 6, global and project agents, and a future permission panel. First slice (33.01, 33.04, 33.05) implemented on 2026-12-04.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-33-agentes-persistentes/` | 33.01, 33.04, 33.05 accepted on 2026-12-04 |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-16 |
| Prototype (prototype) | done | | `03-prototype.html` | v1 rejected on 2026-12-04 (did not follow the DAI and OpenBot composition); v2 reviewed with changes on 2026-12-04; v3 approved on 2026-12-04; environments, desktop and evidence screens still to prototype |
| Modeling (modeling) | skipped | Covered by the stories, ADR-025/026 and the approved prototype | | |
| Development (dev) | done | | `tools/lib/memory/`, `ui/` | 33.04 and 33.05; 33.01 lives in `harness-dai` branch `feat/agent-contract-v3`, uncommitted |
| Tests (tests) | done | | `tests/memory-agent.test.js` | CP-05 to CP-15 automated, CP-16 run in the browser on demo data, CP-02 to CP-04 in the DAI |
| Review (review) | done | | | same-session diff review on 2026-12-04, four defects fixed; no independent reviewer |
| Commit and PR (commit-pr) | in-progress | | | committed on the branch; DAI merged into dev; Harness integration pending |
| Prototype 33.19 (prototype) | done | | `04-prototype-memoria.html` | criteria accepted on 2026-12-04; prototype approved on 2026-12-04 |
| Development 33.19 (dev) | done | | `tools/lib/memory/search.js`, `ui/` | cap of 10 and mark only on craft and agent-in-project adopted without an answer, to confirm |
| Tests 33.19 (tests) | done | | `tests/memory-search.test.js` | CP-17 to CP-21 automated; screen driven in a real browser on demo data |
| Review 33.19 (review) | pending | | | |
