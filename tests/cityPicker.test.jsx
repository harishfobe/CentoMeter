// @vitest-environment jsdom
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import CityPicker from "../src/components/CityPicker";
import { centers, cityNames } from "../src/data/cities";
import { loadIndia, nearestCity, searchCities } from "../src/lib/indiaCities";
import { cityForLocation } from "../src/PropertyModel";

afterEach(() => {
  cleanup();
  delete navigator.geolocation;
  for (const name of Object.keys(centers))
    if (!cityNames.includes(name)) delete centers[name];
});
const show = () => {
  const onPick = vi.fn();
  const onClose = vi.fn();
  render(
    <CityPicker
      city="Coimbatore"
      title="Where do you want to buy?"
      counts={{ Coimbatore: 17, Chennai: 1 }}
      onPick={onPick}
      onClose={onClose}
    />,
  );
  return { onPick, onClose };
};
const names = (list) => list.map((c) => c.name);

it("has every state, and each city once with a place in India", async () => {
  const list = await loadIndia();
  expect(list.length).toBeGreaterThan(3000);
  expect(new Set(names(list)).size).toBe(list.length);
  expect(new Set(list.map((c) => c.state)).size).toBe(36);
  for (const { center } of list) {
    expect(center[0]).toBeGreaterThan(6);
    expect(center[0]).toBeLessThan(37);
    expect(center[1]).toBeGreaterThan(68);
    expect(center[1]).toBeLessThan(98);
  }
  expect(names(list)).toEqual(expect.arrayContaining(cityNames));
});
it("finds cities by new name, old name and state", async () => {
  const list = await loadIndia();
  const first = (term) => searchCities(list, term)[0]?.name;
  expect(first("mum")).toBe("Mumbai");
  expect(first("bangalore")).toBe("Bengaluru");
  expect(first("allahabad")).toBe("Prayagraj");
  expect(first("pondicherry")).toBe("Puducherry");
  expect(first("tiruchirappalli")).toBe("Trichy");
  expect(first("zzzz")).toBeUndefined();
  expect(searchCities(list, "kerala").every((c) => c.state === "Kerala")).toBe(
    true,
  );
});
it("names the city a person is in", async () => {
  const list = await loadIndia();
  expect(nearestCity(list, [11.03, 77.0])).toBe("Coimbatore");
  expect(nearestCity(list, [18.53, 73.85])).toBe("Pune");
  expect(nearestCity(list, [0, 0])).toBeNull();
});
it("picks any city and lets a property be posted there", async () => {
  const { onPick, onClose } = show();
  expect(cityForLocation([26.9, 75.8])).toBeNull();
  await screen.findByRole("heading", { name: "All cities by state" });
  fireEvent.click(screen.getByRole("button", { name: /^Rajasthan/ }));
  fireEvent.click(
    within(screen.getByRole("list", { name: "Cities in Rajasthan" })).getByRole(
      "button",
      { name: "Jaipur" },
    ),
  );
  expect(onPick).toHaveBeenCalledWith("Jaipur");
  expect(onClose).toHaveBeenCalledOnce();
  expect(cityForLocation([26.9, 75.8])).toBe("Jaipur");
  expect(
    JSON.parse(localStorage.getItem("centometer-places")).Jaipur,
  ).toBeTruthy();
});
it("searches, and says when nothing matches", async () => {
  const { onPick } = show();
  const box = screen.getByRole("textbox", { name: "Search city" });
  fireEvent.change(box, { target: { value: "qqqq" } });
  await screen.findByText(/No city called/);
  fireEvent.change(box, { target: { value: "gurgaon" } });
  fireEvent.click(await screen.findByRole("button", { name: /Gurugram/ }));
  expect(onPick).toHaveBeenCalledWith("Gurugram");
});
it("uses the current location", async () => {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: (ok) =>
        ok({ coords: { latitude: 9.93, longitude: 78.12 } }),
    },
  });
  const { onPick } = show();
  fireEvent.click(
    screen.getByRole("button", { name: "Use my current location" }),
  );
  await waitFor(() => expect(onPick).toHaveBeenCalledWith("Madurai"));
});
