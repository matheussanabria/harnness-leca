// @ts-check
// Geometry helpers of the location engine (EP-38.03, ADR-028): SQLite has no spatial index, so a radius query is a
// bounding box on indexed latitude and longitude followed by the exact great-circle distance.
const EARTH_RADIUS_M = 6371008.8;
const rad = (/** @type {number} */ deg) => (deg * Math.PI) / 180;

/**
 * Great-circle distance in meters (haversine).
 * @param {{ lat: number, lon: number }} a
 * @param {{ lat: number, lon: number }} b
 */
function distanceM(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Smallest box that contains the circle. Longitude is not wrapped at the antimeridian (out of scope for the pilot).
 * @param {{ lat: number, lon: number }} center
 * @param {number} radiusM
 */
function bboxOf(center, radiusM) {
  const dLat = (radiusM / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLon = dLat / Math.max(0.01, Math.cos(rad(center.lat)));
  return { south: center.lat - dLat, north: center.lat + dLat, west: center.lon - dLon, east: center.lon + dLon };
}

module.exports = { distanceM, bboxOf, EARTH_RADIUS_M };
