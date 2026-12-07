---
domain: frontend
module: business
feature: negocios-island
summary: Location engine screen /negocios (EP-38.07, 38.08): React island, typed API client and pure model.
paths: [ui/web/src/features/business/*, ui/web/src/islands/negocios/*, ui/public/negocios.html, tests/business-ui-model.test.js, docs/features/business-localizacao/**]
keywords: [negocios, business, scanner, map, island, ep-38]
updated: 2026-12-07
---
# Location engine screen (EP-38.08)

Route `/negocios` (static.controller.js), feature `negocios` in the manifest. The map has no tiles: places are buttons over a dashed circle, so there is no tile licence or extra dependency.

| File | Responsibility |
|---|---|
| `ui/public/negocios.html` | Page that mounts the island through the shared loader. |
| `ui/web/src/features/business/model.ts` | Pure rules: states, coverage notice, map projection, form parsing (comma decimals), unknown wording. |
| `ui/web/src/features/business/api.ts` | Typed client of `/api/business/*` with injectable fetch. |
| `ui/web/src/islands/negocios/main.tsx` | Island entry. |
| `ui/web/src/islands/negocios/NegociosIsland.tsx` | Page: form, follow-up, results and duplicates review. |
| `ui/web/src/islands/negocios/useScan.ts` | Starts a scan and polls it until it ends; cancel. |
| `ui/web/src/islands/negocios/ScanForm.tsx` | Coordinates and radius (the search has no category); estimate; confirmation when a source has a cost. |
| `ui/web/src/islands/negocios/ResultsView.tsx` | Category filter with counts, partial coverage notice, map, list and detail. |
| `ui/web/src/islands/negocios/ScanMap.tsx` | Map with keyboard-reachable pins, optional street tiles under them (served by the local cache), zoom buttons and wheel, drag to move, and the data credits. |
| `ui/web/src/islands/negocios/useMapView.ts` | Zoom and center of the results map: starts on the search circle, resets when the search changes, reveals a place that is out of view. |
| `ui/web/src/islands/negocios/DemographicsCard.tsx` | "Quem mora no raio": residents, households, density and businesses per thousand residents by category (IBGE Census 2022); says what to fetch when the state file is absent. |
| `ui/web/src/islands/negocios/PlaceDetailCard.tsx` | Place fields (absent is "desconhecido") and origin, date and licence of each source. |
| `ui/web/src/islands/negocios/DuplicatesPanel.tsx` | Pending pairs with evidence; merge, reject and undo. |
| `ui/web/src/islands/negocios/negocios.css` | Styles with the base.css tokens. |
| `tests/business-ui-model.test.js` | 38.08 CP-01 and CP-02 and form rules. |
| `docs/features/business-localizacao/03-prototype.html` | Approved-pending prototype (38.07). |
