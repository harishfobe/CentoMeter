import { test, expect } from "@playwright/test";
import agents from "../../src/data/agents.json" with { type: "json" };

const signIn = (page, role = "user", name = "Test User") =>
  page.addInitScript(
    ([role, name]) => {
      if (!localStorage.getItem("centometer-session"))
        localStorage.setItem(
          "centometer-session",
          JSON.stringify({
            signedIn: true,
            role,
            profile: { name, email: "t@example.com", phone: "9876543210" },
          }),
        );
    },
    [role, name],
  );
test.beforeEach(({ page }) =>
  page.route(/tile\.openstreetmap\.org/, (r) => r.abort()),
);

test("a listing marked sold leaves search and cannot be booked", async ({
  page,
}) => {
  await signIn(page, "agent", "Ananya Rao");
  await page.goto("/#agent-dashboard");
  await page.getByRole("tab", { name: /Listings/ }).click();
  await page
    .getByRole("radiogroup", { name: "Status for Kovai Plot 103" })
    .getByRole("radio", { name: "Sold" })
    .click();
  await page.goto("/#results");
  await expect(page.locator(".pf-card").first()).toBeVisible();
  await expect(
    page.locator(".pf-card", { hasText: "\u20b970.4L" }),
  ).toHaveCount(0);
  await page.goto("/#property/al3");
  await expect(page.locator(".pd-closed")).toContainText("Sold");
  await expect(
    page.getByRole("button", { name: "Book a site visit" }),
  ).toHaveCount(0);
});

test("Home ignores filters picked for the results", async ({ page }) => {
  await page.goto("/#home");
  await page
    .getByRole("group", { name: "Property type" })
    .getByRole("button", { name: "Plots" })
    .click();
  await expect(page).toHaveURL(/#results/);
  await page.goBack();
  await expect(page).toHaveURL(/#home/);
  await expect(page.locator(".hc-title", { hasText: "BHK" })).not.toHaveCount(
    0,
  );
});

test("the Back button returns to the same place in the results", async ({
  page,
}) => {
  await page.goto("/#results");
  await expect(page.locator(".pf-card").nth(8)).toBeAttached();
  await page.evaluate(() => scrollTo(0, 1600));
  // Project cards sit in the same list; this opens a property card.
  await page.evaluate(() =>
    [...document.querySelectorAll(".pf-card:not(.pj-result) h3")]
      .find((el) => el.getBoundingClientRect().top > 100)
      .click(),
  );
  await expect(page).toHaveURL(/#property/);
  await page.goBack();
  await expect(page).toHaveURL(/#results/);
  await expect
    .poll(() => page.evaluate(() => Math.abs(scrollY - 1600)))
    .toBeLessThan(5);
});

test("a visit fills in the saved phone and cannot be booked twice", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/#property/p1");
  for (let i = 0; i < 2; i++) {
    await page
      .getByRole("button", { name: "Book a site visit" })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("input[name=phone]")).toHaveValue("9876543210");
    await dialog.getByRole("button", { name: "Save visit request" }).click();
    if (i)
      await expect(dialog).toContainText("already have a visit at this time");
    else await dialog.getByRole("button", { name: "Done" }).click();
  }
});

test("a property saved from an agent page can be removed", async ({ page }) => {
  // al4 was left in the second saved list by an older version.
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem(
      "centometer-agents-v2",
      JSON.stringify({ saved: ["al4"] }),
    );
  });
  await page.goto("/#agents");
  await page.goto("/#agent/" + agents[0].handle);
  await page
    .locator(".agent-results")
    .getByRole("button", { name: /^Save / })
    .first()
    .click();
  await page.goto("/#saved");
  const unsave = page
    .locator(".saved-grid")
    .getByRole("button", { name: /^Unsave / });
  await expect(unsave).toHaveCount(2);
  await unsave.first().click();
  await expect(unsave).toHaveCount(1);
  await unsave.first().click();
  const empty = page.getByRole("heading", { name: "No saved properties yet" });
  await expect(empty).toBeVisible();
  await page.reload();
  await expect(empty).toBeVisible();
});
