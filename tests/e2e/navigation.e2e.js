import { test, expect } from "@playwright/test";
test("agent listing opens the property page and Back returns to the profile", async ({
  page,
}) => {
  await page.goto("/#agent/ananya.rao?mode=BUY&available=false");
  const card = page.locator(".property-copy").first();
  await card.click();
  await expect(page).toHaveURL(/#property\/al\d+/);
  await expect(page.locator(".detail-page")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .locator(".detail-page")
    .getByRole("button", { name: "Back", exact: true })
    .click();
  await expect(page).toHaveURL(/#agent\/ananya\.rao/);
});
test("profile filters do not scroll the page", async ({ page }) => {
  await page.goto("/#agent/ananya.rao?mode=BUY&available=false");
  const sort = page.getByLabel("Sort listings");
  await sort.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY);
  await sort.selectOption("low");
  await expect(page).toHaveURL(/sort=low/);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await expect(
    page.getByRole("tab", { name: "About", exact: true }),
  ).toHaveCount(0);
});

test("an old listing link opens the property page and Back returns to the profile", async ({
  page,
}) => {
  await page.goto("/#agent/ananya.rao?l=al1");
  await expect(page).toHaveURL(/#property\/al1$/);
  await expect(page.locator(".detail-page")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#agent\/ananya\.rao$/);
  await expect(page).not.toHaveURL(/[?&]l=/);
});
