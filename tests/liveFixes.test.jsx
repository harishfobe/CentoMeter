// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { visitEntries } from "../src/lib/contactedVisits";
import { Visits } from "../src/Journeys";
import { normalizePostedListing } from "../src/PropertyModel";
import { initialPostingData } from "../src/lib/postingContext";
import { validateDetails } from "../src/lib/postingFields";

afterEach(cleanup);

const visit = (over) => ({
  id: "v1",
  propertyId: "p1",
  viewerId: "me",
  buyer: { name: "Asha", phone: "9000000000" },
  date: "2099-01-05",
  slot: "10:00 AM",
  method: "Phone",
  status: "accepted",
  ...over,
});

it("lists only the signed-in buyer's own visits", () => {
  const rows = [visit(), visit({ id: "v2", viewerId: "someone-else" })];
  expect(visitEntries(rows, "me")).toMatchObject([
    { id: "v1", status: "Accepted", live: true, phone: "9000000000" },
  ]);
});

it("sends a cancellation and a new time to the lister", async () => {
  const onCancel = vi.fn().mockResolvedValue(true);
  const onReschedule = vi.fn().mockResolvedValue(true);
  const onChange = vi.fn();
  const [entry] = visitEntries([visit()], "me");
  render(
    <Visits
      items={[{ ...entry, title: "Home" }]}
      onChange={onChange}
      onCancel={onCancel}
      onReschedule={onReschedule}
    />,
  );
  expect(screen.queryByText("Mark as confirmed")).toBeNull();
  expect(screen.queryByText(/not notified/)).toBeNull();
  fireEvent.click(screen.getByText("Reschedule"));
  fireEvent.change(screen.getByLabelText("New time"), {
    target: { value: "3:00 PM" },
  });
  fireEvent.click(screen.getByText("Send new time"));
  await waitFor(() => expect(screen.queryByText("Send new time")).toBeNull());
  expect(onReschedule).toHaveBeenCalledWith(
    expect.objectContaining({ id: "v1" }),
    { date: "2099-01-05", slot: "3:00 PM" },
  );
  fireEvent.click(screen.getByText("Cancel request"));
  await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
  expect(onChange).not.toHaveBeenCalled();
});

it("cannot change a visit that is cancelled or past", () => {
  const items = visitEntries(
    [
      visit({ status: "cancelled" }),
      visit({ id: "v2", date: "2020-01-05", status: "accepted" }),
    ],
    "me",
  );
  render(<Visits items={items} onChange={() => {}} />);
  expect(screen.queryByText("Cancel request")).toBeNull();
});

it.each([
  ["Villa", "SELL"],
  ["Villa", "RENT"],
  ["Independent House", "SELL"],
  ["Independent House", "RENT"],
  ["Apartment", "SELL"],
  ["Apartment", "RENT"],
  ["Land", "SELL"],
  ["PG", "RENT"],
  ["Commercial", "SELL"],
  ["Commercial", "RENT"],
])("a saved %s (%s) with blanks can be edited again", (type, intent) => {
  const saved = normalizePostedListing({
    id: 1,
    title: "Test",
    type,
    intent,
    price: 9000000,
    area: 1800,
    beds: 3,
    location: [11.08, 77],
    locality: "Peelamedu",
  });
  const data = initialPostingData({
    ...saved,
    intent,
    postingFlowVersion: 2,
    areaUnit: "sq ft",
  });
  expect(validateDetails(data)).toEqual({});
});
