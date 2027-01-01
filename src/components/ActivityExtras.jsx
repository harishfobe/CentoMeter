import { Rate } from "./LandRate";
import React from "react";
import {
  ArrowUpDown,
  Check,
  GitCompareArrows,
  Map as MapIcon,
  Search,
  Share2,
  X,
} from "lucide-react";
import { galleryPhotos } from "../Discovery";
import { bigPrice, chips, headline, rates } from "../lib/listingSummary";
import { posterRole } from "../listingPresentation";
import "../styles/activity.css";

export const SAVED_SORTS = [
  ["recent", "Recently saved"],
  ["low", "Price: low to high"],
  ["high", "Price: high to low"],
];

/** Order saved listings: newest saved first, or by price. */
export function sortSaved(list, saved, sort) {
  const rank = (p) => saved.indexOf(p.id);
  return [...list].sort((a, b) =>
    sort === "low"
      ? a.price - b.price
      : sort === "high"
        ? b.price - a.price
        : rank(b) - rank(a),
  );
}

/** Sort, compare and share controls above the saved list. */
export function SavedToolbar({
  sort,
  onSort,
  comparing,
  onCompare,
  onShare,
  count,
}) {
  return (
    <div className="ac-tools">
      <label className="ac-sort">
        <ArrowUpDown size={15} aria-hidden="true" />
        <select
          aria-label="Sort saved properties"
          value={sort}
          onChange={(e) => onSort(e.target.value)}
        >
          {SAVED_SORTS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <span className="ac-tools-gap" />
      {count > 1 && (
        <button
          type="button"
          className={"ac-tool" + (comparing ? " is-on" : "")}
          aria-pressed={comparing}
          onClick={onCompare}
        >
          {comparing ? (
            <X size={15} aria-hidden="true" />
          ) : (
            <GitCompareArrows size={15} aria-hidden="true" />
          )}
          {comparing ? "Cancel" : "Compare"}
        </button>
      )}
      <button type="button" className="ac-tool" onClick={onShare}>
        <Share2 size={15} aria-hidden="true" />
        Share
      </button>
    </div>
  );
}

/** Tick box shown on each saved card while comparing. */
export function ComparePick({ on, disabled, title, onToggle }) {
  return (
    <button
      type="button"
      className={"ac-pick" + (on ? " is-on" : "")}
      aria-pressed={on}
      aria-label={(on ? "Remove from compare: " : "Add to compare: ") + title}
      disabled={disabled && !on}
      onClick={onToggle}
    >
      <span aria-hidden="true">{on ? <Check size={14} /> : null}</span>
      {on ? "Selected" : "Select to compare"}
    </button>
  );
}

/** Bottom bar while comparing. */
export function CompareBar({ count, onOpen }) {
  return (
    <div className="ac-compare-bar">
      <span>
        {count < 2
          ? `Select ${2 - count} more to compare`
          : `${count} selected`}
        <small>Up to 3 properties</small>
      </span>
      <button
        type="button"
        className="primary"
        disabled={count < 2}
        onClick={onOpen}
      >
        Compare
      </button>
    </div>
  );
}

const fact = (p, match) =>
  chips(p).find(([, text]) => match.test(text))?.[1] || "—";

/** Side-by-side table of 2–3 listings. */
export function CompareTable({ items, onOpen }) {
  const rows = [
    ["Price", (p) => bigPrice(p)],
    ["Rate", (p) => (rates(p) ? <Rate p={p} /> : "—")],
    ["Area", (p) => fact(p, /sq ft/i)],
    ["Bedrooms", (p) => fact(p, /BHK|RK/i)],
    ["Facing", (p) => fact(p, /North|South|East|West/i)],
    ["Locality", (p) => p.locality || "—"],
    ["Listed by", (p) => posterRole(p)],
  ];
  const low = Math.min(...items.map((p) => Number(p.price) || Infinity));
  return (
    <div className="ac-compare">
      <div
        className="ac-compare-grid"
        style={{ "--cols": items.length }}
        role="table"
        aria-label="Compare properties"
      >
        <div className="ac-compare-row ac-compare-head" role="row">
          <span role="columnheader" />
          {items.map((p) => (
            <button
              type="button"
              key={p.id}
              role="columnheader"
              className="ac-compare-prop"
              onClick={() => onOpen(p)}
            >
              <img src={galleryPhotos(p)[0]} width="120" height="90" alt="" />
              <b>{headline(p)}</b>
            </button>
          ))}
        </div>
        {rows.map(([label, get]) => (
          <div className="ac-compare-row" role="row" key={label}>
            <span role="rowheader">{label}</span>
            {items.map((p) => (
              <span
                role="cell"
                key={p.id}
                className={
                  label === "Price" && Number(p.price) === low ? "is-best" : ""
                }
              >
                {get(p)}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="ac-compare-note">
        The lowest price is highlighted. Tap a property to open it.
      </p>
    </div>
  );
}

/** Empty tab: icon, message and two ways to keep exploring. */
export function ActivityEmpty({ icon: Icon, title, text, onBrowse, onMap }) {
  return (
    <div className="ac-empty">
      <span className="ac-empty-icon" aria-hidden="true">
        <Icon size={26} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="ac-empty-actions">
        <button type="button" className="primary" onClick={onBrowse}>
          <Search size={16} aria-hidden="true" />
          Browse
        </button>
        <button type="button" className="secondary" onClick={onMap}>
          <MapIcon size={16} aria-hidden="true" />
          Open map
        </button>
      </div>
    </div>
  );
}
