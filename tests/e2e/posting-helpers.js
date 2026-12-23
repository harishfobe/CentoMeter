/** Shared steps for the posting flow: fill what is required and move on. */
export const goOn = (flow, name = "Continue") =>
  flow.getByRole("button", { name, exact: true }).click();

export async function fillPrice(flow, { price, area }) {
  await flow.locator('input[name="price"]').fill(String(price));
  await flow.locator('input[name="area"]').fill(String(area));
}

export async function addPhoto(flow) {
  await flow
    .locator('input[type="file"]')
    .first()
    .setInputFiles("public/apartment.jpg");
  await flow
    .getByRole("button", { name: /^(Remove|Delete) photo/i })
    .first()
    .waitFor();
}

/** Tap the map to drop a pin; the address lookup is answered locally. */
export async function dropPin(page, flow, village = "Kovilpalayam") {
  await page.route(/nominatim.*\/reverse/, (r) =>
    r.fulfill({ json: { address: { village, city: "Coimbatore" } } }),
  );
  await flow
    .locator(".post-location-map")
    .click({ position: { x: 180, y: 130 } });
}
