import React from "react";
import { ChevronDown } from "lucide-react";
import {
  LAND_UNITS,
  landAmount,
  setLandUnit,
  useLandUnit,
} from "../lib/landUnit";
import { isLandListing } from "../listingPresentation";
import { rates } from "../lib/listingSummary";
import "../styles/land-rate.css";

/** "₹3,069/sq ft", where tapping "sq ft" changes the unit across the app. */
export default function LandRate({ perSqft }) {
  const unit = useLandUnit();
  return (
    <span className="land-rate">
      <span>
        {landAmount(perSqft, unit)}/{unit[1]}
      </span>
      <span className="land-unit">
        <ChevronDown size={13} aria-hidden="true" />
        <select
          aria-label="Price unit"
          value={unit[0]}
          onChange={(e) => setLandUnit(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {LAND_UNITS.map(([id, , label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </span>
    </span>
  );
}

/** Rupees per sq ft of a plot for sale; null for anything else. */
export const landPerSqft = (p) => {
  const value = Number(p?.price) / Number(p?.area || p?.plotArea);
  return isLandListing(p) && p.mode !== "RENT" && value > 0 && value < Infinity
    ? value
    : null;
};

/** A listing's rate: plots get the unit picker, the rest stay as text. */
export function Rate({ p }) {
  const perSqft = landPerSqft(p);
  return perSqft ? <LandRate perSqft={perSqft} /> : rates(p) || null;
}

/** The tappable text of a card. A picker cannot sit inside a button, so a card
    that has one gets its button laid under the picker instead of around it. */
export function CardOpen({ split, className, label, onClick, children }) {
  if (!split)
    return (
      <button
        type="button"
        className={className}
        aria-label={label}
        onClick={onClick}
      >
        {children}
      </button>
    );
  return (
    <div className={className + " card-open"}>
      {children}
      <button
        type="button"
        className="card-open-hit"
        aria-label={label}
        onClick={onClick}
      />
    </div>
  );
}
