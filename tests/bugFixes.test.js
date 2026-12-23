import { mergeSaved } from "../src/lib/useBackendBridge";
import { describe, expect, it } from "vitest";
import { parseQuickSearch } from "../src/SearchDiscovery";
import { closedLabel, isSampleListing } from "../src/listingPresentation";
import { propertyHotspots } from "../src/PropertyContact";
import {
  areaProblem,
  priceProblem,
  validateDetails,
} from "../src/lib/postingFields";

const home = { intent: "SELL", type: "Apartment", area: 1200, seller: "Owner" };

describe("quick search", () => {
  const parse = (text, mode = "BUY") =>
    parseQuickSearch(text, ["RS Puram"], mode);
  it("reads BHK, budget and Rent", () => {
    expect(parse("2 bhk under 1 cr")).toMatchObject({ beds: "2", max: 1e7 });
    expect(parse("rent 2 bhk")).toMatchObject({ beds: "2", intent: "RENT" });
    expect(parse("PG")).toMatchObject({ type: "PG", intent: "RENT" });
    expect(parse("plot below 70L", "RENT")).toMatchObject({
      type: "Land",
      intent: "BUY",
      max: 7000000,
    });
  });
  it("leaves lone areas, types and landmarks to the suggestions", () => {
    for (const text of ["RS Puram", "villa", "landmark", "zzzz"])
      expect(parse(text)).toBeNull();
  });
});

describe("posting limits", () => {
  it("rejects slips and accepts normal values", () => {
    const errors = validateDetails({
      ...home,
      beds: 1200,
      carParking: 1200,
      floor: "Test floor",
    });
    expect(Object.keys(errors).sort()).toEqual(["beds", "carParking", "floor"]);
    expect(
      validateDetails({ ...home, beds: 3, carParking: 1, floor: "Ground" }),
    ).toEqual({});
    expect(priceProblem({ intent: "SELL", price: 1 })).toMatch(/10,000/);
    expect(priceProblem({ intent: "RENT", price: 18000 })).toBe("");
    expect(areaProblem({ ...home, area: 1 })).toMatch(/20 sq ft/);
    expect(areaProblem(home)).toBe("");
  });
  it("checks how the number of floors is written", () => {
    const villa = { ...home, type: "Villa", beds: 3 };
    for (const floorsLabel of ["G", "G+1", "G + 2", "2", "2 floors"])
      expect(validateDetails({ ...villa, floorsLabel })).toEqual({});
    expect(
      validateDetails({ ...villa, floorsLabel: "many" }).floorsLabel,
    ).toBeTruthy();
  });
});

it("labels sold and rented listings", () => {
  expect(closedLabel({ status: "sold" })).toBe("Sold");
  expect(closedLabel({ status: "rented" })).toBe("Rented");
  expect(closedLabel({ status: "under-offer" })).toBe("");
});

it("never shows example places on a listing someone posted", () => {
  const at = { lat: 11, lng: 76.9 };
  expect(isSampleListing({ id: 1797969904440 })).toBe(false);
  expect(propertyHotspots({ id: 1797969904440, ...at })).toEqual([]);
  expect(propertyHotspots({ id: "p1", ...at }).length).toBeGreaterThan(0);
});

describe("saved properties", () => {
  it("keeps a removed property removed after signing in again", () => {
    // Removed here since the last sync, although the server still has it.
    expect(mergeSaved(["a", "b"], ["a"], ["a", "b"])).toEqual(["a"]);
    // Removed on another device.
    expect(mergeSaved(["a"], ["a", "b"], ["a", "b"])).toEqual(["a"]);
    // Saved here, and saved on another device.
    expect(mergeSaved(["a", "c"], ["a", "d"], ["a"])).toEqual(["a", "c", "d"]);
    // First sign-in: nothing is lost.
    expect(mergeSaved(["a"], ["b"])).toEqual(["a", "b"]);
  });
});
