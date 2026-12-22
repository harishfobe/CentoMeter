import HomeDiscovery from "./components/HomeDiscovery";
import Empty from "./components/Empty";
import { savePostedListing } from "./lib/savePostedListing";
import useListingStorage from "./useListingStorage";
import PropertyCard from "./components/PropertyCard";
import PackagePricing from "./components/PackagePricing";
import LoginPage from "./components/LoginPage";
import LegalNotice from "./LegalNotice";
import MapView from "./MapView";
import { Modal, IconButton } from "./Modal";
import { ExitGate, SlidingIndicator, TapButton } from "./lib/motionUi";
export { Modal } from "./Modal";
import LoadingSkeleton from "./components/LoadingSkeleton";
import AgentToasts from "./components/agent/AgentToasts";
import { sameAgentPage } from "./lib/agentNavigation";
import { flushSync } from "react-dom";
import { routeMotion } from "./lib/routeMotion";
import React, {
  useState,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";

import {
  Home,
  Map as MapIcon,
  Heart,
  Bookmark,
  User,
  UsersRound,
  Plus,
  Search,
  MapPin,
  Bell,
  ChevronDown,
  ChevronRight,
  X,
  House,
  KeyRound,
  CheckCircle2,
  Maximize2,
  LocateFixed,
  List,
  Phone,
  LogOut,
  Info,
  Shield,
  ScrollText,
  Clock3,
  Eye,
  IndianRupee,
  ArrowUpRight,
  Flag,
  Navigation,
  EyeOff,
  Pencil,
  Trash2,
} from "lucide-react";
import MapExplorer, { QuickFilterBar } from "./pages/MapExplorer";
import HomeShortcuts from "./components/HomeShortcuts";
import ProfilePhoto, {
  profileInitials,
  readProfilePhoto,
} from "./components/ProfilePhoto";
import { properties, agents, agentListings, useCatalog } from "./lib/catalog";
import {
  resetStore,
  useAgentStore,
  viewerId,
  requestVisit as recordVisitRequest,
} from "./lib/agentStore";
import { backendEnabled } from "./lib/supabase";
import useBackendBridge from "./lib/useBackendBridge";
import { reportListing, updateEmail } from "./lib/backend";
import { openExternal } from "./lib/externalLink";
import { publicAsset } from "./lib/publicAsset";
import { AgentRequests, AgentSaved } from "./components/agent/AgentActivity";
import { parseAgentRoute, mergeListings } from "./lib/agents";
import { LocationGate, LocationRequestForm, LocationRequests } from "./AgentUI";
import {
  accessStatus,
  isLocationLocked,
  mapPoint,
  exactLocation,
  restoreExactLocations,
  safeSearchArea,
  publicShare,
  leadSourceFromSearch,
} from "./lib/locationAccess";
import {
  OptionalPropertyDetails,
  EmiCalculator,
  showsEmi,
} from "./PropertyExtras";
import {
  centers,
  money,
  normalizePostedListing,
  indianMobile,
  sortProperties,
  hasValue,
} from "./PropertyModel";
import { landmarkSuggestions, DEFAULT_CITY } from "./data/cities";
import { visitDates } from "./JourneyUX";
import {
  SellerProfile,
  ContactButtons,
  propertyHotspots,
} from "./PropertyContact";
import PropertyTypes, { typeLabel } from "./PropertyTypes";
import { DetailPrice, StickyContactBar } from "./MobileUI";
import { Wordmark, SelectedPropertySheet, PriceCaption } from "./MinimalUI";
import SearchDiscovery from "./SearchDiscovery";
import { developerFor } from "./SearchSuggestions";
import WhatYouWillPay from "./components/WhatYouWillPay";
import { typeTransactionLine } from "./listingPresentation";

import { mobileQuery } from "./MapInteractions";
import { LandSummary } from "./LandDetails";
import {
  HouseVillaSummary,
  housePostedLabel,
  isRentHomeDetail,
  petsAllowedAnswer,
  usesHomeDetailLayout,
} from "./HouseVillaDetails";
import {
  CommercialFacilities,
  CommercialHighlights,
  CommercialIncomeBadge,
  CommercialSummary,
  commercialPostedLabel,
  usesCommercialDetailLayout,
} from "./CommercialDetails";
import {
  PgHighlights,
  PgServices,
  PgSummary,
  pgPostedLabel,
  usesPgDetailLayout,
} from "./PgDetails";
import { nearText, distanceKm, SearchLibrary, Visits } from "./Journeys";
import {
  supportsFacing,
  filterDefaults,
  readLocal,
  writeLocal,
  removeLocal,
  matches,
  splitAreas,
  activeFilters,
  SmartFilters,
  Costs,
  galleryPhotos,
} from "./Discovery";
import DetailHero, { DetailChips } from "./components/DetailHero";
import { saveAgentDetails } from "./lib/agentProfile";
import { setContactReveal } from "./lib/contactContext";
import PhoneInput, { formatPhone } from "./components/PhoneInput";
import { SiteVisitForm, SiteVisitSent } from "./components/SiteVisit";
import {
  ActivityEmpty,
  CompareBar,
  ComparePick,
  CompareTable,
  SavedToolbar,
  sortSaved,
} from "./components/ActivityExtras";
import {
  ListedBy,
  SimilarAgents,
  SimilarProperties,
} from "./components/PropertyMore";
import { activeBudget } from "./budgetFilters";

// Commit focus after a deferred route has actually rendered, not on its placeholder.
function ReadyView({ Component, ...props }) {
  useEffect(() => {
    const heading = document.querySelector("main h1:not(.sr-only)");
    if (heading && !document.querySelector("[role=dialog]")) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }, [Component]);
  return <Component {...props} />;
}
function defer(Component, kind) {
  return function Deferred(props) {
    return (
      <Suspense fallback={<LoadingSkeleton kind={kind} />}>
        <ReadyView Component={Component} {...props} />
      </Suspense>
    );
  };
}
const PostFlow = defer(
  lazy(() => import("./PostFlow")),
  "form",
);
const AgentFinder = defer(
  lazy(() => import("./pages/AgentFinder")),
  "finder",
);
const AgentProfile = defer(
  lazy(() => import("./pages/AgentProfile")),
  "profile",
);
const AgentDashboard = defer(
  lazy(() => import("./pages/AgentDashboard")),
  "form",
);
const RequestLocationSheet = lazy(
  () => import("./components/agent/RequestLocationSheet"),
);

const initialFilters = filterDefaults;
const readSaved = () => {
  const value = readLocal("centometer-saved", []);
  return Array.isArray(value) ? value : [];
};
function PropertySearch({ city, value, onChange, onSearch, inputRef }) {
  const { version: catalogVersion } = useCatalog();
  const [searchHistory, setSearchHistory] = useState(() =>
    readLocal("centometer-search-history", []),
  );
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = useMemo(() => {
    const landmarks = landmarkSuggestions[city].map(([name, locality]) => ({
      name,
      locality,
      kind: "Landmark",
    }));
    const localities = [
      ...new Set(
        properties.filter((p) => p.city === city).map((p) => p.locality),
      ),
    ].map((name) => ({ name, locality: name, kind: "Locality" }));
    const term = value.trim();
    const history = searchHistory
      .filter((x) => x.city === city)
      .map((x) => ({ name: x.name, locality: x.name, kind: "Recent search" }));
    return [...(term ? [] : history), ...landmarks, ...localities]
      .filter((s) => nearText(`${s.name} ${s.locality}`, term))
      .filter((s, i, a) => a.findIndex((x) => x.name === s.name) === i)
      .slice(0, 6);
  }, [city, value, searchHistory, catalogVersion]);
  useEffect(() => {
    setExpanded(false);
    setActive(-1);
  }, [city]);
  const submit = (name) => {
    const term = (name ?? value).trim();
    if (term) {
      const next = [
        { city, name: term },
        ...searchHistory.filter((x) => x.city !== city || x.name !== term),
      ].slice(0, 8);
      setSearchHistory(next);
      writeLocal("centometer-search-history", next);
    }
    if (name !== undefined) onChange(name);
    setExpanded(false);
    setActive(-1);
    inputRef.current?.blur();
    onSearch();
  };
  return (
    <form
      className="search-box autocomplete-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        submit(expanded && active >= 0 ? suggestions[active]?.name : undefined);
      }}
    >
      <MapPin size={20} />
      <input
        ref={inputRef}
        role="combobox"
        aria-label="Search location or property"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls="location-suggestions"
        aria-activedescendant={
          expanded && active >= 0 ? `location-option-${active}` : undefined
        }
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Locality, landmark or property"
        value={value}
        onFocus={() => setExpanded(true)}
        onClick={() => setExpanded(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setExpanded(true);
          setActive(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            setExpanded(false);
            setActive(-1);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setExpanded(true);
            if (suggestions.length)
              setActive((i) =>
                e.key === "ArrowDown"
                  ? (i + 1) % suggestions.length
                  : i <= 0
                    ? suggestions.length - 1
                    : i - 1,
              );
          }
        }}
      />
      {value && (
        <IconButton
          label="Clear search"
          type="button"
          onClick={() => {
            onChange("");
            setActive(-1);
            setExpanded(true);
            inputRef.current?.focus();
          }}
        >
          <X size={16} />
        </IconButton>
      )}
      <button className="search-submit" aria-label="Search properties">
        <ChevronRight size={19} />
      </button>
      {expanded && (
        <div className="search-suggestions">
          <div className="suggestion-heading">
            {value.trim() ? "Matching places" : "Suggested places"}
            <small>{city}</small>
          </div>
          <div
            id="location-suggestions"
            role="listbox"
            aria-label="Landmark and locality suggestions"
          >
            {suggestions.map((suggestion, i) => (
              <button
                type="button"
                role="option"
                id={`location-option-${i}`}
                aria-selected={i === active}
                tabIndex={-1}
                className="suggestion-option"
                key={suggestion.kind + suggestion.name}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => submit(suggestion.name)}
              >
                <span className="suggestion-icon">
                  <MapPin size={18} />
                </span>
                <span>
                  <strong>{suggestion.name}</strong>
                  <small>
                    {suggestion.kind} · {suggestion.locality}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
          {!suggestions.length && (
            <p className="suggestion-empty">
              No matching places. Press Search or Enter to search property
              names.
            </p>
          )}
          <p className="suggestion-note">
            Landmarks linked to locality listings
          </p>
        </div>
      )}
    </form>
  );
}
function signedInAgentHandle(profile) {
  const name = String(profile?.name || "")
    .trim()
    .toLowerCase();
  const local = String(profile?.email || "")
    .split("@")[0]
    .trim()
    .toLowerCase();
  const agent =
    agents.find((item) => item.name.toLowerCase() === name) ||
    agents.find((item) => item.handle.toLowerCase() === local);
  return agent?.handle || "";
}

export default function App() {
  const agentState = useAgentStore();
  const intentFilters = useRef({ BUY: initialFilters, RENT: initialFilters });
  const [notes, setNotes] = useState(() => readLocal("centometer-notes", {}));
  const [collection, setCollection] = useState("All saved");
  const [collections, setCollections] = useState(() =>
    readLocal("centometer-collections", {}),
  );
  const [searchName, setSearchName] = useState("");
  const [shareText, setShareText] = useState("");
  const [collectionTarget, setCollectionTarget] = useState(null);
  const [legacyLocationRequests, setLocationRequests] = useState(() =>
    readLocal("centometer-location-requests", []),
  );
  const [agentPicks, setAgentPicks] = useState(false);
  const [locationTarget, setLocationTarget] = useState(null);
  const [postingAgent, setPostingAgent] = useState(null);
  const leadSource = useRef(leadSourceFromSearch(location.search));
  const locationRequests = useMemo(
    () => [
      ...legacyLocationRequests.filter((r) => r.viewerId === viewerId),
      ...agentState.requests.filter((r) => r.viewerId === viewerId),
    ],
    [legacyLocationRequests, agentState.requests],
  );
  useEffect(() => {
    writeLocal("centometer-location-requests", legacyLocationRequests);
  }, [legacyLocationRequests]);
  useEffect(() => {
    let active = true;
    void restoreExactLocations()
      .then(() => {
        if (active) setLocationRequests((xs) => [...xs]);
      })
      .catch(() => {
        if (active)
          setToast(
            "Private locations could not be restored. Location access remains locked; please reload to retry.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const deadlines = locationRequests
      .filter((r) => r.status === "approved" && r.expiresAt)
      .map((r) => Date.parse(r.expiresAt))
      .filter((deadline) => Number.isFinite(deadline) && deadline > Date.now());
    if (!deadlines.length) return;
    const timer = setTimeout(
      () =>
        setLocationRequests((xs) =>
          xs.map((r) =>
            r.status === "approved" && accessStatus(r) === "expired"
              ? { ...r, status: "expired" }
              : r,
          ),
        ),
      Math.min(2147483647, Math.max(0, Math.min(...deadlines) - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [locationRequests]);
  const startLocationRequest = (p) => {
    if (p.agentId) {
      setAgentLocationFor(p);
      return;
    }
    setSelected(null);
    setLocationTarget(p.id);
    setModal("locationRequest");
  };
  const [agentLocationFor, setAgentLocationFor] = useState(null);
  const [lastVisit, setLastVisit] = useState(null);
  const [savedSort, setSavedSort] = useState("recent");
  const [comparing, setComparing] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const returnTo = useRef({ route: "home", scroll: 0 });
  const restoreScroll = useRef(null);
  const mapViewport = useRef(null);
  const profileNameRef = useRef("");
  const {
    drafts,
    setDrafts,
    ready: listingsReady,
    saveListings,
  } = useListingStorage((message) => setToast(message), profileNameRef);
  const [areaOnly, setAreaOnly] = useState(false);
  const [savedSearches, setSavedSearches] = useState(() =>
    readLocal("centometer-searches", []),
  );
  const [recent, setRecent] = useState(() =>
    readLocal("centometer-recent", []),
  );
  const [activity, setActivity] = useState(() =>
    readLocal("centometer-activity", []),
  );
  const [activityTab, setActivityTab] = useState("saved");
  const [editing, setEditing] = useState(null);
  const listingRef = useRef(null);
  const [mapList, setMapList] = useState(false);
  const mapListToggle = useRef(null);
  const wasMapList = useRef(false);
  const searchReturn = useRef("home");
  const loginReturn = useRef("home");
  const searchRef = useRef(null);
  const feedEntered = useRef(false);
  const [focusSearch, setFocusSearch] = useState(false);
  const [route, setRoute] = useState(location.hash.slice(1) || "home");
  const [city, setCity] = useState(() => {
    const last = readLocal("centometer-city", DEFAULT_CITY);
    return Object.hasOwn(centers, last) ? last : DEFAULT_CITY;
  });
  const [mode, setMode] = useState("BUY");
  const [query, setQuery] = useState("");
  const [nearPlace, setNearPlace] = useState(null);
  const [filters, setFilters] = useState(initialFilters);
  const [typeTabsOpen, setTypeTabsOpen] = useState(false);
  const [bounds, setBounds] = useState(null);
  const [selected, setSelected] = useState(null);
  const [selectionGroup, setSelectionGroup] = useState([]);
  const [saved, setSaved] = useState(readSaved);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");
  const [savedToastId, setSavedToastId] = useState(null);
  const priceUnit = "total";
  const [visitDate, setVisitDate] = useState(() => visitDates()[0].value);
  const [sort, setSort] = useState("recommended");
  const [resetKey, setResetKey] = useState(0);
  const [profile, setProfile] = useState(() => {
    // With Supabase the session comes from auth, never from device storage.
    const session = backendEnabled
      ? null
      : readLocal("centometer-session", null);
    const stored = session?.signedIn === true ? session.profile : null;
    if (
      stored &&
      typeof stored.name === "string" &&
      typeof stored.email === "string"
    ) {
      return {
        name: stored.name,
        email: stored.email,
        phone: typeof stored.phone === "string" ? stored.phone : "",
        photo: typeof stored.photo === "string" ? stored.photo : "",
      };
    }
    return { name: "", email: "", phone: "", photo: "" };
  });
  const [signedIn, setSignedIn] = useState(
    () =>
      !backendEnabled &&
      readLocal("centometer-session", null)?.signedIn === true,
  );
  const [accountRole, setAccountRole] = useState(() =>
    !backendEnabled &&
    readLocal("centometer-session", null)?.signedIn === true &&
    readLocal("centometer-session", null)?.role === "agent"
      ? "agent"
      : "user",
  );
  const [alerts, setAlerts] = useState(true);
  profileNameRef.current = profile.name;
  const catalog = useCatalog();
  const backend = useBackendBridge({
    saved,
    setSaved,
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
    notify: setToast,
    onRecovery: () => {
      setPasswordRecovery(true);
      location.hash = "login";
    },
  });
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const myAgent = backend.account?.agent
    ? agents.find((a) => a.id === backend.account.agent.id) ||
      backend.account.agent
    : null;
  const activePostingAgent =
    postingAgent ||
    (editing?.agentId ? agents.find((a) => a.id === editing.agentId) : null) ||
    (backendEnabled && signedIn ? myAgent : null) ||
    (!backendEnabled && signedIn && accountRole === "agent"
      ? agents.find(
          (a) =>
            a.name.toLowerCase() === profile.name.trim().toLowerCase() ||
            a.handle.toLowerCase() ===
              profile.email.split("@")[0].toLowerCase(),
        )
      : null) ||
    null;
  const [contactSent, setContactSent] = useState(false);
  const [contactSending, setContactSending] = useState(false);
  const contactLock = useRef(false);
  const reportLock = useRef(false);
  const accountDeleteLock = useRef(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [contactError, setContactError] = useState("");
  const [contactTarget, setContactTarget] = useState(null);
  useEffect(() => {
    if (route !== "map") return;
    if (mapList) listingRef.current?.focus({ preventScroll: true });
    else if (wasMapList.current)
      mapListToggle.current
        ?.querySelector?.("button")
        ?.focus({ preventScroll: true });
    wasMapList.current = mapList;
  }, [route, mapList]);
  useEffect(() => {
    if (focusSearch && route === "results") {
      searchRef.current?.focus();
      setFocusSearch(false);
    }
  }, [focusSearch, route]);
  useEffect(() => {
    let previous = location.hash.slice(1) || "home";
    const fn = () => {
      const next = location.hash.slice(1) || "home";
      if (sameAgentPage(previous, next)) {
        previous = next;
        setRoute(next);
        return;
      }
      previous = next;
      routeMotion(() =>
        flushSync(() => {
          setRoute(location.hash.slice(1) || "home");
          setModal(null);
        }),
      );
      // Pages that load in pieces (the agent profile) may still be short on
      // the first frame, so keep trying briefly until the position sticks.
      const target = restoreScroll.current ?? 0;
      restoreScroll.current = null;
      let tries = 0;
      const settle = () => {
        window.scrollTo(0, target);
        if (Math.abs(window.scrollY - target) > 2 && ++tries < 40)
          requestAnimationFrame(settle);
      };
      requestAnimationFrame(settle);
    };
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  useEffect(() => {
    if (!writeLocal("centometer-saved", saved))
      setToast(
        "Saved places could not be retained on this device. Keep this page open and retry.",
      );
  }, [saved]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(
        () => setToast(""),
        toast === "Added to your saved places" ? 6500 : 3200,
      );
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    writeLocal("centometer-searches", savedSearches);
  }, [savedSearches]);
  useEffect(() => {
    writeLocal("centometer-recent", recent);
  }, [recent]);
  useEffect(() => {
    writeLocal("centometer-city", city);
  }, [city]);
  useEffect(() => {
    writeLocal("centometer-notes", notes);
  }, [notes]);
  useEffect(() => {
    writeLocal("centometer-collections", collections);
  }, [collections]);
  useEffect(() => {
    writeLocal("centometer-activity", activity);
  }, [activity]);
  useEffect(() => {
    writeLocal("centometer-session", { signedIn, profile, role: accountRole });
  }, [signedIn, profile, accountRole]);
  useEffect(() => {
    if (!backend.authReady) return;
    if (backendEnabled && route === "post" && !signedIn) {
      loginReturn.current = "post";
      if (location.hash !== "#login") location.hash = "login";
      return;
    }
    if (route !== "profile" || signedIn) return;
    loginReturn.current = "home";
    if (location.hash !== "#login") location.hash = "login";
  }, [route, signedIn, backend.authReady]);
  useEffect(() => {
    if (!backend.authReady) return;
    if (route !== "agent-dashboard" || accountRole === "agent") return;
    const next = signedIn ? "profile" : "login";
    if (location.hash !== "#" + next) location.hash = next;
  }, [route, accountRole, signedIn, backend.authReady]);
  const navigate = useCallback(
    (r) => {
      if (route === r) window.scrollTo(0, 0);
      else if (history.state?.centometerOverlay) location.replace("#" + r);
      else location.hash = r;
      setModal(null);
    },
    [route],
  );
  const openSearch = () => {
    searchReturn.current = route;
    navigate("search");
  };
  const openLogin = (returnTo) => {
    const next = returnTo || (route === "login" ? "home" : route);
    loginReturn.current =
      next === "login" || next === "profile" ? "home" : next;
    navigate("login");
  };
  const showList = () => {
    // Map-area filtering stays on the map page only. Home / browse list
    // always searches the full city, even if the preview map is empty.
    if (route === "map") {
      setAreaOnly(true);
      setMapList(true);
      return;
    }
    setAreaOnly(false);
    navigate("results");
  };
  const openMap = () => {
    setMapList(false);
    navigate("map");
  };
  // Peek-sheet drag: move the whole sheet root (handle + paper body) together.
  const sheetDrag = useRef(null);
  const suppressPeekClick = useRef(false);
  const sheetHost = (el) => el?.closest?.(".map-sheet-root") || el;
  const sheetPointerDown = (e) => {
    if (
      route !== "map" ||
      (e.pointerType === "mouse" && e.button !== 0) ||
      !window.matchMedia(
        "(max-width: 760px), (max-width: 1024px) and (pointer: coarse)",
      ).matches
    )
      return;
    const host = sheetHost(e.currentTarget);
    sheetDrag.current = {
      y: e.clientY,
      t: performance.now(),
      dy: 0,
      moved: 0,
      host,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    host.classList.add("dragging");
  };
  const sheetPointerMove = (e) => {
    const d = sheetDrag.current;
    if (!d) return;
    d.dy = Math.min(0, e.clientY - d.y);
    d.moved = Math.max(d.moved, Math.abs(e.clientY - d.y));
    d.host.style.transform = `translateY(${d.dy}px)`;
  };
  const finishSheetDrag = (e, cancelled) => {
    const d = sheetDrag.current;
    if (!d) return;
    sheetDrag.current = null;
    const host = d.host;
    host.classList.remove("dragging");
    const dist = -d.dy;
    const speed = dist / Math.max(1, performance.now() - d.t);
    const commit = !cancelled && (dist > 56 || (dist > 16 && speed > 0.5));
    if (d.moved > 6) {
      suppressPeekClick.current = true;
      setTimeout(() => {
        suppressPeekClick.current = false;
      }, 100);
    }
    if (!commit) {
      host.style.transform = "";
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      showList();
      return;
    }
    host.style.transform = `translateY(${-Math.round(window.innerHeight * 0.3)}px)`;
    setTimeout(showList, 160);
  };
  useEffect(() => {
    if (!mapList && mapListToggle.current)
      mapListToggle.current.style.transform = "";
  }, [mapList, route]);
  const notify = (s) => setToast(s);
  // An agent's profile photo is also their picture on the agents pages.
  const syncAgentPhoto = (photo) => {
    if (accountRole !== "agent") return;
    const mine =
      myAgent ||
      agents.find(
        (a) =>
          a.name.toLowerCase() ===
          String(profile.name || "")
            .trim()
            .toLowerCase(),
      );
    if (!mine) return;
    saveAgentDetails(mine, { avatar: photo }).catch((error) =>
      notify(error?.message || "Could not update your agent picture"),
    );
  };
  // Agents who added a profile photo before the sync existed: copy it once.
  useEffect(() => {
    if (accountRole !== "agent" || !profile.photo) return;
    const mine =
      myAgent ||
      agents.find(
        (a) =>
          a.name.toLowerCase() ===
          String(profile.name || "")
            .trim()
            .toLowerCase(),
      );
    if (mine && !mine.avatar)
      saveAgentDetails(mine, { avatar: profile.photo }).catch(() => {});
  }, [
    accountRole,
    profile.photo,
    myAgent?.id,
    myAgent?.avatar,
    catalog.version,
  ]);
  // Share the saved shortlist as a list of links.
  const shareSaved = async () => {
    const items = allProperties.filter((p) => saved.includes(p.id));
    if (!items.length) return;
    const base = location.href.split("#")[0];
    const text = items
      .map((p) => `${p.title} (${money(p.price)}): ${base}#property/${p.id}`)
      .join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: "My CentoMeter shortlist", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      notify("Shortlist copied");
    } catch (error) {
      if (error?.name !== "AbortError") notify("Could not share the shortlist");
    }
  };
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const save = useCallback((id) => {
    const had = savedRef.current.includes(id);
    const next = had
      ? savedRef.current.filter((x) => x !== id)
      : [...savedRef.current, id];
    savedRef.current = next;
    setSaved(next);
    setSavedToastId(had ? null : id);
    setToast(
      had ? "Removed from your saved places" : "Added to your saved places",
    );
  }, []);
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia(mobileQuery).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(mobileQuery);
    const update = () => setIsMobile(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const allProperties = useMemo(
    () =>
      mergeListings(
        [...properties.filter((p) => !p.agentId), ...agentListings],
        drafts
          .map((d) => (d.agentId ? d : normalizePostedListing(d, profile.name)))
          .filter(Boolean),
      ).map((p) => (p.agentId ? { ...p, ...agentState.overrides[p.id] } : p)),
    // catalog.version: re-read the live catalog after Supabase reloads it.
    [drafts, profile.name, agentState.overrides, catalog.version],
  );
  const candidates = useMemo(
    () =>
      allProperties.filter(
        (p) =>
          p.city === city &&
          p.mode === mode &&
          (!agentPicks || p.agentId) &&
          (!nearPlace ||
            (!isLocationLocked(p, locationRequests) &&
              exactLocation(p, locationRequests) &&
              distanceKm(exactLocation(p, locationRequests), nearPlace.point) <=
                nearPlace.radius)) &&
          (!query ||
            nearText(
              `${p.title} ${p.locality} ${p.city} ${typeLabel(p.type)} ${p.type} ${developerFor(p) || ""} ${(
                landmarkSuggestions[p.city] || []
              )
                .filter(([, l]) => l === p.locality)
                .map(([name]) => name)
                .join(" ")}`,
              query,
            )),
      ),
    [allProperties, city, mode, query, nearPlace, agentPicks, locationRequests],
  );
  const contactedProperties = useMemo(
    () =>
      activity
        .map((entry) => ({
          entry,
          property: allProperties.find((p) =>
            entry.propertyId
              ? String(p.id) === String(entry.propertyId)
              : p.title === entry.title,
          ),
        }))
        .filter(({ property }) => property),
    [activity, allProperties],
  );
  const filtered = useMemo(
    () => candidates.filter((p) => matches(p, filters)),
    [candidates, filters],
  );
  const visible = useMemo(
    () =>
      filtered.filter((p) => {
        const point = mapPoint(p, locationRequests);
        return point && (!bounds || bounds.contains(point));
      }),
    [filtered, bounds, locationRequests],
  );
  // Restrict to the visible map area only on the map page. Home, search
  // results, and filters always use the full city match set.
  const resultItems = route === "map" && areaOnly ? visible : filtered;
  const sorted = useMemo(
    () => sortProperties(resultItems, sort, priceUnit),
    [resultItems, sort, priceUnit],
  );
  const chosen = filtered.find((p) => p.id === selected);
  const searchKey = (entry) =>
    JSON.stringify([
      entry.city,
      entry.mode,
      entry.query || "",
      { ...initialFilters, ...entry.filters },
    ]);
  const currentSearchSaved = savedSearches.some(
    (entry) =>
      !entry.bounds &&
      searchKey(entry) === searchKey({ city, mode, query, filters }),
  );
  const saveCurrentSearch = ({ name, alerts }) => {
    const entry = {
      id: Date.now(),
      name,
      city,
      mode,
      query,
      filters,
      agentPicks,
      alerts,
      ...safeSearchArea(
        { nearPlace, viewport: mapViewport.current, bounds: null },
        filtered.some((p) => p.agentId),
      ),
    };
    setSavedSearches((xs) => [entry, ...xs].slice(0, 20));
    setToast(
      alerts === "Never"
        ? "Search saved"
        : "Search saved · " +
            (alerts === "Instantly" ? "instant" : "daily") +
            " alerts on",
    );
  };
  const detail = backend.withContact(
    allProperties.find((p) => route === "property/" + p.id),
  );
  // Owner/builder numbers are private on the server; fetch them for signed-in viewers.
  const detailId = detail?.id;
  const detailNeedsContact =
    backendEnabled &&
    !!detail &&
    !detail.agentId &&
    !backend.hasContact(detail);
  const revealContact = backend.revealContact;
  useEffect(() => {
    if (detailNeedsContact && signedIn) void revealContact(detail);
    // `detail` is read through its id so a re-render doesn't refetch.
  }, [detailId, detailNeedsContact, signedIn, revealContact]);
  // Property cards fetch an owner's private number on tap (live site):
  // sign in first if needed, then the same number serves Call and WhatsApp.
  const contactRef = useRef(null);
  contactRef.current = {
    signedIn,
    openLogin: () => openLogin(),
    revealContact,
    withContact: backend.withContact,
  };
  useEffect(() => {
    if (!backendEnabled) return;
    setContactReveal({
      reveal: async (p) => {
        const c = contactRef.current;
        if (!c.signedIn) {
          c.openLogin();
          return null;
        }
        return c.revealContact(p);
      },
      withContact: (p) => contactRef.current.withContact(p),
    });
    return () => setContactReveal(null);
  }, []);
  const onRevealContact = detailNeedsContact
    ? () => (signedIn ? revealContact(detail) : openLogin())
    : undefined;
  const view = route;
  useEffect(() => {
    if (view === "results") feedEntered.current = true;
  }, [view]);
  const browse = ["home", "map", "results"].includes(view);
  const similarProperties = useMemo(() => {
    if (!detail) return [];
    const pool = allProperties.filter(
      (p) =>
        p.id !== detail.id && p.city === detail.city && p.mode === detail.mode,
    );
    const near = (p) =>
      p.price >= detail.price * 0.7 && p.price <= detail.price * 1.3;
    const picked = [];
    for (const keep of [
      (p) => p.type === detail.type && near(p),
      (p) => p.type === detail.type,
      () => true,
    ])
      for (const p of sortProperties(pool.filter(keep)))
        if (picked.length < 8 && !picked.includes(p)) picked.push(p);
    return picked;
  }, [allProperties, detail]);
  const similarAgents = useMemo(() => {
    if (!detail?.agentId) return [];
    const here = (a) =>
      (a.serviceAreas || []).some(
        (x) =>
          String(x).toLowerCase() === String(detail.locality).toLowerCase(),
      );
    const others = agents.filter((a) => a.id !== detail.agentId);
    const local = others
      .filter((a) => a.city === detail.city)
      .sort((a, b) => Number(here(b)) - Number(here(a)));
    // Few local agents: fill with agents from other cities.
    return [
      ...local,
      ...(local.length < 3 ? others.filter((a) => a.city !== detail.city) : []),
    ].slice(0, 6);
  }, [detail]);
  const detailPoint = exactLocation(detail, locationRequests);
  const detailLocked = isLocationLocked(detail, locationRequests);
  const detailHotspots = useMemo(
    () => propertyHotspots(detail, locationRequests),
    [detail, locationRequests],
  );
  const contactProperty =
    allProperties.find((p) => p.id === contactTarget) || detail;
  const requestVisit = (p) => {
    setContactTarget(p.id);
    setSelected(null);
    setContactSent(false);
    setContactSending(false);
    contactLock.current = false;
    setContactError("");
    setVisitDate(visitDates()[0].value);
    setModal("contact");
  };
  const openReport = () => {
    reportLock.current = false;
    setModal("report");
  };
  const deleteAccount = async () => {
    if (accountDeleteLock.current) return;
    accountDeleteLock.current = true;
    setDeletingAccount(true);
    try {
      if (backendEnabled) {
        try {
          await backend.deleteAccount();
        } catch (error) {
          notify(error.message);
          return;
        }
      }
      const emptyProfile = { name: "", email: "", phone: "", photo: "" };
      setSaved([]);
      setSavedSearches([]);
      setRecent([]);
      setNotes({});
      setCollections({});
      setActivity([]);
      setLocationRequests([]);
      setDrafts([]);
      setProfile(emptyProfile);
      setAccountRole("user");
      setSignedIn(false);
      resetStore();
      const drop = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || key === "centometer-city") continue;
        if (
          key.startsWith("centometer-") ||
          key.startsWith("agent-filters:") ||
          key.startsWith("agent-compare:")
        )
          drop.push(key);
      }
      drop.forEach((key) => localStorage.removeItem(key));
      await Promise.all(
        ["centometer-photos", "centometer-location-vault"].map(
          (name) =>
            new Promise((resolve) => {
              const request = indexedDB.deleteDatabase(name);
              request.onsuccess =
                request.onerror =
                request.onblocked =
                  () => resolve();
            }),
        ),
      );
      setModal(null);
      navigate("home");
      notify("Account deleted from this device");
    } finally {
      accountDeleteLock.current = false;
      setDeletingAccount(false);
    }
  };
  const clear = () => {
    mapViewport.current = null;
    setAreaOnly(false);
    setNearPlace(null);
    setFilters(initialFilters);
    setQuery("");
    setResetKey((x) => x + 1);
  };
  useEffect(() => {
    if (filters.type && filters.type !== "All") setTypeTabsOpen(true);
  }, [filters.type]);
  const setIntent = (m) => {
    const intent = m === "RENT" ? "RENT" : "BUY";
    intentFilters.current[mode] = filters;
    setMode(intent);
    const next = { ...intentFilters.current[intent] };
    // RENT no longer lists Land as a top-level type (it sits under Commercial).
    if (intent === "RENT" && next.type === "Land") next.type = "All";
    setFilters(next);
    setSelected(null);
  };
  const selectCity = (c) => {
    setNearPlace(null);
    mapViewport.current = null;
    setAreaOnly(false);
    setCity(c);
    setSelected(null);
    setBounds(null);
    setQuery("");
  };
  const open = useCallback(
    (p) => {
      returnTo.current = { route, scroll: window.scrollY };
      setRecent((r) => [p.id, ...r.filter((id) => id !== p.id)].slice(0, 8));
      navigate("property/" + p.id);
    },
    [navigate, route],
  );
  const goBack = () => {
    restoreScroll.current = returnTo.current.scroll;
    navigate(returnTo.current.route);
  };
  const handleBounds = useCallback(
    (b) => {
      // Map-area filtering is map-page only. Skip home/results previews, and
      // skip hidden map panes in list mode (they can emit collapsed bounds).
      if (route === "map" && !mapList) setBounds(b);
    },
    [route, mapList],
  );
  const renderCard = (p, compact = false, layout = "row", entrance = null) => (
    <PropertyCard
      key={p.id}
      p={p}
      saved={saved.includes(p.id)}
      onSave={save}
      onOpen={open}
      compact={compact}
      priceUnit={priceUnit}
      layout={layout}
      entrance={entrance}
    />
  );
  const agentHandle = route.startsWith("agent/")
    ? parseAgentRoute(route).handle
    : null;
  const agentRoute =
    ["agent", "agents", "agent-dashboard"].includes(route) || !!agentHandle;
  // Old listing links (#agent/<handle>?l=<id>) open the property page;
  // Back returns to the agent profile.
  useEffect(() => {
    if (!agentHandle) return;
    const [path, search = ""] = route.split("?");
    const q = new URLSearchParams(search);
    const id = q.get("l");
    if (!id) return;
    q.delete("l");
    q.delete("src");
    returnTo.current = {
      route: path + (q.size ? "?" + q : ""),
      scroll: 0,
    };
    history.replaceState(
      history.state,
      "",
      "#" + path + (q.size ? "?" + q : ""),
    );
    location.hash = "property/" + id;
  }, [agentHandle, route]);
  const routeTitle =
    detail?.title ||
    (agentHandle ? agents.find((a) => a.handle === agentHandle)?.name : null) ||
    {
      home: "Home",
      map: "Map",
      results: "Search results",
      search: "Search",
      saved: "Activity",
      post: "Post Property",
      agent: "Agents",
      agents: "Agent Finder",
      "agent-dashboard": "Agent dashboard",
      profile: "Profile",
      packages: "Package and Pricing",
      login: "Log in",
      privacy: "Privacy Policy",
      terms: "Terms of use",
    }[route] ||
    "Page not found";
  useEffect(() => {
    document.title = routeTitle + " | CentoMeter";
    const frame = requestAnimationFrame(() => {
      const title =
        document.querySelector("main h1:not(.sr-only)") ||
        document.querySelector("main h1");
      if (title && !document.querySelector("[role=dialog]")) {
        title.setAttribute("tabindex", "-1");
        title.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [route, routeTitle]);
  const shareProperty = async (property) => {
    const text = publicShare(
      property,
      location.origin +
        location.pathname +
        "?src=" +
        leadSource.current +
        "#property/" +
        property.id,
    );
    setShareText(text);
    if (navigator.share) {
      try {
        await navigator.share({ title: property.title, text });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    setModal("share");
  };

  const activeNav =
    ["home", "results", "search"].includes(route) ||
    route.startsWith("property/")
      ? "home"
      : agentRoute
        ? "agents"
        : route;
  const pendingReplies = agentState.requests.filter(
    (r) => accessStatus(r) === "requested",
  ).length;
  const displayedFilters = activeFilters(filters).filter(
    ([key]) => key !== "type",
  );
  const selectMapProperty = (id) => {
    const property = filtered.find((p) => p.id === id);
    if (!property) return;
    const point = exactLocation(property, locationRequests);
    const group =
      point && !isLocationLocked(property, locationRequests)
        ? filtered
            .filter(
              (p) =>
                p.id !== id &&
                !isLocationLocked(p, locationRequests) &&
                exactLocation(p, locationRequests) &&
                distanceKm(exactLocation(p, locationRequests), point) <= 2,
            )
            .slice(0, 7)
        : [];
    setSelectionGroup([property, ...group].map((p) => p.id));
    setSelected(id);
  };
  const nearbySelections = selectionGroup
    .map((id) => filtered.find((p) => p.id === id))
    .filter(Boolean);
  const seeSimilar = () => {
    setFilters({
      ...initialFilters,
      type: chosen.type,
      min: Math.round(chosen.price * 0.7),
      max: Math.round(chosen.price * 1.3),
    });
    setQuery("");
    setNearPlace(null);
    setAreaOnly(false);
    setBounds(null);
    setSelected(null);
    navigate("results");
  };
  const selectionPreview = chosen ? (
    <SelectedPropertySheet
      p={chosen}
      money={money}
      priceUnit={priceUnit}
      saved={saved.includes(chosen.id)}
      onSave={save}
      items={nearbySelections}
      onSelect={setSelected}
      onClose={() => setSelected(null)}
      onOpen={() => open(chosen)}
      onSimilar={seeSimilar}
      onVisit={() => requestVisit(chosen)}
      locked={isLocationLocked(chosen, locationRequests)}
      onRequestLocation={() => startLocationRequest(chosen)}
    />
  ) : null;

  return (
    <div
      className={
        "app-shell view-" +
        view.split("/")[0] +
        (browse ? " is-browsing" : "") +
        (detail ? " has-detail" : "") +
        (chosen && browse && route !== "results" ? " has-map-selection" : "")
      }
    >
      {view !== "search" &&
        view !== "login" &&
        view !== "map" &&
        !agentHandle && (
          <header className="header">
            <button
              className="brand"
              onClick={() => navigate("home")}
              aria-label="CentoMeter home"
            >
              <Wordmark />
            </button>
            <div className="header-end">
              <span className="prototype-tag">DESIGN PREVIEW</span>
              <button
                className="avatar small-avatar"
                onClick={() => (signedIn ? navigate("profile") : openLogin())}
                aria-label={signedIn ? "Open profile" : "Sign in"}
              >
                {signedIn ? (
                  profile.photo ? (
                    <img src={publicAsset(profile.photo)} alt="" />
                  ) : (
                    profileInitials(profile.name)
                  )
                ) : (
                  <User size={18} aria-hidden="true" />
                )}
              </button>
              <button
                className="header-post"
                aria-label="Post Property — Free"
                onClick={() => {
                  setPostingAgent(null);
                  navigate("post");
                }}
              >
                <span className="header-post-icon" aria-hidden="true">
                  <Plus size={17} />
                </span>
                <span className="header-post-copy">
                  <span>Post Property</span>
                  <strong>FREE</strong>
                </span>
              </button>
              <IconButton
                label="Notifications"
                onClick={() => setModal("notifications")}
              >
                <Bell size={21} />
              </IconButton>
            </div>
          </header>
        )}
      <main>
        {!browse &&
          !detail &&
          !agentRoute &&
          ![
            "post",
            "search",
            "saved",
            "profile",
            "packages",
            "login",
            "privacy",
            "terms",
          ].includes(route) && (
            <Empty
              as="section"
              className="page empty"
              heading="h1"
              title="Page not found"
              description="This link may be out of date. Return to explore properties."
              action="Back to exploring"
              onAction={() => navigate("home")}
            />
          )}
        {["home", "map", "results", "saved"].includes(view) && (
          <h1 className="sr-only" tabIndex={-1}>
            {routeTitle}
          </h1>
        )}
        {route === "search" && (
          <SearchDiscovery
            city={city}
            mode={mode}
            query={query}
            filters={filters}
            items={candidates}
            catalog={allProperties}
            onBack={() => navigate(searchReturn.current || "home")}
            onOpen={open}
            onOpenAgents={() => navigate("agents")}
            onCityChange={selectCity}
            onApply={(nextFilters, area, intent) => {
              const nextMode = intent === "RENT" ? "RENT" : "BUY";
              intentFilters.current[nextMode] = nextFilters;
              setMode(nextMode);
              setFilters(nextFilters);
              setNearPlace(null);
              setQuery(area || "");
              setSelected(null);
              setAreaOnly(false);
              navigate("results");
            }}
          />
        )}
        {view === "map" && (
          <MapExplorer
            city={city}
            mode={mode}
            onModeChange={setIntent}
            query={query}
            onOpenSearch={openSearch}
            filters={filters}
            onFiltersChange={(next) => {
              setFilters(next);
              setSelected(null);
            }}
            items={filtered}
            requests={locationRequests}
            saved={saved}
            onSave={save}
            onOpen={open}
            sort={sort}
            onSortChange={setSort}
            searchSaved={currentSearchSaved}
            savedSearch={savedSearches.find(
              (entry) =>
                !entry.bounds &&
                searchKey(entry) === searchKey({ city, mode, query, filters }),
            )}
            savedHomes={allProperties.filter((p) => saved.includes(p.id))}
            onSaveSearch={saveCurrentSearch}
            viewport={mapViewport.current}
            onViewport={(v) => {
              mapViewport.current = v;
            }}
            resetKey={resetKey}
            onResetMap={() => {
              mapViewport.current = null;
              setResetKey((x) => x + 1);
            }}
            priceUnit={priceUnit}
          />
        )}
        {browse && view !== "map" && (
          <>
            <section className="explore-heading" aria-label="Property search">
              <div className="header-location">
                <MapPin size={17} />
                <select
                  aria-label="Select city"
                  value={city}
                  onChange={(e) => selectCity(e.target.value)}
                >
                  {Object.keys(centers).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </div>
              <div className="search-controls">
                <PropertySearch
                  city={city}
                  value={query}
                  onChange={setQuery}
                  inputRef={searchRef}
                  onSearch={() => {
                    setAreaOnly(false);
                    setSelected(null);
                    navigate("results");
                  }}
                />
                <button
                  type="button"
                  className="mobile-search-trigger"
                  aria-label="Open search"
                  onClick={openSearch}
                >
                  <Search size={19} aria-hidden="true" />
                  <span>{query || "Locality, landmark or property"}</span>
                </button>
              </div>
            </section>
            {view === "home" ? (
              <HomeShortcuts
                mode={mode}
                onIntent={(m) => {
                  if (m !== mode) setIntent(m);
                  openSearch();
                }}
                onPost={() => {
                  setPostingAgent(null);
                  navigate("post");
                }}
                onType={(t) => {
                  const nextMode =
                    t === "PG" ? "RENT" : t === "Land" ? "BUY" : mode;
                  if (nextMode !== mode) setIntent(nextMode);
                  setFilters({ ...filterDefaults, type: t });
                  setQuery("");
                  setNearPlace(null);
                  setAreaOnly(false);
                  setSelected(null);
                  navigate("results");
                }}
              />
            ) : (
              <div
                className="intent-tabs browse-tabs"
                role="tablist"
                aria-label="Property intent"
              >
                {(view === "home"
                  ? ["BUY", "SELL", "RENT"]
                  : ["BUY", "RENT"]
                ).map((m) => (
                  <TapButton
                    key={m}
                    role="tab"
                    aria-selected={mode === m}
                    className={mode === m ? "active" : ""}
                    onClick={() => {
                      if (m === "SELL") {
                        setPostingAgent(null);
                        navigate("post");
                      } else if (view === "home") {
                        // Home: Buy / Rent opens the search page for that intent.
                        if (m !== mode) setIntent(m);
                        openSearch();
                      } else if (m === mode) {
                        setTypeTabsOpen((open) => !open);
                      } else {
                        setTypeTabsOpen(true);
                        setIntent(m);
                      }
                    }}
                  >
                    {m === "BUY" ? (
                      <Home size={18} />
                    ) : m === "SELL" ? (
                      <Plus size={18} />
                    ) : (
                      <KeyRound size={18} />
                    )}
                    <span>{m === "SELL" ? "POST" : m}</span>
                    {mode === m && (
                      <SlidingIndicator
                        id="browse-intent"
                        className="tab-indicator"
                      />
                    )}
                  </TapButton>
                ))}
              </div>
            )}
            {view === "results" ? (
              <QuickFilterBar
                inline
                mode={mode}
                filters={filters}
                onFiltersChange={(next) => {
                  setFilters(next);
                  setSelected(null);
                }}
                sort={sort}
                onSortChange={setSort}
              />
            ) : view === "home" ? null : (
              <div className="explore-toolbar property-type-toolbar">
                <PropertyTypes
                  mode={mode}
                  value={filters.type}
                  allowAll
                  expanded={typeTabsOpen}
                  onChange={(t) => {
                    if (t !== filters.type) {
                      setFilters((f) => ({
                        ...filterDefaults,
                        type: t,
                        min: f.min,
                        max: f.max,
                      }));
                      setSelected(null);
                    }
                  }}
                />
              </div>
            )}
            {(displayedFilters.length > 0 || nearPlace || query) && (
              <div
                className="discovery-actions"
                role="region"
                aria-label="Active filters"
              >
                {query && (
                  <button className="chip" onClick={() => setQuery("")}>
                    {query} <X size={12} />
                  </button>
                )}
                {nearPlace && (
                  <button className="chip" onClick={() => setNearPlace(null)}>
                    {nearPlace.radius} km from {nearPlace.name} <X size={12} />
                  </button>
                )}
                {activeBudget(filters, mode) && (
                  <button
                    className="chip"
                    onClick={() =>
                      setFilters((current) => ({
                        ...current,
                        min: 0,
                        max: 0,
                        pricePer: "",
                      }))
                    }
                  >
                    {activeBudget(filters, mode).label} <X size={12} />
                  </button>
                )}
                {displayedFilters
                  .filter(
                    ([key]) =>
                      !(
                        activeBudget(filters, mode) &&
                        (key === "min" || key === "max")
                      ),
                  )
                  .map(([key, value]) => (
                    <button
                      className="chip"
                      key={key}
                      onClick={() =>
                        setFilters((current) =>
                          key === "type"
                            ? {
                                ...filterDefaults,
                                min: current.min,
                                max: current.max,
                                pricePer: current.pricePer,
                              }
                            : key === "localities"
                              ? {
                                  ...current,
                                  localities: "",
                                  nearAreas: "",
                                  areaRadius: 0,
                                }
                              : key === "areaRadius"
                                ? { ...current, areaRadius: 0, nearAreas: "" }
                                : { ...current, [key]: initialFilters[key] },
                        )
                      }
                    >
                      {key === "type"
                        ? typeLabel(value)
                        : key === "facing"
                          ? value + " facing"
                          : key === "min"
                            ? "From " + money(value)
                            : key === "max"
                              ? "Under " + money(value)
                              : key === "minArea"
                                ? value + " " + filters.unit
                                : key === "beds"
                                  ? String(value)
                                      .split(",")
                                      .map((item) =>
                                        item === "0" ? "Studio" : item + " BHK",
                                      )
                                      .join(", ")
                                  : key === "pets"
                                    ? petsAllowedAnswer(value) === "No"
                                      ? "Pets not allowed"
                                      : "Pets allowed"
                                    : key === "brokerage"
                                      ? "No brokerage"
                                      : key === "seller"
                                        ? value + " only"
                                        : key === "localities"
                                          ? splitAreas(value).join(", ")
                                          : key === "areaRadius"
                                            ? "+" + value + " km around areas"
                                            : String(value)
                                                .split("|")
                                                .join(", ")}{" "}
                      <X size={12} />
                    </button>
                  ))}
                <button
                  className="text-button"
                  onClick={() => {
                    setFilters(initialFilters);
                    setQuery("");
                    setNearPlace(null);
                  }}
                >
                  Clear all
                </button>
              </div>
            )}
            <section
              className={
                "explore-layout " +
                (view === "map"
                  ? mapList
                    ? "map-list-mode"
                    : "map-only"
                  : "") +
                (view === "results" ? "results-layout" : "") +
                (view === "home" ? " home-discovery-layout" : "")
              }
            >
              {view !== "results" && (
                <div className="map-column" hidden={view === "map" && mapList}>
                  <div className="map-stage">
                    <MapView
                      clustered
                      priceClusters
                      city={city}
                      priceUnit={priceUnit}
                      scrollPreview={view === "home"}
                      viewport={mapViewport.current}
                      onViewport={(v) => {
                        if (view !== "map" || !mapList) mapViewport.current = v;
                      }}
                      items={filtered}
                      requests={locationRequests}
                      selected={selected}
                      onSelect={selectMapProperty}
                      onDismiss={() => setSelected(null)}
                      onBounds={handleBounds}
                      resetKey={resetKey}
                    />
                    {view === "map" && visible.length === 0 && (
                      <button
                        className="empty-map-reset"
                        onClick={() => {
                          mapViewport.current = null;
                          setNearPlace(null);
                          setQuery("");
                          setFilters(initialFilters);
                          setResetKey((x) => x + 1);
                        }}
                      >
                        No properties in this view · Reset map to {city}
                      </button>
                    )}
                    <button
                      type="button"
                      className="agent-picks-toggle"
                      aria-pressed={agentPicks}
                      title="Toggle agent picks"
                      onClick={() => setAgentPicks((v) => !v)}
                    >
                      <UsersRound size={17} aria-hidden="true" />
                      <span>Agent picks</span>
                    </button>
                    <button
                      className="recenter"
                      aria-label="Reset map to city"
                      title="Reset map to city"
                      onClick={() => {
                        mapViewport.current = null;
                        setResetKey((x) => x + 1);
                      }}
                    >
                      <LocateFixed size={21} />
                    </button>
                    <div
                      className={
                        "map-sheet-root" +
                        (view === "map" ? " map-sheet-peek" : "")
                      }
                      ref={mapListToggle}
                    >
                      <button
                        type="button"
                        className={
                          "map-list-toggle" +
                          (view === "map" ? " map-sheet-peek" : "")
                        }
                        aria-expanded={view === "map" && mapList}
                        aria-controls={
                          view === "map" ? "property-results" : undefined
                        }
                        onClick={() => {
                          if (suppressPeekClick.current) {
                            suppressPeekClick.current = false;
                            return;
                          }
                          showList();
                        }}
                        onPointerDown={sheetPointerDown}
                        onPointerMove={sheetPointerMove}
                        onPointerUp={(e) => finishSheetDrag(e, false)}
                        onPointerCancel={(e) => finishSheetDrag(e, true)}
                      >
                        {view === "map" && (
                          <span className="map-sheet-grab" aria-hidden="true" />
                        )}
                        <span className="map-sheet-row">
                          <List size={16} aria-hidden="true" />
                          {view === "results" ? "Show map" : "View list"}
                          {view === "map" && (
                            <span
                              className="map-sheet-count"
                              aria-hidden="true"
                            >
                              {visible.length}{" "}
                              {visible.length === 1 ? "property" : "properties"}{" "}
                              in this area
                            </span>
                          )}
                        </span>
                      </button>
                      {view === "map" && (
                        <div className="map-sheet-body" aria-hidden="true" />
                      )}
                    </div>
                    {chosen && !isMobile && (
                      <div className="map-preview">{selectionPreview}</div>
                    )}
                    {view === "map" && !mapList && (
                      <button
                        className="map-save-search"
                        aria-label="Save search"
                        onClick={() => {
                          setSearchName(`${city} · ${mode}`);
                          setModal("saveSearch");
                        }}
                      >
                        <Bookmark size={14} aria-hidden="true" />
                        Save search
                      </button>
                    )}
                    <div className="map-footer-note">
                      Move the map to explore more places
                    </div>
                  </div>
                  {view === "home" && (
                    <div className="home-map-footer">
                      <div>
                        <strong>Explore on map</strong>
                        <p>
                          {filtered.length}{" "}
                          {filtered.length === 1 ? "property" : "properties"}{" "}
                          around {city}
                        </p>
                      </div>
                      <button className="primary" onClick={openMap}>
                        <MapIcon size={15} aria-hidden="true" /> Open map
                      </button>
                    </div>
                  )}
                </div>
              )}
              {view === "home" && (
                <HomeDiscovery
                  items={filtered}
                  city={city}
                  agents={agents}
                  agentItems={allProperties}
                  onNavigate={navigate}
                  saved={saved}
                  recent={recent}
                  onSave={save}
                  onOpen={open}
                  priceUnit={priceUnit}
                  onBrowse={() => {
                    setAreaOnly(false);
                    navigate("results");
                  }}
                />
              )}
              {(view === "results" || (view === "map" && mapList)) && (
                <aside
                  className="listing-panel"
                  id="property-results"
                  aria-label="Property list"
                  tabIndex={-1}
                  ref={listingRef}
                >
                  <button
                    className="results-sheet-handle"
                    onClick={showList}
                    aria-label="View property list"
                  >
                    <span />
                  </button>
                  {view === "results" ? (
                    <div className="results-bar">
                      <div className="rb-top">
                        <div className="rb-title">
                          <h2 aria-live="polite">
                            {sorted.length}{" "}
                            {sorted.length === 1 ? "property" : "properties"}
                          </h2>
                          <p>
                            {typeLabel(filters.type)} · {city}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="rb-save"
                          aria-label="Save search"
                          onClick={() => {
                            setSearchName(`${city} · ${mode}`);
                            setModal("saveSearch");
                          }}
                        >
                          <Bookmark size={17} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="rb-map"
                          onClick={openMap}
                        >
                          <MapIcon size={16} aria-hidden="true" />
                          Map View
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="results-heading">
                        <h2 aria-live="polite">
                          {sorted.length}{" "}
                          {sorted.length === 1 ? "property" : "properties"}
                        </h2>
                        {view === "map" ? (
                          <button
                            className="secondary list-map-button"
                            onClick={() => setMapList(false)}
                          >
                            <MapIcon size={18} /> Back to map
                          </button>
                        ) : view === "results" ? (
                          <button
                            className="secondary list-map-button"
                            onClick={openMap}
                          >
                            <MapIcon size={18} />
                            Map View
                          </button>
                        ) : (
                          <>
                            <button
                              className="secondary home-list-map-button"
                              onClick={openMap}
                            >
                              <MapIcon size={18} />
                              Map
                            </button>
                            <button
                              className="icon-button desktop-expand"
                              aria-label="Expand map"
                              onClick={openMap}
                            >
                              <Maximize2 size={18} />
                            </button>
                          </>
                        )}
                      </div>
                      <div className="search-scope">
                        <button
                          className="text-button"
                          onClick={() => {
                            setSearchName(`${city} · ${mode}`);
                            setModal("saveSearch");
                          }}
                        >
                          <Bookmark size={14} aria-hidden="true" /> Save search
                        </button>
                        <span>
                          {view === "map" && areaOnly
                            ? "Within map area"
                            : "Across " + city}
                        </span>
                        {areaOnly && (
                          <button
                            className="text-button"
                            onClick={() => setAreaOnly(false)}
                          >
                            Search entire city
                          </button>
                        )}
                      </div>
                      <div className="sort-row">
                        <span>{typeLabel(filters.type)}</span>
                        <label>
                          Sort:{" "}
                          <select
                            aria-label="Sort properties"
                            value={sort}
                            onChange={(e) => setSort(e.target.value)}
                          >
                            <option value="recommended">Recommended</option>
                            <option value="newest">Newest</option>
                            <option value="sqft">Price per sq ft</option>
                            <option value="low">Price: low to high</option>
                            <option value="high">Price: high to low</option>
                          </select>
                        </label>
                      </div>
                    </>
                  )}
                  <div
                    className={
                      view === "results"
                        ? "property-grid property-grid-feature"
                        : "property-grid"
                    }
                  >
                    {sorted.map((p, index) =>
                      renderCard(
                        p,
                        false,
                        view === "results" ? "feature" : "row",
                        view === "results" && !feedEntered.current && index < 6
                          ? index
                          : null,
                      ),
                    )}
                  </div>
                  {!sorted.length && (
                    <Empty
                      title="A little further afield?"
                      description={
                        activeFilters(filters).length
                          ? "No matches for these filters. Try removing a filter or increasing your budget."
                          : "Try another locality or widen the map."
                      }
                      action="Reset search & map"
                      onAction={clear}
                    />
                  )}
                  <div className="listing-disclaimer">
                    All listings and prices are illustrative.
                  </div>
                </aside>
              )}
            </section>
          </>
        )}
        {browse &&
          view !== "results" &&
          view !== "map" &&
          !(view === "map" && mapList) &&
          chosen &&
          isMobile &&
          selectionPreview}
        {detail && (
          <section className="page detail-page pd2">
            <DetailHero
              key={detail.id}
              photos={galleryPhotos(detail)}
              title={detail.title}
              onBack={goBack}
              saved={saved.includes(detail.id)}
              onSave={() => save(detail.id)}
              onShare={() => shareProperty(detail)}
            />
            <div className="detail-columns">
              <div className="pd-main">
                <header className="pd-head">
                  <p className="detail-eyebrow">
                    {typeTransactionLine(detail)}
                  </p>
                  <h1>{detail.title}</h1>
                  <p className="muted location-line">
                    <MapPin size={15} aria-hidden="true" />
                    {detail.locality}, {detail.city}
                  </p>
                  <DetailPrice property={detail} money={money} />
                  {usesCommercialDetailLayout(detail) &&
                  detail.mode === "BUY" ? (
                    <CommercialIncomeBadge p={detail} />
                  ) : null}
                  <DetailChips p={detail} />
                  {(() => {
                    const posted = usesCommercialDetailLayout(detail)
                      ? commercialPostedLabel(detail)
                      : isRentHomeDetail(detail)
                        ? housePostedLabel(detail)
                        : usesPgDetailLayout(detail)
                          ? pgPostedLabel(detail)
                          : "";
                    return posted ? (
                      <p className="muted commercial-posted">{posted}</p>
                    ) : null;
                  })()}
                </header>
                <ListedBy
                  p={detail}
                  agent={
                    detail.agentId
                      ? agents.find((a) => a.id === detail.agentId)
                      : null
                  }
                  onAgent={(a) => navigate("agent/" + a.handle)}
                />
                {detail.mode === "RENT" ? (
                  <WhatYouWillPay p={detail} formatMoney={money} />
                ) : null}
                {detail.type === "Land" ? (
                  <LandSummary p={detail} showDescription={false} />
                ) : usesHomeDetailLayout(detail) ? (
                  <HouseVillaSummary p={detail} />
                ) : usesCommercialDetailLayout(detail) ? (
                  <CommercialSummary p={detail} />
                ) : usesPgDetailLayout(detail) ? (
                  <PgSummary p={detail} />
                ) : null}
                {usesCommercialDetailLayout(detail) ? (
                  <CommercialHighlights p={detail} />
                ) : null}
                {usesPgDetailLayout(detail) ? (
                  <PgHighlights p={detail} />
                ) : null}
                <section
                  className="about-the-property"
                  aria-label="About the property"
                >
                  <h2>About the property</h2>
                  <p className="description">
                    {detail.description?.trim() ||
                      (detail.type === "Land"
                        ? `A well-connected plot in ${detail.locality || detail.city}. Ask about documents, access and visit timing.`
                        : detail.type === "Commercial"
                          ? detail.mode === "RENT"
                            ? "Visible ground floor retail space with a wide frontage, suitable for shops, services or a compact showroom."
                            : "A flexible commercial space with road access and a practical layout for a growing business. Specifications are shown for design review."
                          : usesPgDetailLayout(detail)
                            ? "Managed PG accommodation with furnished rooms, meals and essential services for a convenient stay."
                            : usesHomeDetailLayout(detail)
                              ? "A thoughtfully planned home with room for everyday living. Ask about visit timing and documents."
                              : "A light-filled home with thoughtfully planned spaces, an airy living area and room for life to unfold. Enjoy the balance of a peaceful neighbourhood and easy access to the city’s everyday conveniences.")}
                  </p>
                </section>
                {usesCommercialDetailLayout(detail) ? (
                  <CommercialFacilities p={detail} />
                ) : null}
                {usesPgDetailLayout(detail) ? <PgServices p={detail} /> : null}
                {detail.type !== "Land" &&
                  !usesCommercialDetailLayout(detail) &&
                  !usesPgDetailLayout(detail) &&
                  (() => {
                    const aptOrVilla =
                      detail.type === "Apartment" || detail.type === "Villa";
                    const highlightItems = aptOrVilla
                      ? Array.isArray(detail.highlights)
                        ? detail.highlights
                        : []
                      : detail.features || [];
                    const amenityItems = aptOrVilla
                      ? Array.isArray(detail.amenities) &&
                        detail.amenities.length
                        ? detail.amenities
                        : detail.features || []
                      : [];
                    return (
                      <>
                        {highlightItems.length > 0 && (
                          <>
                            <h2>Highlights</h2>
                            {aptOrVilla ? (
                              <ul className="owner-listing-highlights">
                                {highlightItems.map((item) => (
                                  <li key={item}>{item}</li>
                                ))}
                              </ul>
                            ) : (
                              <div className="amenities">
                                {highlightItems.map((a) => (
                                  <span key={a}>
                                    <CheckCircle2 size={16} />
                                    {a}
                                  </span>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                        {amenityItems.length > 0 && (
                          <>
                            <h2>Amenities</h2>
                            <div className="amenities">
                              {amenityItems.map((a) => (
                                <span key={a}>
                                  <CheckCircle2 size={16} />
                                  {a}
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </>
                    );
                  })()}
                {!["Land", "PG"].includes(detail.type) && (
                  <button
                    className="secondary detail-floor-plan"
                    onClick={() => setModal("floorPlan")}
                  >
                    {detail.floorPlanUrl
                      ? "View floor plan"
                      : "View illustrative layout"}
                  </button>
                )}
                <button
                  type="button"
                  className="primary contact-visit detail-mobile-visit"
                  onClick={() => requestVisit(detail)}
                >
                  Book site visit
                </button>
                {detail.type !== "Land" &&
                  !usesHomeDetailLayout(detail) &&
                  !usesCommercialDetailLayout(detail) &&
                  !usesPgDetailLayout(detail) && (
                    <div className="property-facts">
                      {supportsFacing(detail.type) &&
                        hasValue(detail.facing) && (
                          <div>
                            <small>Facing direction</small>
                            <strong>{detail.facing || "Not specified"}</strong>
                            <small>Main entrance, looking out</small>
                          </div>
                        )}
                      {(detail.type === "Commercial"
                        ? [
                            ["Suitable use", detail.subtype],
                            ["Fit-out", detail.furnishing],
                            ["Floor", detail.floor],
                          ]
                        : [
                            ["Pets", detail.pets],
                            ["Floor", detail.floor],
                            ["Carpet area", detail.carpetArea],
                          ]
                      )
                        .filter(([, value]) => hasValue(value))
                        .map(([label, value]) => (
                          <div key={label}>
                            <small>{label}</small>
                            <strong>{value || "Not specified"}</strong>
                          </div>
                        ))}
                    </div>
                  )}
                {detail.type !== "Land" &&
                  !usesHomeDetailLayout(detail) &&
                  !usesCommercialDetailLayout(detail) &&
                  !usesPgDetailLayout(detail) && (
                    <OptionalPropertyDetails p={detail} />
                  )}
                {detailLocked && (
                  <div className="surroundings-heading">
                    <h2>Location</h2>
                  </div>
                )}
                <LocationGate
                  p={detail}
                  requests={locationRequests}
                  onRequest={startLocationRequest}
                />
                {!detailLocked && detailPoint && (
                  <>
                    <div className="surroundings-heading">
                      <h2>Around this property</h2>
                      <small>
                        Illustrative locations · straight-line distances
                      </small>
                    </div>
                    <div className="nearby-grid property-hotspots">
                      {detailHotspots.map((spot) => (
                        <div key={spot.id}>
                          <span
                            className="hotspot-grid-icon"
                            aria-hidden="true"
                          >
                            {spot.glyph}
                          </span>
                          <strong>{spot.label}</strong>
                          <small>{spot.distance}</small>
                        </div>
                      ))}
                    </div>
                    <div className="detail-map">
                      <MapView
                        staticView
                        city={detail.city}
                        hotspots={detailHotspots}
                        focusPoint={detailPoint}
                        requests={locationRequests}
                        items={[detail]}
                        selected={detail.id}
                      />
                    </div>
                    <a
                      className="map-directions pd-directions"
                      href={`https://www.google.com/maps/dir/?api=1&destination=${detailPoint[0]},${detailPoint[1]}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={openExternal}
                    >
                      <span className="pd-directions-icon" aria-hidden="true">
                        <Navigation size={18} />
                      </span>
                      <span className="pd-directions-copy">
                        <b>Get directions</b>
                        <small>
                          {detail.locality}, {detail.city} · Opens Google Maps
                        </small>
                      </span>
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </a>
                    <p className="fine-print">
                      Surrounding places and distances are illustrative, not
                      verified nearby amenities.
                    </p>
                  </>
                )}
                <div className="pd-report">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => openReport()}
                  >
                    <Flag size={14} aria-hidden="true" />
                    Report listing
                  </button>
                </div>
                {showsEmi(detail) && (
                  <EmiCalculator key={detail.id} p={detail} />
                )}
              </div>
              <aside className="contact-panel">
                <p className="eyebrow">
                  {detail.mode === "RENT" ? "MONTHLY RENT" : "ASKING PRICE"}
                </p>
                <div className="price">{money(detail.price)}</div>
                <p className="muted">
                  <PriceCaption p={detail} money={money} />
                </p>
                <Costs p={detail} money={money} />
                <hr />
                <SellerProfile p={detail} />
                <ContactButtons
                  p={detail}
                  onReveal={onRevealContact}
                  revealHint={signedIn ? "" : "Log in to see the number"}
                />
                <button
                  type="button"
                  className="primary contact-visit"
                  onClick={() => requestVisit(detail)}
                >
                  Book site visit
                </button>
              </aside>
            </div>
            <SimilarProperties
              key={"similar-" + detail.id}
              items={similarProperties}
              saved={saved}
              onSave={save}
              onOpen={open}
            />
            {detail.agentId ? (
              <SimilarAgents
                key={"agents-" + detail.id}
                agents={similarAgents}
                items={allProperties}
                onNavigate={navigate}
              />
            ) : null}
            {agentLocationFor && (
              <Suspense fallback={null}>
                <RequestLocationSheet
                  p={agentLocationFor}
                  agent={agents.find((a) => a.id === agentLocationFor.agentId)}
                  source="direct"
                  Modal={Modal}
                  onClose={() => setAgentLocationFor(null)}
                />
              </Suspense>
            )}
            <StickyContactBar
              property={detail}
              onReveal={onRevealContact}
              agent={
                detail.agentId
                  ? agents.find((a) => a.id === detail.agentId)
                  : null
              }
            />
          </section>
        )}
        {route === "post" && !listingsReady && <LoadingSkeleton kind="form" />}
        {route === "post" && listingsReady && (
          <PostFlow
            initialDraft={editing}
            agent={activePostingAgent}
            profile={signedIn ? profile : undefined}
            accountRole={signedIn ? accountRole : "user"}
            city={city}
            onExit={() => {
              setEditing(null);
              navigate("home");
            }}
            onComplete={async (d) => {
              if (d.seller === "Agent" && !activePostingAgent)
                throw new Error(
                  "Choose your agent profile from the agent dashboard before saving an agent listing.",
                );
              const { next, result } = await savePostedListing({
                data: d,
                agent: d.seller === "Agent" ? activePostingAgent : null,
                editing,
                drafts,
                saveListings,
              });
              setDrafts(next);
              setEditing(null);
              if (!result.photosSaved)
                notify(
                  "Listing details saved. Photos could not be retained on this device.",
                );
            }}
          />
        )}
        {route === "saved" && (
          <section className="page activity-page ac2">
            <header className="ac-head">
              <h1>Activity</h1>
              <p>Everything you saved, viewed and asked about.</p>
            </header>
            <div
              className="activity-tabs ac-tabs"
              role="tablist"
              aria-label="Property activity"
            >
              {[
                ["saved", "Saved", "Saved properties", Heart, saved.length],
                ["seen", "Viewed", "Seen properties", Eye, recent.length],
                [
                  "contacted",
                  "Contacted",
                  "Contacted properties",
                  Phone,
                  contactedProperties.length,
                ],
                [
                  "locations",
                  "Requests",
                  "Requests & visits",
                  MapPin,
                  locationRequests.length +
                    agentState.visits.filter((v) => v.viewerId === viewerId)
                      .length,
                ],
              ].map(([key, short, label, Icon, count]) => (
                <button
                  key={key}
                  id={`activity-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-label={`${label}, ${count}`}
                  aria-selected={activityTab === key}
                  aria-controls={`activity-panel-${key}`}
                  tabIndex={activityTab === key ? 0 : -1}
                  className={activityTab === key ? "active" : ""}
                  onClick={() => {
                    setActivityTab(key);
                    setComparing(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                      e.preventDefault();
                      const tabs = ["saved", "seen", "contacted", "locations"];
                      const index = tabs.indexOf(key);
                      const next =
                        tabs[
                          (index +
                            (e.key === "ArrowRight" ? 1 : tabs.length - 1)) %
                            tabs.length
                        ];
                      setActivityTab(next);
                      document.getElementById(`activity-tab-${next}`)?.focus();
                    }
                  }}
                >
                  <Icon size={18} aria-hidden="true" />
                  <strong>{count}</strong>
                  <span>{short}</span>
                </button>
              ))}
            </div>
            <div
              className="activity-panel"
              id={`activity-panel-${activityTab}`}
              role="tabpanel"
              aria-labelledby={`activity-tab-${activityTab}`}
            >
              {activityTab === "saved" && (
                <>
                  <AgentSaved onNavigate={navigate} />
                  {saved.length ? (
                    <>
                      {Object.values(collections).some(Boolean) && (
                        <div
                          className="saved-collection-pills"
                          aria-label="Saved lists"
                        >
                          {[
                            "All saved",
                            ...new Set(
                              Object.values(collections).filter(Boolean),
                            ),
                          ].map((name) => (
                            <button
                              type="button"
                              key={name}
                              aria-pressed={collection === name}
                              onClick={() => setCollection(name)}
                            >
                              {name}
                            </button>
                          ))}
                        </div>
                      )}
                      <SavedToolbar
                        sort={savedSort}
                        onSort={setSavedSort}
                        comparing={comparing}
                        count={saved.length}
                        onCompare={() => {
                          setComparing((on) => !on);
                          setCompareIds([]);
                        }}
                        onShare={() => shareSaved()}
                      />
                      <div className="saved-grid ac-list">
                        {sortSaved(
                          allProperties.filter(
                            (p) =>
                              saved.includes(p.id) &&
                              (collection === "All saved" ||
                                collections[p.id] === collection),
                          ),
                          saved,
                          savedSort,
                        ).map((p) => (
                          <div
                            key={p.id}
                            className={
                              "ac-item" +
                              (compareIds.includes(p.id) ? " is-picked" : "")
                            }
                          >
                            {renderCard(p)}
                            {notes[p.id] && (
                              <p className="saved-note">{notes[p.id]}</p>
                            )}
                            <div className="ac-item-foot">
                              <button
                                className="text-button"
                                onClick={() => {
                                  setCollectionTarget(p.id);
                                  setModal("collection");
                                }}
                              >
                                {collections[p.id] || "Add to a list"} · Notes
                              </button>
                              {comparing && (
                                <ComparePick
                                  on={compareIds.includes(p.id)}
                                  disabled={compareIds.length >= 3}
                                  title={p.title}
                                  onToggle={() =>
                                    setCompareIds((ids) =>
                                      ids.includes(p.id)
                                        ? ids.filter((x) => x !== p.id)
                                        : [...ids, p.id].slice(0, 3),
                                    )
                                  }
                                />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      {collection !== "All saved" &&
                        !allProperties.some(
                          (p) =>
                            saved.includes(p.id) &&
                            collections[p.id] === collection,
                        ) && (
                          <p className="muted">
                            No saved properties in this list.
                          </p>
                        )}
                      {comparing && (
                        <CompareBar
                          count={compareIds.length}
                          onOpen={() => setModal("compare")}
                        />
                      )}
                    </>
                  ) : (
                    <ActivityEmpty
                      icon={Heart}
                      title="Make room for your favourites"
                      text="Tap the heart on any property to keep it here, then compare and share your shortlist."
                      onBrowse={() => navigate("results")}
                      onMap={openMap}
                    />
                  )}
                </>
              )}
              {activityTab === "seen" && (
                <>
                  {recent.length ? (
                    <>
                      <div className="ac-tools">
                        <p className="ac-tools-note">
                          Last {recent.length} properties you opened
                        </p>
                        <span className="ac-tools-gap" />
                        <button
                          type="button"
                          className="ac-tool"
                          onClick={() => {
                            setRecent([]);
                            notify("Viewing history cleared");
                          }}
                        >
                          Clear history
                        </button>
                      </div>
                      <div className="saved-grid ac-list">
                        {recent
                          .map((id) => allProperties.find((p) => p.id === id))
                          .filter(Boolean)
                          .map((p) => renderCard(p))}
                      </div>
                    </>
                  ) : (
                    <ActivityEmpty
                      icon={Eye}
                      title="No recently viewed properties"
                      text="Properties you open while exploring will appear here."
                      onBrowse={() => navigate("results")}
                      onMap={openMap}
                    />
                  )}
                </>
              )}
              {activityTab === "locations" && (
                <>
                  <AgentRequests onNavigate={navigate} />
                  <LocationRequests
                    requests={legacyLocationRequests.filter(
                      (r) => r.viewerId === viewerId,
                    )}
                    items={allProperties}
                    onOpen={open}
                  />
                </>
              )}
              {activityTab === "contacted" && (
                <Visits
                  items={contactedProperties.map(({ entry }) => entry)}
                  onChange={(items) =>
                    setActivity((all) =>
                      all.map(
                        (entry) =>
                          items.find((x) => x.id === entry.id) || entry,
                      ),
                    )
                  }
                  onOpen={(entry) => {
                    const property = contactedProperties.find(
                      (x) => x.entry.id === entry.id,
                    )?.property;
                    if (property) open(property);
                  }}
                />
              )}
            </div>
          </section>
        )}
        {["agent", "agents"].includes(route) && (
          <AgentFinder onNavigate={navigate} Modal={Modal} />
        )}
        {route === "agent-dashboard" && accountRole === "agent" && (
          <AgentDashboard
            profile={profile}
            agent={myAgent}
            Modal={Modal}
            onNavigate={navigate}
            onPost={(agent, listing) => {
              setPostingAgent(agent);
              setEditing(listing || null);
              navigate("post");
            }}
          />
        )}
        {agentHandle && (
          <AgentProfile
            key={agentHandle}
            route={route}
            onNavigate={navigate}
            onOpenListing={(id) =>
              open(allProperties.find((p) => p.id === id) || { id })
            }
            Modal={Modal}
            photo={
              signedIn &&
              accountRole === "agent" &&
              profile.photo &&
              (backendEnabled
                ? myAgent?.handle
                : signedInAgentHandle(profile)) === agentHandle
                ? profile.photo
                : ""
            }
          />
        )}

        {route === "packages" && (
          <PackagePricing onBack={() => navigate("profile")} />
        )}
        {(route === "privacy" || route === "terms") && (
          <LegalNotice
            kind={route}
            onBack={() => navigate(signedIn ? "profile" : "login")}
          />
        )}
        {route === "login" && (
          <LoginPage
            onBack={() => navigate(loginReturn.current || "home")}
            recovery={passwordRecovery}
            onRecovered={() => {
              setPasswordRecovery(false);
              notify("Password updated");
              navigate("profile");
            }}
            onSignIn={(next) => {
              if (backendEnabled) {
                // Auth state (profile, role, saved data) arrives through the Supabase listener.
                const back = loginReturn.current;
                if (back && back !== "home" && back !== "login") navigate(back);
                else if (next.role === "agent") navigate("agent-dashboard");
                else navigate("profile");
                notify("Signed in");
                return;
              }
              setProfile({
                name: next.name,
                email: next.email,
                phone: next.phone || "",
              });
              const role = next.role === "agent" ? "agent" : "user";
              setAccountRole(role);
              setSignedIn(true);
              if (role === "agent") {
                navigate("agent-dashboard");
                notify("Signed in as an agent on this device");
              } else {
                navigate("profile");
                notify("Signed in on this device");
              }
            }}
            onContinue={() => {
              setSignedIn(false);
              navigate(loginReturn.current || "home");
            }}
          />
        )}
        {route === "profile" && signedIn && (
          <section className="page profile-page pf2">
            <div className="pf2-head">
              <ProfilePhoto
                name={profile.name}
                photo={profile.photo}
                onPhoto={async (file) => {
                  if (!file) {
                    try {
                      await backend.savePhoto("");
                    } catch (error) {
                      notify(error.message);
                      return;
                    }
                    setProfile((current) => ({ ...current, photo: "" }));
                    syncAgentPhoto("");
                    return;
                  }
                  if (!String(file.type || "").startsWith("image/")) {
                    notify("Choose a photo");
                    return;
                  }
                  try {
                    const local = await readProfilePhoto(file);
                    const photo = await backend.savePhoto(local);
                    setProfile((current) => ({ ...current, photo }));
                    syncAgentPhoto(photo);
                    notify("Profile photo updated");
                  } catch (error) {
                    notify(
                      backendEnabled && error?.message
                        ? error.message
                        : "That photo could not be used",
                    );
                  }
                }}
              />
              <div className="pf2-who">
                <h1>{profile.name}</h1>
                <p>{profile.email}</p>
                {profile.phone ? (
                  <p className="profile-phone">
                    <Phone size={14} aria-hidden="true" />
                    {formatPhone(profile.phone)}
                  </p>
                ) : (
                  <button
                    type="button"
                    className="pf2-addphone"
                    onClick={() => setModal("editProfile")}
                  >
                    <Plus size={14} aria-hidden="true" />
                    Add phone number
                  </button>
                )}
              </div>
              <button
                type="button"
                className="pf2-edit"
                onClick={() => setModal("editProfile")}
              >
                Edit
              </button>
            </div>

            <div className="pf2-stats">
              {[
                [Heart, saved.length, "Saved", () => navigate("saved")],
                [House, drafts.length, "Listings", () => setModal("drafts")],
                [
                  Search,
                  savedSearches.length,
                  "Searches",
                  () => setModal("savedSearches"),
                ],
              ].map(([Icon, n, label, go]) => (
                <button key={label} type="button" onClick={go}>
                  <Icon size={18} aria-hidden="true" />
                  <strong>{n}</strong>
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {accountRole === "agent" ? (
              <button
                type="button"
                className="pf2-promo is-agent"
                onClick={() => navigate("agent-dashboard")}
              >
                <span className="pf2-promo-icon" aria-hidden="true">
                  <UsersRound size={20} />
                </span>
                <span>
                  <b>Agent dashboard</b>
                  <small>Leads, visits and location requests</small>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              className="pf2-promo"
              onClick={() => navigate("post")}
            >
              <span className="pf2-promo-icon" aria-hidden="true">
                <Plus size={20} />
              </span>
              <span>
                <b>Post your property free</b>
                <small>Sell or rent directly to buyers in your city</small>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>

            {[
              [
                "Your activity",
                [
                  [House, "My listings", "drafts"],
                  [Search, "Saved searches", "savedSearches"],
                  [UsersRound, "Agents", "agents"],
                ],
              ],
              [
                "Account",
                [
                  [User, "Edit profile", "editProfile"],
                  [KeyRound, "Change password", "changePassword"],
                  [Bell, "Notification preferences", "preferences"],
                  [IndianRupee, "Package and Pricing", "packages"],
                ],
              ],
              [
                "Help & legal",
                [
                  [Info, "Help & support", "help"],
                  [Shield, "Privacy Policy", "privacy"],
                  [ScrollText, "Terms of use", "terms"],
                  [Info, "About CentoMeter", "about"],
                ],
              ],
            ].map(([title, items]) => (
              <section key={title} className="pf2-group" aria-label={title}>
                <h2>{title}</h2>
                <div className="profile-links">
                  {items.map(([Icon, label, key]) => (
                    <button
                      key={key}
                      onClick={() =>
                        ["agents", "packages", "privacy", "terms"].includes(key)
                          ? navigate(key)
                          : setModal(key)
                      }
                    >
                      <i aria-hidden="true">
                        <Icon size={18} />
                      </i>
                      <span>{label}</span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </section>
            ))}

            <button
              className="pf2-signout profile-signout"
              onClick={async () => {
                try {
                  await backend.signOut();
                } catch {
                  /* Local sign-out below still clears this device. */
                }
                setSignedIn(false);
                setAccountRole("user");
                openLogin("home");
              }}
            >
              <LogOut size={18} aria-hidden="true" />
              Sign out
            </button>
          </section>
        )}
      </main>
      {view !== "search" && view !== "login" && (
        <nav className="bottom-nav" aria-label="Main navigation">
          {[
            [Home, "Home", "home"],
            [MapIcon, "Map", "map"],
            [UsersRound, "Agents", "agents"],
            [Clock3, "Activity", "saved"],
            [User, "Profile", "profile"],
          ].map(([Icon, label, r]) => (
            <TapButton
              key={r}
              aria-current={activeNav === r ? "page" : undefined}
              className={
                (activeNav === r ? "active " : "") +
                (r === "agents" ? "agent-nav" : "")
              }
              onClick={() => {
                if (r === "map") openMap();
                else if (r === "profile" && !signedIn) openLogin();
                else navigate(r);
              }}
            >
              <span>
                {activeNav === r && r !== "agents" && (
                  <SlidingIndicator id="mobile-nav" className="nav-active-bg" />
                )}
                <Icon size={21} />
                {r === "agents" && pendingReplies > 0 && (
                  <b
                    className="agent-reply-badge"
                    aria-label={pendingReplies + " pending replies"}
                  >
                    {pendingReplies}
                  </b>
                )}
              </span>
              <small>{label}</small>
            </TapButton>
          ))}
        </nav>
      )}
      <AgentToasts />
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} />
          {toast}
          {toast === "Added to your saved places" && savedToastId && (
            <button
              onClick={() => {
                setCollectionTarget(savedToastId);
                setModal("collection");
                setToast("");
              }}
            >
              Add note / list
            </button>
          )}
        </div>
      )}
      <ExitGate
        open={
          modal === "locationRequest" &&
          allProperties.some((p) => p.id === locationTarget)
        }
      >
        <Modal
          title="Request exact location"
          motionKind="location"
          onClose={() => setModal(null)}
        >
          <LocationRequestForm
            p={allProperties.find((p) => p.id === locationTarget)}
            profile={profile}
            onSubmit={(contact) => {
              const p = allProperties.find((p) => p.id === locationTarget);
              const entry = {
                id: crypto.randomUUID(),
                propertyId: p.id,
                agentId: p.agentId,
                viewerId,
                ...contact,
                status: "requested",
                createdAt: new Date().toISOString(),
                expiresAt: null,
                source: leadSource.current,
              };
              setLocationRequests((xs) => [
                entry,
                ...xs.filter((r) => r.propertyId !== p.id),
              ]);
              setModal(null);
              notify("Location requested. The agent can reply in the inbox.");
            }}
          />
        </Modal>
      </ExitGate>
      <ExitGate open={modal === "filters"}>
        <SmartFilters
          Modal={Modal}
          items={candidates.filter((p) => {
            if (route !== "map" || !areaOnly || !bounds) return true;
            const point = mapPoint(p, locationRequests);
            return point && bounds.contains(point);
          })}
          filters={filters}
          mode={mode}
          onModeChange={setIntent}
          onClose={() => setModal(null)}
          onApply={(f) => {
            setFilters(f);
            setSelected(null);
            setModal(null);
            setAreaOnly(false);
            if (["home", "search", "map", "results"].includes(route)) {
              navigate("results");
            }
          }}
        />
      </ExitGate>
      {modal === "notifications" && (
        <Modal title="A little update" onClose={() => setModal(null)}>
          <div className="notification-card">
            <span className="notification-icon">
              <Home size={22} />
            </span>
            <div>
              <h3>Welcome to your next chapter</h3>
              <p>
                Explore homes, save your favourites and try posting a property.
              </p>
              <small>Design preview · Just now</small>
            </div>
          </div>
          <button
            className="primary full"
            onClick={() => {
              setModal(null);
              navigate("saved");
            }}
          >
            Explore saved places
          </button>
        </Modal>
      )}
      {modal === "contact" && (
        <Modal title="Book a site visit" onClose={() => setModal(null)}>
          {contactSent ? (
            <SiteVisitSent
              p={contactProperty}
              live={backendEnabled}
              visit={lastVisit}
              onDone={() => setModal(null)}
            />
          ) : (
            <SiteVisitForm
              p={contactProperty}
              profile={profile}
              live={backendEnabled}
              firstDate={visitDates()[0].value}
              date={visitDate}
              onDate={setVisitDate}
              sending={contactSending}
              error={contactError}
              onClearError={() => setContactError("")}
              onSubmit={async (e) => {
                e.preventDefault();
                if (contactLock.current) return;
                const f = new FormData(e.currentTarget);
                if (String(f.get("date") || "") < visitDates()[0].value) {
                  setContactError("Choose a future date for your visit.");
                  return;
                }
                if (!indianMobile(f.get("phone"))) {
                  setContactError(
                    "Enter a valid 10-digit phone number starting with 6–9.",
                  );
                  return;
                }
                contactLock.current = true;
                setContactSending(true);
                setContactError("");
                if (backendEnabled || contactProperty?.agentId) {
                  try {
                    await recordVisitRequest(
                      contactProperty,
                      {
                        name: String(f.get("name") || ""),
                        phone: f.get("phone"),
                      },
                      String(f.get("date") || ""),
                      {
                        email: f.get("email"),
                        slot: f.get("slot"),
                        method: f.get("method"),
                      },
                    );
                  } catch (error) {
                    contactLock.current = false;
                    setContactSending(false);
                    setContactError(error.message);
                    return;
                  }
                }
                setLastVisit({
                  date: String(f.get("date") || ""),
                  slot: String(f.get("slot") || ""),
                  method: String(f.get("method") || ""),
                });
                setContactSent(true);
                setActivity((a) => [
                  {
                    id: Date.now(),
                    propertyId: contactProperty?.id,
                    name: f.get("name"),
                    email: f.get("email"),
                    phone: f.get("phone"),
                    title: contactProperty?.title,
                    person: contactProperty?.contactName,
                    kind: "Visit request",
                    status: "Requested",
                    date: f.get("date"),
                    slot: f.get("slot"),
                    method: f.get("method"),
                    time: new Date().toLocaleString(),
                  },
                  ...a,
                ]);
              }}
            />
          )}
        </Modal>
      )}
      {modal === "editProfile" && (
        <Modal title="Edit your profile" onClose={() => setModal(null)}>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.target);
              const next = {
                name: String(f.get("name") || "").trim(),
                email: String(f.get("email") || "").trim(),
                phone: String(f.get("phone") || "").trim(),
              };
              if (backendEnabled) {
                if (next.phone && !indianMobile(next.phone)) {
                  notify("Enter a valid 10-digit phone number.");
                  return;
                }
                try {
                  await backend.saveProfile({
                    name: next.name,
                    phone: next.phone,
                  });
                  if (next.email && next.email !== profile.email) {
                    await updateEmail(next.email);
                    notify("Check your new email to confirm the change.");
                  } else notify("Profile saved");
                } catch (error) {
                  notify(error.message);
                  return;
                }
                setProfile((current) => ({
                  ...current,
                  name: next.name,
                  phone: indianMobile(next.phone) || "",
                }));
                setModal(null);
                return;
              }
              setProfile((current) => ({ ...current, ...next }));
              setModal(null);
              notify("Profile updated for this session");
            }}
          >
            <label>
              Display name
              <input
                name="name"
                required
                defaultValue={profile.name}
                maxLength={60}
              />
            </label>
            <label>
              Email
              <input
                name="email"
                type="email"
                required
                defaultValue={profile.email}
              />
            </label>
            <label>
              Phone number
              <PhoneInput name="phone" defaultValue={profile.phone} />
            </label>
            {!backendEnabled && (
              <p className="fine-print">No account is created.</p>
            )}
            <button className="primary">Save changes</button>
            <button
              className="secondary full profile-delete"
              type="button"
              onClick={() => setModal("deleteAccount")}
            >
              Delete account
            </button>
          </form>
        </Modal>
      )}
      {modal === "changePassword" && (
        <Modal title="Change password" onClose={() => setModal(null)}>
          <p className="muted">
            Passwords are not stored in this preview. Sign out and use the login
            page to switch the profile on this device.
          </p>
          <button className="primary full" onClick={() => setModal(null)}>
            Got it
          </button>
        </Modal>
      )}
      {modal === "preferences" && (
        <Modal title="Notification preferences" onClose={() => setModal(null)}>
          <label className="check-row">
            <span>
              <Bell size={20} />
              <span>
                New places to explore
                <small>Preference for this session</small>
              </span>
            </span>
            <input
              type="checkbox"
              checked={alerts}
              onChange={(e) => setAlerts(e.target.checked)}
            />
          </label>
          <button
            className="primary full"
            onClick={() => {
              setModal(null);
              notify("Preference updated. No notifications will be sent.");
            }}
          >
            Save preferences
          </button>
        </Modal>
      )}
      {modal === "compare" && (
        <Modal title="Compare properties" onClose={() => setModal(null)}>
          <CompareTable
            items={compareIds
              .map((id) => allProperties.find((p) => p.id === id))
              .filter(Boolean)}
            onOpen={(p) => {
              setModal(null);
              open(p);
            }}
          />
        </Modal>
      )}
      {modal === "drafts" && (
        <Modal title="Your listings" onClose={() => setModal(null)}>
          <div className="ml-list">
            <button
              type="button"
              className="ml-add"
              onClick={() => {
                removeLocal("centometer-draft");
                setEditing(null);
                navigate("post");
              }}
            >
              <span aria-hidden="true">
                <Plus size={20} />
              </span>
              <b>Post a new listing</b>
              <small>Free · takes a few minutes</small>
            </button>

            {(() => {
              const bank = readLocal("centometer-draft-bank", []).filter(
                (d, i, all) =>
                  all.findIndex((x) => String(x.id) === String(d.id)) === i,
              );
              const current = readLocal("centometer-draft", null);
              const unsaved =
                current &&
                !bank.some((d) => String(d.id) === String(current.id));
              if (!bank.length && !unsaved) return null;
              return (
                <section className="ml-group" aria-label="Unfinished drafts">
                  <h3>Unfinished drafts</h3>
                  {bank.map((d) => (
                    <article className="ml-draft" key={d.id}>
                      <div>
                        <b>{d.data?.title || "Untitled listing"}</b>
                        <small>Step {d.step + 1} of 4</small>
                        <i aria-hidden="true">
                          <span
                            style={{
                              width: ((d.step + 1) / 4) * 100 + "%",
                            }}
                          />
                        </i>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          writeLocal("centometer-draft", d);
                          setEditing(null);
                          navigate("post");
                        }}
                      >
                        Resume
                      </button>
                    </article>
                  ))}
                  {unsaved && (
                    <article className="ml-draft">
                      <div>
                        <b>{current.data?.title || "Unfinished draft"}</b>
                        <small>Not finished yet</small>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(null);
                          navigate("post");
                        }}
                      >
                        Resume unfinished draft
                      </button>
                    </article>
                  )}
                </section>
              );
            })()}

            {drafts.length ? (
              <section className="ml-group" aria-label="Posted listings">
                <h3>Posted</h3>
                {drafts.map((d) => (
                  <article
                    className={"ml-card" + (d.unavailable ? " is-off" : "")}
                    key={d.id}
                  >
                    <div className="ml-card-top">
                      <img
                        src={galleryPhotos(d)[0]}
                        width="72"
                        height="72"
                        alt=""
                      />
                      <div>
                        <b className="ml-price">{money(Number(d.price))}</b>
                        <h4>{d.title}</h4>
                        <p>
                          {typeLabel(d.type)}
                          {d.locality ? " · " + d.locality : ""}
                        </p>
                      </div>
                      <span
                        className={
                          "ml-status" + (d.unavailable ? " is-off" : "")
                        }
                      >
                        {d.unavailable ? "Unavailable" : "Available"}
                      </span>
                    </div>
                    <div className="ml-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(d);
                          navigate("post");
                        }}
                      >
                        <Pencil size={15} aria-hidden="true" />
                        Edit listing
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((ds) =>
                            ds.map((x) =>
                              String(x.id) === String(d.id)
                                ? { ...x, unavailable: !x.unavailable }
                                : x,
                            ),
                          )
                        }
                      >
                        {d.unavailable ? (
                          <Eye size={15} aria-hidden="true" />
                        ) : (
                          <EyeOff size={15} aria-hidden="true" />
                        )}
                        {d.unavailable ? "Mark available" : "Mark unavailable"}
                      </button>
                      <button
                        type="button"
                        className="ml-delete"
                        aria-label={"Remove " + d.title}
                        onClick={() =>
                          setDrafts((ds) =>
                            ds.filter((x) => String(x.id) !== String(d.id)),
                          )
                        }
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
                <p className="ss-note">Listings are kept on this device.</p>
              </section>
            ) : (
              <div className="ss-empty">
                <span aria-hidden="true">
                  <House size={24} />
                </span>
                <b>Your next listing starts here</b>
                <p>Post a property in four short steps. It’s free.</p>
              </div>
            )}
          </div>
        </Modal>
      )}
      {modal === "saveSearch" && (
        <Modal title="Name this search" onClose={() => setModal(null)}>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!searchName.trim()) return;
              const entry = {
                id: Date.now(),
                name: searchName.trim(),
                city,
                mode,
                query,
                filters,
                agentPicks,
                ...safeSearchArea(
                  {
                    nearPlace,
                    viewport: mapViewport.current,
                    bounds:
                      route === "map" && areaOnly && bounds
                        ? [
                            [bounds.getSouth(), bounds.getWest()],
                            [bounds.getNorth(), bounds.getEast()],
                          ]
                        : null,
                  },
                  filtered.some((p) => p.agentId),
                ),
              };
              setSavedSearches((xs) => [entry, ...xs].slice(0, 20));
              setModal(null);
              notify("Search and area saved");
            }}
          >
            <label>
              Search name
              <input
                required
                maxLength="70"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
              />
            </label>
            <p>
              {city} · {mode} ·{" "}
              {route === "map" && areaOnly ? "Current map area" : "Entire city"}
            </p>
            <button className="primary">Save search</button>
          </form>
        </Modal>
      )}
      {modal === "savedSearches" && (
        <Modal title="Your saved searches" onClose={() => setModal(null)}>
          <SearchLibrary
            entries={savedSearches}
            onChange={setSavedSearches}
            onOpen={async (entry) => {
              const { default: L } = await import("leaflet");
              mapViewport.current = entry.viewport || null;
              setBounds(entry.bounds ? L.latLngBounds(entry.bounds) : null);
              setAreaOnly(!!entry.bounds);
              setCity(entry.city);
              setMode(entry.mode === "RENT" ? "RENT" : "BUY");
              setAgentPicks(!!entry.agentPicks);
              setQuery(entry.query);
              setNearPlace(entry.nearPlace || null);
              setFilters(
                Object.fromEntries(
                  Object.entries(initialFilters).map(([key, value]) => [
                    key,
                    key === "seller" &&
                    !["Any", "Owner", "Agent", "Builder"].includes(
                      entry.filters?.[key],
                    )
                      ? "Any"
                      : (entry.filters?.[key] ?? value),
                  ]),
                ),
              );
              setResetKey((x) => x + 1);
              navigate("results");
            }}
          />
        </Modal>
      )}
      {modal === "collection" && (
        <Modal
          title="Organise this saved property"
          onClose={() => setModal(null)}
        >
          <form
            key={collectionTarget}
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const name = String(f.get("name") || "").trim();
              setCollections((c) => {
                const next = { ...c };
                if (name) next[collectionTarget] = name;
                else delete next[collectionTarget];
                return next;
              });
              setNotes((n) => ({
                ...n,
                [collectionTarget]: String(f.get("note") || "").trim(),
              }));
              setModal(null);
            }}
          >
            <label>
              List name (optional)
              <input
                name="name"
                list="collection-names"
                maxLength="50"
                placeholder="e.g. Visit this weekend"
                defaultValue={collections[collectionTarget] || ""}
              />
              <datalist id="collection-names">
                {[...new Set(Object.values(collections).filter(Boolean))].map(
                  (n) => (
                    <option key={n}>{n}</option>
                  ),
                )}
              </datalist>
            </label>
            <label>
              Private note
              <textarea
                name="note"
                defaultValue={notes[collectionTarget] || ""}
              />
            </label>
            <button className="primary">Save note / list</button>
            {collections[collectionTarget] && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setCollections((c) => {
                    const next = { ...c };
                    delete next[collectionTarget];
                    return next;
                  });
                  setModal(null);
                }}
              >
                Remove from list
              </button>
            )}
          </form>
        </Modal>
      )}
      {modal === "share" && (
        <Modal title="Property summary" onClose={() => setModal(null)}>
          <label>
            Copy this summary
            <textarea
              readOnly
              value={shareText}
              rows="4"
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            className="primary"
            onClick={async () => {
              try {
                if (!navigator.clipboard?.writeText)
                  throw new Error("Clipboard unavailable");
                await navigator.clipboard.writeText(shareText);
                notify("Property summary copied");
              } catch {
                notify("Select the summary and use Copy on your device");
              }
            }}
          >
            Copy summary
          </button>
          <p className="fine-print">This preview shares a property summary.</p>
        </Modal>
      )}
      {modal === "help" && (
        <Modal title="Help & support" onClose={() => setModal(null)}>
          <div className="form-stack">
            <h3>How do I find a property?</h3>
            <p>
              Choose a city, select Buy or Rent and search a locality or
              landmark. Use filters to narrow results.
            </p>
            <h3>Where is my draft?</h3>
            <p>
              Open Post to resume. Drafts and saved searches are kept on this
              device.
            </p>
            <h3>Is this a live marketplace?</h3>
            <p>
              No. Listings, costs and enquiries are examples for design review.
            </p>
          </div>
        </Modal>
      )}
      {modal === "report" && (
        <Modal title="Report this listing" onClose={() => setModal(null)}>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (reportLock.current) return;
              reportLock.current = true;
              const form = new FormData(e.currentTarget);
              if (backendEnabled) {
                try {
                  await reportListing(
                    detail?.id,
                    form.get("reason"),
                    form.get("details"),
                  );
                  setModal(null);
                  notify("Thanks. Our team will review this listing.");
                } catch (error) {
                  reportLock.current = false;
                  notify(error.message);
                }
                return;
              }
              setModal(null);
              notify("Report preview recorded. Nothing was sent.");
            }}
          >
            <label>
              Reason
              <select name="reason">
                <option>Incorrect details</option>
                <option>Duplicate listing</option>
                <option>No longer available</option>
                <option>Suspicious listing</option>
              </select>
            </label>
            <label>
              Additional details
              <textarea
                name="details"
                rows="3"
                maxLength={1000}
                placeholder="Optional details"
              />
            </label>
            <button className="primary" type="submit">
              {backendEnabled ? "Send report" : "Preview report"}
            </button>
          </form>
        </Modal>
      )}
      {modal === "floorPlan" && (
        <Modal
          title={detail?.floorPlanUrl ? "Floor plan" : "Illustrative layout"}
          onClose={() => setModal(null)}
        >
          {detail?.floorPlanUrl ? (
            <img
              className="detail-floor-plan-image"
              src={publicAsset(detail.floorPlanUrl)}
              alt={"Floor plan for " + (detail.title || "property")}
            />
          ) : (
            <div className="sample-floorplan" aria-label="Illustrative layout">
              <span>Living / workspace</span>
              <span>Room 1</span>
              <span>Kitchen</span>
              <span>Bathroom</span>
              <span>Room 2</span>
              <span>Entrance</span>
            </div>
          )}
          <p className="fine-print">
            {detail?.floorPlanUrl
              ? "Floor plan provided by the seller; not independently verified by CentoMeter."
              : "Illustrative layout — not this property's actual plan. Not to scale."}
          </p>
        </Modal>
      )}
      {modal === "deleteAccount" && (
        <Modal
          title="Delete account?"
          onClose={() => {
            if (!deletingAccount) setModal("editProfile");
          }}
        >
          <p>
            This removes your profile, saved homes, drafts, and requests from
            this device. The example listings stay available.
          </p>
          <div className="modal-actions">
            <button
              className="secondary"
              disabled={deletingAccount}
              onClick={() => setModal("editProfile")}
            >
              Keep account
            </button>
            <button
              className="primary"
              disabled={deletingAccount}
              onClick={() => void deleteAccount()}
            >
              {deletingAccount ? "Deleting…" : "Delete account"}
            </button>
          </div>
        </Modal>
      )}
      {modal === "clearSaved" && (
        <Modal title="Clear saved properties?" onClose={() => setModal(null)}>
          <p>
            This removes your shortlist. Your listings and searches stay on this
            device.
          </p>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setModal(null)}>
              Keep saved properties
            </button>
            <button
              className="primary"
              onClick={() => {
                setSaved([]);
                setModal(null);
                notify("Saved properties cleared");
              }}
            >
              Clear saved properties
            </button>
          </div>
        </Modal>
      )}
      {modal === "about" && (
        <Modal
          title="Designed for your next chapter"
          onClose={() => setModal(null)}
        >
          <p>
            CentoMeter is an interactive UI/UX prototype for an Indian real
            estate marketplace.
          </p>
          <p>
            All properties, prices and advisors are fictional. Photography is
            illustrative. The map uses OpenStreetMap.
          </p>
          <p>
            Saved properties, searches, recently viewed homes and listing drafts
            stay on this device. Visit requests are saved on this device;
            sign-in and profile details stay on this device. There are no
            payments or live listings.
          </p>
          <button
            className="secondary full"
            onClick={() => setModal("clearSaved")}
          >
            Clear saved properties
          </button>
        </Modal>
      )}
    </div>
  );
}
