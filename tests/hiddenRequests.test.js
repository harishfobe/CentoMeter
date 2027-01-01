import { expect, it } from "vitest";
import {
  hideRequest,
  shownRequests,
  stillOpen,
} from "../src/lib/hiddenRequests";

it("hides a removed card until its status changes", () => {
  const visit = { id: "v1", status: "requested" };
  const other = { id: "v2", status: "declined" };
  const hidden = hideRequest([], visit);
  expect(shownRequests([visit, other], hidden)).toEqual([other]);
  const replied = { ...visit, status: "accepted" };
  expect(shownRequests([replied], hidden)).toEqual([replied]);
});

it("knows which visits and requests are still open", () => {
  const now = Date.parse("2027-01-02T12:00:00+05:30");
  expect(stillOpen({ status: "requested" }, now)).toBe(true);
  expect(stillOpen({ status: "accepted", date: "2027-01-02" }, now)).toBe(true);
  expect(stillOpen({ status: "accepted", date: "2027-01-01" }, now)).toBe(
    false,
  );
  expect(stillOpen({ status: "Cancelled", date: "2027-01-05" }, now)).toBe(
    false,
  );
  expect(
    stillOpen({ status: "approved", expiresAt: "2027-01-01T00:00:00Z" }, now),
  ).toBe(false);
});
