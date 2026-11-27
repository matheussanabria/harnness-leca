// @ts-check
const { apiChat, chatStreamRoutes, apiChatSave } = require("../controllers/chat.controller");
const { apiChatUpload } = require("../controllers/upload.controller");
const { conversationRoutes } = require("../controllers/chat-conversations.controller");
const { chatManagerRoutes } = require("../controllers/chat-manager.controller");

const chatRoutes = [
  { method: "POST", path: "/api/chat", handler: apiChat },
  ...chatStreamRoutes,
  ...conversationRoutes,
  ...chatManagerRoutes,
  { method: "POST", path: "/api/chat/save", handler: apiChatSave },
  { method: "POST", path: "/api/chat/upload", handler: apiChatUpload },
];

module.exports = { chatRoutes };
