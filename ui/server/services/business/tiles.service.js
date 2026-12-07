// @ts-check
// Street map tiles for the results map (EP-38.11). The page's security policy only loads images from this server, so
// tiles go through here: the provider sees one identified client (not each browser), a disk cache keeps repeated views
// off its servers (OpenStreetMap tile policy: identify the app, cache, no bulk use) and a stale tile still serves when
// the provider is down. The request carries only z/x/y, nothing personal.
const fs = require("fs");
const os = require("os");
const path = require("path");

const ENDPOINT = "https://tile.openstreetmap.org";
const USER_AGENT = "harness-business/1.0 (self-hosted location engine)";
const TTL_MS = 14 * 24 * 3600 * 1000;
const MAX_ZOOM = 19;

/** Folder of the cache: HARNESS_TILE_DIR, else ~/.harness/tiles. */
const tileDir = () => process.env.HARNESS_TILE_DIR || path.join(os.homedir(), ".harness", "tiles");

/** @param {number} status @param {string} message */
const tileError = (status, message) => Object.assign(new Error(message), { status });

/** @param {number} z @param {number} x @param {number} y */
function validTile(z, x, y) {
  const n = 2 ** z;
  return [z, x, y].every(Number.isInteger) && z >= 0 && z <= MAX_ZOOM && x >= 0 && y >= 0 && x < n && y < n;
}

/** @param {{ dir?: string, fetchImpl?: typeof fetch, endpoint?: string, now?: () => number, ttlMs?: number, timeoutMs?: number }} [opts] */
function createTileService(opts = {}) {
  const dir = opts.dir || tileDir();
  const fetchImpl = opts.fetchImpl || fetch;
  const endpoint = opts.endpoint || ENDPOINT;
  const now = opts.now || Date.now;
  const ttlMs = opts.ttlMs ?? TTL_MS;
  const timeoutMs = opts.timeoutMs ?? 10000;

  return {
    /** @param {number} z @param {number} x @param {number} y @returns {Promise<{ png: Buffer, cached: boolean }>} */
    async get(z, x, y) {
      if (!validTile(z, x, y)) throw tileError(400, "Tile inválido.");
      const file = path.join(dir, String(z), String(x), `${y}.png`);
      /** @type {Buffer | null} */
      let stale = null;
      try {
        const age = now() - fs.statSync(file).mtimeMs;
        const png = fs.readFileSync(file);
        if (age < ttlMs) return { png, cached: true };
        stale = png;
      } catch {
        // not cached yet
      }
      try {
        const res = await fetchImpl(`${endpoint}/${z}/${x}/${y}.png`, { headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(timeoutMs) });
        if (!res.ok || !/image\/png/i.test(res.headers?.get?.("content-type") || "")) throw new Error(`status ${res.status}`);
        const png = Buffer.from(await res.arrayBuffer());
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(`${file}.part`, png);
        fs.renameSync(`${file}.part`, file);
        return { png, cached: false };
      } catch {
        if (stale) return { png: stale, cached: true };
        throw tileError(502, "O provedor de mapa não respondeu.");
      }
    },
  };
}

module.exports = { createTileService, validTile, tileDir, MAX_ZOOM };
