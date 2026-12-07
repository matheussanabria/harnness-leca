// @ts-check
// Recorded-video routes (EP-27.07). DELETE and the binary upload are let through by the HTTP gate in ui/server.js
// and ui/server/config.js.
const { apiVideoUpload, apiVideoRender, apiVideoJobStatus, apiVideoJobCancel, apiVideoJobRetry, apiVideoOutput, apiVideoSource } = require("../controllers/video.controller");
const p = require("../controllers/video-panel.controller");
const c = require("../controllers/video-clips.controller");
const b = require("../controllers/video-batch.controller");
const sg = require("../controllers/video-suggest.controller");
const { apiVideoImport } = require("../controllers/video-import.controller");

const videoRoutes = [
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/upload$/, handler: apiVideoUpload },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/render$/, handler: apiVideoRender },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/output\/([\w./-]+)$/, handler: apiVideoOutput },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/source\/([^/]+)$/, handler: apiVideoSource },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video-jobs\/([0-9a-f]{12})$/, handler: apiVideoJobStatus },
  { method: "DELETE", path: /^\/api\/project\/([\w-]+)\/video-jobs\/([0-9a-f]{12})$/, handler: apiVideoJobCancel },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video-jobs\/([0-9a-f]{12})\/retry$/, handler: apiVideoJobRetry },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/videos$/, handler: p.apiVideoList },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/state$/, handler: p.apiVideoState },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/words$/, handler: p.apiVideoWords },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/words$/, handler: p.apiVideoWordsFix },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/jobs$/, handler: p.apiVideoJobStart },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/import$/, handler: apiVideoImport },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/approve$/, handler: p.apiVideoApprove },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/clips$/, handler: c.apiVideoClips },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/clips$/, handler: c.apiVideoClipsSave },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/clips\/render$/, handler: b.apiVideoClipsRender },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/clips\/plan$/, handler: b.apiVideoClipsPlan },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/clips\/batch$/, handler: b.apiVideoClipsBatch },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/clips\/batch\/retry$/, handler: b.apiVideoClipsBatchRetry },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/overview$/, handler: c.apiVideoOverview },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/reactions$/, handler: sg.apiVideoReactions },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/video\/([\w-]+)\/suggest$/, handler: sg.apiVideoSuggest },
  { method: "GET", path: "/api/video/suggest/engines", handler: sg.apiSuggestEngines },
  { method: "GET", path: "/api/video/suggest/games", handler: sg.apiSuggestGames },
];

module.exports = { videoRoutes };
