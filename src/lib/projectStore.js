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
export const clearProjects = () => write([]);
export const removeProject = (id) => write(posted.filter((p) => p.id !== id));

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const allProjects = () => all;
export const useProjects = () => useSyncExternalStore(subscribe, allProjects);
