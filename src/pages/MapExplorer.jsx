import { SlidingIndicator } from "../lib/motionUi";
import { useLeave } from "../lib/appMotion";
import { usePageState } from "../lib/backStack";
import useOverlayBack from "../OverlayHistory";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Building,
  Bookmark,
  BookmarkCheck,
  Building2,
  Check,
  ChevronDown,
  ArrowDownUp,
  Focus,
  Heart,
  House,
  Layers,
  Map as MapIcon,
  Search,
  SlidersHorizontal,
  LandPlot,
  Store,
  BedDouble,
  X,
} from "lucide-react";
import MapView from "../MapView";
import VillaIcon from "../components/VillaIcon";
import { money, sortProperties } from "../PropertyModel";
import PropertyCard from "../components/PropertyCard";
import ProjectResultCard from "../components/ProjectResultCard";
import { publicAsset } from "../lib/publicAsset";
import { mapPoint } from "../lib/locationAccess";
import {
  filterDefaults,
  pickedValues,
  retainFilters,
  splitAreas,
} from "../Discovery";
import {
  detailRows,
  optionOn as detailOptionOn,
  toggleDetail,
} from "../detailOptions";
import { propertyTypesFor, cardTypeLabel } from "../PropertyTypes";
import { activeBudget, applyBudget, budgetBandsFor } from "../budgetFilters";
import "../styles/map-explorer.css";

/* Zillow-style map screen: map first, a results bar that swipes up into a
   list, and a card carousel of nearby homes when a price pin is tapped. */

const PEEK = 58;
const FACING = [
  "North",
  "North-East",
  "East",
  "South-East",
  "South",
  "South-West",
  "West",
  "North-West",
];
const FACING_TYPES = ["Land", "Independent House", "Villa"];
const BEDS = [
  ["1", "1"],
  ["2", "2"],
  ["3", "3"],
  ["4,5,6", "4+"],
];
const SELLERS = ["Owner", "Agent", "Builder"];
const SORTS = [
  ["recommended", "Recommended"],
  ["newest", "Newest first"],
  ["low", "Price: low to high"],
  ["high", "Price: high to low"],
];
const TYPE_ICON = {
  Apartment: Building2,
  "Independent House": House,
  Villa: VillaIcon,
  Land: LandPlot,
  Commercial: Store,
  PG: BedDouble,
  Projects: Building,
};
const shortType = (t) =>
  String(t).includes("|")
    ? String(t).split("|").map(shortType).join(", ")
    : t === "Independent House"
      ? "House"
      : t === "All"
        ? "Property type"
        : t;
const bedsLabel = (beds) =>
  String(beds).includes(",") ? "4+ BHK" : beds + " BHK";
const photo = (p) =>
  publicAsset(p.photos?.[0] || "/" + (p.image || "apartment") + ".jpg");
const typeName = (p) =>
  p.type === "Land"
    ? (p.subtype ? p.subtype + " " : "") + "plot"
    : p.type === "Commercial"
      ? cardTypeLabel(p.type, p)
      : shortType(p.type);
const PROJECT_TYPES = [
  ["Land", "Plot"],
  ["Apartment", "Apartment"],
  ["Villa", "Villa"],
];
const projectTypeLabel = (value) =>
  PROJECT_TYPES.find(([v]) => v === value)?.[1];
const detailLine = (p) =>
  p.line ||
  [p.beds ? p.beds + " BHK" : "", p.area ? fmtArea(p.area) : ""]
    .filter(Boolean)
    .join(" | ") +
    " - " +
    typeName(p) +
    " for " +
    (p.mode === "RENT" ? "rent" : "sale");
const fmtArea = (a) => Number(a).toLocaleString("en-IN") + " sq ft";
const tagFor = (p) =>
  p.isProject ? "Project" : p.facing ? p.facing + " facing" : shortType(p.type);
const sellerFor = (p) => p.seller || (p.agentId ? "Agent" : "Owner");
const perMonth = (p) => (p.mode === "RENT" ? "/month" : "");
const distance = (a, b) =>
  Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180));

const NO_HOMES = [];
// Areas picked on the search page are the search location, not a filter: keep them on "Clear all".
const keepAreas = (f) => ({
  localities: f.localities || "",
  nearAreas: f.nearAreas || "",
  areaRadius: f.areaRadius || 0,
});

function HomeText({ p }) {
  return (
    <>
      <div className="mx-price">
        <span>
          {money(p.price)}
          {perMonth(p) && <small>{perMonth(p)}</small>}
        </span>
      </div>
      <div className="mx-line">{detailLine(p)}</div>
      <div className="mx-addr">
        {p.title}, {p.locality}, {p.city}
      </div>
      <div className="mx-by">Listed by {sellerFor(p)}</div>
    </>
  );
}

function Sheet({ label, onClose, children }) {
  useOverlayBack(true, onClose);
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.querySelector("button, input")?.focus({ preventScroll: true });
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const overlay = useRef(null);
  useLeave(overlay, "sheet");
  return (
    <div className="mx-overlay" ref={overlay}>
      <div className="mx-scrim" onClick={onClose} aria-hidden="true" />
      <div
        className="mx-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        ref={ref}
      >
        <div className="mx-grab" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

function activeFilterCount(filters) {
  return (
    (filters.min || filters.max ? 1 : 0) +
    Object.keys(filterDefaults).filter(
      (k) =>
        ![
          "min",
          "max",
          "pricePer",
          "unit",
          "localities",
          "nearAreas",
          "areaRadius",
        ].includes(k) &&
        String(filters[k] ?? filterDefaults[k]) !== String(filterDefaults[k]),
    ).length
  );
}

/** Sort icon, Filters and quick filter chips with their sheets. Used on the map and the results list. */
export function QuickFilterBar({
  mode,
  filters,
  onFiltersChange,
  sort,
  onSortChange,
  inline = false,
}) {
  const [popup, setPopup] = useState(null);
  // On the map the chip row sits inside the top bar, which clips its sheets,
  // so they render at the map page level instead.
  const anchor = useRef(null);
  const [host, setHost] = useState(null);
  useEffect(() => {
    if (!inline) setHost(anchor.current?.closest(".map-explorer") || null);
  }, [inline]);
  const budget = activeBudget(filters, mode);
  const projectsOnly = filters.type === "Projects";
  const showBeds =
    !["Land", "Commercial", "PG"].includes(filters.type) &&
    !(projectsOnly && filters.projectType === "Land");
  const showFacing = FACING_TYPES.includes(filters.type);
  const active = activeFilterCount(filters);
  // Bring "Clear all" into view when the first filter goes on.
  const row = useRef(null);
  const hadFilters = useRef(active > 0);
  useEffect(() => {
    if (!inline && active > 0 && !hadFilters.current && row.current)
      row.current.scrollLeft = 0;
    hadFilters.current = active > 0;
  }, [active, inline]);
  const setType = (t) => onFiltersChange(retainFilters(filters, t || "All"));
  const chips = [
    ["budget", budget?.label || "Budget", !!budget],
    projectsOnly
      ? [
          "projectType",
          projectTypeLabel(filters.projectType) || "Project type",
          filters.projectType !== "Any",
        ]
      : ["type", shortType(filters.type), filters.type !== "All"],
    ...(showBeds
      ? [
          [
            "beds",
            filters.beds !== "Any" ? bedsLabel(filters.beds) : "Bedrooms",
            filters.beds !== "Any",
          ],
        ]
      : []),
    // Every project is listed by its builder.
    ...(projectsOnly
      ? []
      : [
          [
            "seller",
            filters.seller !== "Any" ? filters.seller : "Listed by",
            filters.seller !== "Any",
          ],
        ]),
    ...(showFacing && filters.facing !== "Any"
      ? [["facing", filters.facing + " facing", true]]
      : []),
  ];
  const clearChip = (key) => {
    if (key === "budget")
      onFiltersChange({ ...filters, min: 0, max: 0, pricePer: "" });
    if (key === "type") setType("All");
    if (key === "beds") onFiltersChange({ ...filters, beds: "Any" });
    if (key === "projectType")
      onFiltersChange({ ...filters, projectType: "Any" });
    if (key === "seller") onFiltersChange({ ...filters, seller: "Any" });
    if (key === "facing") onFiltersChange({ ...filters, facing: "Any" });
  };
  const clearAll = () =>
    onFiltersChange({
      ...filterDefaults,
      unit: filters.unit || filterDefaults.unit,
      ...keepAreas(filters),
    });

  const pickSheet = (key) => {
    if (key === "budget")
      return {
        title: "Budget",
        hint: mode === "RENT" ? "Monthly rent" : "Total price",
        options: budgetBandsFor(mode, filters.type).map((b) => [b.id, b.label]),
        value: budget?.id || "",
        apply: (id) => {
          const band = budgetBandsFor(mode, filters.type).find(
            (b) => b.id === id,
          );
          onFiltersChange(
            band
              ? applyBudget(
                  { ...filters, min: 0, max: 0, pricePer: "" },
                  band,
                  mode,
                )
              : { ...filters, min: 0, max: 0, pricePer: "" },
          );
        },
      };
    if (key === "type")
      return {
        title: "Property type",
        hint: "Pick one",
        options: propertyTypesFor(mode).map((t) => [t, shortType(t)]),
        value: filters.type === "All" ? "" : filters.type,
        apply: (t) => setType(t),
      };
    if (key === "projectType")
      return {
        title: "Project type",
        hint: "Pick one",
        options: PROJECT_TYPES,
        value: filters.projectType === "Any" ? "" : filters.projectType,
        apply: (v) =>
          onFiltersChange({
            ...filters,
            projectType: v || "Any",
            beds: v === "Land" ? "Any" : filters.beds,
          }),
      };
    if (key === "beds")
      return {
        title: "Bedrooms",
        hint: "Homes with this many bedrooms",
        options: BEDS.map(([v, l]) => [v, l + " BHK"]),
        value: filters.beds === "Any" ? "" : filters.beds,
        apply: (v) => onFiltersChange({ ...filters, beds: v || "Any" }),
      };
    if (key === "seller")
      return {
        title: "Listed by",
        hint: "Who posted the property",
        options: SELLERS.map((s) => [s, s]),
        value: filters.seller === "Any" ? "" : filters.seller,
        apply: (v) => onFiltersChange({ ...filters, seller: v || "Any" }),
      };
    return {
      title: "Facing",
      hint: "Direction the property faces",
      options: FACING.map((f) => [f, f]),
      value: filters.facing === "Any" ? "" : filters.facing,
      apply: (v) => onFiltersChange({ ...filters, facing: v || "Any" }),
    };
  };

  const bar = (
    <div
      className={"mx-chips" + (inline ? " mx-chips-inline" : "")}
      ref={row}
      role="group"
      aria-label="Quick filters"
    >
      <button
        type="button"
        className={"mx-chip mx-sortbtn" + (sort !== "recommended" ? " on" : "")}
        aria-label="Sort properties"
        onClick={() => setPopup({ kind: "sort" })}
      >
        <ArrowDownUp size={18} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={"mx-chip mx-filterchip" + (active ? " on" : "")}
        aria-label={active ? `Filters, ${active} applied` : "Filters"}
        onClick={() => setPopup({ kind: "filters" })}
      >
        Filters
        {active > 0 && <b className="mx-count">{active}</b>}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {!inline && active > 0 && (
        <button type="button" className="mx-chip mx-clear" onClick={clearAll}>
          Clear all
        </button>
      )}
      {mode === "BUY" && (
        <button
          type="button"
          className={"mx-chip" + (projectsOnly ? " on" : "")}
          aria-pressed={projectsOnly}
          onClick={() => setType(projectsOnly ? "All" : "Projects")}
        >
          Projects
          {projectsOnly && (
            <span className="mx-chip-x">
              <X size={14} aria-hidden="true" />
            </span>
          )}
        </button>
      )}
      {chips.map(([key, label, on]) => (
        <button
          type="button"
          key={key}
          className={"mx-chip" + (on ? " on" : "")}
          aria-pressed={on}
          onClick={(e) =>
            on && e.target.closest(".mx-chip-x")
              ? clearChip(key)
              : setPopup({ kind: "pick", key })
          }
        >
          {label}
          {on ? (
            <span className="mx-chip-x" aria-label={"Clear " + label}>
              <X size={14} aria-hidden="true" />
            </span>
          ) : (
            <ChevronDown size={14} aria-hidden="true" />
          )}
        </button>
      ))}
      {inline && active > 1 && (
        <button type="button" className="mx-chip" onClick={clearAll}>
          Clear all
        </button>
      )}
    </div>
  );
  const sheets = (
    <>
      {popup?.kind === "pick" && (
        <PickSheet {...pickSheet(popup.key)} onClose={() => setPopup(null)} />
      )}
      {popup?.kind === "sort" && (
        <Sheet label="Sort by" onClose={() => setPopup(null)}>
          <div className="mx-fhead">
            <h3>Sort by</h3>
            <button
              type="button"
              className="mx-x"
              aria-label="Close"
              onClick={() => setPopup(null)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="mx-sort-list" role="radiogroup" aria-label="Sort by">
            {SORTS.map(([v, label]) => (
              <button
                type="button"
                key={v}
                role="radio"
                aria-checked={sort === v}
                className={"mx-sort-row" + (sort === v ? " on" : "")}
                onClick={() => {
                  onSortChange(v);
                  setPopup(null);
                }}
              >
                {label}
                {sort === v && <Check size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {popup?.kind === "filters" && (
        <FilterSheet
          mode={mode}
          filters={filters}
          sort={sort}
          onClose={() => setPopup(null)}
          onApply={(next, nextSort) => {
            onFiltersChange(next);
            onSortChange(nextSort);
            setPopup(null);
          }}
        />
      )}
    </>
  );
  if (!inline)
    return (
      <>
        <span ref={anchor} hidden />
        {bar}
        {host ? createPortal(sheets, host) : sheets}
      </>
    );
  return (
    <div className="map-explorer mx-inline">
      {bar}
      {sheets}
    </div>
  );
}

export default function MapExplorer({
  city,
  mode,
  onModeChange,
  query,
  onOpenSearch,
  filters,
  onFiltersChange,
  items,
  requests,
  saved = [],
  onSave,
  onOpen,
  sort = "recommended",
  onSortChange,
  searchSaved = false,
  savedSearch = null,
  savedHomes = NO_HOMES,
  onSaveSearch,
  viewport,
  onViewport,
  resetKey,
  onResetMap,
  priceUnit = "total",
}) {
  const root = useRef(null);
  const listRef = useRef(null);
  const bodyRef = useRef(null);
  const cardsRef = useRef(null);
  const trackRef = useRef(null);
  const [sheet, setSheet] = usePageState("sheet", "peek");
  const [cardIds, setCardIds] = usePageState("cards", []);
  const [cardIndex, setCardIndex] = usePageState("card", 0);
  const [selected, setSelected] = usePageState("selected", null);
  const [seen, setSeen] = useState([]);
  const [satellite, setSatellite] = usePageState("satellite", false);
  // No saved map position: start by fitting every result in view.
  const [fitKey, setFitKey] = useState(viewport ? 0 : 1);
  const [popup, setPopup] = useState(null);
  const cardOpen = cardIds.length > 0;
  // Phone Back closes the open list before it leaves the map.
  useOverlayBack(sheet === "full", () => setSheet("peek"));

  const points = useMemo(() => {
    const out = new Map();
    for (const p of items) {
      const point = mapPoint(p, requests);
      if (point) out.set(p.id, point);
    }
    return out;
  }, [items, requests]);
  const listed = useMemo(() => {
    const list = [...items];
    if (sort === "low") list.sort((a, b) => a.price - b.price);
    if (sort === "high") list.sort((a, b) => b.price - a.price);
    if (sort === "newest") return sortProperties(list, "newest");
    return list;
  }, [items, sort]);
  const near = useMemo(
    () => cardIds.map((id) => items.find((p) => p.id === id)).filter(Boolean),
    [cardIds, items],
  );

  // Filters or Buy/Rent changed: close any card and fit the new results.
  const first = useRef(true);
  const filterKey = JSON.stringify([mode, query, filters]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    closeCard();
    setFitKey((k) => k + 1);
  }, [filterKey]);

  /* ---------- results sheet: swipe up for the list, down for the map ---------- */
  const sheetY = useRef(0);
  const sheetPos = (state) => {
    const h = listRef.current?.offsetHeight || 0;
    return state === "full" ? 0 : state === "peek" ? h - PEEK : h + 24;
  };
  const placeSheet = (y, animate) => {
    const el = listRef.current;
    if (!el) return;
    sheetY.current = y;
    el.style.transition = animate ? "" : "none";
    el.style.transform = `translateY(${y}px)`;
  };
  useEffect(() => {
    placeSheet(sheetPos(sheet), true);
    const resize = () => placeSheet(sheetPos(sheet), false);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [sheet]);
  const drag = useRef(null);
  const startSheetDrag = (e, fromBody) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      from: sheetY.current,
      t: performance.now(),
      fromBody,
      moved: false,
    };
  };
  const moveSheetDrag = (e) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(dy) < 6) return;
      if (d.fromBody && (dy < 0 || bodyRef.current?.scrollTop > 0)) {
        drag.current = null;
        return;
      }
      d.moved = true;
    }
    const max = sheetPos("peek");
    placeSheet(Math.max(0, Math.min(max, d.from + dy)), false);
    d.last = e.clientY;
  };
  const endSheetDrag = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const y = e?.clientY ?? d.last ?? d.y;
    if (!d.moved) {
      if (!d.fromBody && Math.abs((e?.clientX ?? d.x) - d.x) < 8)
        setSheet(sheet === "full" ? "peek" : "full");
      return;
    }
    d.dragged = true;
    const speed = (y - d.y) / Math.max(1, performance.now() - d.t);
    const next =
      speed < -0.35
        ? "full"
        : speed > 0.35
          ? "peek"
          : sheetY.current < sheetPos("peek") / 2
            ? "full"
            : "peek";
    if (next === sheet) placeSheet(sheetPos(next), true);
    else setSheet(next);
    if (d.fromBody) {
      bodyRef.current.dataset.dragged = "1";
      setTimeout(
        () => bodyRef.current && delete bodyRef.current.dataset.dragged,
        60,
      );
    }
  };
  useEffect(() => {
    const move = (e) => moveSheetDrag(e);
    const up = (e) => endSheetDrag(e);
    const cancel = () => endSheetDrag(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  });

  /* ---------- card carousel: pin tap, swipe for nearby, swipe down to close ---------- */
  const openCard = (id) => {
    const origin = points.get(id);
    if (!origin) return;
    const others = items
      .filter((p) => p.id !== id && points.has(p.id))
      .sort(
        (a, b) =>
          distance(origin, points.get(a.id)) -
          distance(origin, points.get(b.id)),
      )
      .slice(0, 8);
    // Nearest homes alternate right and left, so either swipe shows a neighbour.
    const left = [];
    const right = [];
    others.forEach((p, i) => (i % 2 ? left : right).push(p.id));
    const ids = [...left.reverse(), id, ...right];
    setCardIds(ids);
    setCardIndex(left.length);
    setSelected(id);
    setSeen((s) => (s.includes(id) ? s : [...s, id]));
    setSheet("hidden");
  };
  const closeCard = () => {
    setCardIds([]);
    setSelected(null);
    setSheet((s) => (s === "hidden" ? "peek" : s));
  };
  const focusCard = (i) => {
    const next = Math.max(0, Math.min(cardIds.length - 1, i));
    setCardIndex(next);
    const id = cardIds[next];
    setSelected(id);
    setSeen((s) => (s.includes(id) ? s : [...s, id]));
    placeTrack(next, 0, true);
  };
  const step = () => {
    const first = trackRef.current?.firstElementChild;
    return first ? first.offsetWidth + 10 : 0;
  };
  const trackX = (i) => {
    const w = cardsRef.current?.clientWidth || 0;
    return w / 2 - (16 + i * step() + (step() - 10) / 2);
  };
  const placeTrack = (i, dx, animate) => {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = animate ? "" : "none";
    el.style.transform = `translateX(${trackX(i) + dx}px)`;
  };
  useEffect(() => {
    if (!cardOpen) return;
    placeTrack(cardIndex, 0, false);
    const el = cardsRef.current;
    el.style.transition = "";
    el.style.transform = "";
  }, [cardOpen, cardIds]);
  const cardDrag = useRef(null);
  const onCardDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    cardDrag.current = {
      x: e.clientX,
      y: e.clientY,
      t: performance.now(),
      axis: null,
      target: e.target,
    };
  };
  useEffect(() => {
    const move = (e) => {
      const c = cardDrag.current;
      if (!c) return;
      const dx = e.clientX - c.x;
      const dy = e.clientY - c.y;
      c.lx = e.clientX;
      c.ly = e.clientY;
      if (!c.axis) {
        if (Math.hypot(dx, dy) < 8) return;
        c.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      }
      if (c.axis === "x") {
        const edge =
          (cardIndex === 0 && dx > 0) ||
          (cardIndex === cardIds.length - 1 && dx < 0);
        placeTrack(cardIndex, edge ? dx / 3 : dx, false);
      } else {
        const el = cardsRef.current;
        el.style.transition = "none";
        el.style.transform = `translateY(${dy > 0 ? dy : dy / 4}px)`;
      }
    };
    const up = (e) => {
      const c = cardDrag.current;
      cardDrag.current = null;
      if (!c) return;
      const dx = (e?.clientX ?? c.lx ?? c.x) - c.x;
      const dy = (e?.clientY ?? c.ly ?? c.y) - c.y;
      const t = Math.max(1, performance.now() - c.t);
      if (!c.axis) {
        if (!e) return;
        if (c.target.closest?.(".mx-heart")) return;
        const card = c.target.closest?.(".mx-card");
        if (!card) return;
        const i = cardIds.indexOf(card.dataset.id);
        if (i !== cardIndex) focusCard(i);
        else onOpen(near[cardIndex]);
        return;
      }
      if (c.axis === "x") {
        if (dx < -50 || dx / t < -0.4) focusCard(cardIndex + 1);
        else if (dx > 50 || dx / t > 0.4) focusCard(cardIndex - 1);
        else focusCard(cardIndex);
      } else if (dy > 70 || dy / t > 0.5) {
        closeCard();
      } else {
        const el = cardsRef.current;
        el.style.transition = "";
        el.style.transform = "";
      }
    };
    const cancel = () => up(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  });
  useEffect(() => {
    const key = (e) => {
      if (e.key !== "Escape" || popup) return;
      if (cardOpen) closeCard();
      else if (sheet === "full") setSheet("peek");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [cardOpen, sheet, popup]);
  useEffect(() => {
    root.current?.addEventListener("dragstart", (e) => e.preventDefault());
  }, []);

  /* ---------- filters ---------- */
  const active = activeFilterCount(filters);
  const clearAll = () =>
    onFiltersChange({
      ...filterDefaults,
      unit: filters.unit || filterDefaults.unit,
      ...keepAreas(filters),
    });

  const resultsLabel = `${listed.length} ${listed.length === 1 ? "result" : "results"}`;
  const focusPadding = cardOpen
    ? [
        [40, 150],
        [40, 360],
      ]
    : null;

  return (
    <section
      className="map-explorer"
      data-mode={sheet === "full" ? "list" : cardOpen ? "card" : "map"}
      aria-label="Map search"
      ref={root}
    >
      <div className="mx-map">
        <MapView
          clustered
          priceClusters
          city={city}
          priceUnit={priceUnit}
          viewport={viewport}
          onViewport={onViewport}
          items={items}
          requests={requests}
          selected={selected}
          seen={seen}
          satellite={satellite}
          fitKey={fitKey}
          focusPadding={focusPadding}
          onSelect={openCard}
          onDismiss={closeCard}
          resetKey={resetKey}
        />
      </div>

      <div className="mx-top">
        <div className="mx-bar">
          <div className="mx-pill">
            <Search size={19} aria-hidden="true" className="mx-pill-icon" />
            <button type="button" className="mx-q" onClick={onOpenSearch}>
              <b>{city}</b>
              <small>
                {splitAreas(filters.localities).join(", ") ||
                  query ||
                  "Search locality or project"}
              </small>
            </button>
            <div className="mx-seg" role="tablist" aria-label="Buy or rent">
              {[
                ["BUY", "Buy"],
                ["RENT", "Rent"],
              ].map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  className={mode === m ? "on" : ""}
                  onClick={() => mode !== m && onModeChange(m)}
                >
                  {mode === m && (
                    <SlidingIndicator id="map-intent" className="seg-pill" />
                  )}
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="mx-round"
            aria-label={
              active ? `All filters, ${active} applied` : "All filters"
            }
            onClick={() => setPopup({ kind: "filters" })}
          >
            <SlidersHorizontal size={20} aria-hidden="true" />
            {active > 0 && <span className="mx-badge">{active}</span>}
          </button>
        </div>
        <QuickFilterBar
          mode={mode}
          filters={filters}
          onFiltersChange={onFiltersChange}
          sort={sort}
          onSortChange={onSortChange}
        />
      </div>

      <div className="mx-side">
        <button
          type="button"
          className="mx-round small"
          aria-label={satellite ? "Show street map" : "Show satellite view"}
          aria-pressed={satellite}
          onClick={() => setSatellite((v) => !v)}
        >
          <Layers size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="mx-round small"
          aria-label={"Fit map to " + city}
          onClick={() => {
            closeCard();
            onResetMap();
            setFitKey((k) => k + 1);
          }}
        >
          <Focus size={20} aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        className={"mx-save" + (searchSaved ? " on" : "")}
        onClick={() => setPopup({ kind: "save" })}
      >
        {searchSaved ? (
          <BookmarkCheck size={17} aria-hidden="true" />
        ) : (
          <Bookmark size={17} aria-hidden="true" />
        )}
        {searchSaved ? "Saved" : "Save search"}
      </button>

      <section
        className="mx-list"
        id="property-results"
        aria-label="Property list"
        ref={listRef}
      >
        <button
          type="button"
          className="mx-list-head"
          aria-expanded={sheet === "full"}
          aria-label={
            sheet === "full" ? "Show map" : resultsLabel + ", show list"
          }
          onPointerDown={(e) => startSheetDrag(e, false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setSheet(sheet === "full" ? "peek" : "full");
            }
          }}
        >
          <span className="mx-grab" aria-hidden="true" />
          <span className="mx-list-row">
            <b aria-live="polite">{resultsLabel}</b>
            {sheet !== "full" && <small>Swipe up for list</small>}
          </span>
        </button>
        <button
          type="button"
          className={"mx-mapbtn" + (sheet === "full" ? " show" : "")}
          onClick={() => setSheet("peek")}
          tabIndex={sheet === "full" ? 0 : -1}
        >
          <MapIcon size={17} aria-hidden="true" /> Map view
        </button>
        <div
          className="mx-list-body"
          ref={bodyRef}
          onPointerDown={(e) => sheet === "full" && startSheetDrag(e, true)}
        >
          <div className="property-grid property-grid-feature mx-results">
            {listed.map((p) => {
              const openHome = (home) => {
                if (bodyRef.current?.dataset.dragged) return;
                onOpen(home);
              };
              return p.isProject ? (
                <ProjectResultCard
                  key={p.id}
                  project={p.source}
                  saved={saved.includes(p.id)}
                  onSave={onSave}
                  onOpen={() => openHome(p)}
                />
              ) : (
                <PropertyCard
                  key={p.id}
                  p={p}
                  layout="feature"
                  saved={saved.includes(p.id)}
                  onSave={onSave}
                  onOpen={openHome}
                />
              );
            })}
          </div>
          {!listed.length && (
            <div className="mx-empty">
              No {filters.type === "Projects" ? "projects" : "homes"} match
              these filters.
              <button type="button" onClick={clearAll}>
                Clear filters
              </button>
            </div>
          )}
          <p className="mx-note">Sample listings and prices.</p>
        </div>
      </section>

      <div
        className={"mx-cards" + (cardOpen ? " show" : "")}
        ref={cardsRef}
        aria-label="Selected home and nearby homes"
        aria-hidden={!cardOpen}
        onPointerDown={onCardDown}
      >
        <div className="mx-track" ref={trackRef}>
          {near.map((p, i) => (
            <div
              className={"mx-card" + (i === cardIndex ? " current" : "")}
              key={p.id}
              data-id={p.id}
              role="button"
              tabIndex={cardOpen && i === cardIndex ? 0 : -1}
              aria-label={"View " + p.title}
              onKeyDown={(e) => {
                if (e.key === "Enter") onOpen(p);
                if (e.key === "ArrowRight") focusCard(cardIndex + 1);
                if (e.key === "ArrowLeft") focusCard(cardIndex - 1);
              }}
            >
              <div className="mx-photo">
                <img src={photo(p)} alt="" draggable="false" />
                <span className="mx-tag">{tagFor(p)}</span>
                <button
                  type="button"
                  className={
                    "mx-heart heart-btn" + (saved.includes(p.id) ? " on" : "")
                  }
                  aria-label={
                    (saved.includes(p.id) ? "Unsave " : "Save ") + p.title
                  }
                  aria-pressed={saved.includes(p.id)}
                  onClick={() => onSave(p.id)}
                >
                  <Heart size={19} aria-hidden="true" />
                </button>
              </div>
              <div className="mx-info">
                <div className="mx-open">
                  <HomeText p={p} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {popup?.kind === "filters" && (
        <FilterSheet
          mode={mode}
          filters={filters}
          sort={sort}
          onClose={() => setPopup(null)}
          onApply={(next, nextSort) => {
            onFiltersChange(next);
            onSortChange(nextSort);
            setPopup(null);
          }}
        />
      )}
      {popup?.kind === "save" && (
        <SaveSheet
          city={city}
          mode={mode}
          filters={filters}
          searchSaved={searchSaved}
          savedSearch={savedSearch}
          homes={listed}
          savedHomes={savedHomes}
          saved={saved}
          onToggleSave={onSave}
          onOpen={(p) => {
            setPopup(null);
            onOpen(p);
          }}
          onClose={() => setPopup(null)}
          onSave={(entry) => {
            onSaveSearch(entry);
            setPopup(null);
          }}
        />
      )}
    </section>
  );
}

function PickSheet({ title, hint, options, value, apply, onClose }) {
  const [choice, setChoice] = useState(value);
  return (
    <Sheet label={title} onClose={onClose}>
      <h3>{title}</h3>
      <p className="mx-hint">{hint}</p>
      <div className="mx-opts">
        {options.map(([v, label]) => (
          <button
            type="button"
            key={v}
            className={"mx-opt" + (choice === v ? " on" : "")}
            aria-pressed={choice === v}
            onClick={() => setChoice(choice === v ? "" : v)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mx-actions">
        <button
          type="button"
          className="mx-ghost"
          onClick={() => {
            apply("");
            onClose();
          }}
        >
          Clear
        </button>
        <button
          type="button"
          className="mx-primary"
          onClick={() => {
            apply(choice);
            onClose();
          }}
        >
          {/project/i.test(title) ? "Show projects" : "Show properties"}
        </button>
      </div>
    </Sheet>
  );
}

const HOME_TYPES = ["Apartment", "Independent House", "Villa"];

function FilterSheet({ mode, filters, sort, onClose, onApply }) {
  const [f, setF] = useState(filters);
  const [s, setS] = useState(sort);
  const budget = activeBudget(f, mode);
  const projectsOnly = f.type === "Projects";
  const types = f.type === "All" ? [] : pickedValues(f.type);
  const sellers = pickedValues(f.seller);
  // Type-specific rows show for one type, or for several home types together.
  const detailType = projectsOnly
    ? null
    : types.length === 1 ||
        (types.length > 1 && types.every((t) => HOME_TYPES.includes(t)))
      ? types[0]
      : null;
  const rows = detailType ? detailRows(detailType, mode) : [];
  const row = (items, current, pick) => (
    <div className="mx-opts">
      {items.map(([v, label]) => (
        <button
          type="button"
          key={v}
          className={"mx-fopt" + (current === v ? " on" : "")}
          aria-pressed={current === v}
          onClick={() => pick(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
  const toggleType = (t) => {
    const next = types.includes(t) ? "All" : t;
    setF((cur) => retainFilters(cur, next));
  };
  const toggleSeller = (name) => {
    const next = sellers.includes(name)
      ? sellers.filter((x) => x !== name)
      : [...sellers.filter((x) => x !== "Any"), name];
    setF((cur) => ({ ...cur, seller: next.length ? next.join("|") : "Any" }));
  };
  return (
    <Sheet label="Filters" onClose={onClose}>
      <div className="mx-fhead">
        <h3>Filters</h3>
        <button
          type="button"
          className="mx-x"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <section className="mx-fsec">
        <h4>Sort by</h4>
        {row(SORTS, s, setS)}
      </section>
      <section className="mx-fsec">
        <h4>
          Budget <small>{mode === "RENT" ? "per month" : "total price"}</small>
        </h4>
        {row(
          budgetBandsFor(mode, f.type).map((b) => [b.id, b.label]),
          budget?.id,
          (id) => {
            const band = budgetBandsFor(mode, f.type).find((b) => b.id === id);
            setF((cur) => applyBudget(cur, band, mode));
          },
        )}
      </section>
      <section className="mx-fsec">
        <h4>Property type</h4>
        <div className="mx-tiles">
          {[
            ...propertyTypesFor(mode),
            ...(mode === "BUY" ? ["Projects"] : []),
          ].map((t) => {
            const Icon = TYPE_ICON[t] || House;
            const on = types.includes(t);
            return (
              <button
                type="button"
                key={t}
                className={"mx-tile" + (on ? " on" : "")}
                aria-pressed={on}
                onClick={() => toggleType(t)}
              >
                <Icon size={22} aria-hidden="true" />
                <span>{shortType(t)}</span>
              </button>
            );
          })}
        </div>
      </section>
      {projectsOnly && (
        <section className="mx-fsec">
          <h4>Project type</h4>
          {row(PROJECT_TYPES, f.projectType, (v) =>
            setF((cur) => ({
              ...cur,
              projectType: cur.projectType === v ? "Any" : v,
            })),
          )}
        </section>
      )}
      {rows.map((r) => (
        <section className="mx-fsec" key={detailType + r.key}>
          <h4>{r.label}</h4>
          <div className="mx-opts">
            {r.options.map((option) => {
              const [value, label] = Array.isArray(option)
                ? option
                : [option, option];
              const on = detailOptionOn(f, r, value);
              return (
                <button
                  type="button"
                  key={value}
                  className={"mx-fopt" + (on ? " on" : "")}
                  aria-pressed={on}
                  onClick={() =>
                    setF((cur) => ({ ...cur, ...toggleDetail(cur, r, value) }))
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {!projectsOnly && (
        <section className="mx-fsec last">
          <h4>
            Listed by <small>pick one or more</small>
          </h4>
          <div className="mx-opts">
            {(mode === "RENT" ? ["Owner", "Agent"] : SELLERS).map((name) => {
              const on = sellers.includes(name);
              return (
                <button
                  type="button"
                  key={name}
                  className={"mx-fopt" + (on ? " on" : "")}
                  aria-pressed={on}
                  onClick={() => toggleSeller(name)}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div className="mx-actions sticky">
        <button
          type="button"
          className="mx-ghost"
          onClick={() => {
            setF({
              ...filterDefaults,
              unit: f.unit || filterDefaults.unit,
              ...keepAreas(f),
            });
            setS("recommended");
          }}
        >
          Clear all
        </button>
        <button
          type="button"
          className="mx-primary"
          onClick={() => onApply(f, s)}
        >
          Show {projectsOnly ? "projects" : "properties"}
        </button>
      </div>
    </Sheet>
  );
}

function SavedSheet({
  name,
  alerts,
  homes,
  savedHomes,
  saved,
  onToggleSave,
  onOpen,
  onClose,
}) {
  const [tab, setTab] = useState("search");
  const shown = tab === "search" ? homes : savedHomes;
  return (
    <Sheet label="Saved" onClose={onClose}>
      <div className="mx-fhead">
        <h3>Saved</h3>
        <button
          type="button"
          className="mx-x"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="mx-segb" role="tablist" aria-label="Saved items">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "search"}
          className={tab === "search" ? "on" : ""}
          onClick={() => setTab("search")}
        >
          This search ({homes.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "homes"}
          className={tab === "homes" ? "on" : ""}
          onClick={() => setTab("homes")}
        >
          Saved homes ({savedHomes.length})
        </button>
      </div>
      {tab === "search" && (
        <div className="mx-saved-search">
          <BookmarkCheck size={18} aria-hidden="true" />
          <div>
            <b>{name}</b>
            <small>
              {homes.length} {homes.length === 1 ? "home" : "homes"} ·{" "}
              {alerts === "Never"
                ? "alerts off"
                : (alerts === "Instantly" ? "instant" : "daily") + " alerts"}
            </small>
          </div>
        </div>
      )}
      <ul
        className="mx-saved-list"
        aria-label={tab === "search" ? "Homes in this search" : "Saved homes"}
      >
        {shown.map((p) => (
          <li key={p.id} className="mx-saved-row">
            <button
              type="button"
              className="mx-saved-open"
              aria-label={"View " + p.title}
              onClick={() => onOpen(p)}
            >
              <img src={photo(p)} alt="" loading="lazy" draggable="false" />
              <span className="mx-saved-text">
                <b>
                  {money(p.price)}
                  {perMonth(p) && <small>{perMonth(p)}</small>}
                </b>
                <span>{detailLine(p)}</span>
                <span className="mx-saved-addr">
                  {p.title}, {p.locality}
                </span>
              </span>
            </button>
            <button
              type="button"
              className={
                "mx-saved-heart heart-btn" + (saved.includes(p.id) ? " on" : "")
              }
              aria-label={
                (saved.includes(p.id) ? "Unsave " : "Save ") + p.title
              }
              aria-pressed={saved.includes(p.id)}
              onClick={() => onToggleSave(p.id)}
            >
              <Heart size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {!shown.length && (
        <p className="mx-hint mx-saved-empty">
          {tab === "search"
            ? "No homes match this search yet."
            : "Tap the heart on any home to save it here."}
        </p>
      )}
    </Sheet>
  );
}

function SaveSheet({
  city,
  mode,
  filters,
  searchSaved,
  savedSearch,
  homes,
  savedHomes,
  saved,
  onToggleSave,
  onOpen,
  onClose,
  onSave,
}) {
  const parts = [mode === "RENT" ? "Rent" : "Buy"];
  const budget = activeBudget(filters, mode);
  if (budget) parts.push(budget.label);
  else if (filters.min || filters.max)
    parts.push(
      (filters.min ? money(filters.min) : "Any") +
        "–" +
        (filters.max ? money(filters.max) : "Any"),
    );
  if (filters.type !== "All") parts.push(shortType(filters.type));
  if (filters.beds !== "Any") parts.push(bedsLabel(filters.beds));
  if (filters.facing !== "Any") parts.push(filters.facing + " facing");
  if (filters.seller !== "Any") parts.push("Listed by " + filters.seller);
  const [name, setName] = useState(city + " · " + parts.join(" · "));
  const [alerts, setAlerts] = useState("Daily");
  const [error, setError] = useState(false);
  if (searchSaved)
    return (
      <SavedSheet
        name={savedSearch?.name || city + " · " + parts.join(" · ")}
        alerts={savedSearch?.alerts}
        homes={homes}
        savedHomes={savedHomes}
        saved={saved}
        onToggleSave={onToggleSave}
        onOpen={onOpen}
        onClose={onClose}
      />
    );
  return (
    <Sheet label="Save this search" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) {
            setError(true);
            return;
          }
          onSave({ name: name.trim(), alerts });
        }}
      >
        <h3>Save this search</h3>
        <p className="mx-hint">
          Alerts are not available yet. Your choice is saved for later.
        </p>
        <label className="mx-field">
          Search name
          <input
            value={name}
            maxLength={70}
            aria-invalid={error}
            onChange={(e) => {
              setName(e.target.value);
              setError(false);
            }}
          />
        </label>
        {error && <p className="mx-error">Enter a name for this search.</p>}
        <p className="mx-hint spaced">Filters in this search</p>
        <div className="mx-opts">
          {parts.map((part) => (
            <span key={part} className="mx-opt on static">
              {part}
            </span>
          ))}
        </div>
        <p className="mx-hint spaced">Alerts</p>
        <div className="mx-opts">
          {["Instantly", "Daily", "Never"].map((a) => (
            <button
              type="button"
              key={a}
              className={"mx-opt" + (alerts === a ? " on" : "")}
              aria-pressed={alerts === a}
              onClick={() => setAlerts(a)}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="mx-actions">
          <button type="button" className="mx-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="mx-primary">
            Save search
          </button>
        </div>
      </form>
    </Sheet>
  );
}
