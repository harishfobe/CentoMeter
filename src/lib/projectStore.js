import { useSyncExternalStore } from "react";
import { projects as samples } from "../data/projects";
import { backendEnabled } from "./supabase";

// With Supabase, posted projects live on the server. Without it (and for ones posted
// before the server had projects) they are kept on this device.
const KEY = "centometer-posted-projects";
const read = () => {
  try {
    const value = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(value) ? value.filter((p) => p?.options?.length) : [];
  } catch {
    return [];
  }
};
let posted = read();
let remote = [];
let all = [...posted, ...samples];
const listeners = new Set();

function publish() {
  all = [...posted, ...remote, ...samples];
  listeners.forEach((fn) => fn());
}

let latest = 0;
/** Loads the server's projects; called at start and when someone logs in or out. */
export async function reloadProjects() {
  if (!backendEnabled) return;
  const turn = ++latest;
  const { fetchProjects } = await import("./backend");
  const next = await fetchProjects();
  // A slower, older answer must not replace a newer one.
  if (turn !== latest) return;
  remote = next;
  publish();
}

function write(next) {
  // Throws when the device is full, so the form can say so.
  localStorage.setItem(KEY, JSON.stringify(next));
  posted = next;
  publish();
}

export async function addProject(project) {
  if (!backendEnabled) return write([project, ...posted]);
  const { postProject } = await import("./backend");
  const saved = await postProject(project);
  latest += 1;
  remote = [saved, ...remote.filter((p) => p.id !== saved.id)];
  return publish();
}
export const clearProjects = () => {
  clearProjectDraft();
  write([]);
};
export async function removeProject(id) {
  if (!remote.some((p) => p.id === id))
    return write(posted.filter((p) => p.id !== id));
  const { deleteProject } = await import("./backend");
  await deleteProject(id);
  latest += 1;
  remote = remote.filter((p) => p.id !== id);
  return publish();
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const allProjects = () => all;
export const useProjects = () => useSyncExternalStore(subscribe, allProjects);

const DRAFT = "centometer-project-draft";
export const readProjectDraft = () => {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT));
    // Drafts from before area ranges cannot be filled back in.
    return draft?.data?.sizes?.every((s) => "min" in s) ? draft : null;
  } catch {
    return null;
  }
};
/** Returns "all", "no-photos" when photos do not fit, or "none". */
export const saveProjectDraft = (data, step) => {
  for (const [photos, kept] of [
    [data.photos, "all"],
    [[], "no-photos"],
  ])
    try {
      localStorage.setItem(
        DRAFT,
        JSON.stringify({ step, data: { ...data, photos } }),
      );
      return kept;
    } catch {
      /* Full or blocked: try the smaller copy. */
    }
  return "none";
};
export function clearProjectDraft() {
  try {
    localStorage.removeItem(DRAFT);
  } catch {
    /* Storage is blocked, so there is no draft to remove. */
  }
}

if (backendEnabled) void reloadProjects().catch(() => {});
