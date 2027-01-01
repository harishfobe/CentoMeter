const LIMIT = 500;

/**
 * Removing a card only tidies this person's list, so it is remembered by id
 * and status: when the lister replies, the card comes back with the news.
 */
export const requestKey = (r) => r.id + ":" + r.status;

export const shownRequests = (rows, hidden) =>
  rows.filter((r) => !hidden.includes(requestKey(r)));

export const hideRequest = (hidden, r) =>
  [requestKey(r), ...hidden.filter((key) => key !== requestKey(r))].slice(
    0,
    LIMIT,
  );

/** Is someone still expecting this visit or request? */
export function stillOpen(r, now = Date.now()) {
  const status = String(r.status || "").toLowerCase();
  if (["declined", "cancelled", "revoked", "expired"].includes(status))
    return false;
  if (r.expiresAt && Date.parse(r.expiresAt) <= now) return false;
  // A visit counts until the end of its day.
  if (r.date && Date.parse(r.date + "T23:59:59+05:30") < now) return false;
  return true;
}
