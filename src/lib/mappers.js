// Convert between database rows and the object shapes the UI already uses.

const LISTING_COLUMNS = [
  "id",
  "agent_id",
  "mode",
  "type",
  "subtype",
  "title",
  "city",
  "locality",
  "price",
  "area",
  "beds",
  "baths",
  "seller",
  "contact_name",
  "status",
  "tag",
  "image",
  "photos",
  "description",
  "features",
  "amenities",
  "highlights",
  "details",
  "lat",
  "lng",
  "approx_lat",
  "approx_lng",
  "privacy_mode",
  "privacy_radius_m",
  "featured_until",
  "is_sample",
  "posted_at",
  "confirmed_at",
  "updated_at",
];
export const listingSelect = LISTING_COLUMNS.join(",");

// Public agent columns (user_id is deliberately not readable through the API).
export const agentSelect = [
  "id",
  "handle",
  "name",
  "avatar_url",
  "instagram_url",
  "bio",
  "city",
  "service_areas",
  "languages",
  "specialties",
  "experience_years",
  "verified",
  "verified_at",
  "whatsapp",
  "response_time_mins",
  "joined_at",
  "cover_tone",
  "closed_deals",
  "rera_agent_no",
  "is_sample",
].join(",");

const CORE_KEYS = new Set([
  "id",
  "mode",
  "type",
  "subtype",
  "title",
  "city",
  "locality",
  "price",
  "area",
  "beds",
  "baths",
  "seller",
  "contactName",
  "status",
  "tag",
  "image",
  "photos",
  "description",
  "features",
  "amenities",
  "highlights",
  "postedAt",
  "confirmedAt",
  "agentId",
  "privacy",
  "approx",
  "sample",
  "lat",
  "lng",
  "boundary",
  "location",
  "ownerId",
  "featuredUntil",
  "updatedAt",
  "contactPhone",
  "whatsapp",
  "phone",
  "address",
  "shareDefault",
  "unavailable",
  "photoUnavailable",
]);

const clean = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== null),
  );

/**
 * The seller column says "Agent" only for listings under an agent profile. A
 * person without one who posts as an agent is kept in the listing details.
 */
export function sellerFromRow(row) {
  return !row.agent_id &&
    row.seller === "Owner" &&
    row.details?.posterRole === "Agent"
    ? "Agent"
    : row.seller;
}

export function listingFromRow(row) {
  const details =
    row.details && typeof row.details === "object" ? row.details : {};
  const featured =
    row.featured_until && Date.parse(row.featured_until) > Date.now();
  return {
    ...details,
    ...clean({
      id: row.id,
      ownerId: row.owner_id,
      agentId: row.agent_id,
      mode: row.mode,
      type: row.type,
      subtype: row.subtype,
      title: row.title,
      city: row.city,
      locality: row.locality,
      price: Number(row.price),
      area: Number(row.area),
      beds: row.beds,
      baths: row.baths,
      seller: sellerFromRow(row),
      contactName: row.contact_name,
      status:
        row.agent_id || row.status !== "available" ? row.status : undefined,
      tag: row.tag,
      image: row.image,
      photos: row.photos || [],
      description: row.description,
      features: tidy(row.features),
      amenities: row.amenities?.length ? tidy(row.amenities) : undefined,
      highlights: row.highlights?.length ? row.highlights : undefined,
      postedAt: row.posted_at,
      confirmedAt: row.confirmed_at,
      updatedAt: row.updated_at,
      lat: row.agent_id ? undefined : row.lat,
      lng: row.agent_id ? undefined : row.lng,
      privacy: row.agent_id
        ? { mode: row.privacy_mode, radiusM: row.privacy_radius_m }
        : undefined,
      approx:
        row.agent_id && row.approx_lat != null
          ? [row.approx_lat, row.approx_lng]
          : undefined,
      sample: row.is_sample && row.agent_id ? true : undefined,
      featured: featured || undefined,
    }),
  };
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
/** Older rows spell one amenity differently; show a single spelling. */
function tidy(v) {
  return Array.isArray(v)
    ? v.map((x) => (x === "Power Backup" ? "Power backup" : x))
    : [];
}

const strings = (v) =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];

/** Build an insert/update row from a listing the posting flow produced. */
export function listingToRow(p) {
  const details = {};
  for (const [k, v] of Object.entries(p))
    if (!CORE_KEYS.has(k) && v !== undefined && typeof v !== "function")
      details[k] = v;
  const privacy = p.privacy || p.shareDefault || {};
  const point = Array.isArray(p.location) ? p.location.map(Number) : null;
  return {
    id: String(p.id),
    agent_id: p.agentId || null,
    mode: p.mode === "RENT" ? "RENT" : "BUY",
    type: p.type,
    subtype: p.subtype || null,
    title: String(p.title || "").slice(0, 120),
    city: p.city,
    locality: String(p.locality || p.city || "").slice(0, 120),
    price: num(p.price),
    area: num(p.area),
    beds: Math.min(50, Math.round(num(p.beds))),
    baths: Math.min(50, Math.round(num(p.baths))),
    seller: ["Owner", "Agent", "Builder"].includes(p.seller)
      ? p.seller
      : "Owner",
    contact_name: p.contactName ? String(p.contactName).slice(0, 80) : null,
    status:
      p.status === "under-offer"
        ? "reserved"
        : ["available", "reserved", "sold", "rented", "archived"].includes(
              p.status,
            )
          ? p.status
          : "available",
    tag: p.tag ? String(p.tag).slice(0, 40) : null,
    image: p.image ? String(p.image).slice(0, 40) : null,
    photos: strings(p.photos).slice(0, 20),
    description: String(p.description || "").slice(0, 4000),
    features: strings(p.features).slice(0, 60),
    amenities: strings(p.amenities).slice(0, 60),
    highlights: strings(p.highlights).slice(0, 20),
    details,
    lat: p.agentId ? null : (point?.[0] ?? p.lat ?? null),
    lng: p.agentId ? null : (point?.[1] ?? p.lng ?? null),
    privacy_mode: privacy.mode === "radius" ? "radius" : "hidden",
    privacy_radius_m: Math.min(
      5000,
      Math.max(100, Math.round(num(privacy.radiusM) || 500)),
    ),
  };
}

export function agentFromRow(row) {
  return clean({
    id: row.id,
    userId: row.user_id,
    handle: row.handle,
    name: row.name,
    avatar: row.avatar_url,
    instagramUrl: row.instagram_url,
    bio: row.bio,
    city: row.city,
    serviceAreas: row.service_areas || [],
    languages: row.languages || [],
    specialties: row.specialties || [],
    experienceYears: row.experience_years,
    verified: row.verified,
    verifiedAt: row.verified_at
      ? String(row.verified_at).slice(0, 10)
      : undefined,
    whatsapp: row.whatsapp,
    responseTimeMins: row.response_time_mins,
    joinedAt: row.joined_at,
    coverTone: row.cover_tone,
    closedDeals: row.closed_deals,
    reraAgentNo: row.rera_agent_no,
    sample: row.is_sample || undefined,
  });
}

export function requestFromRow(row) {
  return clean({
    id: row.id,
    propertyId: row.listing_id,
    agentId: row.agent_id,
    viewerId: row.buyer_id,
    buyer: clean({
      name: row.buyer_name,
      phone: row.buyer_phone,
      consent: row.consent,
      message: row.message,
      budget: row.budget,
      timeline: row.timeline,
    }),
    source: row.source,
    status: row.status,
    createdAt: row.created_at,
    repliedAt: row.replied_at,
    expiresAt: row.expires_at,
  });
}

const PROJECT_COLUMNS = [
  "id",
  "image",
  "kind",
  "name",
  "builder",
  "city",
  "locality",
  "lat",
  "lng",
  "status",
  "units",
  "land",
  "options",
  "approvals",
  "facts",
  "amenities",
  "about",
  "photos",
  "posted_at",
];
export const projectSelect = PROJECT_COLUMNS.join(",");

/** A builder project on the server, in the shape buildProject() makes. */
export function projectFromRow({ lat, lng, posted_at, ...row }, mine = false) {
  return { ...row, point: [lat, lng], postedAt: posted_at, mine, live: true };
}

export function visitFromRow(row) {
  return clean({
    id: row.id,
    propertyId: row.listing_id || row.project_id,
    agentId: row.agent_id,
    ownerId: row.owner_id,
    viewerId: row.buyer_id,
    buyer: { name: row.buyer_name, phone: row.buyer_phone },
    email: row.buyer_email,
    slot: row.time_slot,
    method: row.contact_method,
    date: row.visit_date,
    status: row.status,
    createdAt: row.created_at,
  });
}
