import { expect, it } from "vitest";
import {
  buildApartmentDetailRows,
  buildHouseVillaFacts,
  buildRentApartmentDetailRows,
  buildRentIndependentHouseDetailRows,
  buildRentVillaDetailRows,
  houseBathroomsLabel,
} from "../src/HouseVillaDetails";

const home = { type: "Apartment", mode: "BUY", beds: 3, area: 1200 };
const builders = [
  buildApartmentDetailRows,
  buildRentApartmentDetailRows,
  buildRentIndependentHouseDetailRows,
  buildRentVillaDetailRows,
];

it("leaves bathrooms out when the owner gave no number", () => {
  for (const baths of [0, "0", null, undefined, ""])
    expect(houseBathroomsLabel({ baths })).toBeNull();
  for (const build of builders) {
    const shown = (baths) =>
      build({ ...home, baths }).find((r) => r.label === "Bathrooms")?.value ??
      null;
    expect(shown(0)).toBeNull();
    expect(shown(2)).toBe("2");
  }
  const facts = (baths) =>
    buildHouseVillaFacts({ ...home, type: "Villa", baths }).map(([k]) => k);
  expect(facts(0)).not.toContain("Baths");
  expect(facts(2)).toContain("Baths");
});
