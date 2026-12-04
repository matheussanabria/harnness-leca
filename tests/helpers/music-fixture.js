// @ts-check
// A small tonal track and a stand-in voice, written to a folder the test owns (EP-30.18). Nothing is downloaded: the music is
// synthesised here (a slow chord with a soft tremolo), which is what the licence "generated" stands for.
const fs = require("node:fs");
const path = require("node:path");

/** @param {number} rate @param {Int16Array} pcm @returns {Buffer} a mono 16-bit WAV */
function wavOf(rate, pcm) {
  const data = Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  const head = Buffer.alloc(44);
  head.write("RIFF", 0, "latin1"); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8, "latin1"); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36, "latin1"); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

/** Synthesised pad: A minor chord with a slow tremolo, 44.1 kHz mono. @param {number} seconds @returns {Buffer} */
function toneTrack(seconds, rate = 44100) {
  const n = Math.round(seconds * rate);
  const pcm = new Int16Array(n);
  const notes = [220, 261.63, 329.63];
  for (let i = 0; i < n; i += 1) {
    const t = i / rate;
    let v = 0;
    for (const hz of notes) v += Math.sin(2 * Math.PI * hz * t);
    pcm[i] = Math.round((v / notes.length) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 0.5 * t)) * 0.6 * 32767);
  }
  return wavOf(rate, pcm);
}

/** Stand-in voice: a modulated 180 Hz burst for the whole length, 16 kHz mono. @param {number} seconds @returns {Buffer} */
function voiceBurst(seconds, rate = 16000) {
  const n = Math.round(seconds * rate);
  const pcm = new Int16Array(n);
  for (let i = 0; i < n; i += 1) pcm[i] = Math.round(Math.sin((2 * Math.PI * 180 * i) / rate) * (0.6 + 0.4 * Math.sin((2 * Math.PI * 3.5 * i) / rate)) * 0.5 * 32767);
  return wavOf(rate, pcm);
}

/** @param {string} dir @param {string} name @param {number} seconds @returns {string} the path of the written track */
function writeToneTrack(dir, name, seconds) {
  const file = path.join(dir, ...name.split("/"));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, toneTrack(seconds));
  return file;
}

module.exports = { toneTrack, voiceBurst, writeToneTrack, wavOf };
