// @ts-check
// Location engine routes (EP-38). Only GET and POST: the HTTP gate in ui/server.js blocks PUT and DELETE by default.
const b = require("../controllers/business.controller");

const businessRoutes = [
  { method: "GET", path: "/api/business/categories", handler: b.apiBusinessCategories },
  { method: "POST", path: "/api/business/scans/estimate", handler: b.apiBusinessEstimate },
  { method: "POST", path: "/api/business/scans", handler: b.apiBusinessScanCreate },
  { method: "GET", path: "/api/business/scans", handler: b.apiBusinessScans },
  { method: "GET", path: /^\/api\/business\/scans\/([0-9a-f]{12})$/, handler: b.apiBusinessScan },
  { method: "POST", path: /^\/api\/business\/scans\/([0-9a-f]{12})\/cancel$/, handler: b.apiBusinessScanCancel },
  { method: "GET", path: /^\/api\/business\/establishments\/([0-9a-f]{12})$/, handler: b.apiBusinessEstablishment },
  { method: "GET", path: /^\/api\/business\/scans\/([0-9a-f]{12})\/demographics$/, handler: b.apiBusinessDemographics },
  { method: "GET", path: /^\/api\/business\/tiles\/(\d{1,2})\/(\d{1,7})\/(\d{1,7})\.png$/, handler: b.apiBusinessTile },
  { method: "GET", path: "/api/business/duplicates", handler: b.apiBusinessDuplicates },
  { method: "POST", path: /^\/api\/business\/duplicates\/([0-9a-f]{12})\/decision$/, handler: b.apiBusinessDuplicateDecision },
];

module.exports = { businessRoutes };
