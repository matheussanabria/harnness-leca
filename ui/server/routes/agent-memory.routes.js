// @ts-check
const { apiAgentsList, apiAgentMemory, apiLessonPropose, apiLessonDecide } = require("../controllers/agent-memory.controller");

const agentMemoryRoutes = [
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/agents$/, handler: apiAgentsList },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/memory$/, handler: apiAgentMemory },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/lessons$/, handler: apiLessonPropose },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/agents\/([a-z0-9-]+)\/lessons\/([0-9a-f]{12})$/, handler: apiLessonDecide },
];

module.exports = { agentMemoryRoutes };
