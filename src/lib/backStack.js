import { useEffect, useRef, useState } from "react";

/* Every visited page is one browser history entry. The entry carries an id, and
   what the page looked like (scroll, tabs, filters) is kept under that id, so
   the app's back arrow and the phone's Back button return to the same place. */

const STORE = "centometer-pages";
const LIMIT = 60;

export const hashRoute = () => {
  const route = window.location.hash.slice(1) || "home";
  // The agents page keeps its filters in the link; it is still the same page.
  return route.startsWith("agents?") ? "agents" : route;
};

let pages = {};
try {
  pages = JSON.parse(sessionStorage.getItem(STORE)) || {};
} catch {
  /* Storage can be blocked: positions then last until the app is closed. */
}
let current = null;
let replacing = false;
let settling = 0;
// The address already changed but the old page is still on screen.
let swapping = false;
let runs = 0;

const record = (id) => (pages[id] ??= { scroll: 0, boxes: {}, state: {} });
const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function mark(entry) {
  current = entry;
  try {
    window.history.replaceState({ ...window.history.state, cm: entry }, "");
  } catch {
    /* Back still works; only the position is lost. */
  }
  const ids = Object.keys(pages);
  for (const id of ids.slice(0, Math.max(0, ids.length - LIMIT)))
    if (id !== entry.id) delete pages[id];
}

/** First page of this visit. A reload keeps its entry and its position. */
export function startPages() {
  const known = window.history.state?.cm;
  if (known) current = known;
  else mark({ id: newId(), depth: 0, prev: null });
}

/** The address changed. Returns true when it is a page visited before. */
export function arriveAt(previousRoute) {
  swapping = true;
  const known = window.history.state?.cm;
  const replaced = replacing;
  replacing = false;
  if (known) {
    current = known;
    return true;
  }
  mark(
    replaced && current
      ? { id: newId(), depth: current.depth, prev: current.prev }
      : { id: newId(), depth: (current?.depth ?? 0) + 1, prev: previousRoute },
  );
  return false;
}

/** Go to the page this one was opened from; `fallback` for shared links. */
export function pageBack(fallback = "home") {
  if (!current?.depth) return replacePage(fallback);
  // An open dialog or list owns one extra entry above its page.
  window.history.go(window.history.state?.centometerOverlay ? -2 : -1);
}

/** Swap the page without leaving a step that Back would bounce on. */
export function replacePage(route) {
  if (hashRoute() === route) return;
  replacing = !window.history.state?.centometerOverlay;
  window.location.replace("#" + route);
}

/** True when the page on screen has to open further down than its top. */
export const opensScrolled = () => (pages[current?.id]?.scroll || 0) > 200;
export const previousPage = () => (current?.depth ? current.prev : null);
export const savePage = (key, value) => {
  if (current) record(current.id).state[key] = value;
};
export const readPage = (key) =>
  current ? pages[current.id]?.state[key] : undefined;

/** useState that is remembered for this visit to the page. */
export function usePageState(key, initial) {
  const id = useRef(current?.id).current;
  const [value, setValue] = useState(() => {
    const kept = id ? pages[id]?.state : null;
    if (kept && Object.hasOwn(kept, key)) return kept[key];
    return typeof initial === "function" ? initial() : initial;
  });
  useEffect(() => {
    if (id) record(id).state[key] = value;
  }, [id, key, value]);
  return [value, setValue];
}

/* ---------- scroll positions ---------- */
// Carousels and lists inside the page: first class name + position among them.
const boxKey = (el) => {
  const name = el.classList[0];
  if (!name || !el.closest("main") || el.closest("[role=dialog], .modal"))
    return null;
  const all = [...document.getElementsByClassName(name)];
  return name + ":" + all.indexOf(el);
};

export const pageShown = () => {
  swapping = false;
};

export function restorePage(returning) {
  pageShown();
  const page = returning ? pages[current?.id] : null;
  if (!page) {
    // A page not seen before starts at the top.
    settling = 0;
    if (window.scrollY) window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  const target = page.scroll;
  const boxes = Object.entries(page.boxes);
  const run = (settling = ++runs);
  const until = performance.now() + 1500;
  let still = 0;
  const stop = () => {
    if (settling === run) settling = 0;
    for (const type of ["touchstart", "wheel", "keydown", "pointerdown"])
      window.removeEventListener(type, stop);
  };
  for (const type of ["touchstart", "wheel", "keydown", "pointerdown"])
    window.addEventListener(type, stop, { passive: true });
  // Pages that load in pieces may still be short on the first frame, so keep
  // placing them until the position holds.
  const settle = () => {
    if (settling !== run) return;
    if (Math.abs(window.scrollY - target) > 1) {
      window.scrollTo({ left: 0, top: target, behavior: "instant" });
    }
    let ok = Math.abs(window.scrollY - target) <= 2;
    for (const [key, [left, top]] of boxes) {
      const [name, index] = key.split(":");
      const el = document.getElementsByClassName(name)[index];
      if (!el) {
        ok = false;
        continue;
      }
      if (
        Math.abs(el.scrollLeft - left) > 1 ||
        Math.abs(el.scrollTop - top) > 1
      )
        el.scrollTo({ left, top, behavior: "instant" });
      if (
        Math.abs(el.scrollLeft - left) > 2 ||
        Math.abs(el.scrollTop - top) > 2
      )
        ok = false;
    }
    still = ok ? still + 1 : 0;
    if (still >= 6 || performance.now() > until) return stop();
    requestAnimationFrame(settle);
  };
  settle();
}

/** Remember where each page is scrolled to, for as long as the app is open. */
export function trackPages() {
  const before = window.history.scrollRestoration;
  window.history.scrollRestoration = "manual";
  const scroll = (event) => {
    // Ignore the jump while one page is being swapped for another.
    if (
      swapping ||
      settling ||
      !current ||
      window.history.state?.cm?.id !== current.id
    )
      return;
    const el = event.target;
    if (el === document || el === document.scrollingElement) {
      record(current.id).scroll = Math.round(window.scrollY);
    } else if (el instanceof Element) {
      const key = boxKey(el);
      if (key) record(current.id).boxes[key] = [el.scrollLeft, el.scrollTop];
    }
  };
  // A quick tap can come before the browser reports the last scroll.
  const tap = () => {
    if (
      !swapping &&
      !settling &&
      current &&
      window.history.state?.cm?.id === current.id
    )
      record(current.id).scroll = Math.round(window.scrollY);
  };
  const keep = () => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(pages));
    } catch {
      /* Kept in memory only. */
    }
  };
  document.addEventListener("scroll", scroll, { capture: true, passive: true });
  document.addEventListener("click", tap, true);
  window.addEventListener("pagehide", keep);
  document.addEventListener("visibilitychange", keep);
  return () => {
    window.history.scrollRestoration = before;
    document.removeEventListener("scroll", scroll, { capture: true });
    document.removeEventListener("click", tap, true);
    window.removeEventListener("pagehide", keep);
    document.removeEventListener("visibilitychange", keep);
  };
}
