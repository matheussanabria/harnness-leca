// @ts-check
// Share button of the Atelier: view-only prototype links and the public tunnel that carries them.
const ctl = require("../controllers/prototype-share.controller");

const shareRoutes = [
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/share$/, handler: ctl.apiShareList },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/share$/, handler: ctl.apiShareCreate },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/share\/([a-f0-9]{12})\/revoke$/, handler: ctl.apiShareRevoke },
  { method: "GET", path: "/api/share/tunnel", handler: ctl.apiShareTunnelStatus },
  { method: "POST", path: "/api/share/tunnel/start", handler: ctl.apiShareTunnelStart },
  { method: "POST", path: "/api/share/tunnel/stop", handler: ctl.apiShareTunnelStop },
];

module.exports = { shareRoutes };
