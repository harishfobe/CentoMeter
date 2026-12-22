// @vitest-environment jsdom
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ResultCard from "../src/components/ResultCard";
import { setContactReveal } from "../src/lib/contactContext";

afterEach(() => {
  cleanup();
  setContactReveal(null);
  vi.restoreAllMocks();
});

const p = {
  id: "live-1",
  title: "3 Cents Residential Plot",
  type: "Land",
  mode: "BUY",
  price: 5000000,
  area: 1307,
  locality: "Kunnathur",
  city: "Coimbatore",
  seller: "Owner",
};

it("fetches the owner's private number on tap and uses it for the call", async () => {
  const reveal = vi.fn().mockResolvedValue({ contactPhone: "8870086060" });
  setContactReveal({ reveal, withContact: (x) => x });
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });
  render(
    <ResultCard p={p} saved={false} onSave={() => {}} onOpen={() => {}} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Call " + p.title }));
  await waitFor(() => expect(assign).toHaveBeenCalledWith("tel:+918870086060"));
  expect(reveal).toHaveBeenCalledWith(p);
  fireEvent.click(screen.getByRole("button", { name: "WhatsApp " + p.title }));
  await waitFor(() =>
    expect(assign).toHaveBeenLastCalledWith(
      expect.stringContaining("https://wa.me/918870086060"),
    ),
  );
  vi.unstubAllGlobals();
});

it("does nothing more when the viewer still has to sign in", async () => {
  const reveal = vi.fn().mockResolvedValue(null);
  setContactReveal({ reveal, withContact: (x) => x });
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });
  render(
    <ResultCard p={p} saved={false} onSave={() => {}} onOpen={() => {}} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Call " + p.title }));
  await waitFor(() => expect(reveal).toHaveBeenCalled());
  expect(assign).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});
