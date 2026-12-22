import { backendEnabled } from "./supabase";
import {
  AGENT_EDITS_KEY,
  readLocalAgentEdits,
  upsertCatalogAgent,
} from "./catalog";

/**
 * Save an agent's own details (city, areas, experience, languages, …).
 * Live backend: writes the agent row. Demo: remembers the edit on this device.
 * Either way the catalog updates so every page shows the change at once.
 */
export async function saveAgentDetails(agent, patch) {
  if (backendEnabled) {
    const { updateAgentProfile } = await import("./backend");
    const saved = await updateAgentProfile(agent.id, patch);
    upsertCatalogAgent({ ...agent, ...saved });
    return;
  }
  const edits = readLocalAgentEdits();
  edits[agent.id] = { ...edits[agent.id], ...patch };
  localStorage.setItem(AGENT_EDITS_KEY, JSON.stringify(edits));
  upsertCatalogAgent({ ...agent, ...patch });
}
