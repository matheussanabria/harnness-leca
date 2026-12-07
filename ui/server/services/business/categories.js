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

/** Overture taxonomy to the same catalog. First matching rule wins. @type {[string, (basic: string, top: string) => boolean][]} */
const OVERTURE_RULES = [
  ["dentist", (b) => b.includes("dental") || b.includes("dentist")],
  ["health", (b, top) => top === "health_care" || /pharmacy|veterinar|hospital/.test(b)],
  ["car", (b) => /automotive|auto_|vehicle|gas_station|motorcycle|tire|car_/.test(b)],
  ["beauty", (b) => /beauty|wellness|gym|fitness/.test(b)],
  ["food", (b, top) => top === "food_and_drink" || b === "food_and_beverage_store"],
  ["education", (b, top) => top === "education" || b === "place_of_learning"],
  ["lodging", (_b, top) => top === "lodging"],
  ["finance", (b) => /financ|bank|insurance|accountant/.test(b)],
  ["retail", (b, top) => top === "shopping" || b.endsWith("_store")],
  ["services", (_b, top) => top === "services_and_business" || top === "lifestyle_services"],
];

/** @param {any} p Overture place properties @returns {string} category id */
function classifyOverture(p) {
  const basic = String(p?.basic_category || p?.taxonomy?.primary || "");
  const top = String(p?.taxonomy?.hierarchy?.[0] || "");
  return OVERTURE_RULES.find(([, match]) => match(basic, top))?.[0] || OTHER.id;
}

/** Temples, monuments, parks and geographic features are places, not businesses. @param {any} p */
function isOvertureBusiness(p) {
  const top = p?.taxonomy?.hierarchy?.[0];
  const basic = String(p?.basic_category || "");
  return top !== "cultural_and_historic" && top !== "geographic_entities" && !/worship|religious|(^|_)park$|playground/.test(basic);
}

/** @param {string | null | undefined} id */
function categoryLabel(id) {
  return (CATEGORIES.find((c) => c.id === id) || OTHER).label;
}

/** OpenStreetMap leisure and tourism mix businesses with parks and monuments: only these values are asked for. */
const ONLY_VALUES = {
  leisure: "fitness_centre|sports_centre|bowling_alley|amusement_arcade|dance|escape_game|adult_gaming_centre",
  tourism: "hotel|hostel|guest_house|motel|apartment|chalet|camp_site",
};

const list = () => [...CATEGORIES.map(({ id, label }) => ({ id, label })), OTHER];

module.exports = { CATEGORIES, classify, classifyOverture, isOvertureBusiness, categoryLabel, list, NOT_BUSINESS, BUSINESS_KEYS, ONLY_VALUES };
