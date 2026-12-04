// @ts-check
"use strict";
/**
 * Names of the music files the person can choose in the export screen (EP-30.20). Only names relative to the music folder
 * leave this module, and only of files the export would accept (same gate as `validateMusic`).
 */
const fs = require("fs");
const path = require("path");
const { musicDirOf, validateMusic } = require("./video-music.service");

const MAX_FILES = 200;
const MAX_DEPTH = 3;

/** @param {{ dir?: string }} [options] @returns {{ folderFound: boolean, files: string[] }} */
function listMusic(options = {}) {
  const dir = options.dir || musicDirOf();
  /** @type {string[]} */ const files = [];
  let folderFound = true;
  const walk = (/** @type {string[]} */ parts) => {
    /** @type {fs.Dirent[]} */ let entries;
    try { entries = fs.readdirSync(path.join(dir, ...parts), { withFileTypes: true }); } catch {
      if (!parts.length) folderFound = false;
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))) {
      if (files.length >= MAX_FILES) return;
      if (entry.isDirectory()) { if (parts.length + 1 < MAX_DEPTH) walk([...parts, entry.name]); continue; }
      const name = [...parts, entry.name].join("/");
      // the licence here only lets the file checks run: the person declares the real one when exporting
      if (/\.wav$/i.test(name) && validateMusic({ file: name, licence: "own" }, { dir }).ok) files.push(name);
    }
  };
  walk([]);
  return { folderFound, files };
}

module.exports = { listMusic };
