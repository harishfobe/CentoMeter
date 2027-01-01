import React from "react";
import {
  BedDouble,
  Building,
  Building2,
  House,
  Store,
  LandPlot,
} from "lucide-react";
import IntentSwitch from "./IntentSwitch";
import VillaIcon from "./VillaIcon";
import "../styles/home-shortcuts.css";

export const HOME_TYPES = [
  { type: "Land", label: "Plots", Icon: LandPlot },
  { type: "Independent House", label: "Houses", Icon: House },
  { type: "Villa", label: "Villas", Icon: VillaIcon },
  { type: "Apartment", label: "Apartments", Icon: Building2 },
  { type: "Projects", label: "Projects", Icon: Building },
  { type: "Commercial", label: "Commercial", Icon: Store },
  { type: "PG", label: "PG", Icon: BedDouble },
];

/** Home entry points: Buy/Rent toggle, then a "Property type" row. */
export default function HomeShortcuts({ mode = "BUY", onIntent, onType }) {
  return (
    <section className="home-shortcuts" aria-label="Start here">
      <div className="hs-row">
        <IntentSwitch opensPage mode={mode} onChange={onIntent} />
      </div>
      <div className="hs-head">
        <h2>Property type</h2>
      </div>
      <div className="hs-types" role="group" aria-label="Property type">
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
