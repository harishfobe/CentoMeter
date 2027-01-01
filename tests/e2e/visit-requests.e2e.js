import { expect, test } from "@playwright/test";

test("an owner sees a booked visit, accepts it, and the buyer sees the reply", async ({
  page,
}) => {
  await page.route("**/tile.openstreetmap.org/**", (r) => r.abort());
  await page.addInitScript(() => {
    if (localStorage.getItem("centometer-session")) return;
    localStorage.setItem(
      "centometer-session",
      JSON.stringify({
        signedIn: true,
        role: "user",
        profile: { name: "Meera", email: "m@example.com", phone: "9876543210" },
      }),
    );
    localStorage.setItem(
      "centometer-listings",
      JSON.stringify([
        {
          id: "own-1",
          title: "Owner test villa",
          type: "Villa",
          mode: "BUY",
          price: 14500000,
          area: 2100,
          bhk: 3,
          location: [11.08, 77.0],
          locality: "Saravanampatti",
        },
      ]),
    );
  });
  await page.goto("/#property/own-1");
  await page
    .getByRole("button", { name: /Book a site visit/i })
    .first()
    .click();
  const form = page
    .locator("form")
    .filter({ has: page.locator("[name=slot]") });
  await form.locator("input[name=name]").fill("Arun");
  await form.locator("input[name=phone]").fill("9000000001");
  await form.locator("button.primary").last().click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/#profile");
  await page.getByRole("button", { name: /^Visit requests/ }).click();
  const card = page.getByRole("article", { name: "Visit by Arun" });
  await expect(card).toContainText("Owner test villa");
  await card.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(page.getByText("No new visit requests.")).toBeVisible();
  await page.getByRole("button", { name: /^Accepted/ }).click();
  await expect(card).toBeVisible();

  await page.goto("/#saved");
  await page.getByRole("tab", { name: /Requests & visits/ }).click();
  const reply = page.locator(".request-card").first();
  await expect(reply).toContainText("Owner test villa");
  await expect(reply).toContainText("accepted");
});
