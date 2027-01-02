import { beforeEach, describe, expect, it, vi } from "vitest";

// A tiny stand-in for the Supabase client that records every write.
const writes = [];
const tables = { listings: [], listing_private: [] };
function query(table) {
  const q = {
    filters: [],
    select() {
      return q;
    },
    eq(col, val) {
      q.filters.push([col, val]);
      return q;
    },
    in(col, vals) {
      q.filters.push([col, vals]);
      return q;
    },
    order() {
      return q;
    },
    upsert(row) {
      writes.push({ table, op: "upsert", row });
      if (table === "saved_listings" && row.some((r) => r.listing_id === "gone"))
        return Promise.resolve({ data: null, error: { code: "23503" } });
      return Promise.resolve({ data: null, error: null });
    },
    delete() {
      const d = {
        in(col, vals) {
          writes.push({ table, op: "delete", col, vals });
          return d;
        },
        eq() {
          return Promise.resolve({ data: null, error: null });
        },
      };
      return d;
    },
    then(resolve) {
      return resolve({ data: tables[table] || [], error: null });
    },
  };
  return q;
}
vi.mock("../src/lib/supabase", () => ({
  backendEnabled: true,
  friendlyError: (e, f) => e?.message || f,
  PHOTO_BUCKET: "listing-photos",
  AVATAR_BUCKET: "avatars",
  supabase: {
    from: (table) => query(table),
    storage: {
      from: () => ({
        upload: async (path) => {
          writes.push({ table: "storage", op: "upload", path });
          return { error: null };
        },
        getPublicUrl: (path) => ({ data: { publicUrl: "https://cdn.test/" + path } }),
      }),
    },
  },
}));

const api = await import("../src/lib/backend");
const { listingFromRow, listingToRow } = await import("../src/lib/mappers");

const owner = { id: "11111111-1111-4111-8111-111111111111", is_anonymous: false };
const draft = {
  id: "1765400000000",
  type: "Apartment",
  intent: "RENT",
  seller: "Owner",
  title: "Test home",
  price: "18000",
  area: "1200",
  beds: "2",
  photos: ["/apartment.jpg", "data:image/jpeg;base64,/9j/4AAQ"],
  location: [11.1179, 77.0369],
  locality: "Kovilpalayam",
  city: "Coimbatore",
  contactPhone: "+91 98765 43210",
  furnishing: "Semi-furnished",
};

beforeEach(() => {
  writes.length = 0;
  api.setSessionUser(owner);
  vi.stubGlobal("fetch", async () => ({ blob: async () => new Blob(["x"], { type: "image/jpeg" }) }));
});

describe("Supabase data layer", () => {
  it("removes a saved property even when another one no longer exists", async () => {
    writes.length = 0;
    const api = await import("../src/lib/backend");
    await api.syncSaved(["a"], ["gone", "b"]);
    expect(writes[0]).toMatchObject({ op: "delete", vals: ["a"] });
    expect(writes.at(-1).row).toEqual([{ listing_id: "b" }]);
  });

  it("saves an owner listing with uploaded photos and keeps the phone private", async () => {
    const [saved] = await api.saveMyListings([draft], [], "Asha");
    const row = writes.find((w) => w.table === "listings").row;
    const priv = writes.find((w) => w.table === "listing_private").row;
    expect(row).toMatchObject({ id: draft.id, mode: "RENT", type: "Apartment", price: 18000, area: 1200, beds: 2 });
    expect(row.lat).toBeCloseTo(11.1179);
    expect(JSON.stringify(row)).not.toContain("98765");
    expect(row.details).toMatchObject({ intent: "RENT", furnishing: "Semi-furnished" });
    expect(priv).toMatchObject({ listing_id: draft.id, contact_phone: "9876543210", exact_lat: 11.1179 });
    expect(writes.some((w) => w.op === "upload" && w.path.startsWith(owner.id + "/" + draft.id + "/"))).toBe(true);
    expect(saved.photos[1]).toMatch(/^https:\/\/cdn\.test\//);
  });

  it("keeps the Agent role of a person who has no agent profile", async () => {
    await api.saveMyListings([{ ...draft, seller: "Agent", posterRole: "Agent" }], [], "Asha");
    const row = writes.find((w) => w.table === "listings").row;
    expect(row.agent_id).toBeNull();
    expect(row.lat).toBeCloseTo(11.1179);
    // The server stores "Owner" for listings without an agent profile.
    expect(listingFromRow({ ...row, seller: "Owner" }).seller).toBe("Agent");
    const asOwner = { ...row, seller: "Owner", details: { ...row.details, posterRole: "Owner" } };
    expect(listingFromRow(asOwner).seller).toBe("Owner");
  });

  it("stores Mark unavailable as archived and can bring it back", async () => {
    await api.saveMyListings([{ ...draft, unavailable: true }], [draft], "Asha");
    expect(writes.find((w) => w.table === "listings").row.status).toBe("archived");
    writes.length = 0;
    await api.saveMyListings([{ ...draft, status: "archived", unavailable: false }], [], "Asha");
    expect(writes.find((w) => w.table === "listings").row.status).toBe("available");
  });

  it("skips unchanged listings and deletes removed ones", async () => {
    await api.saveMyListings([draft], [draft], "Asha");
    expect(writes).toHaveLength(0);
    await api.saveMyListings([], [draft], "Asha");
    expect(writes).toEqual([expect.objectContaining({ table: "listings", op: "delete", vals: [draft.id] })]);
  });

  it("never writes an agent listing's exact pin to the public row", async () => {
    api.stagePrivateDetails("al-post-9", { point: [11.02, 76.99], address: "Door 4" });
    const agentListing = {
      ...draft,
      id: "al-post-9",
      agentId: "a1",
      mode: "BUY",
      privacy: { mode: "radius", radiusM: 300 },
    };
    delete agentListing.location;
    await api.saveMyListings([agentListing], [], "Asha");
    const row = writes.find((w) => w.table === "listings").row;
    const priv = writes.find((w) => w.table === "listing_private").row;
    expect(row.lat).toBeNull();
    expect(row).toMatchObject({ agent_id: "a1", privacy_mode: "radius", privacy_radius_m: 300 });
    expect(priv).toMatchObject({ exact_lat: 11.02, address: "Door 4" });
  });

  it("round-trips listing rows into the shapes the screens use", () => {
    const shown = listingFromRow({
      ...listingToRow({ ...draft, mode: "BUY" }),
      agent_id: "a1",
      approx_lat: 11.1,
      approx_lng: 77.0,
      privacy_mode: "radius",
      privacy_radius_m: 300,
      status: "reserved",
      is_sample: false,
    });
    expect(shown).toMatchObject({ agentId: "a1", approx: [11.1, 77.0], privacy: { mode: "radius", radiusM: 300 }, status: "reserved", furnishing: "Semi-furnished" });
    expect(shown.lat).toBeUndefined();
    expect(listingToRow({ ...draft, status: "under-offer" }).status).toBe("reserved");
  });
});
