// @ts-check
"use strict";
/**
 * EP-28.10 spike: loudness per second of a 16 kHz mono 16-bit WAV, read straight from the PCM (no ffmpeg, no shell).
 * Streams the file in 1 MB blocks so memory stays flat; returns dBFS of the RMS of each second.
 */
const fs = require("fs");

/** Finds the `data` chunk: returns its offset and size, and the sample rate. @param {number} fd */
function readHeader(fd) {
  const head = Buffer.alloc(4096);
  fs.readSync(fd, head, 0, head.length, 0);
  if (head.toString("ascii", 0, 4) !== "RIFF") throw new Error("not a RIFF/WAV file");
  let pos = 12, rate = 16000, bits = 16, channels = 1;
  while (pos + 8 <= head.length) {
    const id = head.toString("ascii", pos, pos + 4);
    const size = head.readUInt32LE(pos + 4);
    if (id === "fmt ") { channels = head.readUInt16LE(pos + 10); rate = head.readUInt32LE(pos + 12); bits = head.readUInt16LE(pos + 22); }
    if (id === "data") return { offset: pos + 8, size, rate, bits, channels };
    pos += 8 + size + (size % 2);
  }
  throw new Error("data chunk not found in the first 4 KB");
}

/** @param {string} file @returns {number[]} dBFS per second */
function loudnessPerSecond(file) {
  const fd = fs.openSync(file, "r");
  try {
    const h = readHeader(fd);
    if (h.bits !== 16 || h.channels !== 1) throw new Error(`expected 16-bit mono, got ${h.bits}-bit x${h.channels}`);
    const total = Math.min(h.size, fs.fstatSync(fd).size - h.offset);
    const perSec = h.rate; // samples per second (mono)
    const block = Buffer.alloc(perSec * 2 * 30); // 30 s per read, an exact multiple of a second
    const out = [];
    let read = 0;
    while (read < total) {
      const n = fs.readSync(fd, block, 0, Math.min(block.length, total - read), h.offset + read);
      if (n <= 0) break;
      read += n;
      for (let s = 0; s + perSec * 2 <= n; s += perSec * 2) {
        let sum = 0;
        for (let i = s; i < s + perSec * 2; i += 2) { const v = block.readInt16LE(i) / 32768; sum += v * v; }
        out.push(20 * Math.log10(Math.sqrt(sum / perSec) + 1e-9));
      }
    }
    return out;
  } finally { fs.closeSync(fd); }
}

module.exports = { loudnessPerSecond };
