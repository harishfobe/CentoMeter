import { reducedMotion } from "./agentMotion";

const OPEN = 300;
const CLOSE = 260;
const FADE = 100;
let tapped = null;
let pending = null;
let flight = null;
let swiped = false;

/** Show a page that is still waiting for its photo to start moving. Must run
    before the next address change, or the pages would appear out of order. */
export function finishRoute() {
  pending?.();
}

const inView = (r) =>
  r &&
  r.width > 40 &&
  r.top + r.height > 60 &&
  r.top < innerHeight - 60 &&
  r.left + r.width > 20 &&
  r.left < innerWidth - 20;

const heroStrip = () => document.querySelector(".pd-hero-strip");

// The white sheet of the property page covers the photo's last pixels.
const SHEET = 22;
/** Where the property page puts its photo on a phone (see .pd-hero). `cut` is
    the part of the photo hidden below the visible box. */
const heroBox = () => ({
  left: 0,
  top: 0,
  width: innerWidth,
  height: Math.min(innerWidth * 0.86, innerHeight * 0.62) - SHEET,
  cut: SHEET,
});
const boxOf = (el) => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { left, top, width, height, cut: 0 };
};
// The card each open property came from, so going back can start at once.
const cards = new Map();

/** Remember the photo of the card being opened. */
export function trackPhotos() {
  const tap = (e) => {
    const card = e.target.closest?.("article, li, .home-popular-item");
    const image = card?.querySelector("img");
    tapped = image ? { image, at: Date.now() } : null;
  };
  // Safari already slides the page when you swipe back from the edge.
  const pop = (e) => {
    swiped = Boolean(e.hasUAVisualTransition);
  };
  document.addEventListener("click", tap, true);
  window.addEventListener("popstate", pop, true);
  return () => {
    document.removeEventListener("click", tap, true);
    window.removeEventListener("popstate", pop, true);
  };
}

// ease-out for opening, the drawer curve's shape for closing
const ease = (t) => 1 - (1 - t) ** 4;

/**
 * A copy of the photo that flies between two boxes. Every frame is worked out
 * beforehand and uses transforms only, so the phone's graphics chip plays it
 * even while the next page is still being built.
 */
function fly(image, home) {
  const ratio = image.naturalWidth / image.naturalHeight || 1.25;
  const box = document.createElement("div");
  const photo = new Image();
  const full = home.height + home.cut;
  const width = Math.max(home.width, full * ratio);
  const height = width / ratio;
  box.className = "photo-flight";
  box.setAttribute("aria-hidden", "true");
  Object.assign(box.style, {
    left: home.left + "px",
    top: home.top + "px",
    width: home.width + "px",
    height: home.height + "px",
  });
  photo.decoding = "sync";
  photo.alt = "";
  photo.src = image.currentSrc || image.src;
  Object.assign(photo.style, {
    left: (home.width - width) / 2 + "px",
    top: (full - height) / 2 + "px",
    width: width + "px",
    height: height + "px",
  });
  box.append(photo);
  document.body.append(box);

  const move = (from, to, duration) => {
    const outer = [];
    const inner = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const at = (key) => from[key] + (to[key] - from[key]) * ease(i / steps);
      const w = at("width");
      const h = at("height");
      const x = at("left") + w / 2 - home.left - home.width / 2;
      const y = at("top") + h / 2 - home.top - home.height / 2;
      const sx = w / home.width;
      const sy = h / home.height;
      // The photo keeps its own shape while the frame around it changes.
      const whole = h + at("cut");
      const cover = Math.max(w, whole * ratio) / width;
      // Middle of the photo, measured from the middle of the frame.
      const middle = at("cut") / 2 / sy;
      outer.push({
        transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})`,
      });
      inner.push({
        transform: `translateY(${middle - home.cut / 2}px) scale(${cover / sx}, ${cover / sy})`,
      });
    }
    const options = { duration, easing: "linear", fill: "both" };
    photo.animate(inner, options);
    return box.animate(outer, options);
  };
  let landed = false;
  const land = () => {
    if (flight === api) flight = null;
    if (!box.isConnected || landed) return;
    landed = true;
    box
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: FADE,
        fill: "forwards",
      })
      .finished.catch(() => {})
      .finally(() => box.remove());
  };
  const api = { move, land, remove: () => box.remove() };
  flight?.remove();
  flight = api;
  return api;
}

const frame = () => new Promise((done) => requestAnimationFrame(done));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Pages change instantly. The one exception is opening a property on a phone:
 * the card's photo grows into the page's photo, and shrinks back on return.
 */
export function routeMotion(change, { from = "", to = "" } = {}) {
  const opening = to.startsWith("property/") && !from.startsWith("property/");
  const closing = from.startsWith("property/") && !to.startsWith("property/");
  const tap = tapped;
  const skip = swiped;
  tapped = null;
  swiped = false;
  flight?.remove();
  flight = null;
  const plain =
    skip || innerWidth > 760 || !document.body.animate || reducedMotion();

  // Start the photo first, then build the page while it is on its way.
  const during = (moving, left) => {
    const show = () => {
      if (pending !== show) return;
      pending = null;
      change();
    };
    pending = show;
    return Promise.race([
      moving.ready.then(frame).then(() => {
        // The copy is on screen now, so the photo it came from can go.
        left.style.visibility = "hidden";
        // One more frame, so that shows before the page is built.
        return frame().then(frame);
      }),
      wait(110),
    ])
      .catch(() => {})
      .then(show);
  };

  if (!plain && opening && tap && Date.now() - tap.at < 1500) {
    const { image } = tap;
    const card = boxOf(image);
    if (image.isConnected && image.naturalWidth && inView(card)) {
      cards.set(to, { card, source: image.src });
      const photo = fly(image, heroBox());
      const moving = photo.move(card, heroBox(), OPEN);
      during(moving, image).then(() => {
        image.style.visibility = "";
      });
      moving.finished
        .then(() =>
          Promise.race([
            heroStrip()?.querySelector("img")?.decode(),
            wait(400),
          ]),
        )
        .catch(() => {})
        .then(photo.land);
      return;
    }
  }

  if (!plain && closing) {
    const known = cards.get(from);
    cards.delete(from);
    const strip = heroStrip();
    const seen =
      strip?.querySelectorAll("img")[
        Math.round(strip.scrollLeft / (strip.clientWidth || 1))
      ];
    if (known && seen?.naturalWidth && scrollY < 4 && inView(known.card)) {
      const photo = fly(seen, heroBox());
      const moving = photo.move(heroBox(), known.card, CLOSE);
      let target;
      during(moving, strip).then(() => {
        // Normally the card is exactly where it was left.
        target = [
          ...document.querySelectorAll("main article img, main li img"),
        ].find(
          (img) =>
            img.src === known.source &&
            Math.abs(boxOf(img).top - known.card.top) < 12,
        );
        if (target) target.style.visibility = "hidden";
        else photo.land();
      });
      moving.finished
        .catch(() => {})
        .then(() => {
          if (target) target.style.visibility = "";
          photo.land();
        });
      return;
    }
  }
  change();
}
