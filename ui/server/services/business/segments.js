// @ts-check
// Segment catalog of the pilot (EP-38.00, decision 2): each segment maps to OpenStreetMap tag filters.
// The final pilot segment is chosen from the 38.01 sample; adding one is one line here.
/** @type {Record<string, { label: string, tags: [string, string][] }>} */
const SEGMENTS = {
  dentist: { label: "Clínicas odontológicas", tags: [["amenity", "dentist"], ["healthcare", "dentist"]] },
  restaurant: { label: "Restaurantes", tags: [["amenity", "restaurant"]] },
  car_repair: { label: "Oficinas mecânicas", tags: [["shop", "car_repair"], ["amenity", "car_repair"]] },
};

module.exports = { SEGMENTS };
