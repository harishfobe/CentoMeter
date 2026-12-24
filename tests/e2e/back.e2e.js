import { test, expect } from "@playwright/test";

const y = (page) => page.evaluate(() => Math.round(scrollY));
const settle = (page) => page.waitForTimeout(700);
const arrow = (page) =>
  page.locator("main").getByRole("button", { name: "Back", exact: true });

test("the back arrow retraces property to similar property to results", async ({
  page,
}) => {
  await page.goto("/#home");
  await page.locator(".hs-types button", { hasText: "Villa" }).click();
  await page.locator(".pf-photo").first().click();
  await expect(page).toHaveURL(/#property\//);
  const first = page.url();
  await page
    .locator(".sc-row")
    .first()
    .locator("button:not([aria-pressed])")
    .first()
    .click();
  await expect(page).not.toHaveURL(first);
  await settle(page);
  await arrow(page).click();
  await expect(page).toHaveURL(first);
  await settle(page);
  await arrow(page).click();
  await expect(page).toHaveURL(/#results$/);
  await page.goBack();
  await expect(page).toHaveURL(/#home$/);
});

test("an agent opened from a property goes back to that property", async ({
  page,
}) => {
  await page.goto("/#agents");
  await expect(page.locator(".agent-card").first()).toBeVisible();
  await page.goto("/#property/al4");
  await page.locator(".pd-lister").first().click();
  await expect(page).toHaveURL(/#agent\//);
  await arrow(page).click();
  await expect(page).toHaveURL(/#property\/al4$/);
});

test("the agents list keeps its filter and position", async ({ page }) => {
  await page.goto("/#home");
  await expect(page.locator(".hs-types")).toBeVisible();
  await page.goto("/#agents");
  await page.getByRole("button", { name: "Verified" }).first().click();
  await expect(page).toHaveURL(/filters=/);
  const view = page.getByRole("button", { name: /View profile/ }).nth(1);
  await view.scrollIntoViewIfNeeded();
  await settle(page);
  const before = await y(page);
  await view.click();
  await expect(page).toHaveURL(/#agent\//);
  await page.goBack();
  await expect(page).toHaveURL(/#agents\?filters=/);
  await expect
    .poll(async () => Math.abs((await y(page)) - before))
    .toBeLessThan(4);
  await expect(
    page.getByRole("button", { name: "Verified" }).first(),
  ).toHaveAttribute("aria-pressed", "true");
});

test("phone Back closes the photo viewer and the map list first", async ({
  page,
}) => {
  await page.goto("/#property/p4");
  await page.locator(".pd-hero img").first().click();
  await settle(page);
  await page.goBack();
  await expect(page).toHaveURL(/#property\/p4$/);
  await page.goto("/#map");
  await page.getByRole("button", { name: /results, show list$/ }).click();
  await settle(page);
  await page.goBack();
  await expect(page).toHaveURL(/#map$/);
  await expect(
    page.getByRole("button", { name: /results, show list$/ }),
  ).toBeVisible();
});

test("signing in does not leave the login page behind", async ({ page }) => {
  await page.goto("/#home");
  // Let the app start before moving on, as a person tapping would.
  await expect(page.locator(".hs-types")).toBeVisible();
  await page.goto("/#agents");
  await expect(page.locator(".agent-card").first()).toBeVisible();
  await page.goto("/#profile");
  await expect(page).toHaveURL(/#login$/);
  await arrow(page).click();
  await expect(page).toHaveURL(/#agents/);
});
