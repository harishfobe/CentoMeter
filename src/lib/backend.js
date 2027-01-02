// All Supabase calls the app makes live here, so screens never talk to the database directly.
import {
  supabase,
  backendEnabled,
  friendlyError,
  PHOTO_BUCKET,
  AVATAR_BUCKET,
} from "./supabase";
import {
  agentFromRow,
  agentSelect,
  listingFromRow,
  listingSelect,
  listingToRow,
  projectFromRow,
  projectSelect,
  requestFromRow,
  sellerFromRow,
  visitFromRow,
} from "./mappers";
import { indianMobile, normalizePostedListing } from "../PropertyModel";

export { backendEnabled };

const PAGE = 1000;

function must(result, fallback) {
  if (result.error) throw new Error(friendlyError(result.error, fallback));
  return result.data;
}

// ---- Session ---------------------------------------------------------------------------------

let currentUser = null;
export const sessionUser = () => currentUser;
export function setSessionUser(user) {
  currentUser = user || null;
}

export async function currentSession() {
  if (!backendEnabled) return null;
  const { data } = await supabase.auth.getSession();
  currentUser = data.session?.user || null;
  return data.session;
}

/** Actions with per-person limits need a real account (guest sessions can't use them). */
export async function ensureSession(action = "continue") {
  const session = await currentSession();
  if (session?.user && !session.user.is_anonymous) return session.user;
  const error = new Error(`Sign in to ${action}.`);
  error.needsSignIn = true;
  throw error;
}

export const isRealUser = (user = currentUser) => !!user && !user.is_anonymous;

// ---- Auth ------------------------------------------------------------------------------------

const redirectTo = () =>
  typeof location === "undefined"
    ? undefined
    : location.origin + location.pathname;

export async function signUpWithEmail({ name, email, password, phone, role }) {
  const result = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: redirectTo(),
      data: { name: name.trim(), phone: indianMobile(phone) || "", role },
    },
  });
  must(result, "Could not create your account.");
  return { needsConfirmation: !result.data.session };
}

/** The account's saved role and profile, so login never trusts the User/Agent tab. */
async function signedInAs(user) {
  if (user) currentUser = user;
  try {
    const account = await loadAccount();
    return {
      role: account?.role === "agent" || account?.agent ? "agent" : "user",
      profile: account?.profile,
    };
  } catch {
    return { role: "user" };
  }
}

export async function signInWithEmail(email, password) {
  const data = must(
    await supabase.auth.signInWithPassword({ email: email.trim(), password }),
    "Could not log you in.",
  );
  return signedInAs(data?.user);
}

export async function resendConfirmation(email) {
  must(
    await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: redirectTo() },
    }),
    "Could not resend the confirmation email.",
  );
}

export async function sendPhoneCode(phone, { role, name } = {}) {
  const mobile = indianMobile(phone);
  if (!mobile) throw new Error("Enter a valid 10-digit phone number.");
  must(
    await supabase.auth.signInWithOtp({
      phone: "+91" + mobile,
      options: { data: { role, name: name || "", phone: mobile } },
    }),
    "Could not send the code. SMS may not be set up yet.",
  );
  return mobile;
}

export async function verifyPhoneCode(phone, token) {
  const data = must(
    await supabase.auth.verifyOtp({
      phone: "+91" + indianMobile(phone),
      token,
      type: "sms",
    }),
    "That code didn’t work. Check it and try again.",
  );
  return signedInAs(data?.user);
}

export async function signInWithGoogle(role) {
  try {
    sessionStorage.setItem("centometer-oauth-role", role || "user");
  } catch {
    /* Role choice is optional for Google sign-in. */
  }
  must(
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo() },
    }),
    "Google sign-in isn’t available right now.",
  );
}

export async function sendPasswordReset(email) {
  must(
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: redirectTo(),
    }),
    "Could not send the reset email.",
  );
}

export async function setNewPassword(password) {
  must(
    await supabase.auth.updateUser({ password }),
    "Could not update your password.",
  );
}

export async function signOut() {
  await supabase.auth.signOut();
  currentUser = null;
}

export async function deleteAccount() {
  const result = await supabase.functions.invoke("delete-account", {
    method: "POST",
  });
  if (result.error)
    throw new Error(
      friendlyError(result.error, "Could not delete your account."),
    );
  await supabase.auth.signOut({ scope: "local" });
  currentUser = null;
}

// ---- Profile ---------------------------------------------------------------------------------

export async function loadAccount() {
  const user = currentUser;
  if (!isRealUser(user)) return null;
  const [profile, agent] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_agent").maybeSingle(),
  ]);
  const row = must(profile, "Could not load your profile.");
  if (!row) return null;
  return {
    profile: {
      name: row.name || "",
      email: row.email || user.email || "",
      phone: row.phone || "",
      photo: row.photo_url || "",
    },
    role: row.role,
    plan: row.plan,
    planExpiresAt: row.plan_expires_at,
    agent: agent.data ? agentFromRow(agent.data) : null,
  };
}

export async function updateProfile({ name, phone, photo }) {
  const patch = {};
  if (name !== undefined) patch.name = String(name).trim().slice(0, 80);
  if (phone !== undefined) patch.phone = indianMobile(phone) || null;
  if (photo !== undefined) patch.photo_url = photo || null;
  must(
    await supabase.from("profiles").update(patch).eq("id", currentUser.id),
    "Could not save your profile.",
  );
}

export async function updateEmail(email) {
  must(
    await supabase.auth.updateUser(
      { email: email.trim() },
      { emailRedirectTo: redirectTo() },
    ),
    "Could not change your email.",
  );
}

export async function becomeAgent({ handle, name, city }) {
  return agentFromRow(
    must(
      await supabase.rpc("become_agent", {
        p_handle: handle,
        p_name: name,
        p_city: city,
      }),
      "Could not create your agent profile.",
    ),
  );
}

// ---- Photos ----------------------------------------------------------------------------------

async function dataUrlToBlob(url) {
  return (await fetch(url)).blob();
}

async function shortHash(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Upload any in-memory photos (data:/blob: URLs) and return public URLs in the same order. */
export async function uploadPhotos(listingId, photos = []) {
  const uid = currentUser?.id;
  return Promise.all(
    photos.map(async (url) => {
      if (typeof url !== "string" || !/^(data:|blob:)/.test(url)) return url;
      const blob = await dataUrlToBlob(url);
      const ext =
        blob.type === "image/png"
          ? "png"
          : blob.type === "image/webp"
            ? "webp"
            : "jpg";
      const path = `${uid}/${listingId}/${await shortHash(url)}.${ext}`;
      const upload = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(path, blob, {
          // Paths are content hashes, so an existing file is the same photo.
          upsert: false,
          contentType: blob.type || "image/jpeg",
          cacheControl: "31536000",
        });
      if (upload.error && !/exists|duplicate/i.test(upload.error.message || ""))
        throw new Error(
          friendlyError(upload.error, "A photo could not be uploaded."),
        );
      return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data
        .publicUrl;
    }),
  );
}

export async function uploadAvatar(dataUrl) {
  if (!dataUrl || !/^(data:|blob:)/.test(dataUrl)) return dataUrl || "";
  const blob = await dataUrlToBlob(dataUrl);
  const path = `${currentUser.id}/avatar-${Date.now()}.${blob.type === "image/png" ? "png" : "jpg"}`;
  const upload = await supabase.storage.from(AVATAR_BUCKET).upload(path, blob, {
    upsert: false,
    contentType: blob.type || "image/jpeg",
  });
  if (upload.error)
    throw new Error(
      friendlyError(upload.error, "Your photo could not be uploaded."),
    );
  return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
}

// ---- Catalog ---------------------------------------------------------------------------------

async function selectAll(build) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const page = must(
      await build().range(from, from + PAGE - 1),
      "Listings could not be loaded.",
    );
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export async function fetchCatalog() {
  const [agentRows, listingRows] = await Promise.all([
    selectAll(() =>
      supabase.from("agents").select(agentSelect).order("joined_at"),
    ),
    selectAll(() =>
      supabase
        .from("listings")
        .select(listingSelect)
        .in("status", ["available", "reserved", "sold", "rented"])
        .order("posted_at", { ascending: false }),
    ),
  ]);
  const listings = listingRows.map(listingFromRow);
  return {
    agents: agentRows.map(agentFromRow),
    properties: listings.filter((p) => !p.agentId),
    agentListings: listings.filter((p) => p.agentId),
  };
}

// ---- Builder projects -------------------------------------------------------------------------

export async function fetchProjects() {
  const [rows, mine] = await Promise.all([
    selectAll(() =>
      supabase
        .from("projects")
        .select(projectSelect)
        .order("posted_at", { ascending: false })
        .order("id"),
    ),
    isRealUser()
      ? supabase
          .rpc("my_project_ids")
          .then((r) => must(r, "Your projects could not be loaded."))
      : [],
  ]);
  return rows.map((row) => projectFromRow(row, mine.includes(row.id)));
}

/** Uploads the photos, then saves the project and its numbers together. */
export async function postProject(project) {
  await ensureSession("post a project");
  const photos = await uploadPhotos(project.id, project.photos);
  const { phone, whatsapp, ...rest } = project;
  must(
    await supabase.rpc("post_project", {
      p_project: { ...rest, photos },
      p_phone: phone,
      p_whatsapp: whatsapp || null,
    }),
    "Your project could not be posted.",
  );
  return { ...rest, photos, mine: true, live: true };
}

export async function deleteProject(id) {
  must(
    await supabase.from("projects").delete().eq("id", id),
    "Your project could not be removed.",
  );
}

export async function fetchProjectContact(id) {
  await ensureSession("see contact details");
  const rows = must(
    await supabase.rpc("get_project_contact", { p_project: id }),
    "Contact details could not be loaded.",
  );
  return rows?.[0] || null;
}

export async function fetchSavedProjects() {
  if (!isRealUser()) return [];
  return must(
    await supabase
      .from("saved_projects")
      .select("project_id")
      .order("created_at"),
    "Your saved projects could not be loaded.",
  ).map((r) => r.project_id);
}

// ---- My listings (owner posting flow) --------------------------------------------------------

const pendingPrivate = new Map();
/** Remember exact pin/contact details until the listing row is saved. */
export function stagePrivateDetails(id, details) {
  pendingPrivate.set(String(id), {
    ...pendingPrivate.get(String(id)),
    ...details,
  });
}

/** Rebuild the posting-form record the UI keeps for an owner's own listing. */
function draftFromRow(row, priv) {
  const shown = listingFromRow(row);
  if (row.agent_id) {
    // The exact pin stays out of the draft; saving re-sends private details only when staged.
    return {
      ...shown,
      shareDefault: shown.privacy,
      address: priv?.address || undefined,
    };
  }
  const d = row.details || {};
  return {
    ...d,
    ...(row.status === "archived" ? { unavailable: true } : {}),
    id: row.id,
    title: row.title,
    type: d.type || row.type,
    intent: row.mode,
    city: row.city,
    locality: row.locality,
    price: Number(row.price),
    area: Number(row.area),
    beds: row.beds,
    baths: row.baths,
    contactName: row.contact_name || d.contactName,
    seller: sellerFromRow(row),
    status: row.status,
    photos: row.photos || [],
    description: row.description,
    features: row.features || [],
    highlights: row.highlights?.length ? row.highlights : d.highlights,
    location:
      priv?.exact_lat != null
        ? [priv.exact_lat, priv.exact_lng]
        : row.lat != null
          ? [row.lat, row.lng]
          : undefined,
    boundary: priv?.boundary || undefined,
    address: priv?.address || d.address,
    contactPhone: priv?.contact_phone || "",
    whatsapp: priv?.whatsapp || "",
    postedAt: row.posted_at,
  };
}

export async function fetchMyListings() {
  if (!isRealUser()) return [];
  const rows = must(
    await supabase.rpc("my_listings").select(listingSelect),
    "Your listings could not be loaded.",
  );
  const ids = rows.map((r) => r.id);
  const priv = ids.length
    ? must(
        await supabase
          .from("listing_private")
          .select("*")
          .in("listing_id", ids),
        "Your listings could not be loaded.",
      )
    : [];
  const byId = new Map(priv.map((p) => [p.listing_id, p]));
  return rows.map((r) => draftFromRow(r, byId.get(r.id)));
}

/** "Mark unavailable" is stored as an archived listing, which buyers never get. */
function draftStatus(d, row) {
  if (d.unavailable) row.status = "archived";
  else if (row.status === "archived") row.status = "available";
  return row;
}

function rowFromDraft(d, profileName) {
  if (d.agentId) return draftStatus(d, listingToRow(d));
  const n = normalizePostedListing({ ...d, unavailable: false }, profileName);
  if (!n)
    throw new Error("Add a title, price, area and a map pin before saving.");
  const { location, ...rest } = d;
  void location;
  const row = listingToRow({
    ...rest,
    mode: n.mode,
    type: n.type,
    subtype: n.subtype,
    city: n.city,
    locality: n.locality,
    price: n.price,
    area: n.area,
    beds: n.beds,
    baths: n.baths,
    seller: n.seller,
    contactName: n.contactName,
    tag: n.tag,
    image: n.image,
    photos: n.photos,
    features: n.features,
    lat: n.lat,
    lng: n.lng,
  });
  row.details = { ...row.details, type: d.type };
  return draftStatus(d, row);
}

function privateFromDraft(d) {
  const staged = pendingPrivate.get(String(d.id)) || {};
  const point =
    staged.point || (Array.isArray(d.location) ? d.location.map(Number) : null);
  return {
    listing_id: String(d.id),
    exact_lat: point?.[0] ?? null,
    exact_lng: point?.[1] ?? null,
    boundary: Array.isArray(staged.boundary || d.boundary)
      ? staged.boundary || d.boundary
      : null,
    address: (staged.address || d.address || "").slice(0, 300) || null,
    contact_phone: indianMobile(staged.contactPhone || d.contactPhone) || null,
    whatsapp:
      indianMobile(
        staged.whatsapp || d.whatsapp || staged.contactPhone || d.contactPhone,
      ) || null,
  };
}

/** Persist the owner's listing set: upload photos, upsert changed rows, delete removed ones. */
export async function saveMyListings(next, previous, profileName) {
  if (!isRealUser()) throw new Error("Log in to post a property.");
  const before = new Map(
    previous.map((d) => [String(d.id), JSON.stringify(d)]),
  );
  const keep = new Set(next.map((d) => String(d.id)));
  const saved = [];
  for (const d of next) {
    if (
      before.get(String(d.id)) === JSON.stringify(d) &&
      !pendingPrivate.has(String(d.id))
    ) {
      saved.push(d);
      continue;
    }
    const photos = await uploadPhotos(
      d.id,
      Array.isArray(d.photos) ? d.photos : [],
    );
    const record = { ...d, photos };
    const row = rowFromDraft(record, profileName);
    must(
      await supabase.from("listings").upsert(row),
      "Your listing could not be saved.",
    );
    // Agent drafts never carry the exact pin, so only write private details that were
    // staged by the posting flow; owner drafts carry their own pin and numbers.
    if (
      pendingPrivate.has(String(d.id)) ||
      (!d.agentId && Array.isArray(d.location))
    )
      must(
        await supabase.from("listing_private").upsert(privateFromDraft(record)),
        "Your listing’s private details could not be saved.",
      );
    pendingPrivate.delete(String(d.id));
    saved.push(record);
  }
  const removed = [...before.keys()].filter((id) => !keep.has(id));
  if (removed.length)
    must(
      await supabase.from("listings").delete().in("id", removed),
      "A listing could not be removed.",
    );
  return saved;
}

export async function updateListingFields(id, patch) {
  const row = {};
  if (patch.status)
    row.status = patch.status === "under-offer" ? "reserved" : patch.status;
  if (patch.confirmedAt) row.confirmed_at = new Date().toISOString();
  if (patch.price != null) row.price = Number(patch.price);
  if (patch.privacy) {
    row.privacy_mode = patch.privacy.mode === "radius" ? "radius" : "hidden";
    row.privacy_radius_m = patch.privacy.radiusM || 500;
  }
  if (!Object.keys(row).length) return null;
  return listingFromRow(
    must(
      await supabase
        .from("listings")
        .update(row)
        .eq("id", id)
        .select(listingSelect)
        .single(),
      "That change could not be saved.",
    ),
  );
}

// ---- Buyer data ------------------------------------------------------------------------------

export async function loadUserData() {
  if (!isRealUser()) return null;
  const [saved, notes, collections, items, searches, recent, follows] =
    await Promise.all([
      supabase
        .from("saved_listings")
        .select("listing_id, created_at")
        .order("created_at"),
      supabase.from("listing_notes").select("listing_id, note"),
      supabase.from("collections").select("id, name").order("created_at"),
      supabase.from("collection_items").select("collection_id, listing_id"),
      supabase
        .from("saved_searches")
        .select("id, name, params, alerts, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("recent_views")
        .select("listing_id, viewed_at")
        .order("viewed_at", { ascending: false })
        .limit(30),
      supabase.from("agent_follows").select("agent_id"),
    ]);
  for (const r of [saved, notes, collections, items, searches, recent, follows])
    must(r, "Your saved data could not be loaded.");
  const nameById = new Map(collections.data.map((c) => [c.id, c.name]));
  return {
    saved: saved.data.map((r) => r.listing_id),
    notes: Object.fromEntries(notes.data.map((n) => [n.listing_id, n.note])),
    // The app keeps one list name per saved property: { [listingId]: name }.
    collections: Object.fromEntries(
      items.data
        .filter((i) => nameById.has(i.collection_id))
        .map((i) => [i.listing_id, nameById.get(i.collection_id)]),
    ),
    savedSearches: searches.data.map((s) => ({
      ...s.params,
      id: s.id,
      name: s.name,
      alerts: s.alerts,
    })),
    recent: recent.data.map((r) => r.listing_id),
    followed: follows.data.map((f) => f.agent_id),
  };
}

const diffIds = (prev = [], next = []) => ({
  added: next.filter((x) => !prev.includes(x)),
  removed: prev.filter((x) => !next.includes(x)),
});

export const syncSaved = (prev, next) =>
  syncSavedIn("saved_listings", "listing_id", prev, next);
export const syncSavedProjects = (prev, next) =>
  syncSavedIn("saved_projects", "project_id", prev, next);

async function syncSavedIn(table, column, prev, next) {
  const { added, removed } = diffIds(prev, next);
  const fallback = "Saved properties could not be updated.";
  // Removals first, so a listing that cannot be added never blocks them.
  if (removed.length)
    must(await supabase.from(table).delete().in(column, removed), fallback);
  const add = (ids) =>
    supabase.from(table).upsert(
      ids.map((id) => ({ [column]: id })),
      { ignoreDuplicates: true },
    );
  if (!added.length) return;
  const all = await add(added);
  if (all.error?.code !== "23503") {
    must(all, fallback);
    return;
  }
  // One of the listings no longer exists on the server: skip only that one.
  for (const id of added) {
    const one = await add([id]);
    if (one.error?.code !== "23503") must(one, fallback);
  }
}

export async function syncFollows(prev, next) {
  const { added, removed } = diffIds(prev, next);
  if (added.length)
    must(
      await supabase.from("agent_follows").upsert(
        added.map((agent_id) => ({ agent_id })),
        {
          ignoreDuplicates: true,
        },
      ),
      "Follow could not be saved.",
    );
  if (removed.length)
    must(
      await supabase.from("agent_follows").delete().in("agent_id", removed),
      "Unfollow could not be saved.",
    );
}

export async function syncNotes(prev = {}, next = {}) {
  const changed = Object.entries(next).filter(
    ([id, note]) => prev[id] !== note && String(note).trim(),
  );
  const cleared = Object.keys(prev).filter(
    (id) => !String(next[id] || "").trim(),
  );
  if (changed.length)
    must(
      await supabase.from("listing_notes").upsert(
        changed.map(([listing_id, note]) => ({
          listing_id,
          note: String(note).slice(0, 2000),
        })),
      ),
      "Your note could not be saved.",
    );
  if (cleared.length)
    must(
      await supabase.from("listing_notes").delete().in("listing_id", cleared),
      "Your note could not be removed.",
    );
}

/** { [listingId]: name } as the server stores it: { [name]: listingIds }. */
function idsByList(lists) {
  const byName = {};
  for (const [id, name] of Object.entries(lists || {}))
    if (typeof name === "string" && name.trim())
      (byName[name.trim()] ||= []).push(id);
  return byName;
}

export async function syncCollections(prevLists = {}, nextLists = {}) {
  const prev = idsByList(prevLists);
  const next = idsByList(nextLists);
  const names = new Set([...Object.keys(prev), ...Object.keys(next)]);
  const existing = must(
    await supabase.from("collections").select("id, name"),
    "Collections could not be saved.",
  );
  const idByName = new Map(existing.map((c) => [c.name, c.id]));
  for (const name of names) {
    const before = prev[name] || [];
    const after = next[name];
    if (!after) {
      if (idByName.has(name))
        must(
          await supabase
            .from("collections")
            .delete()
            .eq("id", idByName.get(name)),
          "Collection could not be removed.",
        );
      continue;
    }
    let id = idByName.get(name);
    if (!id) {
      id = must(
        await supabase
          .from("collections")
          .insert({ name })
          .select("id")
          .single(),
        "Collection could not be created.",
      ).id;
    }
    const { added, removed } = diffIds(before, after);
    for (const listing_id of added) {
      const one = await supabase
        .from("collection_items")
        .upsert([{ collection_id: id, listing_id }], {
          ignoreDuplicates: true,
        });
      // A listing that no longer exists on the server is skipped.
      if (one.error?.code !== "23503")
        must(one, "Collection could not be updated.");
    }
    if (removed.length)
      must(
        await supabase
          .from("collection_items")
          .delete()
          .eq("collection_id", id)
          .in("listing_id", removed),
        "Collection could not be updated.",
      );
  }
}

export async function syncSavedSearches(prev = [], next = []) {
  const key = (s) => s.id ?? s.name;
  const prevKeys = new Set(prev.map(key));
  const nextKeys = new Set(next.map(key));
  const added = next.filter((s) => !prevKeys.has(key(s)));
  const removed = prev.filter((s) => !nextKeys.has(key(s)));
  const byName = removed
    .filter((s) => typeof s.id !== "string")
    .map((s) => s.name);
  if (byName.length)
    must(
      await supabase.from("saved_searches").delete().in("name", byName),
      "Search could not be removed.",
    );
  for (const s of added) {
    const { id, name, alerts, ...params } = s;
    void id;
    must(
      await supabase.from("saved_searches").insert({
        name: String(name || "Saved search").slice(0, 80),
        params,
        alerts: alerts !== false,
      }),
      "Search could not be saved.",
    );
  }
  if (removed.some((s) => typeof s.id === "string"))
    must(
      await supabase
        .from("saved_searches")
        .delete()
        .in(
          "id",
          removed.filter((s) => typeof s.id === "string").map((s) => s.id),
        ),
      "Search could not be removed.",
    );
}

export async function recordRecentView(listingId) {
  if (!isRealUser()) return;
  await supabase
    .from("recent_views")
    .upsert({ listing_id: listingId, viewed_at: new Date().toISOString() });
}

// ---- Leads -----------------------------------------------------------------------------------

export async function fetchRequests() {
  if (!currentUser) return { requests: [], visits: [] };
  const [requests, visits] = await Promise.all([
    supabase
      .from("location_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("visit_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  return {
    requests: must(requests, "Requests could not be loaded.").map(
      requestFromRow,
    ),
    visits: must(visits, "Visits could not be loaded.").map(visitFromRow),
  };
}

export async function requestLocationRemote(p, buyer, source) {
  await ensureSession("request the exact location");
  return requestFromRow(
    must(
      await supabase.rpc("request_location", {
        p_listing: String(p.id),
        p_name: buyer.name,
        p_phone: buyer.phone,
        p_consent: !!buyer.consent,
        p_source: source,
        p_message: buyer.message || null,
        p_budget: buyer.budget || null,
        p_timeline: buyer.timeline || null,
      }),
      "Your request could not be sent.",
    ),
  );
}

export async function decideRequestRemote(id, status, hours) {
  return requestFromRow(
    must(
      await supabase.rpc("decide_location_request", {
        p_request: id,
        p_status: status,
        p_hours: status === "approved" ? hours || 24 : 24,
      }),
      "Your reply could not be saved.",
    ),
  );
}

export async function requestVisitRemote(p, buyer, date, extra = {}) {
  await ensureSession("request a visit");
  return visitFromRow(
    must(
      await supabase.rpc(
        p.isProject ? "request_project_visit" : "request_visit",
        {
          [p.isProject ? "p_project" : "p_listing"]: String(p.id),
          p_name: buyer.name,
          p_phone: buyer.phone,
          p_date: date,
          p_email: extra.email || null,
          p_slot: extra.slot || null,
          p_method: extra.method || null,
        },
      ),
      "Your visit request could not be sent.",
    ),
  );
}

export async function decideVisitRemote(id, status) {
  if (status !== "cancelled") {
    // The list on screen can be older than the buyer's cancellation.
    const now = await supabase
      .from("visit_requests")
      .select("status")
      .eq("id", id)
      .maybeSingle();
    if (now.data?.status === "cancelled")
      throw new Error("The buyer cancelled this visit.");
  }
  return visitFromRow(
    must(
      await supabase.rpc("decide_visit", { p_visit: id, p_status: status }),
      "Your reply could not be saved.",
    ),
  );
}

export async function fetchExactLocation(listingId) {
  const rows = must(
    await supabase.rpc("get_listing_location", {
      p_listing: String(listingId),
    }),
    "The location could not be loaded.",
  );
  const row = rows?.[0];
  return row && row.lat != null
    ? { point: [row.lat, row.lng], boundary: row.boundary || null }
    : null;
}

export async function fetchContact(listingId) {
  await ensureSession("see contact details");
  const rows = must(
    await supabase.rpc("get_listing_contact", { p_listing: String(listingId) }),
    "Contact details could not be loaded.",
  );
  const row = rows?.[0];
  return row
    ? {
        contactName: row.contact_name,
        contactPhone: row.phone,
        whatsapp: row.whatsapp,
      }
    : null;
}

export async function reportListing(listingId, reason, details) {
  await ensureSession("report a listing");
  const result = await supabase.from("listing_reports").insert({
    listing_id: String(listingId),
    reason: String(reason || "Other").slice(0, 200),
    details: details || null,
  });
  if (result.error?.code === "23505") return; // Already reported by this person.
  must(result, "Your report could not be sent.");
}

export async function reportAgent(agentId, reason, details) {
  await ensureSession("report an agent");
  const result = await supabase.from("agent_reports").insert({
    agent_id: agentId,
    reason: String(reason || "Other").slice(0, 200),
    details: details || null,
  });
  if (result.error?.code === "23505") return;
  must(result, "Your report could not be sent.");
}

export function recordAgentEvent(
  agentId,
  kind,
  source = "direct",
  listingId = null,
) {
  void supabase
    .rpc("record_agent_event", {
      p_agent: agentId,
      p_kind: kind,
      p_source: source,
      p_listing: listingId,
    })
    .then(
      () => {},
      () => {},
    );
}

export async function fetchAgentStats(days = 30) {
  const rows = must(
    await supabase.rpc("agent_stats", { p_days: days }),
    "Insights could not be loaded.",
  );
  const totals = {};
  for (const r of rows)
    totals[r.kind] = (totals[r.kind] || 0) + Number(r.total);
  return { rows, totals };
}

export async function fetchFollowerCount(agentId) {
  return (
    must(
      await supabase.rpc("agent_follower_count", { p_agent: agentId }),
      "",
    ) || 0
  );
}

export { listingFromRow };

/** Save the signed-in agent's own descriptive profile fields. */
export async function updateAgentProfile(id, patch) {
  const row = {};
  if ("city" in patch) row.city = patch.city;
  if ("serviceAreas" in patch) row.service_areas = patch.serviceAreas;
  if ("languages" in patch) row.languages = patch.languages;
  if ("specialties" in patch) row.specialties = patch.specialties;
  if ("experienceYears" in patch) row.experience_years = patch.experienceYears;
  if ("bio" in patch) row.bio = patch.bio;
  if ("avatar" in patch) row.avatar_url = patch.avatar || null;
  if ("whatsapp" in patch) row.whatsapp = patch.whatsapp || null;
  return agentFromRow(
    must(
      await supabase
        .from("agents")
        .update(row)
        .eq("id", id)
        .select(agentSelect)
        .single(),
      "Could not save your agent profile.",
    ),
  );
}
