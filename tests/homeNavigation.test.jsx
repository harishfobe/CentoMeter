// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
const mapCallbacks = vi.hoisted(() => ({ bounds: null }));
vi.mock("../src/MapView", () => ({
  default: ({ onBounds }) => {
    mapCallbacks.bounds = onBounds;
    return <div data-testid="map" />;
  },
}));
vi.mock("../src/useListingStorage", () => ({
  default: () => ({
    drafts: [],
    ready: true,
    setDrafts: vi.fn(),
    saveListings: vi.fn(),
  }),
}));
vi.mock("../src/PostFlow", () => ({ default: () => <h1>Post property</h1> }));
vi.mock("../src/lib/locationAccess", async (original) => ({
  ...(await original()),
  restoreExactLocations: vi.fn().mockResolvedValue(),
}));
import App from "../src/App";
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "#home");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("uses Home/Map/Agents/Activity/Profile and opens the full map from its tab", async () => {
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(
    within(nav)
      .getAllByRole("button")
      .map((el) => el.textContent),
  ).toEqual(["Home", "Map", "Agents", "Activity", "Profile"]);
  expect(
    within(nav)
      .getByRole("button", { name: "Home" })
      .getAttribute("aria-current"),
  ).toBe("page");
  fireEvent.click(
    within(nav).getByRole("button", { name: "Map", exact: true }),
  );
  await waitFor(() => expect(location.hash).toBe("#map"));
  expect(document.querySelector(".map-explorer")).toBeTruthy();
  expect(screen.getByTestId("map")).toBeTruthy();
  expect(
    within(nav)
      .getByRole("button", { name: "Map", exact: true })
      .getAttribute("aria-current"),
  ).toBe("page");
  expect(screen.queryByRole("button", { name: "Explore full map" })).toBeNull();
  expect(
    screen.getByRole("button", { name: /results, show list$/ }),
  ).toBeTruthy();
  expect(screen.getByRole("tablist", { name: "Buy or rent" })).toBeTruthy();
  expect(screen.getByRole("group", { name: "Quick filters" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Save search" })).toBeTruthy();
});
it("adds SELL between BUY and RENT and opens the existing posting route", async () => {
  render(<App />);
  const tabs = screen.getByRole("tablist", { name: "Property intent" });
  expect(
    within(tabs)
      .getAllByRole("tab")
      .map((el) => el.textContent),
  ).toEqual(["BUY", "POST", "RENT"]);
  fireEvent.click(within(tabs).getByRole("tab", { name: "POST" }));
  expect(
    await screen.findByRole("heading", { name: "Post property" }),
  ).toBeTruthy();
  expect(location.hash).toBe("#post");
});
it("retains BUY and RENT filtering on Home", async () => {
  render(<App />);
  const tabs = screen.getByRole("tablist", { name: "Property intent" });
  const types = document.querySelector(".property-types-reveal");
  expect(types.getAttribute("data-expanded")).toBe("false");
  fireEvent.click(within(tabs).getByRole("tab", { name: "BUY" }));
  expect(types.getAttribute("data-expanded")).toBe("true");
  expect(screen.getByRole("region", { name: "Property type" })).toBeTruthy();
  fireEvent.click(within(tabs).getByRole("tab", { name: "RENT" }));
  expect(
    within(tabs)
      .getByRole("tab", { name: "RENT" })
      .getAttribute("aria-selected"),
  ).toBe("true");
  expect(types.getAttribute("data-expanded")).toBe("true");
  fireEvent.click(within(tabs).getByRole("tab", { name: "BUY" }));
  expect(types.getAttribute("data-expanded")).toBe("true");
  fireEvent.click(within(tabs).getByRole("tab", { name: "BUY" }));
  expect(types.getAttribute("data-expanded")).toBe("false");
  fireEvent.click(within(tabs).getByRole("tab", { name: "RENT" }));
  expect(
    within(tabs)
      .getByRole("tab", { name: "RENT" })
      .getAttribute("aria-selected"),
  ).toBe("true");
  expect(types.getAttribute("data-expanded")).toBe("true");
  fireEvent.click(within(tabs).getByRole("tab", { name: "RENT" }));
  expect(types.getAttribute("data-expanded")).toBe("false");
  fireEvent.click(within(tabs).getByRole("tab", { name: "BUY" }));
  expect(
    within(tabs)
      .getByRole("tab", { name: "BUY" })
      .getAttribute("aria-selected"),
  ).toBe("true");
  expect(types.getAttribute("data-expanded")).toBe("true");
});

it("opens the Map results list and returns to the map without changing route or tab", async () => {
  history.replaceState(null, "", "#map");
  render(<App />);
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  const head = screen.getByRole("button", { name: /results, show list$/ });
  expect(head.getAttribute("aria-expanded")).toBe("false");
  fireEvent.keyDown(head, { key: "Enter" });
  expect(location.hash).toBe("#map");
  expect(head.getAttribute("aria-expanded")).toBe("true");
  expect(document.querySelector(".map-explorer").dataset.mode).toBe("list");
  expect(screen.getByRole("region", { name: "Property list" })).toBeTruthy();
  expect(
    within(nav)
      .getByRole("button", { name: "Map", exact: true })
      .getAttribute("aria-current"),
  ).toBe("page");
  fireEvent.click(document.querySelector(".mx-mapbtn"));
  expect(location.hash).toBe("#map");
  expect(head.getAttribute("aria-expanded")).toBe("false");
  expect(document.querySelector(".map-explorer").dataset.mode).toBe("map");
});
it("opens a property's details page from the Map results list", async () => {
  history.replaceState(null, "", "#map");
  render(<App />);
  const homes = document.querySelectorAll(".mx-home .mx-open");
  expect(homes.length).toBeGreaterThan(0);
  fireEvent.click(homes[0]);
  await waitFor(() => expect(location.hash).toMatch(/^#(property|agent)\//));
});
it("keeps budget chips on Home and shows the filter chip row on results", () => {
  const home = render(<App />);
  expect(screen.getByRole("group", { name: "Budget" })).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Quick filters" })).toBeNull();
  home.unmount();
  history.replaceState(null, "", "#results");
  render(<App />);
  expect(screen.queryByRole("group", { name: "Budget" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Owner only" })).toBeNull();
  expect(screen.getByRole("button", { name: "Save search" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Sort properties" })).toBeTruthy();
  expect(screen.getByRole("group", { name: "Quick filters" })).toBeTruthy();
});
it("keeps the full property list off Home and ends with local agents", async () => {
  const app = render(<App />);
  expect(app.container.querySelector("#property-results")).toBeNull();
  expect(
    app.container
      .querySelector(".home-discovery")
      .lastElementChild.getAttribute("aria-label"),
  ).toBe("Featured local agents");
});

it("keeps every Map result in the list when the map area changes", () => {
  history.replaceState(null, "", "#map");
  const app = render(<App />);
  const count = app.container.querySelectorAll(".mx-home").length;
  expect(count).toBeGreaterThan(0);
  act(() => mapCallbacks.bounds?.({ contains: () => false }));
  expect(app.container.querySelectorAll(".mx-home")).toHaveLength(count);
});

it("keeps home discovery listings when the preview map area is empty", () => {
  history.replaceState(null, "", "#home");
  const app = render(<App />);
  const before = app.container.querySelectorAll(
    ".home-discovery .property-card",
  ).length;
  expect(before).toBeGreaterThan(0);
  act(() => mapCallbacks.bounds({ contains: () => false }));
  expect(
    app.container.querySelectorAll(".home-discovery .property-card"),
  ).toHaveLength(before);
  expect(
    screen.queryByRole("button", {
      name: /No properties in this view/,
    }),
  ).toBeNull();
});
it("shows the homes in a saved Map search and the saved homes", async () => {
  history.replaceState(null, "", "#map");
  render(<App />);
  fireEvent.click(document.querySelector(".mx-home .mx-heart"));
  fireEvent.click(screen.getByRole("button", { name: "Save search" }));
  fireEvent.click(
    within(screen.getByRole("dialog", { name: "Save this search" })).getByRole(
      "button",
      { name: "Save search" },
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Saved" }));
  const sheet = screen.getByRole("dialog", { name: "Saved" });
  const count = document.querySelectorAll(".mx-home").length;
  expect(
    within(sheet).getByRole("list", { name: "Homes in this search" }).children,
  ).toHaveLength(count);
  fireEvent.click(within(sheet).getByRole("tab", { name: "Saved homes (1)" }));
  const homes = within(sheet).getByRole("list", { name: "Saved homes" });
  expect(homes.children).toHaveLength(1);
  fireEvent.click(within(homes).getAllByRole("button", { name: /^View / })[0]);
  await waitFor(() => expect(location.hash).toMatch(/^#property\//));
});
