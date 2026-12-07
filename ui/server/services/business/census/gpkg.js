// @ts-check
// Minimal GeoPackage reader for the IBGE census sector files (EP-38.12): a GeoPackage is a SQLite file, and the
// sector polygons are GeoPackage geometry blobs (a small header with the bounding box, then standard WKB). Only what
// this needs: the envelope, and the polygon rings as [lon, lat] points. No dependency; node:sqlite does the rest.

/** @param {Uint8Array} blob @returns {{ env: { minX: number, maxX: number, minY: number, maxY: number } | null, wkbOffset: number } | null} */
function readHeader(blob) {
  const b = Buffer.from(blob.buffer, blob.byteOffset, blob.byteLength);
  if (b.length < 8 || b[0] !== 0x47 || b[1] !== 0x50) return null;
  const little = (b[3] & 1) === 1;
  const kind = (b[3] >> 1) & 7;
  const length = [0, 32, 48, 48, 64][kind];
  if (length === undefined || b.length < 8 + length) return null;
  const rd = (/** @type {number} */ o) => (little ? b.readDoubleLE(o) : b.readDoubleBE(o));
  const env = kind ? { minX: rd(8), maxX: rd(16), minY: rd(24), maxY: rd(32) } : null;
  return { env, wkbOffset: 8 + length };
}

/**
 * Appends the rings of a WKB Polygon or MultiPolygon to `rings` and returns the offset after it.
 * @param {Buffer} b @param {number} start @param {number[][][]} rings
 */
function parseWkb(b, start, rings) {
  let off = start;
  const little = b[off] === 1;
  off += 1;
  const u32 = (/** @type {number} */ o) => (little ? b.readUInt32LE(o) : b.readUInt32BE(o));
  const f64 = (/** @type {number} */ o) => (little ? b.readDoubleLE(o) : b.readDoubleBE(o));
  const type = u32(off);
  off += 4;
  const code = type & 0x0fffffff;
  const hasZ = (type & 0x80000000) !== 0 || (code >= 1000 && code < 2000) || code >= 3000;
  const hasM = (type & 0x40000000) !== 0 || (code >= 2000 && code < 4000);
  const dims = 2 + (hasZ ? 1 : 0) + (hasM ? 1 : 0);
  const base = code % 1000;
  if (base === 3) {
    const count = u32(off);
    off += 4;
    for (let r = 0; r < count; r++) {
      const points = u32(off);
      off += 4;
      /** @type {number[][]} */
      const ring = [];
      for (let p = 0; p < points; p++) {
        ring.push([f64(off), f64(off + 8)]);
        off += 8 * dims;
      }
      rings.push(ring);
    }
    return off;
  }
  if (base === 6) {
    const count = u32(off);
    off += 4;
    for (let i = 0; i < count; i++) off = parseWkb(b, off, rings);
    return off;
  }
  throw new Error(`Geometry type ${base} is not a polygon.`);
}

/** All rings (outer and holes, across polygons) of a geometry blob. @param {Uint8Array} blob @returns {number[][][]} */
function readRings(blob) {
  const head = readHeader(blob);
  if (!head) throw new Error("Not a GeoPackage geometry.");
  /** @type {number[][][]} */
  const rings = [];
  parseWkb(Buffer.from(blob.buffer, blob.byteOffset, blob.byteLength), head.wkbOffset, rings);
  return rings;
}

module.exports = { readHeader, readRings };
