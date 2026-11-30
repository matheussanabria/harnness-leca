// @ts-check
"use strict";
/** Queue job `import` (EP-28.08): checks the request again (the file may have changed) and brings it into bruto/. */
const { checkImport } = require("./video-import-check.service");
const { transferImport } = require("./video-import-transfer.service");

/**
 * @param {{ spec: { dir: string, request: { path: string, name?: string } } }} job
 * @param {{ signal: AbortSignal, onProgress: (p: { step: string, percent: number }) => void }} ctx
 */
async function runImportJob(job, ctx) {
  const { dir, request } = job.spec;
  const checked = await checkImport({ filePath: request.path, dir, name: request.name });
  const done = await transferImport({
    dir, realPath: checked.realPath, name: checked.name, sizeBytes: checked.sizeBytes, modifiedAt: checked.modifiedAt, signal: ctx.signal,
    onProgress: ({ percent }) => ctx.onProgress({ step: "copy", percent }),
  });
  ctx.onProgress({ step: done.method === "copy" ? "copy" : "link", percent: 100 });
  return { output: done.file, method: done.method, sizeBytes: checked.sizeBytes }; // the hash goes on in the background
}

module.exports = { runImportJob };
