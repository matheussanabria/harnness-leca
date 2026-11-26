// @ts-check
// EP-22.02: project list with classification and the metadata write. Exact "/api/projects" never collides with
// the "/api/project/:slug" regexes (different segment, anchored patterns).
const { apiProjectsList, apiProjectMetaSave } = require("../controllers/project-meta.controller");

const projectMetaRoutes = [
  { method: "GET", path: "/api/projects", handler: apiProjectsList },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/meta$/, handler: apiProjectMetaSave },
];

module.exports = { projectMetaRoutes };
