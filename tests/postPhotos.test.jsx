// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import PostPhotos from "../src/components/PostPhotos";

function Harness({ start }) {
  const [photos, setPhotos] = useState(start);
  return (
    <>
      <PostPhotos photos={photos} onChange={setPhotos} onFiles={() => {}} />
      <output data-testid="order">{photos.join(",")}</output>
    </>
  );
}
afterEach(cleanup);
const order = () => screen.getByTestId("order").textContent;

describe("post property photos", () => {
  it("deletes a photo and can undo it", () => {
    render(<Harness start={["/a.jpg", "/b.jpg", "/c.jpg"]} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete photo 2" }));
    expect(order()).toBe("/a.jpg,/c.jpg");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(order()).toBe("/a.jpg,/b.jpg,/c.jpg");
  });
  it("makes a photo the cover and reorders from its options", () => {
    render(<Harness start={["/a.jpg", "/b.jpg", "/c.jpg"]} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Options for photo 3" }),
    );
    const sheet = screen.getByRole("dialog", { name: "Photo options" });
    fireEvent.click(
      within(sheet).getByRole("button", { name: "Make cover photo" }),
    );
    expect(order()).toBe("/c.jpg,/a.jpg,/b.jpg");
    fireEvent.click(
      screen.getByRole("button", { name: "Options for photo 2" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Move later" }));
    expect(order()).toBe("/c.jpg,/b.jpg,/a.jpg");
    fireEvent.click(
      screen.getByRole("button", { name: "Options for photo 1" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete photo" }));
    expect(order()).toBe("/b.jpg,/a.jpg");
  });
  it("shows camera and gallery choices when there are no photos", () => {
    render(<Harness start={[]} />);
    expect(screen.getByRole("button", { name: "Take photo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Gallery" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Property photos" })).toBeNull();
  });
  it("hides the add tile once six photos are added", () => {
    render(
      <Harness
        start={["1", "2", "3", "4", "5", "6"].map((n) => `/${n}.jpg`)}
      />,
    );
    expect(screen.queryByRole("button", { name: /Add photos/ })).toBeNull();
    expect(
      screen.getByText("All 6 photos added. Delete one to add another."),
    ).toBeTruthy();
  });
});
