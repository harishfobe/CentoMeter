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

  // Visit done clears the card for the owner only; Undo brings it back.
  const done = card.getByRole("button", { name: "Visit done" });
  await done.click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await done.click();
  await page.reload();
  await page.getByRole("button", { name: /^Accepted/ }).click();
  await expect(page.getByText("No accepted visits coming up.")).toBeVisible();

  await page.goto("/#saved");
  await page.getByRole("tab", { name: /Requests & visits/ }).click();
  const reply = page.locator(".request-card").first();
  await expect(reply).toContainText("Owner test villa");
  await expect(reply).toContainText("accepted");

  // The × removes a card from the list, and Undo brings it back.
  const remove = page.getByRole("button", {
    name: "Remove Owner test villa from the list",
  });
  const undo = page.getByRole("button", { name: "Undo" });
  for (const tab of [/Requests & visits/, /Contacted properties/]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(remove).toHaveCount(1);
    await remove.click();
    await expect(remove).toHaveCount(0);
    await undo.click();
    await expect(remove).toHaveCount(1);
    await remove.click();
    await expect(page.getByRole("tab", { name: tab })).toContainText("0");
  }
  await page.reload();
  await page.getByRole("tab", { name: /Requests & visits/ }).click();
  await expect(page.getByText("No requests yet")).toBeVisible();
});
