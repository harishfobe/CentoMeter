import React, { useLayoutEffect, useRef } from "react";
import { animateMotion, reducedMotion } from "./agentMotion";

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const still = (el) => !el?.animate || reducedMotion();

const LEAVE = {
  // Each surface leaves the way it came in.
  sheet: [".mx-sheet", { translate: "0 100%" }, 200],
  modal: [".modal", { translate: "0 24px" }, 160],
  viewer: [".pd-viewer-strip", { scale: 0.96 }, 160],
  toast: [null, { translate: "0 12px" }, 160],
};

/** Plays the exit on a picture of the element, so closing is instant for the app. */
function playLeave(el, kind) {
  if (still(el)) return;
  const [selector, to, duration] = LEAVE[kind];
  const ghost = el.cloneNode(true);
  const from = [el, ...el.querySelectorAll("*")];
  const copy = [ghost, ...ghost.querySelectorAll("*")];
  const scrolled = from
    .map((node, i) => [copy[i], node.scrollLeft, node.scrollTop])
    .filter(([, left, top]) => left || top);
  for (const node of copy) node.removeAttribute("id");
  ghost.classList.add("is-leaving");
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  queueMicrotask(() => {
    // Still on the page: it only re-rendered.
    if (el.isConnected) return;
    document.body.append(ghost);
    for (const [node, left, top] of scrolled) {
      node.scrollLeft = left;
      node.scrollTop = top;
    }
    const options = { duration, easing: EASE_OUT, fill: "forwards" };
    if (selector) ghost.querySelector(selector)?.animate([{}, to], options);
    ghost
      .animate([{}, { opacity: 0, ...(selector ? {} : to) }], options)
      .finished.finally(() => ghost.remove());
  });
}

export function useLeave(ref, kind) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !kind) return undefined;
    return () => playLeave(el, kind);
  }, [ref, kind]);
}

export function LeaveBox({ kind, ...props }) {
  const ref = useRef(null);
  useLeave(ref, kind);
  return <div ref={ref} {...props} />;
}

/** Steps and tabs: new content comes from the side it sits on. */
export function useStepMotion(ref, step) {
  const last = useRef(step);
  useLayoutEffect(() => {
    if (last.current === step) return;
    const side = step > last.current ? 1 : -1;
    last.current = step;
    // Bars pinned to the screen stay put; only the content around them moves.
    const pinned = (el) =>
      /fixed|sticky/.test(getComputedStyle(el).position) ||
      [...el.children].some((c) =>
        /fixed|sticky/.test(getComputedStyle(c).position),
      );
    for (const el of ref.current?.children || []) {
      if (pinned(el)) continue;
      animateMotion(
        el,
        [
          { opacity: 0, translate: side * 16 + "px 0" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 220 },
      );
    }
  }, [ref, step]);
}

/**
 * A list of cards. Removing one fades it and closes the gap; any other change
 * (filter, sort, Buy/Rent) softens the swap instead of snapping.
 */
export class MotionList extends React.Component {
  box = React.createRef();
  getSnapshotBeforeUpdate(previous) {
    if (previous.ids === this.props.ids || still(this.box.current)) return null;
    return [...this.box.current.children].map((el) => [
      el,
      el.getBoundingClientRect(),
    ]);
  }
  componentDidUpdate(_props, _state, before) {
    if (!before) return;
    const box = this.box.current;
    const now = [...box.children];
    const gone = before.filter(([el]) => !el.isConnected);
    const added = now.filter((el) => !before.some(([b]) => b === el));
    if (gone.length !== 1 || added.length) {
      animateMotion(box, [{ opacity: 0.35 }, { opacity: 1 }], {
        duration: 180,
      });
      return;
    }
    const [[el, rect]] = gone;
    const ghost = el.cloneNode(true);
    ghost.classList.add("is-leaving");
    ghost.setAttribute("aria-hidden", "true");
    ghost.inert = true;
    Object.assign(ghost.style, {
      position: "fixed",
      top: rect.top + "px",
      left: rect.left + "px",
      width: rect.width + "px",
      height: rect.height + "px",
      margin: 0,
      zIndex: 1,
      pointerEvents: "none",
    });
    box.append(ghost);
    ghost
      .animate([{}, { opacity: 0, scale: 0.96 }], {
        duration: 160,
        easing: EASE_OUT,
        fill: "forwards",
      })
      .finished.finally(() => ghost.remove());
    for (const [card, old] of before) {
      if (!card.isConnected) continue;
      const rectNow = card.getBoundingClientRect();
      const dy = old.top - rectNow.top;
      const seen = rectNow.top < innerHeight && old.bottom > 0;
      if (dy && seen)
        animateMotion(
          card,
          [{ translate: `0 ${dy}px` }, { translate: "0 0" }],
          {
            duration: 240,
          },
        );
    }
  }
  render() {
    const { as: Tag = "div", ...props } = this.props;
    delete props.ids;
    return <Tag ref={this.box} {...props} />;
  }
}

/** A heart pops when it is tapped, not every time a saved card appears. */
export function trackHearts() {
  const tap = (e) => {
    const heart = e.target.closest?.(".heart-btn");
    if (heart) heart.dataset.tapped = "true";
  };
  document.addEventListener("click", tap, true);
  return () => document.removeEventListener("click", tap, true);
}
