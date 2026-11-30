// @ts-check
"use strict";
/**
 * Free-space check before the audio extraction (EP-28.07 RF4): a source of several hours makes a WAV of hundreds of
 * MB, so the work folder must have room before ffmpeg starts. The statfs call is injected for tests.
 */
const fs = require("fs");

const MB = 1024 * 1024;
const WAV_BYTES_PER_MS = 32; // 16 kHz, mono, 16-bit
const WAV_HEADER_BYTES = 44;
const MARGIN = 1.1;

class DiskSpaceError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.code = "disk_full";
  }
}

/** Estimated size of the 16 kHz mono WAV plus a 10 % margin. @param {number} durationMs */
function audioBytesFor(durationMs) {
  return Math.ceil((durationMs * WAV_BYTES_PER_MS + WAV_HEADER_BYTES) * MARGIN);
}

/**
 * Throws `disk_full` when the volume of `dir` has less than `neededBytes` free. A filesystem without statfs never blocks.
 * @param {string} dir @param {number} neededBytes
 * @param {{ statfs?: (dir: string) => { bavail: number | bigint, bsize: number | bigint } }} [options]
 */
function assertFreeSpace(dir, neededBytes, { statfs = (d) => fs.statfsSync(d) } = {}) {
  let free;
  try {
    const stats = statfs(dir);
    free = Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return;
  }
  if (!Number.isFinite(free)) return;
  if (free < neededBytes) {
    throw new DiskSpaceError(`Espaco livre insuficiente para extrair o audio: preciso de ${Math.ceil(neededBytes / MB)} MB e ha ${Math.floor(free / MB)} MB livres.`);
  }
}

module.exports = { audioBytesFor, assertFreeSpace, DiskSpaceError };
