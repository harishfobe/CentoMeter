import { test, expect } from "@playwright/test";
import { addPhoto, dropPin, fillPrice, goOn } from "./posting-helpers.js";
import fs from "node:fs/promises";
const shots = "artifacts/repo-audit";
async function openAgentDashboard(page) {
  // The app writes its own session as it starts; seed only after that.
  await expect(page.locator("main button").first()).toBeAttached();
  await page.evaluate(() => {
    const saved = JSON.parse(
      localStorage.getItem("centometer-session") || "{}",
    );
    localStorage.setItem(
      "centometer-session",
      JSON.stringify({
        signedIn: true,
        role: "agent",
        profile: saved.profile || {
          name: "Aarav Sharma",
          email: "aarav@example.com",
          phone: "",
        },
      }),
    );
  });
  // Reload the app so the newly seeded login is reflected in React state.
  await page.goto("/?agent-test=1#agent-dashboard");
}
async function shot(page, info, name) {
  // Finish finite entrance animations before recording the settled interface.
  await page.evaluate(async () => {
    const finite = document.getAnimations().filter(
      (animation) =>
        animation.effect?.getComputedTiming().iterations !== Infinity &&
        animation.playState !== "paused" &&
        (!(animation.effect?.target instanceof Element) ||
          animation.effect.target.checkVisibility({
            contentVisibilityAuto: true,
          })),
    );
    await Promise.allSettled(finite.map((animation) => animation.finished));
  });
  await fs.mkdir(shots, { recursive: true });
  await page.screenshot({ path: `${shots}/${info.project.name}-${name}.png` });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test.beforeEach(async ({ page }) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
});
test("browse, property filters, save, and Finder filters remain usable", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#results");
  await page
    .getByRole("group", { name: "Quick filters" })
    .getByRole("button", { name: "Budget" })
    .click();
  await page.getByRole("button", { name: "Under ₹50L" }).click();
  await page.getByRole("button", { name: "Show properties" }).click();
  const activeFilters = page.getByRole("region", { name: "Active filters" });
  await expect(
    activeFilters.getByRole("button", { name: /Under ₹50L/ }),
  ).toBeVisible();
  await activeFilters.getByRole("button", { name: "Clear all" }).click();
  await expect(activeFilters).toHaveCount(0);
  await page.getByRole("button", { name: "Open search" }).click();
  await expect(page).toHaveURL(/#search/);
  const searchPage = page.getByRole("region", {
    name: /Refine search in /,
  });
  await expect(
    searchPage.getByRole("heading", { name: "Search", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".explore-heading")).toHaveCount(0);
  await expect(page.locator(".bottom-nav")).toHaveCount(0);
  const areas = searchPage.getByRole("group", { name: /Localities in / });
  await expect(areas.getByRole("checkbox", { name: "RS Puram" })).toBeVisible();
  const searchBox = searchPage.getByRole("combobox", {
    name: "Search by locality, landmark or project",
  });
  await searchBox.fill("Puram");
  const suggestions = searchPage.getByRole("listbox", {
    name: "Search suggestions",
  });
  await expect(suggestions).toBeVisible();
  const suggestionBox = await suggestions.boundingBox();
  const fieldBox = await searchBox.boundingBox();
  expect(suggestionBox.y).toBeGreaterThan(fieldBox.y);
  await suggestions.getByRole("option", { name: /^RS Puram/ }).click();
  await expect(searchBox).toHaveValue("");
  await expect(
    searchPage.getByRole("button", { name: "Remove RS Puram" }),
  ).toBeVisible();
  await expect(
    areas.getByRole("checkbox", { name: "RS Puram" }),
  ).toHaveAttribute("aria-checked", "true");
  await areas.getByRole("checkbox", { name: "Peelamedu" }).click();
  await expect(
    searchPage.getByRole("radiogroup", { name: "Search distance" }),
  ).toBeVisible();
  const propertyCarousel = searchPage.getByRole("list", {
    name: /Suggested properties in /,
  });
  await expect(
    propertyCarousel.getByRole("button", { name: /View / }).first(),
  ).toBeVisible();
  const intent = searchPage.getByRole("tablist", { name: "Buy or rent" });
  await expect(intent.getByRole("tab", { name: "Buy" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const typeGroup = searchPage.getByRole("group", {
    name: /Property types|Rental property types/,
  });
  const apartment = typeGroup.getByRole("button", {
    name: "Apartment / Flat",
  });
  await apartment.click();
  await expect(
    searchPage.getByRole("group", { name: "Bedrooms" }),
  ).toBeVisible();
  await expect(
    searchPage.getByLabel("Minimum total price (₹)", { exact: true }),
  ).toBeVisible();
  await apartment.click();
  await expect(typeGroup.getByRole("button", { pressed: true })).toHaveCount(0);
  await intent.getByRole("tab", { name: "Rent" }).click();
  await expect(intent.getByRole("tab", { name: "Rent" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await apartment.click();
  await expect(
    searchPage.getByRole("group", { name: "Pets allowed" }),
  ).toBeVisible();
  await expect(
    searchPage.getByLabel("Minimum rent (₹)", { exact: true }),
  ).toBeVisible();
  await intent.getByRole("tab", { name: "Buy" }).click();
  await searchPage.getByRole("button", { name: "Reset all filters" }).click();
  await expect(searchBox).toHaveValue("");
  await expect(typeGroup.getByRole("button", { pressed: true })).toHaveCount(0);
  await expect(
    searchPage.getByRole("button", { name: /^Remove / }),
  ).toHaveCount(0);
  await apartment.click();
  await searchPage
    .getByLabel("Minimum total price (₹)", { exact: true })
    .fill("1000");
  await searchPage.getByRole("button", { name: /^Show .*propert/i }).click();
  await expect(page).toHaveURL(/#results/);
  const card = page.locator(".property-card").first();
  const title = (
    await card.locator(".property-image").getAttribute("aria-label")
  ).replace(/^View /, "");
  await card.locator(".save-button").click();
  await expect(card.locator(".save-button")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page
    .locator(".bottom-nav")
    .getByRole("button", { name: "Activity", exact: true })
    .click();
  const activity = page.locator(".activity-page");
  await expect(activity).toBeVisible();
  await expect(
    activity.getByRole("button", { name: "Unsave " + title }),
  ).toBeVisible();
  await shot(page, info, "saved");
  await page
    .locator(".bottom-nav")
    .getByRole("button", { name: "Agents", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Find your local expert" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Filters, 0 active" }).click();
  const sheet = page.getByRole("dialog", { name: "Filters", exact: true });
  await sheet.getByRole("button", { name: "Coimbatore", exact: true }).click();
  await sheet.getByRole("button", { name: "English", exact: true }).click();
  await sheet.getByRole("switch", { name: "Verified only" }).check();
  await shot(page, info, "finder-filters");
  await sheet.getByRole("button", { name: /Show \d+ agents?/ }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "Clear all", exact: true }).click();
  await expect(page.locator(".agent-grid .agent-card")).toHaveCount(8);
  await shot(page, info, "finder");
  expect(errors).toEqual([]);
});
test("a sample listing can be posted, reopened, and edited without losing data", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem("centometer-session"))
      localStorage.setItem(
        "centometer-session",
        JSON.stringify({
          signedIn: true,
          role: "user",
          profile: {
            name: "Audit owner",
            email: "owner@example.com",
            phone: "9000000000",
          },
        }),
      );
  });
  await page.goto("/#post");
  const flow = page.locator(".post-flow");
  await flow
    .getByRole("button", { name: "Apartment / Flat", exact: true })
    .click();
  await goOn(flow);
  await fillPrice(flow, { price: 7500000, area: 1200 });
  await goOn(flow);
  await flow.getByLabel("Bedrooms / BHK").fill("3");
  await goOn(flow);
  await addPhoto(flow);
  await goOn(flow);
  await dropPin(page, flow);
  await expect(
    flow.getByLabel("Locality / village", { exact: true }),
  ).toHaveValue("Kovilpalayam");
  await page
    .getByRole("button", { name: "Review listing", exact: true })
    .click();
  await page.getByLabel("Contact name", { exact: true }).fill("Audit owner");
  await page.getByLabel("Phone number", { exact: true }).fill("9000000000");
  await shot(page, info, "post-review");
  await page.getByRole("button", { name: "Save listing", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Listing saved" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("centometer-listings") || "[]")
            .length,
      ),
    )
    .toBe(1);
  await page.getByRole("button", { name: "Back to exploring" }).click();
  await page
    .locator(".bottom-nav")
    .getByRole("button", { name: "Profile", exact: true })
    .click();
  await page.getByRole("button", { name: "My listings" }).click();
  const manager = page.getByRole("dialog", { name: "Your listings" });
  await manager
    .getByRole("button", { name: "Edit listing", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Listing title", { exact: true })
    .fill("Audited edited home");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Review listing", exact: true })
    .click();
  await page.getByRole("button", { name: "Save listing", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Listing saved" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("centometer-listings") || "[]").map(
          (x) => x.title,
        ),
      ),
    )
    .toEqual(["Audited edited home"]);
  await shot(page, info, "post-edited");
  expect(errors).toEqual([]);
});
test("location request, approval, buyer activity and site-visit decision reach both sides", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#agent/ananya.rao?l=al4");
  await expect(page).toHaveURL(/#property\/al4$/);
  await expect(page.locator(".detail-page")).toBeVisible();
  await page
    .getByRole("button", { name: "Request location", exact: true })
    .click();
  const request = page.getByRole("dialog", {
    name: "Request location",
    exact: true,
  });
  await request.getByLabel("Name", { exact: true }).fill("Audit buyer");
  await request.getByLabel("Phone number", { exact: true }).fill("9000000000");
  await request.getByRole("checkbox").check();
  await request.getByRole("button", { name: "Send request" }).click();
  await expect(
    request.getByRole("heading", { name: "Request sent" }),
  ).toBeVisible();
  await request.getByRole("button", { name: "Done" }).click();
  await expect(request).toHaveCount(0);
  await page
    .getByRole("button", { name: /Book a site visit/i })
    .first()
    .click();
  const visit = page
    .locator("form")
    .filter({ has: page.locator("input[name=phone]") })
    .last();
  await visit.locator("input[name=name]").fill("Audit buyer");
  await visit.locator("input[name=phone]").fill("9000000000");
  await visit.locator("button.primary").last().click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openAgentDashboard(page);
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await shot(page, info, "dashboard");
  await page.goto("/#saved");
  await page.getByRole("tab", { name: /Requests & visits/ }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "approved" }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "accepted" }).first(),
  ).toBeVisible();
  await shot(page, info, "activity");
  await page.goto("/#property/al4");
  await expect(
    page.getByRole("link", { name: /Get directions/ }).first(),
  ).toBeVisible();
  await shot(page, info, "unlocked-detail");
  expect(errors).toEqual([]);
});

test("editing an agent sample replaces the existing card instead of creating a duplicate", async ({
  page,
}, info) => {
  await page.goto("/#home");
  await openAgentDashboard(page);
  await page.getByRole("tab", { name: "Listings", exact: true }).click();
  const listing = page
    .locator(".ad2-listing")
    .filter({
      has: page.getByRole("heading", {
        name: "Kovai Courtyard Villa",
        exact: true,
      }),
    })
    .first();
  await listing.getByRole("button", { name: /^Edit/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Listing title", { exact: true })
    .fill("Audit agent edit");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await dropPin(page, page.locator(".post-flow"));
  await expect(
    page.getByLabel("Locality / village", { exact: true }),
  ).toHaveValue("Kovilpalayam");
  await page
    .getByRole("button", { name: "Review listing", exact: true })
    .click();
  await page.getByLabel("Contact name", { exact: true }).fill("Audit agent");
  await page.getByLabel("Phone number", { exact: true }).fill("9000000000");
  await page.getByRole("button", { name: "Save listing", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Listing saved" }),
  ).toBeVisible();
  await page.goto("/#agent/ananya.rao?mode=BUY");
  await expect(
    page.locator('.agent-motion-grid [data-listing-id="al4"]'),
  ).toHaveCount(1);
  await expect(
    page
      .getByRole("heading", { name: "Audit agent edit", exact: true })
      .first(),
  ).toBeVisible();
  await shot(page, info, "agent-edited");
});
test("the search pin adds the nearest listed area", async ({ page }) => {
  await page.context().grantPermissions(["geolocation"]);
  await page
    .context()
    .setGeolocation({ latitude: 11.01575, longitude: 76.97302 });
  await page.goto("/#home");
  await page.getByRole("button", { name: "Open search" }).click();
  const searchPage = page.getByRole("region", { name: /Refine search in / });
  await searchPage
    .getByRole("button", { name: "Use current location" })
    .click();
  await expect(
    searchPage.getByRole("button", { name: "Remove Peelamedu" }),
  ).toBeVisible();
  await expect(
    searchPage.getByRole("button", { name: "Use current location" }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("picking several areas searches homes in any of them", async ({
  page,
}) => {
  await page.goto("/#home");
  await page.getByRole("button", { name: "Open search" }).click();
  const searchPage = page.getByRole("region", { name: /Refine search in / });
  const areas = searchPage.getByRole("group", { name: /Localities in / });
  await areas.getByRole("checkbox", { name: "RS Puram" }).click();
  await areas.getByRole("checkbox", { name: "Peelamedu" }).click();
  await searchPage.getByRole("button", { name: /^Show .*propert/i }).click();
  await expect(page).toHaveURL(/#results/);
  const chip = page
    .getByRole("region", { name: "Active filters" })
    .getByRole("button", { name: /RS Puram, Peelamedu/ });
  await expect(chip).toBeVisible();
  const localities = await page
    .locator(".property-card")
    .evaluateAll((cards) => cards.map((card) => card.textContent));
  expect(localities.length).toBeGreaterThan(0);
  for (const text of localities)
    expect(/RS Puram|Peelamedu/.test(text)).toBe(true);
});
