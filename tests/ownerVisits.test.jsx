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
import {
  groupVisits,
  ownerVisits,
  todayInIndia,
  visitGroup,
} from "../src/lib/ownerVisits";
import VisitRequests from "../src/pages/VisitRequests";
import {
  requestVisit,
  resetStore,
  useAgentStore,
  snapshot,
} from "../src/lib/agentStore";

afterEach(() => {
  cleanup();
  resetStore();
});

const visit = (id, rest) => ({
  id,
  propertyId: "mine",
  buyer: { name: "Asha", phone: "9000000000" },
  date: "2099-01-05",
  status: "requested",
  ...rest,
});

it("finds only visits on the owner's own listings", () => {
  const rows = [
    visit("owned", { ownerId: "me", propertyId: "x" }),
    visit("device"),
    visit("other", { ownerId: "them", propertyId: "y" }),
    visit("agency", { ownerId: "me", agentId: "a1" }),
  ];
  const ids = (isAgent) =>
    ownerVisits(rows, { ownerId: "me", listingIds: ["mine"], isAgent }).map(
      (v) => v.id,
    );
  expect(ids(false)).toEqual(["owned", "device", "agency"]);
  expect(ids(true)).toEqual(["owned", "device"]);
  expect(ownerVisits([visit("v", { propertyId: "z" })], {})).toEqual([]);
});

it("keeps today's visit open and moves yesterday's to past", () => {
  expect(todayInIndia(new Date("2027-01-01T19:00:00Z"))).toBe("2027-01-02");
  const at = (date, status = "requested") =>
    visitGroup({ date, status }, "2027-01-02");
  expect(at("2027-01-02")).toBe("new");
  expect(at("2027-01-01")).toBe("past");
  expect(at("2027-01-03", "accepted")).toBe("accepted");
  expect(at("2027-01-03", "cancelled")).toBe("past");
  const sorted = groupVisits(
    [
      visit("c", { date: "2027-02-02", slot: "3:00 PM" }),
      visit("b", { date: "2027-02-02", slot: "10:00 AM" }),
      visit("a", { date: "2027-02-01" }),
    ],
    "2027-01-02",
  );
  expect(sorted.new.map((v) => v.id)).toEqual(["a", "b", "c"]);
});

function Page(props) {
  const { visits } = useAgentStore();
  return (
    <VisitRequests
      visits={visits}
      listings={[{ id: "mine", title: "My villa", type: "Villa" }]}
      onBack={() => {}}
      onOpenListing={() => {}}
      {...props}
    />
  );
}

it("shows the buyer and lets the owner accept, then change the reply", async () => {
  requestVisit(
    { id: "mine" },
    { name: "Asha", phone: "9000000000" },
    "2099-01-05",
    { slot: "Morning", method: "WhatsApp" },
  );
  render(<Page />);
  expect(screen.getByText("My villa")).toBeTruthy();
  expect(screen.getByText("Morning")).toBeTruthy();
  expect(screen.getByText(/Prefers WhatsApp/)).toBeTruthy();
  expect(screen.getByLabelText("Call Asha").getAttribute("href")).toBe(
    "tel:+919000000000",
  );
  fireEvent.click(screen.getByRole("button", { name: "Accept" }));
  await waitFor(() => expect(snapshot().visits[0].status).toBe("accepted"));
  expect(screen.getByText("No new visit requests.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^Accepted/ }));
  const change = screen.getByRole("button", { name: "Can’t do this visit" });
  await waitFor(() => expect(change.disabled).toBe(false));
  fireEvent.click(change);
  await waitFor(() => expect(snapshot().visits[0].status).toBe("declined"));
});

it("says when requests could not be loaded and tries again", async () => {
  const onRefresh = vi
    .fn()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValue();
  render(<Page onRefresh={onRefresh} />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No new visit requests.")).toBeTruthy();
  expect(onRefresh).toHaveBeenCalledTimes(2);
});

it("offers Visit done on accepted and missed visits, not on new or declined ones", () => {
  const onDone = vi.fn();
  const visits = [
    visit("new"),
    visit("yes", { status: "accepted" }),
    visit("no", { status: "declined" }),
    visit("late", { date: "2020-01-05" }),
  ];
  render(<Page visits={visits} onDone={onDone} />);
  expect(screen.queryByRole("button", { name: "Visit done" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Accepted/ }));
  fireEvent.click(screen.getByRole("button", { name: "Visit done" }));
  expect(onDone).toHaveBeenLastCalledWith(visits[1]);
  fireEvent.click(screen.getByRole("button", { name: /^Past/ }));
  fireEvent.click(screen.getByRole("button", { name: "Visit done" }));
  expect(onDone).toHaveBeenLastCalledWith(visits[3]);
});
