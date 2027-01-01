// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import PropertyCard from "../src/components/PropertyCard";
import { setLandUnit } from "../src/lib/landUnit";

const plot = {
  id: "plot-1",
  type: "Land",
  mode: "BUY",
  title: "Kovai Plot 3",
  locality: "Saibaba Colony",
  city: "Coimbatore",
  price: 7549250,
  area: 2460,
  seller: "Owner",
};
const props = { saved: false, onSave: vi.fn(), layout: "feature" };
const rate = (i = 0) =>
  document.querySelectorAll(".land-rate > span:first-child")[i].textContent;

afterEach(() => {
  cleanup();
  setLandUnit("sqft");
});

it("changes the unit on every plot at once without opening one", () => {
  const onOpen = vi.fn();
  render(
    <>
      <PropertyCard p={plot} onOpen={onOpen} {...props} />
      <PropertyCard p={{ ...plot, id: "b" }} onOpen={onOpen} {...props} />
    </>,
  );
  expect(rate()).toBe("₹3,069/sq ft");
  const [pick] = screen.getAllByRole("combobox", { name: "Price unit" });
  fireEvent.click(pick);
  for (const [unit, text] of [
    ["cent", "₹13.4L/cent"],
    ["ground", "₹73.7L/ground"],
    ["sqyd", "₹27,619/sq yd"],
    ["sqm", "₹33,032/sq m"],
    ["acre", "₹13.37Cr/acre"],
  ]) {
    fireEvent.change(pick, { target: { value: unit } });
    expect(rate(0)).toBe(text);
    expect(rate(1)).toBe(text);
  }
  expect(localStorage.getItem("centometer-land-unit")).toBe("acre");
  expect(onOpen).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getAllByRole("button", { name: /Residential|plot/i })[0],
  );
  expect(onOpen).toHaveBeenCalled();
});
it("leaves homes and plots for rent without a picker", () => {
  render(
    <>
      <PropertyCard
        p={{ ...plot, type: "Villa", beds: 3 }}
        onOpen={vi.fn()}
        {...props}
      />
      <PropertyCard p={{ ...plot, mode: "RENT" }} onOpen={vi.fn()} {...props} />
    </>,
  );
  expect(screen.queryByRole("combobox")).toBeNull();
});
