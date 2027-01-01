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
  const intent = screen.getByRole("group", { name: "Property intent" });
  expect(
    within(intent)
      .getAllByRole("button")
      .map((el) => el.textContent),
  ).toEqual(["Buy", "Rent"]);
  expect(
    screen.getByRole("group", { name: "Property type" }).children.length,
  ).toBe(7);
  fireEvent.click(screen.getByRole("button", { name: "Post Property" }));
  expect(
    await screen.findByRole("heading", { name: "Post property" }),
  ).toBeTruthy();
  expect(location.hash).toBe("#post");
});
it("opens every project from the Projects chip and its See all", async () => {
  for (const name of ["Projects", "See all projects"]) {
    location.hash = "#home";
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name }));
    await waitFor(() => expect(location.hash).toBe("#results"));
    expect(
      document.querySelectorAll("#property-results .pj-result"),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll("#property-results .pf-card"),
    ).toHaveLength(3);
    cleanup();
  }
});
it("opens the results page from the Home BUY and RENT tabs", async () => {
  render(<App />);
  expect(document.querySelector(".property-types-reveal")).toBeNull();
  expect(screen.queryByRole("group", { name: "Budget" })).toBeNull();
  const tabs = screen.getByRole("group", { name: "Property intent" });
  fireEvent.click(within(tabs).getByRole("button", { name: "Rent" }));
  await waitFor(() => expect(location.hash).toBe("#results"));
  expect(document.querySelector("#property-results")).toBeTruthy();
  expect(document.body.textContent).toMatch(/\/month/);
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
  const homes = document.querySelectorAll(".mx-results .property-copy");
  expect(homes.length).toBeGreaterThan(0);
  fireEvent.click(homes[0]);
  await waitFor(() => expect(location.hash).toMatch(/^#(property|agent)\//));
});
it("keeps chips off Home and shows the filter chip row on results", () => {
  const home = render(<App />);
  expect(screen.queryByRole("group", { name: "Budget" })).toBeNull();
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
  const count = app.container.querySelectorAll(
    ".mx-results .property-card",
  ).length;
  expect(count).toBeGreaterThan(0);
  act(() => mapCallbacks.bounds?.({ contains: () => false }));
  expect(
    app.container.querySelectorAll(".mx-results .property-card"),
  ).toHaveLength(count);
});

it("shows the Explore on Map card under the Post Property card", async () => {
  history.replaceState(null, "", "#home");
  render(<App />);
  expect(screen.queryByTestId("map")).toBeNull();
  const post = screen.getByRole("region", { name: "Have a Property to List?" });
  const map = screen.getByRole("region", { name: "Explore on Map" });
  expect(post.nextElementSibling).toBe(map);
  expect(within(map).getByText("Find properties around")).toBeTruthy();
  fireEvent.click(within(map).getByRole("button", { name: "Open Map" }));
  await waitFor(() => expect(location.hash).toBe("#map"));
});
it("shows the homes in a saved Map search and the saved homes", async () => {
  history.replaceState(null, "", "#map");
  render(<App />);
  fireEvent.click(document.querySelector(".mx-results .save-button"));
  fireEvent.click(screen.getByRole("button", { name: "Save search" }));
  fireEvent.click(
    within(screen.getByRole("dialog", { name: "Save this search" })).getByRole(
      "button",
      { name: "Save search" },
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Saved" }));
  const sheet = screen.getByRole("dialog", { name: "Saved" });
  const count = document.querySelectorAll(".mx-results .property-card").length;
  expect(
    within(sheet).getByRole("list", { name: "Homes in this search" }).children,
  ).toHaveLength(count);
  fireEvent.click(within(sheet).getByRole("tab", { name: "Saved homes (1)" }));
  const homes = within(sheet).getByRole("list", { name: "Saved homes" });
  expect(homes.children).toHaveLength(1);
  fireEvent.click(within(homes).getAllByRole("button", { name: /^View / })[0]);
  await waitFor(() => expect(location.hash).toMatch(/^#property\//));
});
