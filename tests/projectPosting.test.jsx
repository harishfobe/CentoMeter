// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ProjectPage from "../src/components/ProjectPage";
import { buildProject, stepErrors } from "../src/lib/projectForm";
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
  sizes: [{ bhk: "3", size: "", area: "2000", price: "12000000" }],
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
    sizes: [{ bhk: "2", size: "", area: "", price: "5" }],
    photos: [],
    point: null,
    phone: "1",
  };
  expect(
    [0, 1, 2, 3, 4, 5].map((s) => Object.keys(stepErrors(bad, s))),
  ).toEqual([
    ["name"],
    ["area-0", "price-0"],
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
  expect(screen.getByText("3 BHK")).toBeTruthy();
  expect(screen.getByText("40 villas")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Remove this project" }),
  ).toBeTruthy();
  expect(screen.queryByText("About the project")).toBeNull();
  const found = matchProjects([p, ...projects], {
    city: "Coimbatore",
    mode: "BUY",
    filters: { type: "Projects", projectType: "Villa", beds: "3" },
  });
  expect(found.map((x) => x.name)).toEqual(["Lake View", "Palm Enclave"]);
});
it("keeps properties out when Projects is picked", () => {
  const names = matchProjects(projects, {
    city: "Coimbatore",
    mode: "BUY",
    filters: { type: "Projects", projectType: "Land" },
  }).map((p) => p.name);
  expect(names).toEqual(["Green Meadows"]);
});
it("shows one size as one figure, not a range", () => {
  render(
    <ProjectPage project={buildProject(form, "prj-my-2")} onBack={vi.fn()} />,
  );
  expect(screen.getByText("2,000 sq ft", { selector: "dd" })).toBeTruthy();
  expect(screen.queryByText(/₹1\.2Cr – ₹1\.2Cr/)).toBeNull();
});
