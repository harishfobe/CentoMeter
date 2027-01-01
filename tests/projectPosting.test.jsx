// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ProjectPage from "../src/components/ProjectPage";
import { buildProject, projectErrors } from "../src/components/ProjectPostForm";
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

it("asks for everything the project page shows", () => {
  expect(projectErrors(form)).toEqual([]);
  expect(
    projectErrors({ ...form, name: "", photos: [], phone: "1" }),
  ).toHaveLength(3);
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
