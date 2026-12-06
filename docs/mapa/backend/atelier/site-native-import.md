---
domain: backend
module: atelier
feature: site-native-import
summary: Converts an uploaded static site folder into a native Atelier prototype, one screen per route found by clicking.
paths: [ui/server/services/site-native/*, ui/server/controllers/site-native.controller.js, ui/public/js/modules/design-site-convert.js, tests/site-native-import.test.js, docs/features/site-nativo-upload/*, ui/server/controllers/site-runtime.controller.js, ui/public/js/modules/prototype-atelier-run.js, tests/site-runtime.test.js]
keywords: [run, executar, shim, localstorage, site, static, folder, upload, webkitdirectory, convert-site-native, hash route, navigation, playwright, data-pid, native]
updated: 2026-12-06
---
# Static site to native importer

Button with a folder icon in the Atelier catalog header (next to the .dc.html button). The browser sends every file of the folder as JSON (`POST /api/project/:slug/design/prototypes/convert-site-native`, base64, up to 16 MB of files). Scripts are not carried: each screen is a static snapshot.

| Path | What it does |
|---|---|
| `ui/server/services/site-native/site-native-upload.service.js` | Validates the file list (no traversal or hidden files, allowed extensions, size), writes a throwaway folder, converts it, removes the folder; picks a free `<folder>-nativo` id. |
| `ui/server/services/site-native/site-native-static-server.js` | Serves the folder on 127.0.0.1 (random port) for one conversion; never serves outside it. |
| `ui/server/services/site-native/site-native-page-scan.js` | In-page functions: lists clickable internal controls with a stable key, marks them with `data-dc-nav`, flattens `<img>` into background boxes. |
| `ui/server/services/site-native/site-native-capture.service.js` | Finds screens by clicking from a fresh page (route by hash when the site has one, otherwise visible text), then captures each with the DC extractor. Limits: 24 screens, 70 clicks, 150 s, 3 per route group. |
| `ui/server/services/site-native/site-native-localize.js` | Replaces `url(...)` that point into the site by data URIs (sandbox allows only data: images/fonts); reads the site stylesheets. |
| `ui/server/services/site-native/site-native-import.service.js` | Builds and writes the prototype with the shared `buildNativePrototype`. |
| `ui/server/controllers/site-native.controller.js` | Route handler (PIN check before reading the body). |
| `ui/public/js/modules/design-site-convert.js` | Folder button: reads files, sends them, opens the created prototype. |
| `tests/site-native-import.test.js` | CP-16 to CP-20. |
| `ui/server/services/site-native/site-runtime.service.js` | Run mode: keeps the site under `<proto>/site/`, builds the entry document (shim + nonce), CSP, serves site files with CORS. |
| `ui/server/services/site-native/site-runtime-shim.js` | Script injected first: in-memory localStorage/sessionStorage/cookie, dialogs and pushState that work in the opaque-origin sandbox. |
| `ui/server/controllers/site-runtime.controller.js` | `GET .../prototypes/:id/site/<file>`. |
| `ui/public/js/modules/prototype-atelier-run.js` | Executar/Editar toggle and the iframe URL for each mode. |
| `tests/site-runtime.test.js` | CP-22 to CP-24. |
