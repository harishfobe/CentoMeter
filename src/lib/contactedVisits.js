const LABEL = {
  requested: "Requested",
  accepted: "Accepted",
  declined: "Declined",
  cancelled: "Cancelled",
};

/** The signed-in buyer's visits on the server, as cards for Contacted. */
export const visitEntries = (visits, viewerId) =>
  (visits || [])
    .filter((v) => v.viewerId === viewerId)
    .map((v) => ({
      id: v.id,
      propertyId: v.propertyId,
      name: v.buyer?.name,
      phone: v.buyer?.phone,
      email: v.email,
      kind: "Visit request",
      status: LABEL[v.status] || v.status,
      date: v.date,
      slot: v.slot,
      method: v.method,
      live: true,
    }));
