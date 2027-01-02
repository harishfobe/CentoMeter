import { useSyncExternalStore, useCallback } from "react";
import { readLocal, writeLocal } from "../Discovery";
import { indianMobile } from "../PropertyModel";
import {
  accessStatus,
  setAccessRequests,
  setAccessViewer,
} from "./locationAccess";
import { backendEnabled } from "./supabase";
import * as remote from "./backend";
let viewerId;
try {
  viewerId = sessionStorage.getItem("centometer-buyer");
  if (!viewerId) {
    viewerId = crypto.randomUUID();
    sessionStorage.setItem("centometer-buyer", viewerId);
  }
} catch {
  viewerId = "session-" + Math.random().toString(36).slice(2);
}
export { viewerId };
setAccessViewer(viewerId);
/** Signed-in (or guest) Supabase user id replaces the per-tab viewer id. */
export function setViewer(id) {
  if (!id || id === viewerId) return;
  viewerId = id;
  setAccessViewer(id);
  listeners.forEach((fn) => fn());
}
/** Replace leads with the server's copy after sign-in or a refresh. */
export function hydrateLeads({ requests, visits }) {
  state = { ...state, requests, visits };
  // Also replaces the copy on this device, so logging out leaves no buyer details.
  writeLocal(key, state);
  setAccessRequests(state.requests);
  listeners.forEach((fn) => fn());
}
export function hydrateFollows(followed) {
  state = {
    ...state,
    followed: [...new Set([...state.followed, ...followed])],
  };
  listeners.forEach((fn) => fn());
}
/** Older versions kept agent listings in a second saved list; hand them over once. */
export function takeLegacySaved() {
  const ids = state.saved;
  if (ids.length) {
    state = { ...state, saved: [] };
    writeLocal(key, state);
  }
  return ids;
}
const upsertBy = (rows, row) => [row, ...rows.filter((r) => r.id !== row.id)];
const key = "centometer-agents-v2";
const empty = {
  followed: [],
  saved: [],
  requests: [],
  visits: [],
  overrides: {},
  reports: [],
  events: [],
};
const stored = readLocal(key, null);
let state =
  stored && typeof stored === "object" ? { ...empty, ...stored } : empty;
for (const field of [
  "followed",
  "saved",
  "requests",
  "visits",
  "reports",
  "events",
])
  if (!Array.isArray(state[field])) state[field] = [];
if (!state.overrides || typeof state.overrides !== "object")
  state.overrides = {};
const listeners = new Set();
setAccessRequests(state.requests);
export const LIMITS = { daily: 5, declineCooldownMs: 86400000 };
export const snapshot = () => state;
let writeTimer;
const pendingToggles = new Map();
export function flushStore() {
  clearTimeout(writeTimer);
  if (writeLocal(key, state)) {
    pendingToggles.clear();
    return true;
  }
  if (pendingToggles.size) {
    for (const { field, id, had } of pendingToggles.values()) {
      const values = state[field].filter((value) => value !== id);
      state = { ...state, [field]: had ? [...values, id] : values };
    }
    pendingToggles.clear();
    listeners.forEach((fn) => fn());
    notifyAgent("Could not save this change. Your selection was restored.");
  } else {
    notifyAgent(
      "Changes could not be saved on this device. Keep this page open and try again.",
    );
  }
  return false;
}
if (typeof window !== "undefined")
  window.addEventListener("pagehide", flushStore);
export function notifyAgent(message) {
  if (typeof window !== "undefined")
    window.dispatchEvent(
      new CustomEvent("centometer-toast", { detail: message }),
    );
}
export function requestVisit(p, buyer, date, extra) {
  const phone = indianMobile(buyer?.phone);
  if (!buyer?.name?.trim() || !phone || !/^\d{4}-\d{2}-\d{2}$/.test(date || ""))
    throw Error("Enter your name, a valid phone number and a visit date.");
  if (!p?.id) throw Error("Choose a listing before requesting a visit.");
  if (backendEnabled)
    return remote
      .requestVisitRemote(p, { name: buyer.name.trim(), phone }, date, extra)
      .then((visit) => {
        updateStore((s) => ({ ...s, visits: upsertBy(s.visits, visit) }));
        notifyAgent("Site visit requested.");
        return visit;
      });
  const visit = {
    id: crypto.randomUUID(),
    propertyId: p.id,
    agentId: p.agentId,
    viewerId,
    buyer: { name: buyer.name.trim(), phone },
    date,
    ...(extra?.slot ? { slot: extra.slot } : {}),
    ...(extra?.method ? { method: extra.method } : {}),
    ...(extra?.email ? { email: extra.email } : {}),
    status: "requested",
    createdAt: new Date().toISOString(),
  };
  updateStore((s) => ({ ...s, visits: [visit, ...s.visits] }));
  notifyAgent("Site visit requested.");
  return visit;
}
export function decideVisit(id, status) {
  if (backendEnabled)
    return remote.decideVisitRemote(id, status).then((visit) => {
      updateStore((s) => ({ ...s, visits: upsertBy(s.visits, visit) }));
      return visit;
    });
  updateStore((s) => ({
    ...s,
    visits: s.visits.map((v) => (v.id === id ? { ...v, status } : v)),
  }));
}
const viewedAgents = new Set();
export function resetStore() {
  clearTimeout(writeTimer);
  state = {
    followed: [],
    saved: [],
    requests: [],
    visits: [],
    overrides: {},
    reports: [],
    events: [],
  };
  pendingToggles.clear();
  setAccessRequests(state.requests);
  writeLocal(key, state);
  listeners.forEach((fn) => fn());
}
export function updateStore(fn) {
  state = fn(state);
  setAccessRequests(state.requests);
  clearTimeout(writeTimer);
  writeTimer = setTimeout(flushStore, 250);
  listeners.forEach((fn) => fn());
}
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export function useAgentStore() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
// Return stable primitives/references so unrelated store updates do not render consumers.
export function useAgentSelector(select) {
  const getSnapshot = useCallback(() => select(state), [select]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
export function toggleStore(field, id) {
  const token = field + ":" + id;
  if (!pendingToggles.has(token))
    pendingToggles.set(token, { field, id, had: state[field].includes(id) });
  updateStore((s) => ({
    ...s,
    [field]: s[field].includes(id)
      ? s[field].filter((x) => x !== id)
      : [...s[field], id],
  }));
  if (typeof navigator !== "undefined") navigator.vibrate?.(8);
}
export function canRequest(requests, id, buyer = viewerId, now = Date.now()) {
  const own = requests.filter((r) => r.viewerId === buyer);
  const last = own.find((r) => r.propertyId === id);
  if (last && ["requested", "approved"].includes(accessStatus(last, now)))
    return "A request is already active.";
  if (
    last &&
    ["declined", "revoked"].includes(last.status) &&
    now - Date.parse(last.repliedAt || last.createdAt) <
      LIMITS.declineCooldownMs
  )
    return "Please wait 24 hours after a decline or revocation.";
  if (
    own.filter((r) => now - Date.parse(r.createdAt) < 86400000).length >=
    LIMITS.daily
  )
    return "Daily request limit reached. Try tomorrow.";
  return "";
}
export function requestLocation(p, buyer, source = "direct") {
  const error = canRequest(state.requests, p?.id);
  const phone = indianMobile(buyer?.phone);
  if (error) throw Error(error);
  if (!buyer?.name?.trim() || !phone || !buyer?.consent)
    throw Error("Enter your name, a valid phone number and consent.");
  if (!p?.id) throw Error("Choose a listing before requesting its location.");
  if (backendEnabled)
    return remote
      .requestLocationRemote(
        p,
        { ...buyer, name: buyer.name.trim(), phone },
        source,
      )
      .then((request) => {
        updateStore((s) => ({ ...s, requests: upsertBy(s.requests, request) }));
        return request;
      });
  const request = {
    id: crypto.randomUUID(),
    propertyId: p.id,
    agentId: p.agentId,
    viewerId,
    buyer: { ...buyer, name: buyer.name.trim(), phone },
    source: ["ig", "share"].includes(source) ? source : "direct",
    status: "requested",
    createdAt: new Date().toISOString(),
  };
  updateStore((s) => ({ ...s, requests: [request, ...s.requests] }));
  return request;
}
export function decideRequest(id, status, hours = 24) {
  if (backendEnabled)
    return remote.decideRequestRemote(id, status, hours).then((request) => {
      updateStore((s) => ({ ...s, requests: upsertBy(s.requests, request) }));
      return request;
    });
  updateStore((s) => ({
    ...s,
    requests: s.requests.map((r) =>
      r.id === id
        ? {
            ...r,
            status,
            repliedAt: new Date().toISOString(),
            expiresAt:
              status === "approved" && hours
                ? new Date(Date.now() + hours * 3600000).toISOString()
                : null,
          }
        : r,
    ),
  }));
}
export function recordEvent(kind, agentId, source = "direct") {
  if (backendEnabled) remote.recordAgentEvent(agentId, kind, source);
  if (kind === "views") {
    const sessionKey = "centometer-view:" + agentId;
    if (viewedAgents.has(agentId)) return;
    try {
      if (sessionStorage.getItem(sessionKey)) return;
      sessionStorage.setItem(sessionKey, "1");
    } catch {
      /* Memory fallback for this session. */
    }
    viewedAgents.add(agentId);
  }
  updateStore((s) => ({
    ...s,
    events: [
      ...s.events.slice(-999),
      { kind, agentId, source, at: new Date().toISOString() },
    ],
  }));
}
