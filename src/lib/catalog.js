// Public listings and agents. Comes from Supabase when it is configured, otherwise from the
// bundled demo data (unit tests and key-less local builds). Exports are live bindings, so
// modules that import them always see the latest data after a reload.
import { useSyncExternalStore } from "react";
import { backendEnabled } from "./supabase";
import { withPlotSize } from "./plotSize";

export let properties = [];
export let agentListings = [];
export let agents = [];
let version = 0;
let status = backendEnabled ? "loading" : "ready";
let error = "";
const listeners = new Set();

function publish(next) {
  properties = next.properties.map(withPlotSize);
  agentListings = next.agentListings.map(withPlotSize);
  agents = next.agents;
  version += 1;
  listeners.forEach((fn) => fn());
}

// Written out in full (not `!backendEnabled`) so production builds with Supabase keys
// fold this branch away; top-level await is not allowed in the production target.
if (
  !(
    import.meta.env.VITE_SUPABASE_URL &&
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  ) ||
  import.meta.env.MODE === "test"
) {
  const [p, l, a] = await Promise.all([
    import("../data/properties.json"),
    import("../data/agentListings.json"),
    import("../data/agents.json"),
  ]);
  properties = p.default.map(withPlotSize);
  agentListings = l.default.map(withPlotSize);
  agents = withLocalAgentEdits(a.default);
}

// Demo mode keeps agents' own profile edits on this device.
export const AGENT_EDITS_KEY = "centometer-agent-edits";
export function readLocalAgentEdits() {
  try {
    const edits = JSON.parse(
      localStorage.getItem("centometer-agent-edits") || "{}",
    );
    return edits && typeof edits === "object" ? edits : {};
  } catch {
    return {};
  }
}
function withLocalAgentEdits(list) {
  const edits = readLocalAgentEdits();
  return list.map((a) => (edits[a.id] ? { ...a, ...edits[a.id] } : a));
}

let inflight = null;
export function reloadCatalog() {
  if (!backendEnabled) return Promise.resolve();
  if (inflight) return inflight;
  inflight = import("./backend")
    .then(({ fetchCatalog }) => fetchCatalog())
    .then((next) => {
      status = "ready";
      error = "";
      publish(next);
    })
    .catch((e) => {
      status = properties.length ? "ready" : "error";
      error = e.message || "Listings could not be loaded.";
      version += 1;
      listeners.forEach((fn) => fn());
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Replace or add one listing locally after a successful write, without a full reload. */
export function upsertCatalogListing(listing) {
  const id = String(listing.id);
  const without = (xs) => xs.filter((p) => String(p.id) !== id);
  publish({
    agents,
    properties: listing.agentId
      ? without(properties)
      : [listing, ...without(properties)],
    agentListings: listing.agentId
      ? [listing, ...without(agentListings)]
      : without(agentListings),
  });
}

export function upsertCatalogAgent(agent) {
  publish({
    properties,
    agentListings,
    // Replace in place so the agent keeps its position in lists.
    agents: agents.some((a) => a.id === agent.id)
      ? agents.map((a) => (a.id === agent.id ? agent : a))
      : [...agents, agent],
  });
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const snapshot = () => version;

/** Re-render when the catalog changes. Returns { version, status, error, retry }. */
export function useCatalog() {
  const v = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { version: v, status, error, retry: reloadCatalog };
}

if (backendEnabled) void reloadCatalog();
