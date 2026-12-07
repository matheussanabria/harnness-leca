// EP-38.09: the scan takes every business of the area and each place is classified afterwards from its OSM tags.
const test = require("node:test");
const assert = require("node:assert/strict");
const { classify, categoryLabel, list } = require("../ui/server/services/business/categories");

test("38.09 CP-01: tags decide the category; the first matching rule wins", () => {
  assert.equal(classify({ amenity: "dentist" }), "dentist");
  assert.equal(classify({ healthcare: "dentist" }), "dentist");
  assert.equal(classify({ amenity: "pharmacy" }), "health");
  assert.equal(classify({ amenity: "cafe" }), "food");
  assert.equal(classify({ shop: "car_repair" }), "car");
  assert.equal(classify({ shop: "hairdresser" }), "beauty");
  assert.equal(classify({ shop: "clothes" }), "retail");
  assert.equal(classify({ office: "lawyer" }), "services");
  assert.equal(classify({ tourism: "hotel" }), "lodging");
});

test("38.09 CP-02: what matches nothing is Outros, never dropped", () => {
  assert.equal(classify({ leisure: "park" }), "other");
  assert.equal(classify({}), "other");
  assert.equal(classify(undefined), "other");
  assert.equal(categoryLabel("nope"), "Outros");
});

test("38.09: the catalog always ends with the fallback and has unique ids", () => {
  const ids = list().map((c) => c.id);
  assert.equal(ids.at(-1), "other");
  assert.equal(new Set(ids).size, ids.length);
});
