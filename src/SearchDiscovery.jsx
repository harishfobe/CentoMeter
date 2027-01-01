import { SlidingIndicator } from "./lib/motionUi";
import { usePageState } from "./lib/backStack";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Building,
  ArrowLeft,
  BedDouble,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Flag,
  House,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  LandPlot,
  X,
} from "lucide-react";
import { properties } from "./lib/catalog";
import CityPicker from "./components/CityPicker";
import { landmarkSuggestions } from "./data/cities";
import {
  filterDefaults,
  matches,
  matchesSearchTerm,
  readLocal,
  retainFilters,
  splitAreas,
  writeLocal,
} from "./Discovery";
import { cityForLocation, distanceKm, money } from "./PropertyModel";
import { propertyTypesFor, typeLabel } from "./PropertyTypes";
import { publicAsset } from "./lib/publicAsset";
import { orderedLocalities } from "./SearchSuggestions";
import { activeBudget, applyBudget, budgetBandsFor } from "./budgetFilters";
import { builderMayList } from "./listingFit";
import {
  DETAIL_KEYS,
  detailRows,
  optionOn as detailOptionOn,
  toggleDetail,
} from "./detailOptions";
import VillaIcon from "./components/VillaIcon";
import "./styles/search-page.css";

import { matchProjects } from "./lib/matchProjects";
import { useProjects } from "./lib/projectStore";
import { projectListing } from "./data/projects";
const MAX_AREAS = 5;
const RADII = [
  [0, "Exact locality"],
  [2, "+2 km"],
  [5, "+5 km"],
  [10, "+10 km"],
];
const HISTORY_KEY = "centometer-search-history";
const TYPE_ICON = {
  Land: LandPlot,
  "Independent House": House,
  Villa: VillaIcon,
  Apartment: Building2,
  Commercial: Store,
  PG: BedDouble,
  Projects: Building,
};
const PROJECT_TYPES = [
  ["Land", "Plot"],
  ["Apartment", "Apartment"],
  ["Villa", "Villa"],
];
const TILE_LABEL = {
  Projects: "Projects",
  Land: "Plot",
  "Independent House": "House",
  Villa: "Villa",
  Apartment: "Apartment",
  Commercial: "Commercial",
  PG: "PG",
};
const DETAILS_TITLE = {
  Land: "Plot details",
  "Independent House": "House details",
  Villa: "Villa details",
  Apartment: "Apartment details",
  Commercial: "Commercial space details",
  PG: "PG details",
};
function nearestListedArea(point, source) {
  const foundCity = cityForLocation(point);
  const pool = source.filter(
    (property) =>
      property.locality &&
      Number.isFinite(property.lat) &&
      Number.isFinite(property.lng) &&
      (!foundCity || property.city === foundCity),
  );
  let nearest = null;
  let best = Infinity;
  for (const property of pool) {
    const distance = distanceKm(point, [property.lat, property.lng]);
    if (distance < best) {
      best = distance;
      nearest = property;
    }
  }
  return { city: foundCity, label: nearest?.locality || foundCity || "" };
}

/** Each area's centre = average position of its listings. */
function areaCentres(listings) {
  const sums = new Map();
  for (const p of listings) {
    if (!p.locality || !Number.isFinite(p.lat) || !Number.isFinite(p.lng))
      continue;
    const s = sums.get(p.locality) || { lat: 0, lng: 0, n: 0 };
    s.lat += p.lat;
    s.lng += p.lng;
    s.n += 1;
    sums.set(p.locality, s);
  }
  return new Map(
    [...sums].map(([name, s]) => [name, [s.lat / s.n, s.lng / s.n]]),
  );
}

/** "2 BHK in RS Puram under 3 Cr" or "rent PG" → mode, type, BHK, areas, budget. */
export function parseQuickSearch(text, areaNames, intent) {
  const s = text.toLowerCase();
  const found = {
    areas: [],
    type: null,
    beds: "",
    intent: null,
    min: 0,
    max: 0,
    parts: [],
  };
  for (const name of areaNames)
    if (s.includes(name.toLowerCase())) found.areas.push(name);
  const typeWords = [
    [/\b(plots?|lands?)\b/, "Land"],
    [/\bvillas?\b/, "Villa"],
    [/\b(independent|houses?)\b/, "Independent House"],
    [/\b(apartments?|flats?)\b/, "Apartment"],
    [/\b(commercial|shops?|offices?)\b/, "Commercial"],
    [/\b(pgs?|hostels?)\b/, "PG"],
  ];
  found.type = typeWords.find(([re]) => re.test(s))?.[1] || null;
  const beds = s.match(/\b(\d{1,2})\s*(?:bhk|bed(?:room)?s?|bh)\b/);
  if (beds && !["Land", "Commercial", "PG"].includes(found.type))
    found.beds = String(Number(beds[1]));
  if (found.type === "PG" || /\b(rent|rental|rented|lease|to let)\b/.test(s))
    found.intent = "RENT";
  else if (/\b(buy|sale|purchase)\b/.test(s)) found.intent = "BUY";
  // Plots are sold, not rented, in this app.
  if (found.type === "Land") found.intent = "BUY";
  const amount = (n, unit = "") => {
    const value = parseFloat(n);
    const u = unit.toLowerCase();
    if (u.startsWith("c")) return value * 1e7;
    if (u.startsWith("l")) return value * 1e5;
    if (u === "k") return value * 1e3;
    return value;
  };
  const max = s.match(
    /(?:under|below|max|upto|up to|within)\s*₹?\s*([\d.]+)\s*(cr|crore|l|lakh|lac|k)?/,
  );
  const min = s.match(
    /(?:above|over|min|from)\s*₹?\s*([\d.]+)\s*(cr|crore|l|lakh|lac|k)?/,
  );
  if (max) found.max = Math.round(amount(max[1], max[2]));
  if (min) found.min = Math.round(amount(min[1], min[2]));
  const switches = found.intent && found.intent !== intent;
  if (switches) found.parts.push(found.intent === "RENT" ? "Rent" : "Buy");
  if (found.beds) found.parts.push(found.beds + " BHK");
  if (found.type) found.parts.push(typeLabel(found.type));
  if (found.areas.length) found.parts.push(found.areas.join(", "));
  if (found.max) found.parts.push("Under " + money(found.max));
  if (found.min) found.parts.push("Above " + money(found.min));
  // A lone area or type word is handled by the normal suggestions.
  const clear = found.beds || found.max || found.min || switches;
  return found.parts.length >= 2 || clear ? found : null;
}

const photo = (p) =>
  publicAsset(p.photos?.[0] || `/${p.image || "apartment"}.jpg`);

function Highlight({ text, term }) {
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (!term || i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  );
}

export default function SearchDiscovery({
  city,
  mode,
  filters,
  catalog,
  onBack,
  onApply,
  onOpen,
  onCityChange,
  cityCounts = { BUY: {}, RENT: {} },
  query,
}) {
  const source = catalog || properties;
  const [intent, setIntent] = usePageState(
    "intent",
    mode === "RENT" ? "RENT" : "BUY",
  );
  const [f, setF] = usePageState("filters", () => {
    const start = { ...filterDefaults, ...filters };
    // The map filter sheet can hold several types or sellers; this page takes one.
    if (String(start.type).includes("|")) start.type = "All";
    if (String(start.seller).includes("|")) start.seller = "Any";
    return start;
  });
  const [text, setText] = usePageState("text", "");
  const [focused, setFocused] = useState(false);
  const [locating, setLocating] = useState(false);
  const [located, setLocated] = useState(false);
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState(() => readLocal(HISTORY_KEY, []));
  const inputRef = useRef(null);
  const headerRef = useRef(null);
  const [headerHeight, setHeaderHeight] = useState(180);

  const cityListings = useMemo(
    () => source.filter((p) => p.city === city),
    [source, city],
  );
  const modeListings = useMemo(
    () => cityListings.filter((p) => p.mode === intent),
    [cityListings, intent],
  );
  const areaList = useMemo(() => {
    const counts = new Map();
    for (const p of modeListings)
      if (p.locality) counts.set(p.locality, (counts.get(p.locality) || 0) + 1);
    return orderedLocalities(
      city,
      [...counts].map(([name, count]) => ({ name, count })),
    );
  }, [modeListings, city]);
  const areaNames = useMemo(() => areaList.map((a) => a.name), [areaList]);
  const cityAreaNames = useMemo(
    () => [...new Set(cityListings.map((p) => p.locality).filter(Boolean))],
    [cityListings],
  );
  const centres = useMemo(() => areaCentres(cityListings), [cityListings]);
  const types = [
    ...propertyTypesFor(intent),
    ...(intent === "BUY" ? ["Projects"] : []),
  ];
  const projectsOnly = f.type === "Projects";
  const [cityOpen, setCityOpen] = useState(false);
  const areas = splitAreas(f.localities);
  const radius = Number(f.areaRadius) || 0;

  // An old free-text query that names an area becomes a picked area.
  useEffect(() => {
    const term = String(query || "").trim();
    if (!term) return;
    const area = areaNames.find((a) => a.toLowerCase() === term.toLowerCase());
    if (area && !areas.length) setAreas([area]);
    else if (!area) setText(term);
    // Only on open.
  }, []);

  useEffect(() => {
    if (!headerRef.current) return;
    const update = () => setHeaderHeight(headerRef.current?.offsetHeight || 0);
    update();
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(headerRef.current);
    return () => observer?.disconnect();
  }, []);

  const nearAreasFor = (picked, km) => {
    if (!km || !picked.length) return [];
    return areaNames.filter((name) => {
      if (picked.includes(name) || !centres.has(name)) return false;
      return picked.some(
        (p) =>
          centres.has(p) && distanceKm(centres.get(p), centres.get(name)) <= km,
      );
    });
  };
  const setAreas = (next, km = radius) => {
    setLocated(false);
    setF((cur) => ({
      ...cur,
      localities: next.join("|"),
      areaRadius: next.length ? km : 0,
      nearAreas: nearAreasFor(next, next.length ? km : 0).join("|"),
    }));
  };
  const toggleArea = (name) => {
    if (areas.includes(name)) {
      setAreas(areas.filter((a) => a !== name));
      return true;
    }
    if (areas.length >= MAX_AREAS) {
      setNotice(`You can pick up to ${MAX_AREAS} localities.`);
      return false;
    }
    setNotice(`${name} added.`);
    setAreas([...areas, name]);
    return true;
  };
  const setRadius = (km) => setAreas(areas, km);
  const setKey = (key, value) => setF((cur) => ({ ...cur, [key]: value }));

  const setType = (type) => {
    const next = f.type === type ? "All" : type;
    setF((cur) => {
      const kept = retainFilters(cur, next);
      kept.pricePer = "";
      for (const key of DETAIL_KEYS) kept[key] = filterDefaults[key];
      kept.unit = filterDefaults.unit;
      return kept;
    });
  };
  const switchIntent = (next) => {
    if (next === intent) return;
    const nextNames = new Set(
      cityListings.filter((p) => p.mode === next).map((p) => p.locality),
    );
    setIntent(next);
    setF((cur) => {
      const type = propertyTypesFor(next).includes(cur.type) ? cur.type : "All";
      const picked = splitAreas(cur.localities).filter((a) => nextNames.has(a));
      const reset = {
        ...filterDefaults,
        type,
        seller:
          cur.seller === "Builder" && next === "RENT" ? "Any" : cur.seller,
        localities: picked.join("|"),
        areaRadius: picked.length ? cur.areaRadius : 0,
        nearAreas: "",
      };
      return reset;
    });
  };

  // Recompute near areas whenever the area list or centres change (e.g. Buy ↔ Rent).
  useEffect(() => {
    const next = nearAreasFor(areas, radius).join("|");
    if (next !== (f.nearAreas || "")) setKey("nearAreas", next);
  }, [areaNames, centres, f.localities, f.areaRadius]);

  const useCurrentLocation = () => {
    setNotice("");
    if (!navigator.geolocation) {
      setNotice("Location is unavailable in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = [position.coords.latitude, position.coords.longitude];
        const place = nearestListedArea(point, source);
        setLocating(false);
        if (!place.label) {
          setLocated(false);
          setNotice("No listed locality near this location.");
          return;
        }
        if (place.city && place.city !== city) onCityChange?.(place.city);
        if (!areas.includes(place.label))
          setAreas([place.label, ...areas].slice(0, MAX_AREAS));
        setLocated(true);
        setText("");
        setNotice(`Using your location · ${place.label}`);
      },
      () => {
        setLocating(false);
        setLocated(false);
        setNotice("Allow location access to use your current location.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  };

  const term = text.trim();
  const quick = useMemo(
    () => (term ? parseQuickSearch(term, cityAreaNames, intent) : null),
    [term, cityAreaNames, intent],
  );
  const suggestions = useMemo(() => {
    if (!term) return { areas: [], landmarks: [], projects: [] };
    const lc = term.toLowerCase();
    return {
      areas: areaList.filter((a) => a.name.toLowerCase().includes(lc)),
      landmarks: (landmarkSuggestions[city] || []).filter(
        ([name, locality]) =>
          name.toLowerCase().includes(lc) && areaNames.includes(locality),
      ),
      projects: modeListings
        .filter((p) => matchesSearchTerm(p, term))
        .slice(0, 5),
    };
  }, [term, areaList, areaNames, city, modeListings]);
  const showSuggestions = Boolean(term) && focused;

  // The filters a typed search such as "rent 2 bhk under 30k" stands for.
  const quickIntent = quick?.intent || intent;
  const quickFilters = (cur) => {
    const base =
      quickIntent === intent
        ? cur
        : { ...filterDefaults, localities: cur.localities };
    const next =
      quick.type && quick.type !== base.type
        ? retainFilters(base, quick.type)
        : { ...base };
    if (quick.type && quick.type !== base.type)
      for (const key of DETAIL_KEYS) next[key] = filterDefaults[key];
    if (quick.beds) {
      if (["Land", "Commercial", "PG"].includes(next.type)) next.type = "All";
      next.beds = quick.beds;
    }
    const picked = [
      ...new Set([...splitAreas(base.localities), ...quick.areas]),
    ].slice(0, MAX_AREAS);
    next.localities = picked.join("|");
    next.nearAreas = nearAreasFor(picked, Number(base.areaRadius) || 0).join(
      "|",
    );
    if (quick.min || quick.max) {
      next.min = quick.min;
      next.max = quick.max;
      next.pricePer = "";
    }
    return next;
  };
  const applyQuick = () => {
    if (!quick) return;
    const next = quickFilters(f);
    setIntent(quickIntent);
    setF(next);
    setText("");
    inputRef.current?.blur();
    setNotice("Filters applied.");
  };

  const draft = quick ? quickFilters(f) : { ...f };
  const allProjects = useProjects();
  const findProjects = (next) =>
    matchProjects(allProjects, {
      city,
      mode: quickIntent,
      query: quick || areas.length ? "" : term,
      filters: next,
    }).map(projectListing);
  const results = useMemo(
    () =>
      draft.type === "Projects"
        ? findProjects(draft)
        : cityListings.filter(
            (p) =>
              p.mode === quickIntent &&
              matches(p, draft) &&
              matchesSearchTerm(p, quick || areas.length ? "" : term),
          ),
    [
      allProjects,
      cityListings,
      quickIntent,
      quick,
      JSON.stringify(draft),
      term,
      areas.length,
    ],
  );

  const widen = useMemo(() => {
    if (results.length) return [];
    const count = (patch) => {
      const next = { ...draft, ...patch };
      return next.type === "Projects"
        ? findProjects(next).length
        : modeListings.filter((p) => matches(p, next)).length;
    };
    const options = [];
    const detailsSet = DETAIL_KEYS.some(
      (k) => String(f[k] ?? filterDefaults[k]) !== String(filterDefaults[k]),
    );
    const clearDetails = Object.fromEntries(
      DETAIL_KEYS.map((k) => [k, filterDefaults[k]]),
    );
    if (f.type !== "All" && detailsSet)
      options.push([
        `Any ${TILE_LABEL[f.type].toLowerCase()} details`,
        { ...clearDetails, unit: filterDefaults.unit },
      ]);
    if (f.seller !== "Any")
      options.push(["Listed by anyone", { seller: "Any" }]);
    if (f.min || f.max)
      options.push(["Any budget", { min: 0, max: 0, pricePer: "" }]);
    if (f.type !== "All")
      options.push([
        "Any property type",
        { ...clearDetails, type: "All", unit: filterDefaults.unit },
      ]);
    if (areas.length && radius < 10)
      options.push([
        "Widen to +10 km",
        { areaRadius: 10, nearAreas: nearAreasFor(areas, 10).join("|") },
      ]);
    if (areas.length)
      options.push([
        `All of ${city}`,
        { localities: "", nearAreas: "", areaRadius: 0 },
      ]);
    return options
      .map(([label, patch]) => [label, patch, count(patch)])
      .filter(([, , n]) => n > 0)
      .slice(0, 3);
  }, [
    results.length,
    JSON.stringify(draft),
    modeListings,
    areas.length,
    radius,
  ]);

  const rememberSearch = () => {
    if (!areas.length && !term) return;
    const entry = areas.length
      ? {
          city,
          name: areas.join(", "),
          mode: intent,
          areas,
          type: f.type !== "All" ? f.type : null,
        }
      : { city, name: term, mode: intent };
    const next = [
      entry,
      ...history.filter(
        (x) =>
          x.city !== city || x.name !== entry.name || x.mode !== entry.mode,
      ),
    ].slice(0, 8);
    setHistory(next);
    writeLocal(HISTORY_KEY, next);
  };
  const recent = history.filter((x) => x.city === city && x.name).slice(0, 6);
  const restore = (entry) => {
    const nextIntent =
      entry.mode === "RENT" ? "RENT" : entry.mode === "BUY" ? "BUY" : intent;
    if (nextIntent !== intent) switchIntent(nextIntent);
    if (entry.areas?.length) {
      setF((cur) => ({
        ...retainFilters(cur, entry.type || "All"),
        localities: entry.areas.slice(0, MAX_AREAS).join("|"),
        areaRadius: 0,
        nearAreas: "",
      }));
      setText("");
    } else if (areaNames.includes(entry.name)) {
      setAreas([entry.name], 0);
      setText("");
    } else {
      setText(entry.name);
    }
  };

  const apply = () => {
    rememberSearch();
    if (quick) onApply(quickFilters(f), "", quickIntent);
    else onApply({ ...f }, areas.length ? "" : term, intent);
  };
  const reset = () => {
    setF({ ...filterDefaults });
    setText("");
    setLocated(false);
    setNotice("All filters cleared.");
  };

  const sellers =
    intent !== "RENT" &&
    (f.type === "All" || builderMayList({ type: f.type, mode: "BUY" }))
      ? ["Owner", "Agent", "Builder"]
      : ["Owner", "Agent"];
  const bands = budgetBandsFor(intent, f.type);
  const budget = activeBudget(f, intent);
  const priceLabel = intent === "RENT" ? "rent" : "total price";
  const nearChoices = areas.length
    ? areaNames
        .filter((name) => !areas.includes(name) && centres.has(name))
        .map((name) => ({
          name,
          km: Math.min(
            ...areas
              .filter((a) => centres.has(a))
              .map((a) => distanceKm(centres.get(a), centres.get(name))),
          ),
        }))
        .filter((a) => Number.isFinite(a.km))
        .sort((a, b) => a.km - b.km)
        .slice(0, 4)
    : [];
  const extraAreas = splitAreas(f.nearAreas);
  const detailsSet = DETAIL_KEYS.some(
    (k) => String(f[k] ?? filterDefaults[k]) !== String(filterDefaults[k]),
  );

  const optionOn = (row, value) => detailOptionOn(f, row, value);
  const toggleOption = (row, value) =>
    setF((cur) => ({ ...cur, ...toggleDetail(cur, row, value) }));

  return (
    <section className="search-page" aria-label={`Refine search in ${city}`}>
      {cityOpen && (
        <CityPicker
          city={city}
          title={`Where do you want to ${intent === "RENT" ? "rent" : "buy"}?`}
          counts={cityCounts[intent]}
          onPick={(name) => {
            onCityChange?.(name);
            // Areas belong to the old city.
            setF((cur) => ({
              ...cur,
              localities: "",
              nearAreas: "",
              areaRadius: 0,
            }));
          }}
          onClose={() => setCityOpen(false)}
        />
      )}
      <header className="sp-head" ref={headerRef}>
        <div className="sp-row">
          <button
            type="button"
            className="sp-back"
            aria-label="Back to properties"
            onClick={onBack}
          >
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
          <h1>Search</h1>
          <button
            type="button"
            className="sp-city"
            aria-label={`${city}. Change city`}
            aria-haspopup="dialog"
            onClick={() => setCityOpen(true)}
          >
            <MapPin size={14} aria-hidden="true" />
            <span>{city}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="sp-seg" role="tablist" aria-label="Buy or rent">
          {[
            ["BUY", "Buy"],
            ["RENT", "Rent"],
          ].map(([value, label]) => (
            <button
              type="button"
              role="tab"
              key={value}
              aria-selected={intent === value}
              className={intent === value ? "on" : ""}
              onClick={() => switchIntent(value)}
            >
              {intent === value && (
                <SlidingIndicator id="search-intent" className="seg-pill" />
              )}
              {label}
            </button>
          ))}
        </div>
        <form
          className={"sp-box" + (focused ? " focus" : "")}
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (quick) applyQuick();
            else if (suggestions.areas[0]) {
              toggleArea(suggestions.areas[0].name);
              setText("");
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) inputRef.current?.focus();
          }}
        >
          <Search size={18} className="sp-box-icon" aria-hidden="true" />
          <div className="sp-tokens">
            {areas.map((area) => (
              <span className="sp-token" key={area}>
                {area}
                <button
                  type="button"
                  aria-label={`Remove ${area}`}
                  onClick={() => toggleArea(area)}
                >
                  <X size={13} strokeWidth={2.8} aria-hidden="true" />
                </button>
              </span>
            ))}
            <input
              ref={inputRef}
              role="combobox"
              aria-label="Search by locality, landmark or project"
              aria-autocomplete="list"
              aria-expanded={showSuggestions}
              aria-controls="sp-suggestions"
              autoComplete="off"
              enterKeyHint="search"
              placeholder={
                areas.length >= MAX_AREAS
                  ? `Max ${MAX_AREAS} localities`
                  : areas.length
                    ? "Add another locality"
                    : `Try “Villa${areaList[0] ? ` in ${areaList[0].name}` : ""} under ₹3Cr”`
              }
              value={text}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(e) => {
                setText(e.target.value);
                setLocated(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !text && areas.length)
                  setAreas(areas.slice(0, -1));
                if (e.key === "Escape") {
                  setText("");
                  inputRef.current?.blur();
                }
              }}
            />
          </div>
          <button
            type="button"
            className={"sp-locate" + (located ? " on" : "")}
            aria-label="Use current location"
            aria-pressed={located}
            aria-busy={locating}
            disabled={locating}
            onClick={useCurrentLocation}
          >
            <img
              src={publicAsset("/centometer-pin.png")}
              alt=""
              width="16"
              height="20"
            />
          </button>
        </form>
        {areas.length > 0 && (
          <div className="sp-hint">
            <span>
              {areas.length} of {MAX_AREAS} localities · homes in any of them
            </span>
            <button type="button" onClick={() => setAreas([], 0)}>
              Clear
            </button>
          </div>
        )}
        <p className="sp-sr" role="status" aria-live="polite">
          {notice}
        </p>
      </header>

      {showSuggestions && (
        <div
          id="sp-suggestions"
          className="sp-suggest"
          role="listbox"
          aria-label="Search suggestions"
          style={{ top: headerHeight }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {quick && (
            <button
              type="button"
              role="option"
              aria-selected="false"
              className="sp-quick"
              onClick={applyQuick}
            >
              <span className="sp-quick-icon">
                <Sparkles size={18} aria-hidden="true" />
              </span>
              <span className="sp-quick-text">
                <b>Quick search</b>
                {quick.parts.join(" · ")}
              </span>
              <span className="sp-act">Apply</span>
            </button>
          )}
          {suggestions.areas.length > 0 && (
            <div className="sp-sgroup">
              <h3>Localities</h3>
              {suggestions.areas.map((a) => {
                const on = areas.includes(a.name);
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    key={a.name}
                    className={"sp-sopt" + (on ? " on" : "")}
                    onClick={() => {
                      toggleArea(a.name);
                      setText("");
                      inputRef.current?.focus();
                    }}
                  >
                    <span className="sp-sicon">
                      {on ? (
                        <Check size={16} aria-hidden="true" />
                      ) : (
                        <MapPin size={17} aria-hidden="true" />
                      )}
                    </span>
                    <span className="sp-stext">
                      <b>
                        <Highlight text={a.name} term={term} />
                      </b>
                      <small>
                        {a.count} {a.count === 1 ? "home" : "homes"}
                      </small>
                    </span>
                    <span className="sp-act">{on ? "Added" : "Add"}</span>
                  </button>
                );
              })}
            </div>
          )}
          {suggestions.landmarks.length > 0 && (
            <div className="sp-sgroup">
              <h3>Landmarks</h3>
              {suggestions.landmarks.map(([name, locality]) => {
                const on = areas.includes(locality);
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    key={name}
                    className="sp-sopt"
                    onClick={() => {
                      if (!on && toggleArea(locality))
                        setNotice(`${locality} added (near ${name}).`);
                      setText("");
                      inputRef.current?.focus();
                    }}
                  >
                    <span className="sp-sicon">
                      <Flag size={17} aria-hidden="true" />
                    </span>
                    <span className="sp-stext">
                      <b>
                        <Highlight text={name} term={term} />
                      </b>
                      <small>Landmark · near {locality}</small>
                    </span>
                    <span className="sp-act">
                      {on ? "Added" : "Add " + locality}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {suggestions.projects.length > 0 && (
            <div className="sp-sgroup">
              <h3>Projects &amp; listings</h3>
              {suggestions.projects.map((p) => (
                <button
                  type="button"
                  role="option"
                  aria-selected="false"
                  key={p.id}
                  className="sp-sopt"
                  onClick={() => onOpen?.(p)}
                >
                  <img className="sp-sthumb" src={photo(p)} alt="" />
                  <span className="sp-stext">
                    <b>
                      <Highlight text={p.title} term={term} />
                    </b>
                    <small>
                      {money(p.price)} · {p.locality}
                    </small>
                  </span>
                  <span className="sp-act">View</span>
                </button>
              ))}
            </div>
          )}
          {!quick &&
            !suggestions.areas.length &&
            !suggestions.landmarks.length &&
            !suggestions.projects.length && (
              <p className="sp-empty">
                No matching places in {city}. Try a locality name.
              </p>
            )}
        </div>
      )}

      <main className="sp-body">
        {areas.length > 0 && (
          <section className="sp-sec">
            <h2>Search distance</h2>
            <div
              className="sp-even"
              role="radiogroup"
              aria-label="Search distance"
            >
              {RADII.map(([km, label]) => (
                <button
                  type="button"
                  role="radio"
                  key={km}
                  aria-checked={radius === km}
                  className={"sp-chip" + (radius === km ? " on" : "")}
                  onClick={() => setRadius(km)}
                >
                  {label}
                </button>
              ))}
            </div>
            {radius > 0 && (
              <p className="sp-note">
                {extraAreas.length
                  ? "Also includes " + extraAreas.join(", ")
                  : `No other localities within ${radius} km`}
              </p>
            )}
            {areas.length < MAX_AREAS && nearChoices.length > 0 && (
              <>
                <p className="sp-label">Nearby localities to add</p>
                <div
                  className="sp-scroll"
                  role="group"
                  aria-label="Nearby localities to add"
                >
                  {nearChoices.map((a) => (
                    <button
                      type="button"
                      key={a.name}
                      className="sp-add"
                      onClick={() => toggleArea(a.name)}
                    >
                      <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
                      {a.name} <small>{a.km.toFixed(1)} km</small>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {recent.length > 0 && (
          <section className="sp-sec">
            <h2>Recent searches</h2>
            <div className="sp-scroll" role="list" aria-label="Recent searches">
              {recent.map((entry) => (
                <button
                  type="button"
                  role="listitem"
                  key={entry.mode + entry.name}
                  className="sp-recent"
                  onClick={() => restore(entry)}
                >
                  <Clock size={16} aria-hidden="true" />
                  <span>
                    <b>{entry.name}</b>
                    <small>
                      {entry.mode === "RENT"
                        ? "Rent"
                        : entry.mode === "BUY"
                          ? "Buy"
                          : "Search"}
                      {entry.type ? " · " + typeLabel(entry.type) : ""}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="sp-sec" hidden={!areaList.length}>
          <h2>Localities in {city}</h2>
          <div
            className="sp-areas"
            role="group"
            aria-label={`Localities in ${city}`}
          >
            {areaList.map((a) => {
              const on = areas.includes(a.name);
              return (
                <button
                  type="button"
                  role="checkbox"
                  key={a.name}
                  aria-checked={on}
                  disabled={!on && areas.length >= MAX_AREAS}
                  className={"sp-area" + (on ? " on" : "")}
                  onClick={() => toggleArea(a.name)}
                >
                  {on ? (
                    <Check size={14} strokeWidth={3} aria-hidden="true" />
                  ) : (
                    <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
                  )}
                  {a.name}
                </button>
              );
            })}
          </div>
        </section>

        <section className="sp-sec">
          <h2>Property type</h2>
          <div
            className="sp-types"
            role="group"
            aria-label={
              intent === "RENT" ? "Rental property types" : "Property types"
            }
          >
            {types.map((type) => {
              const Icon = TYPE_ICON[type] || House;
              const on = f.type === type;
              return (
                <button
                  type="button"
                  key={type}
                  aria-pressed={on}
                  aria-label={typeLabel(type)}
                  className={"sp-type" + (on ? " on" : "")}
                  onClick={() => setType(type)}
                >
                  <i>
                    <Icon size={20} aria-hidden="true" />
                  </i>
                  <span>{TILE_LABEL[type]}</span>
                </button>
              );
            })}
          </div>
          {projectsOnly && (
            <div className="sp-details">
              <div className="sp-drow">
                <p className="sp-label">Project type</p>
                <div className="sp-wrap" role="group" aria-label="Project type">
                  {PROJECT_TYPES.map(([value, label]) => {
                    const on = f.projectType === value;
                    return (
                      <button
                        type="button"
                        key={value}
                        aria-pressed={on}
                        className={"sp-chip small" + (on ? " on" : "")}
                        onClick={() =>
                          setKey("projectType", on ? "Any" : value)
                        }
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          {f.type !== "All" && !projectsOnly && (
            <div className="sp-details" key={f.type + intent}>
              <div className="sp-details-head">
                <b>{DETAILS_TITLE[f.type]}</b>
                {detailsSet && (
                  <button
                    type="button"
                    onClick={() =>
                      setF((cur) => ({
                        ...cur,
                        ...Object.fromEntries(
                          DETAIL_KEYS.map((k) => [k, filterDefaults[k]]),
                        ),
                        unit: filterDefaults.unit,
                      }))
                    }
                  >
                    Clear
                  </button>
                )}
              </div>
              {detailRows(f.type, intent).map((row) => (
                <div className="sp-drow" key={row.key}>
                  <p className="sp-label">{row.label}</p>
                  <div className="sp-wrap" role="group" aria-label={row.label}>
                    {row.options.map((option) => {
                      const [value, label] = Array.isArray(option)
                        ? option
                        : [option, option];
                      const on = optionOn(row, value);
                      return (
                        <button
                          type="button"
                          key={value}
                          aria-pressed={on}
                          className={"sp-chip small" + (on ? " on" : "")}
                          onClick={() => toggleOption(row, value)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="sp-sec">
          <h2>Budget</h2>
          <div className="sp-even" role="group" aria-label="Budget">
            {bands.map((band) => (
              <button
                type="button"
                key={band.id}
                aria-pressed={budget?.id === band.id}
                className={"sp-chip" + (budget?.id === band.id ? " on" : "")}
                onClick={() => setF((cur) => applyBudget(cur, band, intent))}
              >
                {band.label}
              </button>
            ))}
          </div>
          <div className="sp-range">
            {[
              ["min", "Min"],
              ["max", "Max"],
            ].map(([key, word]) => (
              <label key={key}>
                {`${word === "Min" ? "Minimum" : "Maximum"} ${priceLabel} (₹)`}
                <input
                  inputMode="numeric"
                  placeholder={word === "Min" ? "No min" : "No max"}
                  value={f[key] ? Number(f[key]).toLocaleString("en-IN") : ""}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/[^\d]/g, "")) || 0;
                    setF((cur) => ({
                      ...cur,
                      [key]: n,
                      pricePer: "",
                    }));
                  }}
                />
              </label>
            ))}
          </div>
        </section>

        <section className="sp-sec" hidden={projectsOnly}>
          <h2>Listed by</h2>
          <div className="sp-even" role="group" aria-label="Listed by">
            {sellers.map((seller) => (
              <button
                type="button"
                key={seller}
                aria-pressed={f.seller === seller}
                className={"sp-chip" + (f.seller === seller ? " on" : "")}
                onClick={() =>
                  setKey("seller", f.seller === seller ? "Any" : seller)
                }
              >
                {seller}
              </button>
            ))}
          </div>
        </section>

        <section className="sp-sec">
          <div className="sp-sh">
            <h2>
              {areas.length
                ? "In your localities"
                : projectsOnly
                  ? "Suggested projects"
                  : "Suggested properties"}
            </h2>
            {results.length > 0 && (
              <small>
                {results.length} {results.length === 1 ? "match" : "matches"}
              </small>
            )}
          </div>
          {results.length ? (
            <div
              className="sp-cards"
              role="list"
              aria-label={`Suggested properties in ${city}`}
            >
              {results.slice(0, 8).map((p) => (
                <div role="listitem" key={p.id}>
                  <button
                    type="button"
                    className="sp-card"
                    aria-label={`View ${p.title}`}
                    onClick={() => onOpen?.(p)}
                  >
                    <img
                      src={photo(p)}
                      alt=""
                      width="220"
                      height="120"
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="sp-card-copy">
                      <b>
                        {money(p.price)}
                        {p.mode === "RENT" && <small> /month</small>}
                      </b>
                      <strong>{p.title}</strong>
                      <small>
                        {typeLabel(p.type)} · {p.locality}
                      </small>
                    </span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="sp-none">
              <p>
                <b>No exact matches.</b>
                {widen.length ? " Widen your search:" : ""}
              </p>
              {widen.length > 0 && (
                <div className="sp-wrap">
                  {widen.map(([label, patch, n]) => (
                    <button
                      type="button"
                      key={label}
                      className="sp-chip"
                      onClick={() => setF((cur) => ({ ...cur, ...patch }))}
                    >
                      {label} · {n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="sp-foot">
        <button
          type="button"
          className="sp-reset"
          aria-label="Reset all filters"
          onClick={reset}
        >
          <RotateCcw size={16} aria-hidden="true" />
          Reset
        </button>
        <button
          type="button"
          className="sp-go"
          disabled={Boolean(f.min && f.max && Number(f.min) > Number(f.max))}
          onClick={apply}
        >
          Show {projectsOnly ? "projects" : "properties"}
        </button>
      </footer>
    </section>
  );
}
