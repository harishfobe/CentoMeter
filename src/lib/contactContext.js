import { useSyncExternalStore } from "react";

/**
 * Lets property cards fetch an owner's private number on tap (live backend),
 * the same way the property page does. The app registers the handler once;
 * without it, cards use only the numbers already on the listing.
 */
let handler = null;
const listeners = new Set();

export function setContactReveal(next) {
  if (next === handler) return;
  handler = next;
  listeners.forEach((fn) => fn());
}

export function useContactReveal() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => handler,
    () => handler,
  );
}
