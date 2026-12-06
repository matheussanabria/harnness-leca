// @ts-check
const { apiAgentsList, apiAgentMemory, apiLessonPropose, apiLessonDecide, apiMemorySearch, apiMemoryEssential, apiMemoryReindex } = require("../controllers/agent-memory.controller");

const agentMemoryRoutes = [
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/agents$/, handler: apiAgentsList },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/memory$/, handler: apiAgentMemory },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/lessons$/, handler: apiLessonPropose },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/lessons\/([0-9a-f]{12})$/, handler: apiLessonDecide },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/memory\/search$/, handler: apiMemorySearch },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/memory\/essential$/, handler: apiMemoryEssential },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/memory\/reindex$/, handler: apiMemoryReindex },
];

module.exports = { agentMemoryRoutes };
