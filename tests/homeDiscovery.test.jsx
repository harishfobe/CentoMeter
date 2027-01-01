// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import HomeDiscovery from "../src/components/HomeDiscovery";
import properties from "../src/data/properties.json";
const home = properties[0];
const builder = {
  ...properties[0],
  id: "builder-apt",
  seller: "Builder",
  mode: "BUY",
  type: "Apartment",
  title: "Builder Palm Residences",
};
const defaults = {
  items: [home, builder],
  city: "Coimbatore",
  saved: [],
  recent: [],
  onSave: vi.fn(),
  onOpen: vi.fn(),
  onBrowse: vi.fn(),
  priceUnit: "total",
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("renders the approved discovery sections using existing listing data", () => {
  render(<HomeDiscovery {...defaults} />);
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((el) => el.textContent),
  ).toEqual(["Suggested for you", "Spotlight", "Projects", "Most popular"]);
  expect(screen.getAllByText(home.title).length).toBeGreaterThan(0);
  expect(
    screen.queryByText(
      /most saved this week|verified developers|new launches/i,
    ),
  ).toBeNull();
});
it("reuses save and open actions and reflects the saved state across sections", () => {
  const app = render(<HomeDiscovery {...defaults} />);
  let suggested = screen.getByRole("region", { name: "Suggested properties" });
  fireEvent.click(
    within(suggested).getByRole("button", { name: "Save " + home.title }),
  );
  expect(defaults.onSave).toHaveBeenCalledWith(home.id);
  fireEvent.click(
    within(suggested).getByRole("button", { name: "View " + home.title }),
  );
  expect(defaults.onOpen).toHaveBeenCalledWith(home);
  app.rerender(<HomeDiscovery {...defaults} saved={[home.id]} />);
  suggested = screen.getByRole("region", { name: "Suggested properties" });
  expect(
    within(suggested)
      .getByRole("button", { name: "Unsave " + home.title })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(screen.getByText("Based on what you saved and viewed")).toBeTruthy();
});
it("retains section links to the separate property list", () => {
  render(<HomeDiscovery {...defaults} />);
  fireEvent.click(
    screen.getByRole("button", { name: "See all suggested for you" }),
  );
  expect(defaults.onBrowse).toHaveBeenCalledTimes(1);
});
it("hides projects for renters and gives empty results a recovery action", () => {
  const app = render(
    <HomeDiscovery {...defaults} items={[home]} mode="RENT" />,
  );
  expect(screen.queryByRole("heading", { name: "Projects" })).toBeNull();
  // A city with only projects shows those instead of an empty message.
  app.rerender(<HomeDiscovery {...defaults} items={[]} />);
  expect(screen.getByRole("heading", { name: "Projects" })).toBeTruthy();
  const onCities = vi.fn();
  app.rerender(
    <HomeDiscovery {...defaults} items={[]} city="Pune" onCities={onCities} />,
  );
  expect(
    screen.getByRole("heading", { name: "No properties in Pune yet" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Choose another city" }));
  expect(onCities).toHaveBeenCalledOnce();
  app.rerender(<HomeDiscovery {...defaults} items={[]} mode="RENT" />);
  expect(
    screen.getByRole("heading", { name: "No properties found" }),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Browse all properties" }),
  );
  expect(defaults.onBrowse).toHaveBeenCalledTimes(1);
});

it("keeps land unit prices consistent in Spotlight and popular rows", () => {
  const land = { ...home, type: "Land", price: 10000000, area: 4356 };
  render(<HomeDiscovery {...defaults} items={[land]} priceUnit="sqft" />);
  expect(
    within(
      screen.getByRole("region", { name: "Spotlight property" }),
    ).getByText("₹2,296/sq ft"),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("region", { name: "Popular properties" })
      .querySelector(".home-popular-copy strong").textContent,
  ).toBe("₹2,296/sq ft");
});
it("keeps the existing per-bed monthly rent label for PG listings", () => {
  const pg = {
    ...home,
    type: "PG",
    mode: "RENT",
    price: 30000,
    occupancy: "Sharing",
  };
  render(<HomeDiscovery {...defaults} items={[pg]} />);
  expect(
    within(
      screen.getByRole("region", { name: "Spotlight property" }),
    ).getByText("₹30,000/bed/month"),
  ).toBeTruthy();
});

it("ends Home with local agents, without a full-list footer or invented ratings", () => {
  const people = [
    {
      id: "local",
      name: "Local Expert",
      city: "Coimbatore",
      handle: "local.expert",
      avatar: "/agent-ananya.svg",
      specialties: [],
      responseTimeMins: 15,
      experienceYears: 3,
      closedDeals: 12,
      verified: true,
    },
    {
      id: "other",
      name: "Other City",
      city: "Chennai",
      handle: "other",
      avatar: "/agent-ananya.svg",
      specialties: [],
    },
  ];
  const onNavigate = vi.fn();
  const app = render(
    <HomeDiscovery
      {...defaults}
      agents={people}
      agentItems={[]}
      onNavigate={onNavigate}
    />,
  );
  const footer = screen.getByRole("region", { name: "Featured local agents" });
  expect(app.container.querySelector(".home-discovery").lastElementChild).toBe(
    footer,
  );
  expect(
    within(footer).getByRole("heading", { name: /Local Expert/ }),
  ).toBeTruthy();
  expect(screen.queryByText("Other City")).toBeNull();
  expect(
    within(footer).queryByText(/Customer ratings aren't available yet/),
  ).toBeNull();
  expect(within(footer).queryByText(/Local experts near you/)).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Browse all properties" }),
  ).toBeNull();
  fireEvent.click(within(footer).getByRole("button", { name: /View profile/ }));
  expect(onNavigate).toHaveBeenCalledWith("agent/local.expert");
});

it("lists whole developments and opens the project page", () => {
  const onNavigate = vi.fn();
  render(<HomeDiscovery {...defaults} onNavigate={onNavigate} />);
  const region = screen.getByRole("region", { name: "Property projects" });
  expect(within(region).getAllByRole("button", { name: /^View/ })).toHaveLength(
    3,
  );
  expect(
    within(region).getByRole("button", { name: "See all projects" }),
  ).toBeTruthy();
  fireEvent.click(
    within(region).getByRole("button", { name: /^View Green Meadows/ }),
  );
  expect(onNavigate).toHaveBeenCalledWith("project/prj-coimbatore-3");
});
