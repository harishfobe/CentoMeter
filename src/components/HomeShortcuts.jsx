import React from "react";
import {
  BedDouble,
  Building2,
  Home,
  House,
  KeyRound,
  Plus,
  Store,
  LandPlot,
} from "lucide-react";
import VillaIcon from "./VillaIcon";
import "../styles/home-shortcuts.css";

export const HOME_TYPES = [
  { type: "Land", label: "Plots", Icon: LandPlot },
  { type: "Independent House", label: "Houses", Icon: House },
  { type: "Villa", label: "Villas", Icon: VillaIcon },
  { type: "Apartment", label: "Apartments", Icon: Building2 },
  { type: "Commercial", label: "Commercial", Icon: Store },
  { type: "PG", label: "PG", Icon: BedDouble },
];

/** Home entry points: Buy/Rent toggle with Post free, then a "Browse by type" row. */
export default function HomeShortcuts({
  mode = "BUY",
  onIntent,
  onPost,
  onType,
}) {
  return (
    <section className="home-shortcuts" aria-label="Start here">
      <div className="hs-row">
        <div className="hs-seg" role="group" aria-label="Property intent">
          {[
            ["BUY", "Buy", Home],
            ["RENT", "Rent", KeyRound],
          ].map(([id, title, Icon]) => (
            <button
              type="button"
              key={id}
              className={mode === id ? "on" : ""}
              onClick={() => onIntent(id)}
            >
              <Icon size={16} aria-hidden="true" />
              {title}
            </button>
          ))}
        </div>
        <button type="button" className="hs-post" onClick={onPost}>
          <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
          Post free
        </button>
      </div>
      <div className="hs-head">
        <h2>Browse by type</h2>
      </div>
      <div className="hs-types" role="group" aria-label="Browse by type">
        {HOME_TYPES.map(({ type, label, Icon }) => (
          <button type="button" key={type} onClick={() => onType(type)}>
            <i>
              <Icon size={22} aria-hidden="true" />
            </i>
            <span>{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
