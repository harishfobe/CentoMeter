import { useCallback, useEffect, useRef, useState } from "react";
import { readLocal } from "./Discovery";
import { backendEnabled, supabase } from "./lib/supabase";
import {
  fetchMyListings,
  saveMyListings,
  setSessionUser,
  isRealUser,
} from "./lib/backend";
import { reloadCatalog } from "./lib/catalog";
import {
  migrateDraftPhotos,
  restoreListings,
  persistListings,
  hasPhotoRestoreFailure,
} from "./PhotoStorage";

function useDeviceListingStorage(onProblem) {
  const [drafts, setState] = useState(() => {
    const value = readLocal("centometer-listings", []);
    return Array.isArray(value) ? value : [];
  });
  const latest = useRef(drafts),
    initial = useRef(drafts);
  const [ready, setReady] = useState(false);
  const report = useRef(onProblem);
  report.current = onProblem;
  const mounted = useRef(false),
    queue = useRef(Promise.resolve()),
    timer = useRef(null),
    manual = useRef(0),
    dirty = useRef(false);
  const setDrafts = useCallback((value) => {
    const next = typeof value === "function" ? value(latest.current) : value;
    latest.current = next;
    dirty.current = true;
    setState(next);
  }, []);
  const write = useCallback((next) => {
    const job = queue.current
      .then(() => persistListings(next))
      .catch(() => ({ ok: false, photosSaved: false }));
    queue.current = job;
    return job;
  }, []);
  const saveListings = useCallback(
    async (next) => {
      clearTimeout(timer.current);
      manual.current++;
      try {
        return await write(next);
      } finally {
        manual.current--;
      }
    },
    [write],
  );
  useEffect(() => {
    mounted.current = true;
    let active = true;
    void migrateDraftPhotos().catch(() => {
      if (active)
        report.current?.(
          "Saved draft photos could not be upgraded. Your existing drafts are unchanged.",
        );
    });
    void restoreListings(initial.current)
      .then((items) => {
        if (!active) return;
        // Hydration may finish after a user edit/delete; replace only untouched records.
        const hydrated = latest.current.map((record) => {
          const i = initial.current.indexOf(record);
          return i >= 0 ? items[i] : record;
        });
        if (items.some(hasPhotoRestoreFailure))
          report.current?.(
            "Some saved photos could not be restored. Please try again later.",
          );
        latest.current = hydrated;
        setState(hydrated);
      })
      .catch(() => {
        if (active)
          report.current?.(
            "Saved photos could not be restored. Listing details are still available.",
          );
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    if (!ready || !dirty.current) return;
    const snapshot = drafts;
    timer.current = setTimeout(() => {
      if (manual.current || latest.current !== snapshot) return;
      void write(snapshot)
        .then((result) => {
          if (!mounted.current) return;
          if (!result.ok)
            report.current?.(
              "Listing changes could not be saved. Device storage is unavailable.",
            );
          else if (!result.photosSaved)
            report.current?.(
              "Listing details saved. Some photos could not be kept on this device.",
            );
          if (result.ok && latest.current === snapshot) dirty.current = false;
        })
        .catch(() => {
          if (mounted.current)
            report.current?.(
              "Listing changes could not be saved. Please try again.",
            );
        });
    }, 500);
    return () => clearTimeout(timer.current);
  }, [drafts, ready, write]);
  return { drafts, setDrafts, ready, saveListings };
}

/** Supabase mode: "drafts" are the signed-in owner's listings stored on the server. */
function useServerListingStorage(onProblem, profileName) {
  const [drafts, setState] = useState([]);
  const [ready, setReady] = useState(false);
  const latest = useRef([]);
  const synced = useRef([]);
  const report = useRef(onProblem);
  report.current = onProblem;
  const queue = useRef(Promise.resolve());

  const load = useCallback(async () => {
    try {
      const rows = isRealUser() ? await fetchMyListings() : [];
      latest.current = rows;
      synced.current = rows;
      setState(rows);
    } catch (error) {
      report.current?.(error.message);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"].includes(event))
        return;
      setSessionUser(session?.user);
      // Supabase advises not awaiting its own calls inside this callback.
      setTimeout(load, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  const setDrafts = useCallback((value) => {
    const next = typeof value === "function" ? value(latest.current) : value;
    latest.current = next;
    setState(next);
  }, []);

  const saveListings = useCallback(async (next) => {
    const job = queue.current.then(async () => {
      try {
        const saved = await saveMyListings(
          next,
          synced.current,
          profileName?.current,
        );
        synced.current = saved;
        latest.current = saved;
        setState(saved);
        void reloadCatalog();
        return { ok: true, photosSaved: true };
      } catch (error) {
        report.current?.(error.message);
        return { ok: false, photosSaved: false, error: error.message };
      }
    });
    queue.current = job.catch(() => {});
    return job;
  }, []);

  // Deletions and status edits made through setDrafts are pushed after a short pause.
  useEffect(() => {
    if (!ready || drafts === synced.current) return;
    const snapshot = drafts;
    const timer = setTimeout(() => {
      if (latest.current !== snapshot) return;
      void saveListings(snapshot).then(({ ok }) => {
        // Show what the server still has, not a change it refused.
        if (ok || latest.current !== snapshot) return;
        latest.current = synced.current;
        setState(synced.current);
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [drafts, ready, saveListings]);

  return { drafts, setDrafts, ready, saveListings };
}

export default function useListingStorage(onProblem, profileName) {
  return backendEnabled
    ? useServerListingStorage(onProblem, profileName)
    : useDeviceListingStorage(onProblem);
}
