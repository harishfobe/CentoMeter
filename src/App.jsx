import { withPlotSize } from "./lib/plotSize";
import {
  hideRequest,
  requestKey,
  shownRequests,
  stillOpen,
} from "./lib/hiddenRequests";
import { visitEntries } from "./lib/contactedVisits";
import { groupVisits, ownerVisits } from "./lib/ownerVisits";
import "./styles/visit-requests.css";
import CityPicker from "./components/CityPicker";
import { knowCities } from "./lib/indiaCities";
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
import {
  arriveAt,
  hashRoute,
  pageBack,
  pageShown,
  previousPage,
  readPage,
  replacePage,
  restorePage,
  savePage,
  startPages,
  trackPages,
} from "./lib/backStack";
import { sameAgentPage } from "./lib/agentNavigation";
import { flushSync } from "react-dom";
import { finishRoute, routeMotion, trackPhotos } from "./lib/routeMotion";
import IntentSwitch from "./components/IntentSwitch";
import { useFeed } from "./lib/useFeed";
import NearView from "./components/NearView";
import {
  LeaveBox,
  MotionList,
  trackHearts,
  useStepMotion,
} from "./lib/appMotion";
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
  CalendarDays,
  ChevronDown,
  ChevronRight,
  X,
  House,
  KeyRound,
  CheckCircle2,
  Maximize2,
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
import ExploreMapCard from "./components/ExploreMapCard";
import PostPropertyCard from "./components/PostPropertyCard";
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
  decideVisit,
  takeLegacySaved,
} from "./lib/agentStore";
import { backendEnabled } from "./lib/supabase";
import useBackendBridge from "./lib/useBackendBridge";
import { reportListing, updateEmail } from "./lib/backend";
import { openExternal } from "./lib/externalLink";
import { publicAsset } from "./lib/publicAsset";
import {
  AgentRequests,
  AgentShortlist,
} from "./components/agent/AgentActivity";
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
import ProjectPage from "./components/ProjectPage";
import ProjectResultCard from "./components/ProjectResultCard";
import { mixProjects } from "./lib/mixProjects";
import { matchProjects } from "./lib/matchProjects";
import { projectListing } from "./data/projects";
import { useProjects, removeProject, clearProjects } from "./lib/projectStore";
import { Wordmark, PriceCaption } from "./MinimalUI";
import SearchDiscovery from "./SearchDiscovery";
import { developerFor } from "./SearchSuggestions";
import WhatYouWillPay from "./components/WhatYouWillPay";
import {
  closedLabel,
  isSampleListing,
  realHighlights,
  typeTransactionLine,
} from "./listingPresentation";

import { LandSummary } from "./LandDetails";
import {
  HouseVillaSummary,
  petsAllowedAnswer,
  usesHomeDetailLayout,
} from "./HouseVillaDetails";
import {
  CommercialFacilities,
  CommercialHighlights,
  CommercialIncomeBadge,
  CommercialSummary,
  usesCommercialDetailLayout,
} from "./CommercialDetails";
import {
  PgHighlights,
  PgServices,
  PgSummary,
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
  minAreaLabel,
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
const VisitRequests = lazy(() => import("./pages/VisitRequests"));
const RequestLocationSheet = lazy(
  () => import("./components/agent/RequestLocationSheet"),
);

const initialFilters = filterDefaults;
const readSaved = () => {
  const value = readLocal("centometer-saved", []);
  const own = Array.isArray(value) ? value : [];
  const legacy = takeLegacySaved();
  if (!legacy.length) return own;
  const all = [...new Set([...own, ...legacy])];
  writeLocal("centometer-saved", all);
  return all;
};
function PropertySearch({ city, value, onChange, onSearch, inputRef }) {
  const { version: catalogVersion } = useCatalog();
  const [searchHistory, setSearchHistory] = useState(() =>
    readLocal("centometer-search-history", []),
  );
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = useMemo(() => {
    const landmarks = (landmarkSuggestions[city] || []).map(
      ([name, locality]) => ({
        name,
        locality,
        kind: "Landmark",
      }),
    );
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

const VISIT_DONE = "Visit marked as done";
const canUndo = (message) =>
  message === VISIT_DONE || message.startsWith("Removed from your list");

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
            "Private locations could not be loaded. Reload the page to try again.",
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
    setLocationTarget(p.id);
    setModal("locationRequest");
  };
  const [agentLocationFor, setAgentLocationFor] = useState(null);
  const [lastVisit, setLastVisit] = useState(null);
  const [savedSort, setSavedSort] = useState("recent");
  const [comparing, setComparing] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  // True between leaving a page and the next one showing, so a tap that also
  // changes a filter does not overwrite what the page being left looked like.
  const leaving = useRef(0);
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
  const [hiddenRequests, setHiddenRequests] = useState(() => {
    const keys = readLocal("centometer-hidden-requests", []);
    return Array.isArray(keys) ? keys : [];
  });
  useEffect(() => {
    writeLocal("centometer-hidden-requests", hiddenRequests);
  }, [hiddenRequests]);
  // Visits this owner marked as done, kept apart from the buyer's own list.
  const [doneVisits, setDoneVisits] = useState(() => {
    const ids = readLocal("centometer-done-visits", []);
    return Array.isArray(ids) ? ids : [];
  });
  useEffect(() => {
    writeLocal("centometer-done-visits", doneVisits);
  }, [doneVisits]);
  // Puts the card removed last back; shown as Undo in the message.
  const undoRemove = useRef(null);
  const [removals, setRemovals] = useState(0);
  const [activityTab, setActivityTab] = useState("saved");
  const [editing, setEditing] = useState(null);
  const listingRef = useRef(null);
  const [mapList, setMapList] = useState(false);
  const loginReturn = useRef("home");
  const searchRef = useRef(null);
  const feedEntered = useRef(false);
  const [focusSearch, setFocusSearch] = useState(false);
  const [route, setRoute] = useState(() => {
    startPages();
    return hashRoute();
  });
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
  const [saved, setSaved] = useState(readSaved);
  const [modal, setModal] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  useEffect(() => setRemovingId(null), [modal]);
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
  // Kept apart from saved properties: sample projects are never sent to the account.
  const [savedProjects, setSavedProjects] = useState(() =>
    readLocal("centometer-saved-projects", []),
  );
  const backend = useBackendBridge({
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
    notify: setToast,
    onCleared: () => {
      // Visits and requests belong to the person who was logged in.
      if (!signedIn) return;
      setActivity([]);
      setLocationRequests([]);
      setHiddenRequests([]);
      setDoneVisits([]);
    },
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
  // Only an agent account posts under an agent profile. For everyone else
  // Owner, Builder and Agent are just the role shown on the listing.
  const dedicatedAgent = signedIn && accountRole === "agent";
  const activePostingAgent =
    (dedicatedAgent &&
      (postingAgent ||
        (editing?.agentId
          ? agents.find((a) => a.id === editing.agentId)
          : null) ||
        (backendEnabled ? myAgent : null))) ||
    (!backendEnabled && dedicatedAgent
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
  }, [route, mapList]);
  useEffect(() => {
    if (focusSearch && route === "results") {
      searchRef.current?.focus();
      setFocusSearch(false);
    }
  }, [focusSearch, route]);
  useEffect(() => {
    let previous = hashRoute();
    const untrack = [trackPages(), trackPhotos(), trackHearts()];
    restorePage(true);
    const fn = () => {
      finishRoute();
      const next = hashRoute();
      const returning = arriveAt(previous);
      const from = previous;
      if (sameAgentPage(previous, next)) {
        leaving.current = 0;
        pageShown();
        previous = next;
        setRoute(next);
        return;
      }
      previous = next;
      routeMotion(
        () => {
          leaving.current = 0;
          flushSync(() => {
            if (returning) restoreView.current(next);
            setRoute(next);
            setModal(null);
          });
          restorePage(returning);
        },
        { from, to: next },
      );
    };
    window.addEventListener("hashchange", fn);
    return () => {
      for (const stop of untrack) stop();
      window.removeEventListener("hashchange", fn);
    };
  }, []);
  useEffect(() => {
    if (!writeLocal("centometer-saved", saved))
      setToast(
        "Your saved properties could not be stored on this device. Keep this page open and try again.",
      );
  }, [saved]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(
        () => setToast(""),
        toast === "Added to saved properties" || canUndo(toast) ? 6500 : 3200,
      );
      return () => clearTimeout(t);
    }
    // removals: removing another card repeats the message, so restart its time.
  }, [toast, removals]);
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
      replacePage("login");
      return;
    }
    if (!["profile", "visit-requests"].includes(route) || signedIn) return;
    loginReturn.current = route === "profile" ? "home" : route;
    replacePage("login");
  }, [route, signedIn, backend.authReady]);
  useEffect(() => {
    if (!backend.authReady) return;
    if (route !== "agent-dashboard" || accountRole === "agent") return;
    replacePage(signedIn ? "profile" : "login");
  }, [route, accountRole, signedIn, backend.authReady]);
  const navigate = useCallback(
    (r) => {
      if (route !== r) leaving.current = Date.now();
      if (route === r) window.scrollTo(0, 0);
      else if (history.state?.centometerOverlay) location.replace("#" + r);
      else location.hash = r;
      setModal(null);
    },
    [route],
  );
  const goBack = (fallback) => {
    leaving.current = Date.now();
    setModal(null);
    pageBack(fallback);
  };
  const openSearch = () => navigate("search");
  const openLogin = (returnTo) => {
    const next = returnTo || (route === "login" ? "home" : route);
    loginReturn.current =
      next === "login" || next === "profile" ? "home" : next;
    navigate("login");
  };
  // Signing in returns to the page that asked for it; the login page itself is
  // not left behind for Back to land on.
  const finishLogin = (next) => {
    if (previousPage() === next) goBack(next);
    else replacePage(next);
  };
  const openMap = () => {
    setMapList(false);
    navigate("map");
  };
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
  const projects = useProjects();
  useEffect(() => {
    writeLocal("centometer-saved-projects", savedProjects);
  }, [savedProjects]);
  const save = useCallback((id) => {
    if (String(id).startsWith("prj-")) {
      setSavedProjects((ids) =>
        ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
      );
      setSavedToastId(null);
      setToast("Saved list updated");
      return;
    }
    const had = savedRef.current.includes(id);
    const next = had
      ? savedRef.current.filter((x) => x !== id)
      : [...savedRef.current, id];
    savedRef.current = next;
    setSaved(next);
    setSavedToastId(had ? null : id);
    setToast(
      had ? "Removed from saved properties" : "Added to saved properties",
    );
  }, []);
  const allProperties = useMemo(
    () =>
      mergeListings(
        [...properties.filter((p) => !p.agentId), ...agentListings],
        drafts
          .map((d) => (d.agentId ? d : normalizePostedListing(d, profile.name)))
          .filter(Boolean),
      ).map((p) =>
        withPlotSize(p.agentId ? { ...p, ...agentState.overrides[p.id] } : p),
      ),
    // catalog.version: re-read the live catalog after Supabase reloads it.
    [drafts, profile.name, agentState.overrides, catalog.version],
  );
  const requestCount = shownRequests(
    [
      ...locationRequests,
      ...agentState.visits.filter((v) => v.viewerId === viewerId),
    ],
    hiddenRequests,
  ).length;
  const sayRemoved = (item, undo, message) => {
    undoRemove.current = undo;
    setRemovals((n) => n + 1);
    setToast(
      message ||
        (stillOpen(item)
          ? "Removed from your list. It isn’t cancelled."
          : "Removed from your list"),
    );
  };
  const finishVisit = (v) => {
    setDoneVisits((ids) =>
      [v.id, ...ids.filter((id) => id !== v.id)].slice(0, 500),
    );
    sayRemoved(
      v,
      () => setDoneVisits((ids) => ids.filter((id) => id !== v.id)),
      VISIT_DONE,
    );
  };
  const removeRequest = (r) => {
    setHiddenRequests((keys) => hideRequest(keys, r));
    sayRemoved(r, () =>
      setHiddenRequests((keys) => keys.filter((key) => key !== requestKey(r))),
    );
  };
  const removeContacted = (entry) => {
    if (entry.live) {
      const row = { ...entry, id: "contacted:" + entry.id };
      setHiddenRequests((keys) => hideRequest(keys, row));
      sayRemoved(entry, () =>
        setHiddenRequests((keys) =>
          keys.filter((key) => key !== requestKey(row)),
        ),
      );
      return;
    }
    const at = activity.findIndex((x) => x.id === entry.id);
    setActivity((all) => all.filter((x) => x.id !== entry.id));
    sayRemoved(entry, () =>
      setActivity((all) =>
        all.some((x) => x.id === entry.id)
          ? all
          : [...all.slice(0, at), entry, ...all.slice(at)],
      ),
    );
  };
  const receivedVisits = signedIn
    ? ownerVisits(agentState.visits, {
        ownerId: viewerId,
        listingIds: drafts.map((d) => d.id),
        isAgent: accountRole === "agent",
      }).filter((v) => !doneVisits.includes(v.id))
    : [];
  const newVisits = groupVisits(receivedVisits).new.length;
  // Saved ids whose listing still exists, so counts match the cards shown.
  const savedProperties = useMemo(
    () => allProperties.filter((p) => saved.includes(p.id)),
    [allProperties, saved],
  );
  const candidates = useMemo(
    () =>
      allProperties.filter(
        (p) =>
          p.city === city &&
          p.mode === mode &&
          !closedLabel(p) &&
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
  const openProperties = useMemo(
    () => allProperties.filter((p) => !closedLabel(p)),
    [allProperties],
  );
  // Home shows everything open in the city; result filters stay on the results.
  const homeItems = useMemo(
    () =>
      allProperties.filter(
        (p) => p.city === city && p.mode === mode && !closedLabel(p),
      ),
    [allProperties, city, mode],
  );
  // On the live site visits come from the account, so cancelling one reaches
  // the lister and the next person to log in here does not see it.
  const contactedEntries = useMemo(
    () =>
      backendEnabled
        ? [
            ...visitEntries(agentState.visits, viewerId),
            ...activity.filter((a) =>
              projects.some((p) => p.id === a.propertyId && !p.live),
            ),
          ]
        : activity,
    [activity, agentState.visits, projects, signedIn],
  );
  const contactedProperties = useMemo(
    () =>
      contactedEntries
        .filter(
          (a) =>
            !a.live ||
            !hiddenRequests.includes(
              requestKey({ ...a, id: "contacted:" + a.id }),
            ),
        )
        .map((entry) => ({
          entry,
          property:
            allProperties.find((p) =>
              entry.propertyId
                ? String(p.id) === String(entry.propertyId)
                : p.title === entry.title,
            ) ||
            projectListing(projects.find((p) => p.id === entry.propertyId)),
        }))
        // A visit stays here to be cancelled even when its listing is hidden.
        .filter(({ entry, property }) => property || entry.live)
        .map(({ entry, property }) => ({
          property,
          entry: entry.live
            ? {
                ...entry,
                title: property?.title || "Listing no longer available",
                person: property?.contactName,
                gone: !property,
              }
            : entry,
        })),
    [contactedEntries, hiddenRequests, allProperties, projects],
  );
  const cancelVisit = async (entry) => {
    try {
      await decideVisit(entry.id, "cancelled");
      notify("Visit cancelled. The lister can see this.");
      return true;
    } catch (error) {
      notify(error.message);
      return false;
    }
  };
  // The lister has to agree to a new time, so it is sent as a new request.
  const rescheduleVisit = async (entry, { date, slot }) => {
    const { property } = contactedProperties.find(
      (x) => x.entry.id === entry.id,
    );
    if (date === entry.date && slot === entry.slot) {
      notify("Pick a different day or time.");
      return false;
    }
    try {
      await recordVisitRequest(
        property,
        { name: entry.name, phone: entry.phone },
        date,
        { email: entry.email, slot, method: entry.method },
      );
      if (entry.status !== "Declined") await decideVisit(entry.id, "cancelled");
      notify("New time sent to the lister");
      return true;
    } catch (error) {
      notify(error.message);
      return false;
    }
  };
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
    setToast("Search saved");
  };
  const detail = backend.withContact(
    allProperties.find((p) => route === "property/" + p.id),
  );
  const project = projects.find((p) => route === "project/" + p.id);
  // Owner/builder numbers are private on the server; fetch them for signed-in viewers.
  const detailId = detail?.id;
  // Count shared links and other direct visits as viewed too.
  useEffect(() => {
    if (detailId === undefined) return;
    setRecent((r) =>
      r[0] === detailId
        ? r
        : [detailId, ...r.filter((id) => id !== detailId)].slice(0, 8),
    );
  }, [detailId]);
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
        p.id !== detail.id &&
        p.city === detail.city &&
        p.mode === detail.mode &&
        !closedLabel(p),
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
  const detailItems = useMemo(() => (detail ? [detail] : []), [detail]);
  const detailHotspots = useMemo(
    () => propertyHotspots(detail, locationRequests),
    [detail, locationRequests],
  );
  const contactProperty =
    allProperties.find((p) => p.id === contactTarget) ||
    projectListing(projects.find((p) => p.id === contactTarget)) ||
    detail;
  const requestVisit = (p) => {
    setContactTarget(p.id);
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
      setSavedProjects([]);
      clearProjects();
      setNotes({});
      setCollections({});
      setActivity([]);
      setHiddenRequests([]);
      setDoneVisits([]);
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
      notify("Account deleted");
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
  };
  // Remember how each visit to a page looked, and put it back on return.
  useEffect(() => {
    if (Date.now() - leaving.current < 1000) return;
    if (["home", "results", "map"].includes(route))
      savePage("view", {
        city,
        mode,
        filters,
        query,
        nearPlace,
        areaOnly,
        sort,
      });
    if (route === "saved")
      savePage("activity", { activityTab, savedSort, comparing, compareIds });
  });
  const activityPanel = useRef(null);
  useStepMotion(
    activityPanel,
    ["saved", "seen", "contacted", "locations"].indexOf(activityTab),
  );
  const restoreView = useRef(null);
  restoreView.current = (next) => {
    const view = readPage("view");
    // Home always follows the city chosen last.
    if (view && (next !== "home" || view.city === city)) {
      intentFilters.current[view.mode] = view.filters;
      setCity(view.city);
      setMode(view.mode);
      setFilters(view.filters);
      setQuery(view.query);
      setNearPlace(view.nearPlace);
      setAreaOnly(view.areaOnly);
      setSort(view.sort);
    }
    if (next === "map") mapViewport.current = readPage("viewport") || null;
    const activityView = readPage("activity");
    if (activityView) {
      setActivityTab(activityView.activityTab);
      setSavedSort(activityView.savedSort);
      setComparing(activityView.comparing);
      setCompareIds(activityView.compareIds);
    }
  };
  const [cityOpen, setCityOpen] = useState(false);
  const cityCounts = useMemo(() => {
    const counts = { BUY: {}, RENT: {} };
    const add = (of, name) => (of[name] = (of[name] || 0) + 1);
    for (const p of openProperties)
      if (counts[p.mode]) add(counts[p.mode], p.city);
    // Projects are for sale only, and the results list them too.
    for (const p of projects) add(counts.BUY, p.city);
    return counts;
  }, [openProperties, projects]);
  // A listing posted in another city needs that city's place on the map.
  useEffect(() => {
    const unknown = Object.keys({
      ...cityCounts.BUY,
      ...cityCounts.RENT,
    }).filter((name) => !centers[name]);
    if (unknown.length) knowCities(unknown).catch(() => {});
  }, [cityCounts]);
  const emptyCity = !cityCounts[mode]?.[city];
  const selectCity = (c) => {
    setNearPlace(null);
    mapViewport.current = null;
    setAreaOnly(false);
    setCity(c);
    setBounds(null);
    setQuery("");
  };
  const open = useCallback(
    (p) => {
      // The page itself adds the property to "Viewed" once it is open.
      navigate((p.isProject ? "project/" : "property/") + p.id);
    },
    [navigate],
  );
  // The first cards show at once; the rest follow right after, so a tap on
  // Buy, Rent or a filter answers immediately.
  const feed = useFeed(sorted);
  const foundProjects = matchProjects(projects, {
    city,
    mode,
    query,
    nearPlace,
    agentPicks,
    filters,
  });
  const projectsOnly = filters.type === "Projects";
  // The map shows projects beside the properties, in the results page's order.
  const mapItems = useMemo(
    () =>
      mixProjects(filtered, foundProjects).map(
        ({ item, project }) => item || projectListing(project),
      ),
    [filtered, foundProjects.map((p) => p.id).join()],
  );
  const noun = (count) =>
    (projectsOnly ? "project" : "propert") +
    (projectsOnly ? (count === 1 ? "" : "s") : count === 1 ? "y" : "ies");
  /** Home type chips: every result of one type, with other filters cleared. */
  const openType = (type) => {
    const nextMode =
      type === "PG"
        ? "RENT"
        : ["Land", "Projects"].includes(type)
          ? "BUY"
          : mode;
    if (nextMode !== mode) setIntent(nextMode);
    setFilters({ ...filterDefaults, type });
    setQuery("");
    setNearPlace(null);
    setAreaOnly(false);
    navigate("results");
  };
  const renderProject = (project) => (
    <ProjectResultCard
      key={project.id}
      project={project}
      saved={savedProjects.includes(project.id)}
      onSave={save}
      onOpen={(p) => navigate("project/" + p.id)}
    />
  );
  const listedProjects = view === "results" ? foundProjects : [];
  const savedProjectList = projects.filter((p) => savedProjects.includes(p.id));
  const savedCount = savedProperties.length + savedProjectList.length;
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
      post: "Post property",
      agent: "Agents",
      agents: "Agent Finder",
      "agent-dashboard": "Agent dashboard",
      profile: "Profile",
      "visit-requests": "Visit requests",
      packages: "Packages and pricing",
      login: "Log in",
      privacy: "Privacy policy",
      terms: "Terms of use",
    }[route] ||
    project?.name ||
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

  const shareProject = async () => {
    const url = location.origin + location.pathname + "#project/" + project.id;
    try {
      if (navigator.share) await navigator.share({ title: project.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setToast("Project link copied");
      }
    } catch (error) {
      if (error.name !== "AbortError") setToast("Could not share this link");
    }
  };

  const activeNav =
    ["home", "results", "search"].includes(route) ||
    route.startsWith("property/") ||
    route.startsWith("project/")
      ? "home"
      : agentRoute
        ? "agents"
        : route === "visit-requests"
          ? "profile"
          : route;
  const pendingReplies = agentState.requests.filter(
    (r) => accessStatus(r) === "requested",
  ).length;
  const displayedFilters = activeFilters(filters).filter(
    ([key]) => key !== "type",
  );
  return (
    <div
      className={
        "app-shell view-" +
        view.split("/")[0] +
        (browse ? " is-browsing" : "") +
        (detail || project ? " has-detail" : "")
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
              <button
                className="avatar small-avatar"
                onClick={() => (signedIn ? navigate("profile") : openLogin())}
                aria-label={signedIn ? "Open profile" : "Log in"}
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
                aria-label="Post property — free"
                onClick={() => {
                  setPostingAgent(null);
                  navigate("post");
                }}
              >
                <span className="header-post-icon" aria-hidden="true">
                  <Plus size={17} />
                </span>
                <span className="header-post-copy">
                  <span>Post property</span>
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
          !project &&
          !agentRoute &&
          ![
            "post",
            "search",
            "saved",
            "profile",
            "visit-requests",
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
            catalog={openProperties}
            onBack={() => goBack("home")}
            onOpen={open}
            onOpenAgents={() => navigate("agents")}
            onCityChange={selectCity}
            cityCounts={cityCounts}
            onApply={(nextFilters, area, intent) => {
              const nextMode = intent === "RENT" ? "RENT" : "BUY";
              intentFilters.current[nextMode] = nextFilters;
              setMode(nextMode);
              setFilters(nextFilters);
              setNearPlace(null);
              setQuery(area || "");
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
            }}
            items={mapItems}
            requests={locationRequests}
            saved={[...saved, ...savedProjects]}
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
            savedHomes={[
              ...allProperties.filter((p) => saved.includes(p.id)),
              ...savedProjectList.map(projectListing),
            ]}
            onSaveSearch={saveCurrentSearch}
            viewport={mapViewport.current}
            onViewport={(v) => {
              mapViewport.current = v;
              savePage("viewport", v);
            }}
            resetKey={resetKey}
            onResetMap={() => {
              mapViewport.current = null;
              setResetKey((x) => x + 1);
            }}
            priceUnit={priceUnit}
          />
        )}
        {cityOpen && (
          <CityPicker
            city={city}
            title={`Where do you want to ${mode === "RENT" ? "rent" : "buy"}?`}
            counts={cityCounts[mode]}
            onPick={selectCity}
            onClose={() => setCityOpen(false)}
          />
        )}
        {browse && view !== "map" && (
          <>
            <section className="explore-heading" aria-label="Property search">
              <button
                type="button"
                className="header-location"
                aria-label={`${city}. Change city`}
                aria-haspopup="dialog"
                onClick={() => setCityOpen(true)}
              >
                <MapPin size={17} aria-hidden="true" />
                <b>{city}</b>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              <div className="search-controls">
                <PropertySearch
                  city={city}
                  value={query}
                  onChange={setQuery}
                  inputRef={searchRef}
                  onSearch={() => {
                    setAreaOnly(false);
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
                  setFilters(filterDefaults);
                  setQuery("");
                  setNearPlace(null);
                  setAreaOnly(false);
                  navigate("results");
                }}
                onType={openType}
              />
            ) : (
              <div className="browse-intent">
                <IntentSwitch
                  tabs
                  mode={mode}
                  onChange={(m) => {
                    if (m === mode) setTypeTabsOpen((open) => !open);
                    else {
                      setTypeTabsOpen(true);
                      setIntent(m);
                    }
                  }}
                />
              </div>
            )}
            {view === "results" ? (
              <QuickFilterBar
                inline
                mode={mode}
                filters={filters}
                onFiltersChange={(next) => {
                  setFilters(next);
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
                                ? minAreaLabel(filters)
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
              {view === "home" && (
                <PostPropertyCard
                  onPost={() => {
                    setPostingAgent(null);
                    navigate("post");
                  }}
                />
              )}
              {view === "home" && <ExploreMapCard onOpen={openMap} />}
              {view === "home" && (
                <HomeDiscovery
                  items={homeItems}
                  city={city}
                  agents={agents}
                  agentItems={allProperties}
                  onNavigate={navigate}
                  saved={saved}
                  recent={recent}
                  onSave={save}
                  onOpen={open}
                  priceUnit={priceUnit}
                  mode={mode}
                  onCities={emptyCity ? () => setCityOpen(true) : null}
                  onProjects={() => openType("Projects")}
                  onBrowse={() => {
                    setFilters(initialFilters);
                    setQuery("");
                    setNearPlace(null);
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
                    onClick={() => setAreaOnly(false)}
                    aria-label="View property list"
                  >
                    <span />
                  </button>
                  {view === "results" ? (
                    <div className="results-bar">
                      <div className="rb-top">
                        <div className="rb-title">
                          <h2 aria-live="polite">
                            {sorted.length + listedProjects.length}{" "}
                            {noun(sorted.length + listedProjects.length)}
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
                            setSearchName(
                              `${city} · ${mode === "RENT" ? "Rent" : "Buy"}`,
                            );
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
                          Map view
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
                            Map view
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
                            setSearchName(
                              `${city} · ${mode === "RENT" ? "Rent" : "Buy"}`,
                            );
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
                  <MotionList
                    ids={[...sorted, ...listedProjects].map((p) => p.id).join()}
                    className={
                      view === "results"
                        ? "property-grid property-grid-feature"
                        : "property-grid"
                    }
                  >
                    {mixProjects(feed, listedProjects, sort).map(
                      ({ item: p, project: found }, index) =>
                        found
                          ? renderProject(found)
                          : renderCard(
                              p,
                              false,
                              view === "results" ? "feature" : "row",
                              view === "results" &&
                                !feedEntered.current &&
                                index < 6
                                ? index
                                : null,
                            ),
                    )}
                  </MotionList>
                  {!sorted.length && !listedProjects.length && emptyCity && (
                    <Empty
                      title={`No properties in ${city} yet`}
                      description="Be the first to list one here, or choose another city."
                      action="Choose another city"
                      onAction={() => setCityOpen(true)}
                    />
                  )}
                  {!sorted.length && !listedProjects.length && !emptyCity && (
                    <Empty
                      title="No properties found"
                      description={
                        activeFilters(filters).length
                          ? "Try removing a filter or increasing your budget."
                          : "Try another locality or zoom out on the map."
                      }
                      action="Reset search"
                      onAction={clear}
                    />
                  )}
                  <div className="listing-disclaimer">
                    Sample listings and prices.
                  </div>
                </aside>
              )}
            </section>
          </>
        )}
        {project && (
          <ProjectPage
            key={project.id}
            project={project}
            saved={savedProjects}
            onSave={save}
            onRemove={async () => {
              try {
                await removeProject(project.id);
              } catch (error) {
                notify(error.message);
                return;
              }
              setSavedProjects((ids) => ids.filter((x) => x !== project.id));
              goBack("home");
            }}
            similar={projects.filter(
              (p) => p.city === project.city && p.id !== project.id,
            )}
            onOpen={(p) => navigate("project/" + p.id)}
            onVisit={requestVisit}
            onBack={() => goBack("home")}
            onShare={shareProject}
          />
        )}
        {detail && (
          <section className="page detail-page pd2">
            <DetailHero
              key={detail.id}
              photos={galleryPhotos(detail)}
              title={detail.title}
              onBack={() => goBack("home")}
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
                  {closedLabel(detail) ? (
                    <p className="pd-closed" role="status">
                      <b>{closedLabel(detail)}</b>
                      This property is no longer available.
                    </p>
                  ) : null}
                  {usesCommercialDetailLayout(detail) &&
                  detail.mode === "BUY" ? (
                    <CommercialIncomeBadge p={detail} />
                  ) : null}
                  <DetailChips p={detail} />
                </header>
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
                  className="about-the-property pd-about"
                  aria-label="About the property"
                >
                  <div>
                    <h2>About the property</h2>
                    <p className="description">
                      {detail.description?.trim() ||
                        (detail.type === "Land"
                          ? `A well-connected plot in ${detail.locality || detail.city}. Ask about documents, access and visit timing.`
                          : detail.type === "Commercial"
                            ? detail.mode === "RENT"
                              ? "Visible ground floor retail space with a wide frontage, suitable for shops, services or a compact showroom."
                              : "A flexible commercial space with road access and a practical layout for a growing business. "
                            : usesPgDetailLayout(detail)
                              ? "Managed PG accommodation with furnished rooms, meals and essential services for a convenient stay."
                              : usesHomeDetailLayout(detail)
                                ? "A thoughtfully planned home with room for everyday living. Ask about visit timing and documents."
                                : "A light-filled home with thoughtfully planned spaces, an airy living area and room for life to unfold. Enjoy the balance of a peaceful neighbourhood and easy access to the city’s everyday conveniences.")}
                    </p>
                  </div>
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
                      ? realHighlights(detail)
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
                      : "View sample layout"}
                  </button>
                )}
                {closedLabel(detail) ? null : (
                  <button
                    type="button"
                    className="primary contact-visit detail-mobile-visit"
                    onClick={() => requestVisit(detail)}
                  >
                    Book a site visit
                  </button>
                )}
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
                <ListedBy
                  p={detail}
                  agent={
                    detail.agentId
                      ? agents.find((a) => a.id === detail.agentId)
                      : null
                  }
                  onAgent={(a) => navigate("agent/" + a.handle)}
                />
                {detailLocked && !closedLabel(detail) && (
                  <div className="surroundings-heading">
                    <h2>Location</h2>
                  </div>
                )}
                {closedLabel(detail) ? null : (
                  <LocationGate
                    p={detail}
                    requests={locationRequests}
                    onRequest={startLocationRequest}
                  />
                )}
                {!detailLocked && detailPoint && (
                  <>
                    <div className="surroundings-heading">
                      <h2>
                        {detailHotspots.length
                          ? "Around this property"
                          : "Location"}
                      </h2>
                      {detailHotspots.length ? (
                        <small>Sample places · straight-line distances</small>
                      ) : null}
                    </div>
                    <div
                      className="nearby-grid property-hotspots"
                      hidden={!detailHotspots.length}
                    >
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
                      <NearView fallback={<LoadingSkeleton kind="map" />}>
                        <MapView
                          staticView
                          city={detail.city}
                          hotspots={detailHotspots}
                          focusPoint={detailPoint}
                          requests={locationRequests}
                          items={detailItems}
                          selected={detail.id}
                        />
                      </NearView>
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
                          {detail.locality}, {detail.city}
                        </small>
                      </span>
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </a>
                  </>
                )}
                <div className="pd-report">
                  {isSampleListing(detail) ? (
                    <small>Sample listing</small>
                  ) : null}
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
                  {detail.mode === "RENT" ? "Monthly rent" : "Asking price"}
                </p>
                <div className="price">{money(detail.price)}</div>
                <p className="muted">
                  <PriceCaption p={detail} />
                </p>
                <Costs p={detail} money={money} />
                <hr />
                <SellerProfile p={detail} />
                {!closedLabel(detail) && (
                  <>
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
                      Book a site visit
                    </button>
                  </>
                )}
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
            {!closedLabel(detail) && (
              <StickyContactBar
                property={detail}
                onReveal={onRevealContact}
                agent={
                  detail.agentId
                    ? agents.find((a) => a.id === detail.agentId)
                    : null
                }
              />
            )}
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
              goBack("home");
            }}
            onViewProject={(id) => navigate("project/" + id)}
            onComplete={async (d) => {
              const underProfile =
                dedicatedAgent && (!editing || !!editing.agentId);
              if (underProfile && !activePostingAgent)
                throw new Error(
                  "Choose your agent profile from the agent dashboard before saving an agent listing.",
                );
              const { next, result } = await savePostedListing({
                data: d,
                agent: underProfile ? activePostingAgent : null,
                editing,
                drafts,
                saveListings,
              });
              setDrafts(next);
              setEditing(null);
              if (!result.photosSaved)
                notify(
                  "Listing details saved. Photos could not be kept on this device.",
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
                ["saved", "Saved", "Saved properties", Heart, savedCount],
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
                  requestCount,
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
                  {activityTab === key && (
                    <SlidingIndicator id="activity-tab" className="seg-pill" />
                  )}
                  <Icon size={18} aria-hidden="true" />
                  <strong>{count}</strong>
                  <span>{short}</span>
                </button>
              ))}
            </div>
            <div
              ref={activityPanel}
              className="activity-panel"
              id={`activity-panel-${activityTab}`}
              role="tabpanel"
              aria-labelledby={`activity-tab-${activityTab}`}
            >
              {activityTab === "saved" && (
                <>
                  {savedProperties.length ? (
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
                        count={savedProperties.length}
                        onCompare={() => {
                          setComparing((on) => !on);
                          setCompareIds([]);
                        }}
                        onShare={() => shareSaved()}
                      />
                      <MotionList
                        className="saved-grid ac-list"
                        ids={[collection, savedSort, ...saved].join()}
                      >
                        {sortSaved(
                          savedProperties.filter(
                            (p) =>
                              collection === "All saved" ||
                              collections[p.id] === collection,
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
                      </MotionList>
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
                      {!comparing && <AgentShortlist items={savedProperties} />}
                      {comparing && (
                        <CompareBar
                          count={compareIds.length}
                          onOpen={() => setModal("compare")}
                        />
                      )}
                    </>
                  ) : savedProjectList.length ? null : (
                    <ActivityEmpty
                      icon={Heart}
                      title="No saved properties yet"
                      text="Tap the heart on any property to save it here, then compare and share."
                      onBrowse={() => navigate("results")}
                      onMap={openMap}
                    />
                  )}
                  {savedProjectList.length > 0 && (
                    <div className="saved-grid ac-list">
                      {savedProjectList.map(renderProject)}
                    </div>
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
              {activityTab === "locations" && !requestCount && (
                <ActivityEmpty
                  icon={MapPin}
                  title="No requests yet"
                  text="Ask an agent for an exact location or a visit, and the reply shows here."
                  onBrowse={() => navigate("results")}
                  onMap={openMap}
                />
              )}
              {activityTab === "locations" && requestCount > 0 && (
                <>
                  <AgentRequests
                    onNavigate={navigate}
                    items={[...allProperties, ...projects.map(projectListing)]}
                    hidden={hiddenRequests}
                    onRemove={removeRequest}
                  />
                  <LocationRequests
                    requests={shownRequests(
                      legacyLocationRequests.filter(
                        (r) => r.viewerId === viewerId,
                      ),
                      hiddenRequests,
                    )}
                    onRemove={removeRequest}
                    items={allProperties}
                    onOpen={open}
                  />
                </>
              )}
              {activityTab === "contacted" && !contactedProperties.length && (
                <ActivityEmpty
                  icon={Phone}
                  title="No contacted properties yet"
                  text="Book a visit from any property page to keep track of it here."
                  onBrowse={() => navigate("results")}
                  onMap={openMap}
                />
              )}
              {activityTab === "contacted" &&
                contactedProperties.length > 0 && (
                  <Visits
                    items={contactedProperties.map(({ entry }) => entry)}
                    onRemove={removeContacted}
                    onCancel={cancelVisit}
                    onReschedule={rescheduleVisit}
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
                      if (property?.isProject)
                        navigate("project/" + property.id);
                      else if (property) open(property);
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
            onBack={() => goBack("profile")}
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
            saved={saved}
            onSave={save}
            key={agentHandle}
            route={route}
            onBack={() => goBack("agents")}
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

        {route === "visit-requests" && signedIn && !backend.authReady && (
          <LoadingSkeleton kind="page" />
        )}
        {route === "visit-requests" && signedIn && backend.authReady && (
          <VisitRequests
            visits={receivedVisits}
            listings={[
              ...drafts,
              ...projects.filter((p) => p.mine).map(projectListing),
            ]}
            onRefresh={backendEnabled ? backend.refreshLeads : undefined}
            onDone={finishVisit}
            onBack={() => goBack("profile")}
            onOpenListing={(id) =>
              open(
                allProperties.find((p) => String(p.id) === String(id)) ||
                  projectListing(projects.find((p) => p.id === id)) || { id },
              )
            }
          />
        )}
        {route === "packages" && (
          <PackagePricing onBack={() => goBack("profile")} />
        )}
        {(route === "privacy" || route === "terms") && (
          <LegalNotice
            kind={route}
            onBack={() => goBack(signedIn ? "profile" : "home")}
          />
        )}
        {route === "login" && (
          <LoginPage
            onBack={() => goBack("home")}
            recovery={passwordRecovery}
            onRecovered={() => {
              setPasswordRecovery(false);
              notify("Password updated");
              replacePage("profile");
            }}
            onSignIn={(next) => {
              if (backendEnabled) {
                // Auth state (profile, role, saved data) arrives through the Supabase listener.
                // Signed in now, so the next page does not send the person back here.
                setSignedIn(true);
                setAccountRole(next.role === "agent" ? "agent" : "user");
                if (next.profile) setProfile(next.profile);
                const back = loginReturn.current;
                finishLogin(
                  back && back !== "home" && back !== "login"
                    ? back
                    : next.role === "agent"
                      ? "agent-dashboard"
                      : "profile",
                );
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
                finishLogin("agent-dashboard");
                notify("Logged in as an agent");
              } else {
                finishLogin("profile");
                notify("Logged in");
              }
            }}
            onContinue={() => {
              setSignedIn(false);
              goBack("home");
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
                [
                  Heart,
                  savedProperties.length,
                  "Saved",
                  () => navigate("saved"),
                ],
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
                  [CalendarDays, "Visit requests", "visit-requests"],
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
                  [IndianRupee, "Packages and pricing", "packages"],
                ],
              ],
              [
                "Help & legal",
                [
                  [Info, "Help & support", "help"],
                  [Shield, "Privacy policy", "privacy"],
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
                        [
                          "agents",
                          "visit-requests",
                          "packages",
                          "privacy",
                          "terms",
                        ].includes(key)
                          ? navigate(key)
                          : setModal(key)
                      }
                    >
                      <i aria-hidden="true">
                        <Icon size={18} />
                      </i>
                      <span>{label}</span>
                      {key === "visit-requests" && newVisits > 0 && (
                        <b className="vq-count">{newVisits} new</b>
                      )}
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
                loginReturn.current = "home";
                replacePage("login");
              }}
            >
              <LogOut size={18} aria-hidden="true" />
              Log out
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
                {r === "profile" && newVisits > 0 && (
                  <b
                    className="agent-reply-badge vq-badge"
                    aria-label={newVisits + " new visit requests"}
                  >
                    {newVisits}
                  </b>
                )}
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
        <LeaveBox kind="toast" className="toast" role="status">
          <CheckCircle2 size={17} />
          {toast}
          {toast === "Added to saved properties" && savedToastId && (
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
          {canUndo(toast) && (
            <button
              onClick={() => {
                undoRemove.current?.();
                undoRemove.current = null;
                setToast("");
              }}
            >
              Undo
            </button>
          )}
        </LeaveBox>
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
            setModal(null);
            setAreaOnly(false);
            if (["home", "search", "map", "results"].includes(route)) {
              navigate("results");
            }
          }}
        />
      </ExitGate>
      {modal === "notifications" && (
        <Modal title="Notifications" onClose={() => setModal(null)}>
          {newVisits > 0 && (
            <div className="notification-card">
              <span className="notification-icon">
                <CalendarDays size={22} />
              </span>
              <div>
                <h3>
                  {newVisits === 1
                    ? "1 new visit request"
                    : newVisits + " new visit requests"}
                </h3>
                <p>A buyer wants to see your property.</p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setModal(null);
                    navigate("visit-requests");
                  }}
                >
                  View visit requests
                </button>
              </div>
            </div>
          )}
          <div className="notification-card">
            <span className="notification-icon">
              <Home size={22} />
            </span>
            <div>
              <h3>Welcome to CentoMeter</h3>
              <p>
                Explore properties, save your favourites and post your own for
                free.
              </p>
            </div>
          </div>
          <button
            className="primary full"
            onClick={() => {
              setModal(null);
              navigate("saved");
            }}
          >
            View saved properties
          </button>
        </Modal>
      )}
      {modal === "contact" && (
        <Modal title="Book a site visit" onClose={() => setModal(null)}>
          {contactSent ? (
            <SiteVisitSent
              p={contactProperty}
              live={
                backendEnabled &&
                (!contactProperty?.isProject || contactProperty.live)
              }
              visit={lastVisit}
              onDone={() => setModal(null)}
            />
          ) : (
            <SiteVisitForm
              p={contactProperty}
              profile={profile}
              live={
                backendEnabled &&
                (!contactProperty?.isProject || contactProperty.live)
              }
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
                if (
                  contactedEntries.some(
                    (a) =>
                      a.kind === "Visit request" &&
                      !["Cancelled", "Declined"].includes(a.status) &&
                      String(a.propertyId) === String(contactProperty?.id) &&
                      a.date === f.get("date") &&
                      a.slot === f.get("slot"),
                  )
                ) {
                  setContactError(
                    "You already have a visit at this time. Pick another day or time.",
                  );
                  return;
                }
                contactLock.current = true;
                setContactSending(true);
                setContactError("");
                if (
                  (!contactProperty?.isProject || contactProperty.live) &&
                  (backendEnabled ||
                    contactProperty?.agentId ||
                    drafts.some(
                      (d) => String(d.id) === String(contactProperty?.id),
                    ))
                ) {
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
                // The account already holds visits sent to the lister.
                if (
                  backendEnabled &&
                  (!contactProperty?.isProject || contactProperty.live)
                )
                  return;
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
              if (next.phone && !indianMobile(next.phone)) {
                notify("Enter a valid 10-digit phone number.");
                return;
              }
              if (backendEnabled) {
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
              notify("Profile saved");
            }}
          >
            <label>
              Name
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
            Passwords are not stored yet. To switch profiles, log out and log in
            again.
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
                New properties
                <small>Alerts are not available yet</small>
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
              notify("Preference saved. Alerts are not available yet.");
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
                        <small>Step {d.step + 1} of 6</small>
                        <i aria-hidden="true">
                          <span
                            style={{
                              width: ((d.step + 1) / 6) * 100 + "%",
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
              <MotionList
                as="section"
                className="ml-group"
                aria-label="Posted listings"
                ids={drafts.map((d) => d.id).join()}
              >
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
                    {removingId === d.id ? (
                      <div
                        className="ml-confirm"
                        role="alertdialog"
                        aria-label={"Delete " + d.title}
                      >
                        <p>Delete this listing? This can’t be undone.</p>
                        <button
                          type="button"
                          onClick={() => setRemovingId(null)}
                        >
                          Keep
                        </button>
                        <button
                          type="button"
                          className="ml-confirm-delete"
                          onClick={() => {
                            setRemovingId(null);
                            setDrafts((ds) =>
                              ds.filter((x) => String(x.id) !== String(d.id)),
                            );
                            notify("Listing deleted");
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    ) : null}
                    <div className="ml-actions" hidden={removingId === d.id}>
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
                        onClick={() => setRemovingId(d.id)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
                <p className="ss-note">Saved on this device.</p>
              </MotionList>
            ) : (
              <div className="ss-empty">
                <span aria-hidden="true">
                  <House size={24} />
                </span>
                <b>No listings yet</b>
                <p>Post a property in six short steps. It’s free.</p>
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
              Go to Profile, then My listings. Drafts are kept on this device.
            </p>
            <h3>Are these real listings?</h3>
            <p>Not yet. Listings, prices and agents are samples.</p>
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
              notify("Report saved on this device. It was not sent.");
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
              {backendEnabled ? "Send report" : "Save report"}
            </button>
          </form>
        </Modal>
      )}
      {modal === "floorPlan" && (
        <Modal
          title={detail?.floorPlanUrl ? "Floor plan" : "Sample layout"}
          onClose={() => setModal(null)}
        >
          {detail?.floorPlanUrl ? (
            <img
              className="detail-floor-plan-image"
              src={publicAsset(detail.floorPlanUrl)}
              alt={"Floor plan for " + (detail.title || "property")}
            />
          ) : (
            <div className="sample-floorplan" aria-label="Sample layout">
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
              ? "Floor plan provided by the seller. Not verified by CentoMeter."
              : "Sample layout, not this property’s actual plan. Not to scale."}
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
            This removes your profile, saved properties, drafts and requests
            from this device.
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
        <Modal title="About CentoMeter" onClose={() => setModal(null)}>
          <p>
            CentoMeter helps you find homes, plots, commercial spaces and PG
            stays, and connect with owners and local agents.
          </p>
          <p>
            This is an early version. Listings, prices, agents and photos are
            samples, and no payments are taken.
          </p>
          <p>
            {backendEnabled
              ? "Your saved properties, searches and listings are kept in your account."
              : "Your saved properties, searches, listings and requests are kept on this device."}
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
