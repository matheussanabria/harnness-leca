// @ts-check
"use strict";
/**
 * Pure ffmpeg plan of the composition (EP-27.07, ADR-021): the filter script, the argument vector, the caption list and
 * the blank caption image. Cuts use select/aselect over one decode, so memory does not grow with the number of cuts.
 * Audio is chopped into pieces exactly one video frame long, which keeps sound and picture in step across every cut.
 */
const zlib = require("zlib");
const { outputFrames } = require("./video-timeline.service");
const { positionExpression } = require("./video-crop-keys.service");
const { facecamFilter } = require("./video-facecam.service");

const SAMPLE_RATE = 48000;
const LOUDNESS = "loudnorm=I=-16:TP=-1.5:LRA=11";

/** @typedef {import("./video-timeline.service").Segment} Segment */
/**
 * @typedef {{ segments: Segment[], sourceFrames: number, fps: number, size: { w: number, h: number }, fit: "cover" | "contain", cropX?: number, cropKeys?: import("./video-crop-keys.service").CropKey[], view?: number, facecam?: import("./video-facecam.service").Facecam,
 *   hasAudio: boolean, captions: boolean, music: { gainDb: number } | null, loudnorm: boolean }} PlanSpec
 */

/** @param {number} n */
const seconds = (n) => n.toFixed(6);

/** True when the cuts keep exactly the whole source. @param {PlanSpec} spec */
const isWhole = (spec) => spec.segments.length === 1 && spec.segments[0].from === 0 && spec.segments[0].to >= spec.sourceFrames;

/** Expression that is true inside the kept segments; the half-frame margin makes frame times unambiguous. */
function keepExpression(/** @type {Segment[]} */ segments, /** @type {number} */ fps) {
  const terms = segments.map((s) => `gte(t,${seconds((s.from - 0.5) / fps)})*lt(t,${seconds((s.to - 0.5) / fps)})`);
  // A flat a+b+c... of 100 or more terms is rejected by the ffmpeg expression parser: sum them as a balanced tree.
  const sum = (/** @type {string[]} */ list) => (list.length === 1 ? list[0] : `(${sum(list.slice(0, list.length >> 1))}+${sum(list.slice(list.length >> 1))})`);
  return sum(terms);
}

/** Non-square source pixels become square before framing, or the picture would come out stretched. */
const SQUARE_PIXELS = "scale=w='trunc(iw*sar/2)*2':h=ih";

/** The x and y of the crop: fixed as before, or moving with the keys of EP-37.05 (time `t` of the output, quoted because of the commas). @param {PlanSpec} spec */
function cropPosition(spec) {
  if (spec.cropKeys?.length) return `:'(iw-ow)*(${positionExpression(spec.cropX, spec.cropKeys)})':(ih-oh)/2`;
  return spec.cropX === undefined ? "" : `:(iw-ow)*${spec.cropX}:(ih-oh)/2`;
}

/**
 * The picture fitted in the frame over a blurred, enlarged copy of itself (EP-37.09): the copy is made small first (an
 * eighth of the size) and blown up again, which is cheap and looks the same as a heavy blur.
 * @param {string} from @param {string} to @param {{ w: number, h: number }} size @param {string | null} crop crop of the visible part, or null for the whole picture
 * @returns {string[]}
 */
function backdropChains(from, to, size, crop) {
  const bw = Math.max(2, Math.round(size.w / 16) * 2);
  const bh = Math.max(2, Math.round(size.h / 16) * 2);
  const head = crop ? `[${from}]${crop},split=2[bgsrc][fgsrc]` : `[${from}]split=2[bgsrc][fgsrc]`;
  return [
    head,
    `[bgsrc]scale=${bw}:${bh}:force_original_aspect_ratio=increase,crop=${bw}:${bh},gblur=sigma=3,scale=${size.w}:${size.h}:flags=bicubic[bg]`,
    `[fgsrc]scale=${size.w}:${size.h}:force_original_aspect_ratio=decrease[fg]`,
    `[bg][fg]overlay=(W-w)/2:(H-h)/2[${to}]`,
  ];
}

/** @param {PlanSpec} spec */
function buildFilter(spec) {
  const { fps, size, segments } = spec;
  const whole = isWhole(spec);
  const duration = seconds(outputFrames(segments) / fps);
  // Visible width (EP-37.07): crop that share of the picture width (at the position) and fit it in the frame; the bars above and
  // below show the same picture enlarged and blurred (EP-37.09).
  const narrow = spec.view !== undefined && spec.view < 1;
  const barred = narrow || spec.fit === "contain";
  const frame = `scale=${size.w}:${size.h}:force_original_aspect_ratio=increase,crop=${size.w}:${size.h}${cropPosition(spec)}`;
  const pre = [`fps=${fps}:start_time=0`, ...(whole ? [] : [`select='${keepExpression(segments, fps)}'`]), `setpts=N/(${fps}*TB)`, SQUARE_PIXELS];
  const end = spec.captions ? "[base]" : ",format=yuv420p[v]";
  /** @type {string[]} */ const chains = [];
  if (barred) {
    const cam = spec.facecam ? facecamFilter(spec.facecam, size) : null;
    const input = `[0:v:0]${pre.join(",")}`;
    chains.push(cam ? `${input},split=2[main0][cam0]` : `${input}[main0]`);
    chains.push(...backdropChains("main0", "main1", size, narrow ? `crop='trunc(iw*${spec.view}/2)*2':ih${cropPosition(spec)}` : null));
    if (cam) chains.push(`[cam0]${cam.window}[cam]`, `[main1][cam]overlay=${cam.position}:format=auto,setsar=1${end}`);
    else chains.push(`[main1]setsar=1${end}`);
  } else if (spec.facecam) {
    // The small facecam window (EP-37.06): the picture is used twice, the frame as always and a crop of the facecam laid over it.
    const cam = facecamFilter(spec.facecam, size);
    chains.push(`[0:v:0]${pre.join(",")},split=2[main0][cam0]`, `[main0]${frame}[main1]`, `[cam0]${cam.window}[cam]`, `[main1][cam]overlay=${cam.position}:format=auto,setsar=1${end}`);
  } else {
    chains.push(`[0:v:0]${[...pre, frame, "setsar=1"].join(",")}${end}`);
  }
  if (spec.captions) {
    chains.push(`[1:v:0]fps=${fps},format=rgba[cap]`);
    chains.push("[base][cap]overlay=0:0:format=auto:eof_action=pass,format=yuv420p[v]");
  }
  const format = `aformat=sample_fmts=fltp:sample_rates=${SAMPLE_RATE}:channel_layouts=stereo`;
  const exact = `apad,atrim=end=${duration}`;
  const finish = spec.loudnorm ? `,${LOUDNESS},aresample=${SAMPLE_RATE}` : "";
  /** @type {string[]} */ const mix = [];
  if (spec.hasAudio) {
    const speech = [`aresample=${SAMPLE_RATE}:async=1:first_pts=0`, format,
      ...(whole ? [] : [`asetnsamples=n=${SAMPLE_RATE / fps}:p=0`, `aselect='${keepExpression(segments, fps)}'`]), "asetpts=N/SR/TB", exact];
    chains.push(`[0:a:0]${speech.join(",")}[speech]`);
    mix.push("[speech]");
  }
  if (spec.music) {
    chains.push(`[${spec.captions ? 2 : 1}:a:0]${format},volume=${spec.music.gainDb}dB,${exact}[music]`);
    mix.push("[music]");
  }
  if (mix.length === 2) chains.push(`${mix.join("")}amix=inputs=2:duration=first:normalize=0${finish}[a]`);
  else if (mix.length === 1) chains.push(`${mix[0]}anull${finish}[a]`);
  return { script: chains.join(";\n"), hasSound: mix.length > 0 };
}

/**
 * @param {PlanSpec & { source: string, captionList?: string, musicFile?: string, filterFile: string, output: string }} spec
 * @returns {string[]} ffmpeg arguments
 */
function buildArgs(spec) {
  const frames = outputFrames(spec.segments);
  const sound = spec.hasAudio || Boolean(spec.music);
  return [
    "-y", "-v", "error", "-nostats", "-progress", "pipe:1",
    "-i", spec.source,
    ...(spec.captions ? ["-safe", "0", "-f", "concat", "-i", String(spec.captionList)] : []),
    ...(spec.music ? ["-stream_loop", "-1", "-i", String(spec.musicFile)] : []),
    "-/filter_complex", spec.filterFile,
    "-map", "[v]",
    ...(sound ? ["-map", "[a]", "-c:a", "aac", "-b:a", "160k", "-ar", String(SAMPLE_RATE)] : ["-an"]),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", String(spec.fps),
    "-frames:v", String(frames), "-t", seconds(frames / spec.fps),
    "-movflags", "+faststart", "-f", "mp4", spec.output,
  ];
}

/**
 * ffconcat list that plays one caption image per state. Names are relative to the folder of the list.
 * `option framerate` is required: without it the image reader counts time in 1/25 s and a change at 0.50 s lands at
 * 0.52 s, one frame late. The list is only valid with `-safe 0` (see buildArgs); it is generated here and every image
 * name is checked against a fixed pattern, so it cannot point anywhere else.
 * @param {{ image: string | null, startFrame: number, endFrame: number }[]} items
 * @param {{ fps: number, folder: string, blank: string }} options fps is the frame rate the durations were planned for
 */
function captionList(items, { fps, folder, blank }) {
  const entry = (/** @type {string | null} */ image) => [`file ${image ? `${folder}/${image}` : blank}`, `option framerate ${fps}`];
  const lines = ["ffconcat version 1.0"];
  for (const item of items) {
    if (item.image && !/^\d{5}\.png$/.test(item.image)) throw Object.assign(new Error(`Nome de imagem inesperado: ${item.image}`), { code: "invalid_caption_states" });
    lines.push(...entry(item.image), `duration ${seconds((item.endFrame - item.startFrame) / fps)}`);
  }
  lines.push(...entry(null)); // the last duration only counts when another file follows
  return `${lines.join("\n")}\n`;
}

/** A fully transparent RGBA PNG. @param {number} width @param {number} height */
function transparentPng(width, height) {
  const chunk = (/** @type {string} */ type, /** @type {Buffer} */ data) => {
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body) >>> 0, out.length - 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const pixels = Buffer.alloc((width * 4 + 1) * height);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", zlib.deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]);
}

module.exports = { buildFilter, buildArgs, captionList, transparentPng, keepExpression };
