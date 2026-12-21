import { describe, expect, it } from "vitest";
import {
  activeFilters,
  filterDefaults,
  matches,
  retainFilters,
  splitAreas,
} from "../src/Discovery";
import {
  activeBudget,
  applyBudget,
  budgetBandsFor,
} from "../src/budgetFilters";

describe("budget chips", () => {
  it("toggles a buy band on the shared min and max fields", () => {
    const band = { id: "under-50l", label: "Under ₹50L", min: 0, max: 5000000 };
    const on = applyBudget(filterDefaults, band, "BUY");
    expect(on).toMatchObject({ min: 0, max: 5000000, pricePer: "" });
    expect(activeBudget(on, "BUY")?.id).toBe("under-50l");
    expect(applyBudget(on, band, "BUY")).toMatchObject({
      min: 0,
      max: 0,
      pricePer: "",
    });
  });

  it("matches land rates per cent and zero brokerage only when asked", () => {
    const plot = {
      type: "Land",
      mode: "BUY",
      price: 7549250,
      area: 2460,
      seller: "Owner",
      brokerage: 0,
      features: ["Road access", "DTCP Approved"],
    };
    expect(
      matches(plot, {
        ...filterDefaults,
        type: "Land",
        max: 1500000,
        pricePer: "cent",
      }),
    ).toBe(true);
    expect(
      matches(plot, {
        ...filterDefaults,
        type: "Land",
        min: 2500000,
        pricePer: "cent",
      }),
    ).toBe(false);
    expect(
      matches(
        {
          ...plot,
          type: "Apartment",
          mode: "RENT",
          price: 20000,
          brokerage: 0,
        },
        { ...filterDefaults, brokerage: "None" },
      ),
    ).toBe(true);
    expect(
      matches(
        {
          ...plot,
          type: "Apartment",
          mode: "RENT",
          price: 20000,
          brokerage: 5000,
        },
        { ...filterDefaults, brokerage: "None" },
      ),
    ).toBe(false);
  });
});

describe("multi-area search", () => {
  const home = (locality) => ({
    id: locality,
    type: "Apartment",
    mode: "BUY",
    price: 5000000,
    locality,
  });
  it("matches homes in any picked area or nearby area", () => {
    const f = {
      ...filterDefaults,
      localities: "RS Puram|Peelamedu",
      nearAreas: "Race Course",
    };
    expect(matches(home("RS Puram"), f)).toBe(true);
    expect(matches(home("Peelamedu"), f)).toBe(true);
    expect(matches(home("Race Course"), f)).toBe(true);
    expect(matches(home("Gandhipuram"), f)).toBe(false);
    expect(matches(home("Gandhipuram"), filterDefaults)).toBe(true);
  });
  it("keeps picked areas when the property type changes", () => {
    const next = retainFilters(
      {
        ...filterDefaults,
        localities: "RS Puram",
        areaRadius: 5,
        nearAreas: "Race Course",
      },
      "Villa",
    );
    expect(splitAreas(next.localities)).toEqual(["RS Puram"]);
    expect(next.areaRadius).toBe(5);
    expect(next.nearAreas).toBe("Race Course");
  });
  it("does not count the computed nearby areas as a separate filter", () => {
    const active = activeFilters({
      ...filterDefaults,
      localities: "RS Puram",
      nearAreas: "Race Course",
    }).map(([key]) => key);
    expect(active).toEqual(["localities"]);
  });
});

describe("multi-pick details and total land budget", () => {
  const base = { ...filterDefaults, type: "All" };
  it("matches a listing when any picked detail fits", () => {
    const north = { type: "Land", facing: "North", price: 1, area: 1 };
    const east = { type: "Land", facing: "East", price: 1, area: 1 };
    const south = { type: "Land", facing: "South", price: 1, area: 1 };
    const f = { ...base, facing: "North|East" };
    expect(matches(north, f)).toBe(true);
    expect(matches(east, f)).toBe(true);
    expect(matches(south, f)).toBe(false);
  });
  it("land budget bands use the total price", () => {
    expect(budgetBandsFor("BUY", "Land").every((b) => !b.pricePer)).toBe(true);
  });
});

describe("PG gender filter", () => {
  const pg = (gender) => ({ type: "PG", gender, price: 1, area: 1 });
  it("matches any picked gender option", () => {
    const f = {
      ...filterDefaults,
      type: "PG",
      gender: "Female|Couple friendly",
    };
    expect(matches(pg("Female"), f)).toBe(true);
    expect(matches(pg("Couple friendly"), f)).toBe(true);
    expect(matches(pg("Male"), f)).toBe(false);
  });
});

describe("multi property type and listed by", () => {
  const home = (type, seller) => ({ type, seller, price: 1, area: 1 });
  it("matches any picked type and any picked seller", () => {
    const f = { ...filterDefaults, type: "Land|Villa", seller: "Owner|Agent" };
    expect(matches(home("Land", "Owner"), f)).toBe(true);
    expect(matches(home("Villa", "Agent"), f)).toBe(true);
    expect(matches(home("Apartment", "Owner"), f)).toBe(false);
    expect(matches(home("Land", "Owner"), { ...f, seller: "Agent" })).toBe(
      false,
    );
  });
});
