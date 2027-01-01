/** Today in India as yyyy-mm-dd, so a visit stays open for the whole of its day. */
export function todayInIndia(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Visits buyers booked on this person's own listings.
 * Listings under an agent profile stay in the agent dashboard, so an agent
 * does not see the same request twice.
 */
export function ownerVisits(visits, { ownerId, listingIds = [], isAgent }) {
  const own = new Set(listingIds.map(String));
  return (visits || []).filter(
    (v) =>
      !(isAgent && v.agentId) &&
      ((v.ownerId && v.ownerId === ownerId) || own.has(String(v.propertyId))),
  );
}

/** "new" needs a reply, "accepted" is still to come, everything else is past. */
export function visitGroup(visit, today = todayInIndia()) {
  if (visit.date && visit.date < today) return "past";
  if (visit.status === "requested") return "new";
  if (visit.status === "accepted") return "accepted";
  return "past";
}

/** "3:00 PM" as minutes, so visits on one day sort by time. */
function slotMinutes(slot) {
  const m = /^(\d{1,2}):(\d{2})\s*([AP])M$/i.exec(String(slot || "").trim());
  if (!m) return 24 * 60;
  return (
    (Number(m[1]) % 12) * 60 +
    Number(m[2]) +
    (m[3].toUpperCase() === "P" ? 720 : 0)
  );
}

/** Soonest visit first; past visits run backwards from the latest. */
export function groupVisits(visits, today = todayInIndia()) {
  const groups = { new: [], accepted: [], past: [] };
  for (const v of visits) groups[visitGroup(v, today)].push(v);
  const byDate = (a, b) =>
    String(a.date).localeCompare(String(b.date)) ||
    slotMinutes(a.slot) - slotMinutes(b.slot);
  groups.new.sort(byDate);
  groups.accepted.sort(byDate);
  groups.past.sort((a, b) => byDate(b, a));
  return groups;
}
