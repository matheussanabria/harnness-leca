// @ts-check
// Category catalog of the location engine. The scan fetches every named business in the area (no category in the
// query); each place is classified afterwards from its OpenStreetMap tags. First matching rule wins; what matches
// nothing is "other". Adding a category is one entry here.
/** @type {{ id: string, label: string, match: (t: Record<string, string>) => boolean }[]} */
const CATEGORIES = [
  { id: "dentist", label: "Clínicas odontológicas", match: (t) => t.amenity === "dentist" || t.healthcare === "dentist" },
  { id: "health", label: "Saúde e farmácias", match: (t) => ["clinic", "doctors", "hospital", "pharmacy", "veterinary"].includes(t.amenity) || (!!t.healthcare && t.healthcare !== "dentist") || t.shop === "chemist" },
  { id: "food", label: "Restaurantes e bares", match: (t) => ["restaurant", "fast_food", "cafe", "bar", "pub", "ice_cream", "food_court"].includes(t.amenity) || ["bakery", "butcher", "confectionery"].includes(t.shop) },
  { id: "car", label: "Automotivo", match: (t) => ["car_repair", "car_wash", "fuel", "car_rental"].includes(t.amenity) || ["car_repair", "car", "car_parts", "tyres", "motorcycle"].includes(t.shop) },
  { id: "beauty", label: "Beleza e bem-estar", match: (t) => ["hairdresser", "beauty", "massage", "tattoo", "cosmetics"].includes(t.shop) || t.leisure === "fitness_centre" || t.leisure === "sports_centre" },
  { id: "education", label: "Educação", match: (t) => ["school", "kindergarten", "language_school", "driving_school", "music_school", "college", "university"].includes(t.amenity) },
  { id: "lodging", label: "Hospedagem", match: (t) => ["hotel", "hostel", "guest_house", "motel", "apartment"].includes(t.tourism) },
  { id: "finance", label: "Finanças", match: (t) => ["bank", "atm", "bureau_de_change"].includes(t.amenity) || ["insurance", "financial", "accountant"].includes(t.office) },
  { id: "retail", label: "Comércio", match: (t) => !!t.shop },
  { id: "services", label: "Serviços e escritórios", match: (t) => !!t.office || !!t.craft || ["post_office", "coworking_space", "laundry"].includes(t.amenity) },
];
const OTHER = { id: "other", label: "Outros" };

/** Amenity values that are street furniture, not businesses: left out of the query. */
const NOT_BUSINESS = "bench|parking|parking_space|parking_entrance|bicycle_parking|waste_basket|waste_disposal|recycling|toilets|shelter|drinking_water|post_box|telephone|vending_machine|bicycle_rental|charging_station|fountain|clock|grave_yard|place_of_worship|bus_station|taxi|motorcycle_parking|loading_dock";
/** Tag keys that mark a place as a business candidate. */
const BUSINESS_KEYS = ["shop", "amenity", "office", "craft", "healthcare", "tourism", "leisure"];

/** @param {Record<string, string> | undefined} tags @returns {string} category id */
function classify(tags) {
  const t = tags || {};
  return (CATEGORIES.find((c) => c.match(t)) || OTHER).id;
}

/** @param {string | null | undefined} id */
function categoryLabel(id) {
  return (CATEGORIES.find((c) => c.id === id) || OTHER).label;
}

const list = () => [...CATEGORIES.map(({ id, label }) => ({ id, label })), OTHER];

module.exports = { CATEGORIES, classify, categoryLabel, list, NOT_BUSINESS, BUSINESS_KEYS };
