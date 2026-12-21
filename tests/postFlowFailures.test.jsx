// @vitest-environment jsdom
import React from "react";
import { it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
const io = vi.hoisted(() => ({
  restorePhotos: vi.fn(),
  persistDraft: vi.fn(),
  removeDraft: vi.fn(),
  hasPhotoRestoreFailure: vi.fn(() => false),
}));
vi.mock("../src/PhotoStorage", () => io);
import PostFlow from "../src/PostFlow";
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  io.restorePhotos.mockResolvedValue({ photos: [] });
  io.persistDraft.mockResolvedValue({ ok: true, photosSaved: true });
  io.removeDraft.mockResolvedValue(true);
});
afterEach(() => cleanup());
it("releases draft loading after restore rejection and shows the failure", async () => {
  io.restorePhotos.mockRejectedValueOnce(Error("blocked"));
  render(
    <PostFlow city="Coimbatore" onExit={() => {}} onComplete={() => {}} />,
  );
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toMatch(
      /could not be restored/,
    ),
  );
  expect(
    screen.getByRole("button", { name: "Save draft & exit" }).disabled,
  ).toBe(false);
});
it("jumps back to an earlier posting step from the stepper", async () => {
  render(
    <PostFlow city="Coimbatore" onExit={() => {}} onComplete={() => {}} />,
  );
  const continueButton = await screen.findByRole("button", {
    name: "Continue",
  });
  await waitFor(() => expect(continueButton.disabled).toBe(false));
  fireEvent.click(continueButton);
  expect(
    screen.getByRole("heading", { name: "Set your price and property size" }),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Total asking price (₹)"), {
    target: { value: "4500000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Basics", exact: true }));
  expect(
    screen.getByRole("heading", { name: "What would you like to list?" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Property details", exact: true })
      .disabled,
  ).toBe(true);
  fireEvent.click(
    screen.getByRole("button", { name: "Continue", exact: true }),
  );
  expect(screen.getByLabelText("Total asking price (₹)").value).toBe("4500000");
});
it("the back action saves a draft and stays in the editor if the write fails", async () => {
  io.persistDraft.mockRejectedValueOnce(Error("blocked"));
  const exit = vi.fn();
  render(<PostFlow city="Coimbatore" onExit={exit} onComplete={() => {}} />);
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Back to exploring" }).disabled,
    ).toBe(false),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Gated villa", exact: true }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Back to exploring" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toMatch(/before leaving/),
  );
  expect(exit).not.toHaveBeenCalled();
  expect(io.persistDraft).toHaveBeenCalled();
});
