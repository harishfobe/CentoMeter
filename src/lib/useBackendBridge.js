// Connects App state to Supabase: session, account, saved data and leads.
// Does nothing when the backend is not configured, so demo/test builds behave as before.
import { useCallback, useEffect, useRef, useState } from "react";
import { backendEnabled, supabase } from "./supabase";
import { readLocal, writeLocal } from "../Discovery";
import * as api from "./backend";
import { reloadCatalog, upsertCatalogAgent, agentListings } from "./catalog";
import {
  hydrateFollows,
  hydrateLeads,
  setViewer,
  snapshot as agentSnapshot,
} from "./agentStore";
import { reloadProjects } from "./projectStore";
import { forgetProjectContacts } from "./projectContact";
import { forgetExactLocations, loadRemoteLocations } from "./locationAccess";

const EMPTY_PROFILE = { name: "", email: "", phone: "", photo: "" };

/** Push changes of `value` to the server, diffing against the last value the server has. */
function useServerSync(active, value, sync, onError) {
  const synced = useRef(undefined);
  const run = useRef(sync);
  run.current = sync;
  const fail = useRef(onError);
  fail.current = onError;
  useEffect(() => {
    if (!active) synced.current = undefined;
  }, [active]);
  useEffect(() => {
    if (!active || synced.current === undefined || synced.current === value)
      return;
    const prev = synced.current;
    const timer = setTimeout(() => {
      run.current(prev, value).then(
        () => {
          synced.current = value;
        },
        (error) => fail.current?.(error.message),
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [active, value]);
  return useCallback((v) => {
    synced.current = v;
  }, []);
}

const union = (a = [], b = []) => [...new Set([...a, ...b])];

// What the server had for this person last time, kept on this device. It tells a
// property removed on one device apart from one newly saved on the other.
const SAVED_BASE = "centometer-saved-base";
const PROJECTS_BASE = "centometer-saved-projects-base";
const writeSavedBase = (user, ids, key = SAVED_BASE) =>
  writeLocal(key, { user, ids });
const readSavedBase = (user, key = SAVED_BASE) => {
  const base = readLocal(key, null);
  return base?.user === user && Array.isArray(base.ids) ? base.ids : [];
};
// Sample projects, and ones kept only on this device, have other ids.
const onServer = (id) => /^prj-my-\d+-[a-z0-9]+$/.test(id);
/** Server list, plus what was saved here since, minus what was removed here since. */
export function mergeSaved(server = [], local = [], base = []) {
  return union(
    server.filter((id) => local.includes(id) || !base.includes(id)),
    local.filter((id) => !base.includes(id)),
  );
}

export default function useBackendBridge({
  saved,
  setSaved,
  savedProjects,
  setSavedProjects,
  notes,
  setNotes,
  collections,
  setCollections,
  savedSearches,
  setSavedSearches,
  recent,
  setRecent,
  agentState,
  setProfile,
  setAccountRole,
  setSignedIn,
  notify,
  onRecovery,
  onCleared,
}) {
  const [account, setAccount] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [authReady, setAuthReady] = useState(!backendEnabled);
  const [contacts, setContacts] = useState({});
  const active = backendEnabled && hydrated;
  const report = useCallback((message) => message && notify(message), [notify]);

  const baseSaved = useServerSync(
    active,
    saved,
    useCallback(async (prev, next) => {
      await api.syncSaved(prev, next);
      writeSavedBase(api.sessionUser()?.id, next);
    }, []),
    report,
  );
  const baseProjects = useServerSync(
    active,
    savedProjects,
    useCallback(async (prev, next) => {
      const ids = next.filter(onServer);
      await api.syncSavedProjects(prev.filter(onServer), ids);
      writeSavedBase(api.sessionUser()?.id, ids, PROJECTS_BASE);
    }, []),
    report,
  );
  const baseNotes = useServerSync(active, notes, api.syncNotes, report);
  const baseCollections = useServerSync(
    active,
    collections,
    api.syncCollections,
    report,
  );
  const baseSearches = useServerSync(
    active,
    savedSearches,
    api.syncSavedSearches,
    report,
  );
  const baseFollows = useServerSync(
    active,
    agentState.followed,
    api.syncFollows,
    report,
  );

  const refreshLeads = useCallback(async () => {
    const leads = await api.fetchRequests();
    hydrateLeads(leads);
    const now = Date.now();
    const me = api.sessionUser()?.id;
    const unlocked = leads.requests
      .filter(
        (r) =>
          r.viewerId === me &&
          r.status === "approved" &&
          Date.parse(r.expiresAt) > now,
      )
      .map((r) => r.propertyId);
    const own = agentListings
      .filter((p) => p.agentId && p.agentId === account?.agent?.id)
      .map((p) => p.id);
    forgetExactLocations();
    await loadRemoteLocations([...unlocked, ...own]);
  }, [account]);

  const hydrate = useCallback(
    async (user) => {
      api.setSessionUser(user);
      setViewer(user.id);
      if (!api.isRealUser(user)) {
        await refreshLeads().catch(() => {});
        return;
      }
      forgetProjectContacts();
      void reloadProjects().catch((e) => report(e.message));
      let [acct, data, projectIds] = await Promise.all([
        api.loadAccount(),
        api.loadUserData(),
        api.fetchSavedProjects(),
      ]);
      // Google sign-in can't carry the chosen role, so finish an agent sign-up here.
      let wantedRole = "";
      try {
        wantedRole = sessionStorage.getItem("centometer-oauth-role") || "";
        sessionStorage.removeItem("centometer-oauth-role");
      } catch {
        /* No stored role: keep the account as it is. */
      }
      if (acct && wantedRole === "agent" && !acct.agent) {
        const name =
          acct.profile.name.length >= 2
            ? acct.profile.name
            : "CentoMeter agent";
        const slug = (
          name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ".")
            .replace(/^\.|\.$/g, "") || "agent"
        ).slice(0, 20);
        try {
          await api.becomeAgent({
            handle: `${slug.length >= 3 ? slug : "agent"}.${user.id.slice(0, 4)}`,
            name,
            city: "Coimbatore",
          });
          acct = await api.loadAccount();
        } catch (e) {
          report(e.message);
        }
      }
      if (acct) {
        setAccount(acct);
        setProfile(acct.profile);
        setAccountRole(acct.role === "agent" || acct.agent ? "agent" : "user");
        if (acct.agent) upsertCatalogAgent(acct.agent);
      }
      setSignedIn(true);
      if (data) {
        // Server data wins; anything saved on this device before sign-in is added to it.
        baseSaved(data.saved);
        const base = readSavedBase(user.id);
        baseNotes(data.notes);
        baseCollections(data.collections);
        baseSearches(data.savedSearches);
        baseFollows(data.followed);
        setSaved((local) => mergeSaved(data.saved, local, base));
        writeSavedBase(user.id, data.saved);
        const projectBase = readSavedBase(user.id, PROJECTS_BASE);
        baseProjects(projectIds);
        setSavedProjects((local) => [
          ...mergeSaved(projectIds, local.filter(onServer), projectBase),
          ...local.filter((id) => !onServer(id)),
        ]);
        writeSavedBase(user.id, projectIds, PROJECTS_BASE);
        setNotes((local) =>
          local && Object.keys(local).length
            ? { ...local, ...data.notes }
            : data.notes,
        );
        setCollections((local) => {
          // An older version could leave broken values here; keep only names.
          const names = Object.entries(local || {}).filter(
            ([, name]) => typeof name === "string" && name,
          );
          return { ...Object.fromEntries(names), ...data.collections };
        });
        setSavedSearches((local) => {
          const names = new Set(data.savedSearches.map((s) => s.name));
          return [
            ...data.savedSearches,
            ...(local || []).filter((s) => !names.has(s.name)),
          ];
        });
        setRecent((local) => union(data.recent, local).slice(0, 30));
        hydrateFollows(data.followed);
      }
      setHydrated(true);
      await refreshLeads().catch((e) => report(e.message));
      void reloadCatalog();
    },
    [
      refreshLeads,
      report,
      setAccountRole,
      setCollections,
      setNotes,
      setProfile,
      setRecent,
      setSaved,
      setSavedProjects,
      setSavedSearches,
      setSignedIn,
      baseSaved,
      baseProjects,
      baseNotes,
      baseCollections,
      baseSearches,
      baseFollows,
    ],
  );

  const cleared = useRef(onCleared);
  cleared.current = onCleared;
  const clear = useCallback(() => {
    cleared.current?.();
    setHydrated(false);
    setAccount(null);
    setContacts({});
    setSignedIn(false);
    setAccountRole("user");
    setProfile(EMPTY_PROFILE);
    setSaved([]);
    writeLocal(SAVED_BASE, null);
    setSavedProjects((local) => local.filter((id) => !onServer(id)));
    writeLocal(PROJECTS_BASE, null);
    forgetProjectContacts();
    void reloadProjects().catch(() => {});
    setNotes({});
    setCollections({});
    setSavedSearches([]);
    setRecent([]);
    hydrateLeads({ requests: [], visits: [] });
    forgetExactLocations();
  }, [
    setAccountRole,
    setCollections,
    setNotes,
    setProfile,
    setRecent,
    setSaved,
    setSavedProjects,
    setSavedSearches,
    setSignedIn,
  ]);

  const hydrateRef = useRef(hydrate);
  hydrateRef.current = hydrate;
  const clearRef = useRef(clear);
  clearRef.current = clear;
  const recoveryRef = useRef(onRecovery);
  recoveryRef.current = onRecovery;

  useEffect(() => {
    if (!backendEnabled) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Run Supabase calls after the callback returns (avoids an auth lock deadlock).
      setTimeout(() => {
        if (event === "PASSWORD_RECOVERY") recoveryRef.current?.();
        if (
          event === "SIGNED_OUT" ||
          (event === "INITIAL_SESSION" && !session)
        ) {
          api.setSessionUser(null);
          clearRef.current();
          setAuthReady(true);
          return;
        }
        if (
          ["INITIAL_SESSION", "SIGNED_IN", "USER_UPDATED"].includes(event) &&
          session?.user
        ) {
          hydrateRef
            .current(session.user)
            .catch((e) => report(e.message))
            .finally(() => setAuthReady(true));
        }
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [report]);

  // Remember the most recent view on the server too.
  const lastRecent = recent?.[0];
  useEffect(() => {
    if (active && lastRecent)
      void api.recordRecentView(String(lastRecent)).catch(() => {});
  }, [active, lastRecent]);

  // Refresh requests when the person comes back to the tab, so replies show up.
  useEffect(() => {
    if (!backendEnabled) return;
    const onFocus = () => {
      if (api.sessionUser()) void refreshLeads().catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshLeads]);

  const revealContact = useCallback(
    async (p) => {
      if (!backendEnabled || !p) return null;
      try {
        const contact = await api.fetchContact(p.id);
        if (contact) setContacts((c) => ({ ...c, [p.id]: contact }));
        if (!contact?.contactPhone && !contact?.whatsapp)
          notify("Contact number not provided");
        return contact;
      } catch (e) {
        notify(e.message);
        return null;
      }
    },
    [notify],
  );

  const withContact = useCallback(
    (p) => (p && contacts[p.id] ? { ...p, ...contacts[p.id] } : p),
    [contacts],
  );

  return {
    enabled: backendEnabled,
    active,
    authReady,
    account,
    refreshLeads,
    revealContact,
    withContact,
    hasContact: (p) =>
      !backendEnabled ||
      !!(p && (contacts[p.id] || p.contactPhone || p.whatsapp)),
    async signOut() {
      if (backendEnabled) await api.signOut();
    },
    async deleteAccount() {
      if (backendEnabled) await api.deleteAccount();
    },
    async saveProfile(patch) {
      if (!active) return;
      await api.updateProfile(patch);
    },
    async savePhoto(dataUrl) {
      if (!active) return dataUrl;
      const url = dataUrl ? await api.uploadAvatar(dataUrl) : "";
      await api.updateProfile({ photo: url });
      return url;
    },
    agentStoreSnapshot: agentSnapshot,
  };
}
