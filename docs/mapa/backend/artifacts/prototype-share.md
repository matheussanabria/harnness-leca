---
domain: backend
module: artifacts
feature: prototype-share
summary: Share button of the Atelier - view-only prototype links (public /s/<token>/), in-app Cloudflare tunnel and the panel UI.
paths: [ui/server/services/prototype-share.service.js, ui/server/services/share-tunnel.service.js, ui/server/controllers/prototype-share.controller.js, ui/server/routes/share.routes.js, tools/lib/cloudflared.js, ui/public/js/modules/prototype-share-menu.js, ui/public/css/design/46-prototype-share.css, tests/prototype-share.test.js]
keywords: [share, link, view-only, tunnel, cloudflare, token, prototype, atelier, agent]
updated: 2026-12-07
---
# Prototype share links

The Atelier toolbar button "Compartilhar" creates a link that opens one prototype read-only. The link works for agents (test, validate) and, with the tunnel open, from outside the network.

| File | Responsibility |
|---|---|
| `ui/server/services/prototype-share.service.js` | Token store (`global/prototype-shares.json`, git-ignored): 256-bit token, 1 h / 24 h / 7 d lifetime, revoke, constant-time lookup, 50 active links max. |
| `ui/server/controllers/prototype-share.controller.js` | Authenticated API (list, create, revoke, tunnel status/start/stop) and `servePublicShare`: serves `/s/<token>/` (site prototypes live via `serveSiteFile`, others as one compiled HTML) inside a CSP sandbox, no-store, noindex, throttle of wrong tokens. |
| `ui/server/routes/share.routes.js` | Routes of the controller above. |
| `ui/server/router.js` | `/s/` is handled before the PIN gate: the token is the credential and only the prototype is reachable. |
| `ui/server/services/share-tunnel.service.js` | Starts/stops a Cloudflare Quick Tunnel to this server from the UI; only from localhost. |
| `tools/lib/cloudflared.js` | Finds `cloudflared` and spawns the quick tunnel; shared with `tools/tunnel.js`. |
| `ui/public/js/modules/prototype-share-menu.js` | Button and panel: create, copy, revoke links; open/close the remote access. |
| `ui/public/css/design/46-prototype-share.css` | Panel styles (reuses `.proto-export`). |
| `tests/prototype-share.test.js` | Token rules, public route through tunnel-like requests, revoke, expiry, throttle, tunnel guard. |
