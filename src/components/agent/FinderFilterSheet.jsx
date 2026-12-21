import React, { useRef, useState } from "react";
import FinderChips from "./FinderChips";
import { TapButton } from "../../lib/motionUi";
import { Check, ChevronDown, LocateFixed, Plus, Search, X } from "lucide-react";
import { cityNames } from "../../data/cities";
import { agents, listings } from "../../lib/agents";
import { properties } from "../../lib/catalog";
import { cityForLocation, distanceKm } from "../../PropertyModel";

/** Each service area's centre = average of the listing points in that area. */
function areaCentres() {
  const sums = new Map();
  const add = (name, point) => {
    if (!name || !Array.isArray(point) || !point.every(Number.isFinite)) return;
    const s = sums.get(name) || [0, 0, 0];
    sums.set(name, [s[0] + point[0], s[1] + point[1], s[2] + 1]);
  };
  for (const p of listings) add(p.locality, p.approx);
  for (const p of properties) add(p.locality, [p.lat, p.lng]);
  return new Map([...sums].map(([k, [a, b, n]]) => [k, [a / n, b / n]]));
}
export const cities = cityNames;
export const sorts = [
  ["recommended", "Recommended"],
  ["fast", "Fastest reply"],
  ["count", "Most listings"],
  ["experience", "Most experienced"],
  ["new", "Newest"],
];
export const budgetOptions = (mode) =>
  mode === "RENT"
    ? [
        ["0:20000", "Under 20k"],
        ["20000:50000", "20–50k"],
        ["50000:100000", "50k–1 L"],
        ["100000:Infinity", "1 L+"],
      ]
    : [
        ["0:5000000", "Under 50 L"],
        ["5000000:10000000", "50 L–1 Cr"],
        ["10000000:20000000", "1–2 Cr"],
        ["20000000:Infinity", "2 Cr+"],
      ];
export default function FinderFilterSheet({
  Modal,
  kind,
  f,
  set,
  reset,
  count,
  close,
  exiting = false,
  areas,
  languages,
  specialties,
}) {
  const [search, setSearch] = useState("");
  const [allAreas, setAllAreas] = useState(false);
  const [locating, setLocating] = useState(false);
  const [nearby, setNearby] = useState([]);
  const [locNote, setLocNote] = useState("");
  const start = useRef(null);
  const section = (
    key,
    title,
    options,
    multiple = false,
    radio = false,
    hint = "",
  ) => (
    <fieldset>
      <legend>
        {title}
        {hint && <small>{hint}</small>}
      </legend>
      <FinderChips
        label={title}
        options={options}
        value={f[key] || (multiple ? [] : "")}
        onChange={(value) => set(key, value)}
        multiple={multiple}
        radio={radio}
      />
    </fieldset>
  );
  // Service areas follow the chosen city, so the list stays short and relevant.
  const picked = Array.isArray(f.locality) ? f.locality : [];
  const cityAreas = f.city
    ? [
        ...new Set(
          agents
            .filter((a) => a.city === f.city)
            .flatMap((a) =>
              Array.isArray(a.serviceAreas) ? a.serviceAreas : [],
            ),
        ),
      ]
    : areas;
  const matching = [...new Set([...picked, ...cityAreas])].filter((x) =>
    x.toLowerCase().includes(search.toLowerCase()),
  );
  const shownAreas =
    allAreas || search || matching.length <= 10
      ? matching
      : matching.slice(0, 10);
  const toggleArea = (name) =>
    set(
      "locality",
      picked.includes(name)
        ? picked.filter((x) => x !== name)
        : [...picked, name],
    );
  const locate = () => {
    if (!navigator.geolocation) {
      setLocNote("Location isn’t available here. Search areas instead.");
      return;
    }
    setLocating(true);
    setLocNote("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const here = [pos.coords.latitude, pos.coords.longitude];
        const city = cityForLocation(here);
        const pool = city
          ? new Set(
              agents
                .filter((a) => a.city === city)
                .flatMap((a) => a.serviceAreas || []),
            )
          : new Set(areas);
        const centres = areaCentres();
        const closest = [...pool]
          .filter((name) => centres.has(name))
          .map((name) => ({
            name,
            km: distanceKm(here, centres.get(name)),
          }))
          .sort((a, b) => a.km - b.km)
          .slice(0, 3);
        if (city && city !== f.city) set("city", city);
        setNearby(closest);
        setLocNote(
          closest.length
            ? `Near you${city ? " in " + city : ""}`
            : "No service areas near you yet. Search areas instead.",
        );
      },
      () => {
        setLocating(false);
        setLocNote("Couldn’t get your location. Search areas instead.");
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  };
  const typed = search.trim().toLowerCase();
  const firstMatch = typed
    ? matching.find((x) => !picked.includes(x))
    : undefined;
  return (
    <div className="finder-sheet av-sheet">
      <Modal
        title={
          kind === "city" ? "City" : kind === "sort" ? "Sort agents" : "Filters"
        }
        onClose={close}
        motionKind="filter"
        exiting={exiting}
      >
        <div
          className="finder-drag-handle"
          aria-hidden="true"
          onPointerDown={(e) => {
            start.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            if (start.current !== null && e.clientY - start.current > 120)
              close();
            start.current = null;
          }}
        >
          <span />
        </div>
        <div className="finder-sheet-body">
          {kind === "sort" ? (
            <div
              className="av-sort-list"
              role="radiogroup"
              aria-label="Sort by"
            >
              {sorts.map(([value, label]) => {
                const on = (f.sort || "recommended") === value;
                return (
                  <button
                    type="button"
                    key={value}
                    role="radio"
                    aria-checked={on}
                    className={"av-sort-row follow-button" + (on ? " on" : "")}
                    onClick={() => {
                      set("sort", value);
                      close();
                    }}
                  >
                    {label}
                    {on && <Check size={18} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          ) : kind === "city" ? (
            section("city", "City", [["", "Any"], ...cities], false, true)
          ) : (
            <>
              {section("city", "City", [["", "Any"], ...cities])}
              <fieldset>
                <legend>
                  Service area
                  <small>{f.city ? "in " + f.city : "pick one or more"}</small>
                </legend>
                <div className="av-area-tools">
                  <label className="av-area-search">
                    <Search size={16} aria-hidden="true" />
                    <input
                      aria-label="Search service areas"
                      placeholder="Search areas"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && firstMatch) {
                          e.preventDefault();
                          toggleArea(firstMatch);
                          setSearch("");
                        }
                      }}
                    />
                    {search && (
                      <button
                        type="button"
                        aria-label="Clear area search"
                        onClick={() => setSearch("")}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    )}
                  </label>
                  <button
                    type="button"
                    className="av-locate follow-button"
                    onClick={locate}
                    disabled={locating}
                  >
                    <LocateFixed size={16} aria-hidden="true" />
                    {locating ? "Finding you…" : "Use my location"}
                  </button>
                </div>
                {locNote && (
                  <p className="av-near-note" role="status">
                    {locNote}
                  </p>
                )}
                {nearby.length > 0 && (
                  <div
                    className="av-near"
                    role="group"
                    aria-label="Areas near you"
                  >
                    {nearby.map(({ name, km }) => {
                      const on = picked.includes(name);
                      return (
                        <button
                          type="button"
                          key={name}
                          className={"av-near-chip" + (on ? " on" : "")}
                          aria-pressed={on}
                          onClick={() => toggleArea(name)}
                        >
                          {on ? null : <Plus size={14} aria-hidden="true" />}
                          {name}
                          <small>
                            {km < 1 ? "<1" : km.toFixed(km < 10 ? 1 : 0)} km
                          </small>
                        </button>
                      );
                    })}
                  </div>
                )}
                {typed && !matching.length && (
                  <p className="av-near-note">No areas match “{search}”.</p>
                )}
                <FinderChips
                  label="Service area"
                  options={shownAreas}
                  value={picked}
                  multiple
                  onChange={(v) => set("locality", v)}
                />
                {shownAreas.length < matching.length && (
                  <button
                    type="button"
                    className="av-more"
                    onClick={() => setAllAreas(true)}
                  >
                    Show all {matching.length} areas
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                )}
              </fieldset>
              <fieldset>
                <legend>
                  Budget
                  <small>
                    {f.mode === "RENT" ? "monthly rent" : "total price"}
                  </small>
                </legend>
                <FinderChips
                  label="Budget"
                  options={[
                    ["BUY", "Buy"],
                    ["RENT", "Rent"],
                  ]}
                  value={f.mode || "BUY"}
                  onChange={(v) => {
                    set("mode", v);
                    if (v !== f.mode) set("budget", "");
                  }}
                  radio
                />
                <FinderChips
                  label="Price range"
                  options={budgetOptions(f.mode)}
                  value={f.budget || ""}
                  onChange={(v) => set("budget", v === f.budget ? "" : v)}
                />
              </fieldset>
              {section("language", "Language", languages, true)}
              {section("specialty", "Specialty", specialties, true)}
              {section(
                "response",
                "Responds within",
                [
                  ["", "Any"],
                  ["60", "1 hour"],
                  ["240", "4 hours"],
                  ["1440", "1 day"],
                ],
                false,
                true,
              )}
              {section(
                "experience",
                "Experience",
                [
                  ["", "Any"],
                  ["3", "3+ yrs"],
                  ["5", "5+ yrs"],
                  ["10", "10+ yrs"],
                ],
                false,
                true,
              )}
              {section(
                "count",
                "Active listings",
                [
                  ["", "Any"],
                  ["1", "1+"],
                  ["5", "5+"],
                ],
                false,
                true,
              )}
              <label className="finder-switch av-switch">
                <span>
                  <b>Verified only</b>
                  <small>Agents with a verification flag</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={!!f.verified}
                  onChange={(e) => set("verified", e.target.checked)}
                />
              </label>
            </>
          )}
        </div>
        {kind !== "sort" && (
          <footer>
            <button type="button" className="av-clear" onClick={reset}>
              Clear all
            </button>
            <TapButton className="primary" disabled={!count} onClick={close}>
              {count
                ? `Show ${count} ${count === 1 ? "agent" : "agents"}`
                : "No agents match"}
            </TapButton>
          </footer>
        )}
      </Modal>
    </div>
  );
}
