import { startTransition, useEffect, useState } from "react";
import { opensScrolled } from "./backStack";

const FIRST = 4;

/** Items to draw now: a screenful first when a new list starts at its top. */
export function useFeed(items) {
  const ids = items.map((p) => p.id).join();
  const [state, setState] = useState({ ids: null, all: true });
  let { all } = state;
  if (state.ids !== ids) {
    // Scrolled down already: draw everything, or the page would jump.
    all = items.length <= FIRST || opensScrolled() || window.scrollY > 200;
    setState({ ids, all });
  }
  useEffect(() => {
    if (all) return undefined;
    let timer;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() =>
        startTransition(() =>
          setState((s) => (s.ids === ids ? { ids, all: true } : s)),
        ),
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [all, ids]);
  return all ? items : items.slice(0, FIRST);
}
