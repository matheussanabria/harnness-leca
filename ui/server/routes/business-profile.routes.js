// @ts-check
const { apiBusinessProfileGet, apiBusinessProfileSave } = require("../controllers/business-profile.controller");

const businessProfileRoutes = [
  { method: "GET", path: "/api/business-profile", handler: apiBusinessProfileGet },
  { method: "POST", path: "/api/business-profile", handler: apiBusinessProfileSave },
];

module.exports = { businessProfileRoutes };
