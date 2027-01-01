// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ProjectPage from "../src/components/ProjectPage";
import { projects } from "../src/data/projects";

vi.mock("../src/MapView", () => ({ default: () => null }));
afterEach(cleanup);

const byId = (id) => projects.find((p) => p.id === id);

it("shows sizes, BHK and RERA for apartments and villas", () => {
  for (const id of ["prj-coimbatore-1", "prj-coimbatore-2"]) {
    render(<ProjectPage project={byId(id)} onBack={vi.fn()} />);
    expect(screen.getByText("2 BHK")).toBeTruthy();
    expect(screen.getByText("3 BHK")).toBeTruthy();
    expect(screen.getByText("RERA approved")).toBeTruthy();
    expect(screen.queryByText("DTCP approved")).toBeNull();
    expect(screen.getByLabelText("EMI calculator")).toBeTruthy();
    cleanup();
  }
});
it("shows DTCP and RERA for plots and opens a similar project", () => {
  const onOpen = vi.fn();
  const other = byId("prj-coimbatore-1");
  render(
    <ProjectPage
      project={byId("prj-coimbatore-3")}
      similar={[other]}
      onOpen={onOpen}
      onBack={vi.fn()}
    />,
  );
  expect(screen.getByText("DTCP approved")).toBeTruthy();
  expect(screen.getByText("Listed by builder")).toBeTruthy();
  expect(screen.getByText("RERA approved")).toBeTruthy();
  expect(screen.getByText("1,200 – 2,400 sq ft")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Open " + other.name }));
  expect(onOpen).toHaveBeenCalledWith(other);
});
it("books a visit and shows the builder without a made-up number", () => {
  const onVisit = vi.fn();
  render(
    <ProjectPage
      project={byId("prj-coimbatore-1")}
      onVisit={onVisit}
      onBack={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Book a site visit" }));
  expect(onVisit).toHaveBeenCalledWith(
    expect.objectContaining({ id: "prj-coimbatore-1", isProject: true }),
  );
  expect(screen.getByText("Listed by builder")).toBeTruthy();
  expect(screen.getByRole("region", { name: "Contact listing" })).toBeTruthy();
  expect(document.querySelector('a[href^="tel:"]')).toBeNull();
});
