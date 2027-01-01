import { agentListings, properties } from "../src/lib/catalog";
import { withPlotSize } from "../src/lib/plotSize";
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  buildPayload,
  changeContext,
  factors,
  toSqft,
  detailGroups,
  priceExtras,
  sizeFields,
  commercialTypes,
  validateDetails,
} from "../src/lib/postingFields";
const base = {
  intent: "SELL",
  type: "Apartment",
  seller: "Owner",
  area: "1200",
  areaUnit: "sq ft",
  price: "6800000",
  title: "",
  description: "",
  photos: [],
  shareDefault: { mode: "hidden", radiusM: 500 },
  city: "Coimbatore",
  locality: "Test locality",
  location: [11, 77],
  beds: "0",
};
test("Apartment preserves studio, carpet area, floor, balconies and zero maintenance", () => {
  const p = buildPayload({
    ...base,
    carpetArea: "900",
    floor: "5",
    totalFloors: "12",
    balconies: "2",
    baths: "2",
    maintenance: "0",
    propertyAge: "0",
  });
  assert.equal(p.beds, 0);
  assert.equal(p.carpetArea, 900);
  assert.equal(p.builtUpArea, 1200);
  assert.equal(p.maintenance, 0);
  assert.equal(p.propertyAge, 0);
});
test("Independent house keeps plot area distinct from built-up", () => {
  const p = buildPayload({
    ...base,
    type: "Independent House",
    area: "1800",
    plotArea: "2400",
    water: "Borewell",
    roadWidth: "30",
  });
  assert.equal(p.builtUpArea, 1800);
  assert.equal(p.plotArea, 2400);
  assert.equal(p.water, "Borewell");
  assert.equal(p.roadWidth, 30);
});
test("Rental villa carries community and house rules without sale-only values", () => {
  const p = buildPayload({
    ...base,
    type: "Villa",
    intent: "RENT",
    projectName: "Sunrise",
    community: "Gated",
    features: ["Security"],
    pets: "No",
    preferredTenant: "Family",
    condition: "Resale",
    ownershipType: "Freehold",
  });
  assert.equal(p.projectName, "Sunrise");
  assert.equal(p.pets, "No");
  assert.equal(p.preferredTenant, "Family");
  assert.ok(!("condition" in p));
  assert.ok(!("ownershipType" in p));
});
test("Agricultural land converts acres without bedroom/furnishing leakage", () => {
  const p = buildPayload({
    ...base,
    type: "Land",
    landType: "Agricultural",
    area: "1.2",
    areaUnit: "acres",
    furnishing: "Fully furnished",
  });
  assert.equal(p.area, 52272);
  assert.ok(!("beds" in p));
  assert.ok(!("furnishing" in p));
});
test("Plot area follows width and length when both are given", () => {
  const plot = {
    ...base,
    type: "Land",
    landType: "Residential",
    area: "5",
    areaUnit: "cents",
  };
  const p = buildPayload({ ...plot, width: "40", length: "62" });
  assert.deepEqual([p.area, p.width, p.length], [2480, 40, 62]);
  assert.equal(buildPayload({ ...plot, width: "40" }).area, 2178);
  const house = buildPayload({
    ...base,
    type: "Independent House",
    plotArea: "2400",
    width: "35",
    length: "57",
  });
  assert.equal(house.plotArea, 1995);
});
test("every sample plot agrees with its dimensions", () => {
  const plots = [...properties, ...agentListings].filter(
    (x) => x.type === "Land" && x.width && x.length,
  );
  assert.ok(plots.length > 10);
  for (const x of plots) assert.equal(x.area, x.width * x.length, x.id);
  const typed = { type: "Land", area: 1000 };
  assert.equal(withPlotSize(typed), typed);
});
test("every plot area unit is saved in sq ft", () => {
  const sqft = (areaUnit) =>
    Math.round(toSqft({ type: "Land", area: "1", areaUnit }) * 100) / 100;
  assert.deepEqual(
    Object.keys(factors).map(sqft),
    [435.6, 1, 9, 10.76, 2400, 43560, 107639.1],
  );
});
test("Commercial rental land never contains enclosed-space inputs", () => {
  const d = {
    ...base,
    type: "Commercial",
    subtype: "Land",
    intent: "RENT",
    furnishing: "Bare shell",
    floor: "Ground",
    washrooms: "1",
    carpetArea: "900",
  };
  const keys = detailGroups(d).flatMap((g) => g.fields.map((f) => f.key));
  for (const key of [
    "beds",
    "furnishing",
    "floor",
    "washrooms",
    "carpetArea",
  ]) {
    assert.ok(!keys.includes(key));
    assert.ok(!(key in buildPayload(d)));
  }
});
test("Rental office uses carpet area and keeps bare shell, washrooms and frontage", () => {
  const p = buildPayload({
    ...base,
    type: "Commercial",
    subtype: "Office Space",
    intent: "RENT",
    area: "650",
    furnishing: "Bare shell",
    washrooms: "1",
    frontage: "18",
    floor: "Ground",
    facilities: ["CCTV"],
  });
  assert.equal(p.area, 650);
  assert.equal(p.carpetArea, 650);
  assert.ok(!("builtUpArea" in p));
  assert.equal(p.furnishing, "Bare shell");
  assert.equal(p.washrooms, 1);
  assert.equal(p.frontage, 18);
});
test("Commercial building income is distinct from the asking price", () => {
  const p = buildPayload({
    ...base,
    type: "Commercial",
    subtype: "Building",
    price: "28000000",
    shopCount: "6",
    monthlyRent: "165000",
    floorsLabel: "G+2",
  });
  assert.equal(p.price, 28000000);
  assert.equal(p.monthlyRent, 165000);
  assert.equal(p.shopCount, 6);
  assert.deepEqual(commercialTypes(base), [
    "Building",
    "Office",
    "Shop",
    "Warehouse",
  ]);
});
test("PG preserves services and policies, excluding bedrooms/facing", () => {
  const p = buildPayload({
    ...base,
    type: "PG",
    intent: "RENT",
    occupancy: "Private room",
    bathroom: "Attached",
    meals: "Not included",
    housekeeping: "Included",
    electricity: "As per usage",
    noticePeriod: "1 month",
    services: ["Wi-Fi"],
    facing: "East",
  });
  assert.equal(p.occupancy, "Private room");
  assert.equal(p.bathroom, "Attached");
  assert.equal(p.meals, "Not included");
  assert.ok(!("beds" in p));
  assert.ok(!("facing" in p));
});
test("Switching type preserves valid price/location and clears invalid home fields", () => {
  const change = changeContext(
    {
      ...base,
      carpetArea: "900",
      floor: "5",
      balconies: "2",
      furnishing: "Fully furnished",
    },
    "type",
    "Land",
  );
  assert.equal(change.data.price, base.price);
  assert.deepEqual(change.data.location, base.location);
  assert.equal(change.data.area, "");
  assert.ok(!("floor" in change.data));
  assert.ok(change.notice.includes("cleared"));
});
test("Unknown and zero are distinct; dimensions, exact counts and carpet validate", () => {
  assert.ok(
    !("deposit" in buildPayload({ ...base, intent: "RENT", deposit: "" })),
  );
  assert.equal(
    buildPayload({ ...base, intent: "RENT", deposit: "0" }).deposit,
    0,
  );
  assert.ok(validateDetails({ ...base, beds: "2.5" }).beds);
  assert.ok(validateDetails({ ...base, carpetArea: "1300" }).carpetArea);
  assert.ok(
    validateDetails({ ...base, type: "Land", width: "40", length: "" }).length,
  );
  assert.ok(
    !validateDetails({ ...base, type: "PG", width: "40", length: "" }).length,
  );
});

test("no property type is asked the same question twice", () => {
  const types = [
    "Apartment",
    "Independent House",
    "Villa",
    "Land",
    "Commercial",
    "PG",
  ];
  for (const type of types)
    for (const intent of ["SELL", "RENT"])
      for (const subtype of ["Office space", "Shop", "Land"]) {
        const d = { type, intent, subtype, landType: "Residential" };
        const keys = [
          ...sizeFields(d),
          ...priceExtras(d),
          ...detailGroups(d).flatMap((group) => group.fields),
        ].map((field) => field.key);
        const repeated = keys.filter((key, i) => keys.indexOf(key) !== i);
        assert.deepEqual(repeated, [], [type, intent, subtype].join(" "));
      }
  for (const type of ["Apartment", "Independent House", "Villa", "Land"])
    assert.ok(
      detailGroups({ type, intent: "SELL" }).some((group) =>
        group.fields.some((field) => field.key === "facing"),
      ),
      type + " keeps facing",
    );
});
