import { expect, it } from "vitest";
import { matchProjects } from "../src/lib/matchProjects";
import { projects } from "../src/data/projects";

const names = (extra = {}, filters = {}) =>
  matchProjects(projects, {
    city: "Coimbatore",
    mode: "BUY",
    filters,
    ...extra,
  }).map((p) => p.name);

it("shows the city's projects for a plain buy search only", () => {
  expect(names()).toHaveLength(3);
  expect(names({ mode: "RENT" })).toEqual([]);
  expect(names({ agentPicks: true })).toEqual([]);
});
it("follows type, budget, bedrooms, approval and search text", () => {
  expect(names({}, { type: "Land" })).toEqual(["Green Meadows"]);
  expect(names({}, { type: "Villa" })).toEqual(["Palm Enclave"]);
  expect(names({}, { max: 6000000 })).toEqual([
    "Skyline Residences",
    "Green Meadows",
  ]);
  expect(names({}, { beds: "2" })).toEqual([
    "Skyline Residences",
    "Palm Enclave",
  ]);
  expect(names({}, { feature: "DTCP Approved" })).toEqual(["Green Meadows"]);
  expect(names({ query: "Peelamedu" })).toEqual(["Skyline Residences"]);
  expect(names({}, { furnishing: "Furnished" })).toEqual([]);
});
