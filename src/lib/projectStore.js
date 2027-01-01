import { useSyncExternalStore } from "react";
import { projects as samples } from "../data/projects";

// Projects posted here are kept on this device; there is no server table yet.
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
let all = [...posted, ...samples];
const listeners = new Set();

function write(next) {
  // Throws when the device is full, so the form can say so.
  localStorage.setItem(KEY, JSON.stringify(next));
  posted = next;
  all = [...posted, ...samples];
  listeners.forEach((fn) => fn());
}

export const addProject = (project) => write([project, ...posted]);
export const clearProjects = () => {
  clearProjectDraft();
  write([]);
};
export const removeProject = (id) => write(posted.filter((p) => p.id !== id));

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
