import { reducedMotion } from "./agentMotion";

const NAME = "property-photo";
let tapped = null;
let pending = null;
let latest = null;

/** Show a page that is still waiting for its photo motion to start. Must run
    before the next address change, or the pages would appear out of order. */
export function finishRoute() {
  pending?.();
}

const inView = (el) => {
  const r = el.getBoundingClientRect();
  return (
    r.width > 40 &&
    r.bottom > 60 &&
    r.top < innerHeight - 60 &&
    r.right > 20 &&
    r.left < innerWidth - 20
  );
};
const hero = () => document.querySelector(".pd-hero-strip img");

/** Remember the photo of the card being opened. */
export function trackPhotos() {
  const tap = (e) => {
    const card = e.target.closest?.("article, li, .home-popular-item");
    const image = card?.querySelector("img");
    tapped = image ? { image, at: Date.now() } : null;
  };
  document.addEventListener("click", tap, true);
  return () => document.removeEventListener("click", tap, true);
}

/**
 * Pages change instantly. The one exception is opening a property: the card's
 * photo grows into the page's photo, and shrinks back when you return.
 * Only the photo moves, so the page underneath stays usable.
 */
export function routeMotion(change, { from = "", to = "" } = {}) {
  const opening = to.startsWith("property/") && !from.startsWith("property/");
  const closing = from.startsWith("property/") && !to.startsWith("property/");
  const start =
    opening && tapped && Date.now() - tapped.at < 1500
      ? tapped.image
      : closing
        ? hero()
        : null;
  tapped = null;
  if (
    !document.startViewTransition ||
    reducedMotion() ||
    !start?.isConnected ||
    !inView(start)
  ) {
    change();
    return;
  }
  const source = start.currentSrc || start.src;
  const root = document.documentElement;
  let end = null;
  root.classList.add("photo-motion");
  start.style.viewTransitionName = NAME;
  const show = () => {
    if (pending !== show) return false;
    pending = null;
    start.style.viewTransitionName = "";
    change();
    return true;
  };
  pending = show;
  const transition = document.startViewTransition(() => {
    if (!show()) {
      transition.skipTransition();
      return;
    }
    end = opening
      ? hero()
      : [...document.querySelectorAll("main article img, main li img")].find(
          (img) => (img.currentSrc || img.src) === source && inView(img),
        );
    if (end) end.style.viewTransitionName = NAME;
    else transition.skipTransition();
  });
  latest = transition;
  transition.ready.catch(() => {});
  transition.finished
    .catch(() => {})
    .finally(() => {
      if (end) end.style.viewTransitionName = "";
      if (latest === transition) root.classList.remove("photo-motion");
    });
}
