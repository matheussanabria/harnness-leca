// @ts-check
// Rotas de design, protótipos e Design System (EP-11.01: extração para liberar o teto do router).
const {
  apiProjectDesignProfileGet,
  apiProjectDesignProfileDetect,
  apiProjectDesignProfileSave,
  apiProjectDesignIndex,
  apiProjectDesignLayers,
  apiProjectDesignFile,
  apiProjectDesignPrototype,
  apiProjectDesignScreens,
  apiProjectDesignAudit,
} = require("../controllers/design.controller");
const {
  apiRegistryList,
  apiRegistryGetComponent,
  apiRegistryPreviewComponent,
  apiRegistryExtractPilot,
} = require("../controllers/design-registry.controller");
const { apiConvertDcNative } = require("../controllers/dc-native.controller");
const { apiConvertSiteNative } = require("../controllers/site-native.controller");
const { apiSiteRuntime } = require("../controllers/site-runtime.controller");
const { apiRegistryComponentSource, apiPrototypeComponents } = require("../controllers/prototype-components.controller");
const {
  apiPrototypesList,
  apiPrototypesCreate,
  apiPrototypesImportArtifact,
  apiPrototypesGet,
  apiPrototypesRender,
  apiPrototypesSaveFiles,
  apiPrototypesVersionsGet,
  apiPrototypesVersionRestore,
  apiPrototypesEditPreview,
  apiPrototypesEditApply,
  apiPrototypesEditUndo,
  apiPrototypesEditStructural,
  apiPrototypesExtractComponent,
  apiPrototypesExportSingleHtml,
} = require("../controllers/prototype.controller");
const { apiPrototypeTraceability } = require("../controllers/prototype-traceability.controller");
const { apiAtelierQualityContext } = require("../controllers/atelier-quality.controller");
const { apiPrototypesUnextractComponent, apiPrototypesDelete } = require("../controllers/prototype-component.controller");
const {
  apiPrototypesHistoryList,
  apiPrototypesHistoryUndo,
  apiPrototypesHistoryRedo,
  apiPrototypesHistoryGoto,
  apiPrototypesHistoryCheckpoint,
} = require("../controllers/prototype-history.controller");
const {
  apiPrototypesScratchList,
  apiPrototypesScratchGet,
  apiPrototypesScratchClean,
} = require("../controllers/atelier-scratchpad.controller");
const { apiPrototypesAgentRun } = require("../controllers/atelier-agent-run.controller");
const { apiMotionGet, apiMotionPut } = require("../controllers/motion.controller");
const { apiMotionExportCreate, apiMotionExportStatus, apiMotionExportCancel, apiMotionExportFile, apiMotionExportFormats } = require("../controllers/motion-export.controller");
const { apiVideoNarrationStart, apiVideoNarrationStatus, apiMotionMusicList } = require("../controllers/video-narration.controller");
const { apiVideoScenesGet, apiVideoSceneEdit } = require("../controllers/video-scene-edit.controller");
const { apiVideoComponentsList, apiVideoComponentSave, apiVideoComponentChange } = require("../controllers/video-components.controller");
const { apiVideoAudioGet, apiVideoAudioSave, apiVideoAudioListen } = require("../controllers/video-audio.controller");
const { apiHandoffExport } = require("../controllers/handoff-export.controller");
const { apiProjectDesignStoryFiles } = require("../controllers/design-story-files.controller");
const { apiProjectDesignStoryFeatures } = require("../controllers/design-story-features.controller");

const designRoutes = [
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/export\/handoff$/, handler: apiHandoffExport },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/story-files$/, handler: apiProjectDesignStoryFiles },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/story-features$/, handler: apiProjectDesignStoryFeatures },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/profile$/, handler: apiProjectDesignProfileGet },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/profile\/detect$/, handler: apiProjectDesignProfileDetect },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/profile$/, handler: apiProjectDesignProfileSave },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/index$/, handler: apiProjectDesignIndex },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/screens$/, handler: apiProjectDesignScreens },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/audit$/, handler: apiProjectDesignAudit },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/layers$/, handler: apiProjectDesignLayers },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/file$/, handler: apiProjectDesignFile },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/registry$/, handler: apiRegistryList },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/registry\/extract-pilot$/, handler: apiRegistryExtractPilot },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/registry\/([\w.-]+)\/preview$/, handler: apiRegistryPreviewComponent },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/registry\/([\w.-]+)\/source$/, handler: apiRegistryComponentSource },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/registry\/([\w.-]+)$/, handler: apiRegistryGetComponent },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes$/, handler: apiPrototypesList },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/atelier\/quality-context$/, handler: apiAtelierQualityContext },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes$/, handler: apiPrototypesCreate },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/import-artifact\/([\w-]+)$/, handler: apiPrototypesImportArtifact },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/convert-dc-native$/, handler: apiConvertDcNative },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/convert-site-native$/, handler: apiConvertSiteNative },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)$/, handler: apiPrototypesGet },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/components$/, handler: apiPrototypeComponents },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/render(?:\/([\w-]+))?$/, handler: apiPrototypesRender },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/site(?:\/(.*))?$/, handler: apiSiteRuntime },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/files$/, handler: apiPrototypesSaveFiles },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/edit\/preview$/, handler: apiPrototypesEditPreview },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/edit\/apply$/, handler: apiPrototypesEditApply },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/edit\/undo$/, handler: apiPrototypesEditUndo },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/edit\/structural$/, handler: apiPrototypesEditStructural },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/extract-component$/, handler: apiPrototypesExtractComponent },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/export\/single-html$/, handler: apiPrototypesExportSingleHtml },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/traceability$/, handler: apiPrototypeTraceability },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/unextract-component$/, handler: apiPrototypesUnextractComponent },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/delete$/, handler: apiPrototypesDelete },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/versions$/, handler: apiPrototypesVersionsGet },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/versions\/(\d+)\/restore$/, handler: apiPrototypesVersionRestore },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/history$/, handler: apiPrototypesHistoryList },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/history\/undo$/, handler: apiPrototypesHistoryUndo },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/history\/redo$/, handler: apiPrototypesHistoryRedo },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/history\/goto$/, handler: apiPrototypesHistoryGoto },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/history\/checkpoint$/, handler: apiPrototypesHistoryCheckpoint },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/scratch$/, handler: apiPrototypesScratchList },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/scratch\/([\w.-]+)$/, handler: apiPrototypesScratchGet },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/scratch\/clean$/, handler: apiPrototypesScratchClean },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/agent-run$/, handler: apiPrototypesAgentRun },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/motion\/([\w-]+)$/, handler: apiMotionGet },
  { method: "PUT", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/motion\/([\w-]+)$/, handler: apiMotionPut },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/motion\/([\w-]+)\/export$/, handler: apiMotionExportCreate },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/motion\/export-formats$/, handler: apiMotionExportFormats },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/motion\/music$/, handler: apiMotionMusicList },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/narration$/, handler: apiVideoNarrationStart },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/narration$/, handler: apiVideoNarrationStatus },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/video\/scenes$/, handler: apiVideoScenesGet },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/video\/audio$/, handler: apiVideoAudioGet },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/video\/audio$/, handler: apiVideoAudioSave },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/video\/audio\/listen$/, handler: apiVideoAudioListen },
  { method: "PATCH", path: /^\/api\/project\/([\w-]+)\/design\/prototypes\/([\w-]+)\/video\/scenes\/([a-z0-9][a-z0-9-]{0,31})$/, handler: apiVideoSceneEdit },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/video\/components$/, handler: apiVideoComponentsList },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/video\/components$/, handler: apiVideoComponentSave },
  { method: "POST", path: /^\/api\/project\/([\w-]+)\/design\/video\/components\/(c-[a-z0-9]{1,20})$/, handler: apiVideoComponentChange },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/motion\/export\/([0-9a-f]{12})$/, handler: apiMotionExportStatus },
  { method: "DELETE", path: /^\/api\/project\/([\w-]+)\/design\/motion\/export\/([0-9a-f]{12})$/, handler: apiMotionExportCancel },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/motion\/export\/([0-9a-f]{12})\/file$/, handler: apiMotionExportFile },
  { method: "GET", path: /^\/api\/project\/([\w-]+)\/design\/prototype(?:\/([\w-]+)(?:\/(.*))?)?$/, handler: apiProjectDesignPrototype },
];

module.exports = { designRoutes };
