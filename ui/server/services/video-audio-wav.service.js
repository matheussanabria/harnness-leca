// @ts-check
"use strict";
/** Writes mono floats as a 16-bit PCM WAV file (the preview of the mix, EP-30.26). @param {Float32Array} pcm @param {number} rate @returns {Buffer} */
function encodeWav16(pcm, rate) {
  const data = Buffer.alloc(pcm.length * 2);
  for (let i = 0; i < pcm.length; i += 1) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), i * 2);
  const head = Buffer.alloc(44);
  head.write("RIFF", 0, "latin1"); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8, "latin1");
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36, "latin1"); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
module.exports = { encodeWav16 };
