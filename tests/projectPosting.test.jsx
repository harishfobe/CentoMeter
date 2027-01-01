// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ProjectPage from "../src/components/ProjectPage";
import { addAmenity, buildProject, stepErrors } from "../src/lib/projectForm";
import {
  clearProjectDraft,
  readProjectDraft,
  saveProjectDraft,
} from "../src/lib/projectStore";
import { matchProjects } from "../src/lib/matchProjects";
import { projects } from "../src/data/projects";

vi.mock("../src/MapView", () => ({ default: () => null }));
afterEach(cleanup);

const form = {
  image: "villa",
  name: "Lake View",
  builder: "Test Homes",
  city: "Coimbatore",
  locality: "Peelamedu",
  point: [11.02, 77.0],
  status: "Under construction",
  possession: "Dec 2028",
  units: "40",
  land: "3",
  sizes: [
    {
      bhk: "2",
      on: true,
      min: "1500",
      max: "1666",
      price: "9000000",
      priceMax: "9900000",
    },
    { bhk: "3", on: true, min: "2000", max: "2400", price: "12000000" },
    { bhk: "4", on: false, min: "", max: "", price: "" },
    { bhk: "plot", on: false, min: "1200", max: "2400", price: "3000000" },
  ],
  approvals: ["RERA", "DTCP"],
  facts: { Floors: "Ground + 1", Water: "" },
  amenities: ["Park"],
  about: "",
  photos: ["data:image/jpeg;base64,AA=="],
  phone: "9876543210",
  whatsapp: "",
};

it("checks each step for what the project page needs", () => {
  for (let step = 0; step < 6; step++)
    expect(stepErrors(form, step)).toEqual({});
  const bad = {
    ...form,
    name: "",
    sizes: [{ bhk: "2", on: true, min: "900", max: "800", price: "5" }],
    photos: [],
    point: null,
    phone: "1",
  };
  expect(
    [0, 1, 2, 3, 4, 5].map((s) => Object.keys(stepErrors(bad, s))),
  ).toEqual([
    ["name"],
    ["max-2", "price-2"],
    [],
    ["photos"],
    ["point"],
    ["phone"],
  ]);
});
it("keeps a draft until it is cleared", () => {
  expect(saveProjectDraft(form, 3)).toBe("all");
  expect(readProjectDraft()).toMatchObject({
    step: 3,
    data: { name: "Lake View" },
  });
  clearProjectDraft();
  expect(readProjectDraft()).toBeNull();
});
it("builds a project the page and filters understand", () => {
  const p = buildProject(form, "prj-my-1");
  expect(p.status).toBe("Possession Dec 2028");
  expect(p.approvals).toEqual(["RERA"]);
  expect(p.facts).toEqual([["Floors", "Ground + 1"]]);
  render(<ProjectPage project={p} onBack={vi.fn()} onRemove={vi.fn()} />);
  expect(screen.getByText("3 BHK", { selector: "b" })).toBeTruthy();
  expect(screen.getByText("40 villas")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove project" })).toBeTruthy();
  expect(
    screen.getByText(
      "Lake View is a villa project by Test Homes in Peelamedu, Coimbatore, with 40 villas on 3 acres.",
    ),
  ).toBeTruthy();
  const titles = screen.getAllByRole("heading", { level: 2 });
  const names = titles.map((h) => h.textContent);
  expect(names.indexOf("About the project")).toBe(
    names.indexOf("Amenities") + 1,
  );
  const found = matchProjects([p, ...projects], {
    city: "Coimbatore",
    mode: "BUY",
    filters: { type: "Projects", projectType: "Villa", beds: "3" },
  });
  expect(found.map((x) => x.name)).toEqual(["Lake View", "Palm Enclave"]);
});
it("shows every detail entered in the form", () => {
  const p = buildProject({ ...form, about: "Near the lake" }, "prj-my-3");
  render(<ProjectPage project={p} onBack={vi.fn()} onRemove={vi.fn()} />);
  const rows = [...document.querySelectorAll("dl > div")].map((row) =>
    [...row.children].map((x) => x.textContent).join(": "),
  );
  expect(rows).toEqual(
    expect.arrayContaining([
      "Project type: Villa",
      "Builder: Test Homes",
      "Possession: Dec 2028",
      "Configuration: 2 & 3 BHK villas",
      "Total villas: 40",
      "Land area: 3 acres",
      "Floors: Ground + 1",
      "RERA approval: Claimed by builder",
    ]),
  );
  expect(screen.getByText("Near the lake")).toBeTruthy();
  expect(
    screen.getByText("Peelamedu, Coimbatore", { selector: "p" }),
  ).toBeTruthy();
  expect(screen.getByText("Posted today")).toBeTruthy();
});
it("keeps properties out when Projects is picked", () => {
  const names = matchProjects(projects, {
    city: "Coimbatore",
    mode: "BUY",
    filters: { type: "Projects", projectType: "Land" },
  }).map((p) => p.name);
  expect(names).toEqual(["Green Meadows"]);
});
it("shows one card for each BHK with its area and price range", () => {
  const p = buildProject(form, "prj-my-2");
  render(<ProjectPage project={p} onBack={vi.fn()} />);
  const cards = [
    ...screen.getByRole("list", { name: "Sizes and prices" }).children,
  ].map((card) => [...card.children].map((x) => x.textContent));
  expect(cards).toEqual([
    ["2 BHK", "Built-up area", "1,500 – 1,666 sq ft", "₹90L – ₹99L"],
    ["3 BHK", "Built-up area", "2,000 – 2,400 sq ft", "₹1.2Cr onwards"],
  ]);
  const sizes = [{ ...form.sizes[0], priceMax: "8000000" }];
  expect(stepErrors({ ...form, sizes }, 1)).toEqual({
    "priceMax-2": "Must not be below the minimum.",
  });
});
it("asks for at least one BHK, and gives plots one area range", () => {
  const sizes = form.sizes.map((s) => ({ ...s, on: false }));
  expect(stepErrors({ ...form, sizes }, 1)).toEqual({
    sizes: "Choose at least one BHK.",
  });
  const plots = { ...form, sizes, image: "land" };
  expect(stepErrors(plots, 1)).toEqual({});
  expect(buildProject(plots).options).toEqual([
    { label: "Plot", area: 1200, areaMax: 2400, price: 3000000 },
  ]);
});
it("adds typed amenities once and lists them last", () => {
  let amenities = addAmenity(form, "  mini   theatre ");
  expect(amenities).toEqual(["Park", "Mini theatre"]);
  amenities = addAmenity({ ...form, amenities }, "MINI THEATRE");
  amenities = addAmenity({ ...form, amenities }, "gym");
  expect(amenities).toEqual(["Park", "Mini theatre", "Gym"]);
  expect(buildProject({ ...form, amenities }).amenities).toEqual([
    "Gym",
    "Park",
    "Mini theatre",
  ]);
  for (let i = 0; i < 12; i++)
    amenities = addAmenity({ ...form, amenities }, `Extra ${i}`);
  expect(amenities).toHaveLength(12);
});
