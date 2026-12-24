import { test, expect } from "@playwright/test";

const saved = (page) =>
  page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem(
      "centometer-saved",
      JSON.stringify(["p1", "p2", "al4"]),
    );
  });

test("opening and leaving a property cleans up its photo motion", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#results");
  await page.locator(".pf-photo").first().click();
  await expect(page).toHaveURL(/#property\//);
  // Quick Back while the photo is still travelling.
  await page.goBack();
  await expect(page).toHaveURL(/#results$/);
  await expect(page.locator(".pf-card").first()).toBeVisible();
  await expect(page.locator(".pd-hero")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/photo-motion/);
  expect(
    await page.evaluate(
      () =>
        [...document.images].filter((i) => i.style.viewTransitionName).length,
    ),
  ).toBe(0);
  expect(errors).toEqual([]);
});

test("a removed saved card leaves nothing behind", async ({ page }) => {
  await saved(page);
  await page.goto("/#saved");
  const cards = page.locator(".saved-grid .property-card:not(.is-leaving *)");
  await expect(cards).toHaveCount(3);
  await page
    .locator(".saved-grid")
    .getByRole("button", { name: /^Unsave / })
    .first()
    .click();
  await expect(page.locator(".is-leaving")).toHaveCount(0);
  await expect(cards).toHaveCount(2);
});

test("reduced motion skips the exit copies and photo motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await saved(page);
  await page.goto("/#saved");
  await page.evaluate(() => {
    window.copies = 0;
    new MutationObserver((list) => {
      for (const m of list)
        for (const n of m.addedNodes)
          if (n.classList?.contains("is-leaving")) window.copies++;
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page
    .locator(".saved-grid")
    .getByRole("button", { name: /^Unsave / })
    .first()
    .click();
  await page.goto("/#results");
  await page.locator(".mx-chip").nth(1).click();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => window.copies)).toBe(0);
});
