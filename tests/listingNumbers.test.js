import { describe, expect, it } from "vitest";
import { listingContactLinks, listingNumbers } from "../src/PropertyContact";

describe("call and WhatsApp use the same number rule", () => {
  it("uses the WhatsApp number for calls when no phone is given", () => {
    const n = listingNumbers({ whatsapp: "9876543210" });
    expect(n.call).toBe("919876543210");
    expect(n.whatsapp).toBe("919876543210");
  });
  it("uses the phone number for WhatsApp when no WhatsApp is given", () => {
    const links = listingContactLinks({
      title: "Plot",
      locality: "Kunnathur",
      city: "Coimbatore",
      contactPhone: "+91 88700 86060",
    });
    expect(links.call).toBe("tel:+918870086060");
    expect(links.whatsapp).toContain("https://wa.me/918870086060");
  });
  it("prefers each button's own number when both exist", () => {
    const n = listingNumbers({
      contactPhone: "9876543210",
      whatsapp: "9123456780",
    });
    expect(n.call).toBe("919876543210");
    expect(n.whatsapp).toBe("919123456780");
  });
  it("falls back to the listing agent's number", () => {
    const n = listingNumbers({}, { whatsapp: "9988776655" });
    expect(n.call).toBe("919988776655");
    expect(n.whatsapp).toBe("919988776655");
  });
  it("gives neither when there is no usable number", () => {
    const n = listingNumbers({ whatsapp: "98xxxxxx01" });
    expect(n.call).toBeNull();
    expect(n.whatsapp).toBeNull();
  });
});
