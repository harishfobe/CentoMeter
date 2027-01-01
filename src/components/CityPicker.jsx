import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  LocateFixed,
  Search,
  X,
} from "lucide-react";
import useOverlayBack from "../OverlayHistory";
import { LeaveBox } from "../lib/appMotion";
import { addCity, cityNames } from "../data/cities";
import { loadIndia, nearestCity, searchCities } from "../lib/indiaCities";
import CityArt from "./CityArt";
import "../styles/city-picker.css";

const POPULAR = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Kolkata",
  "Ahmedabad",
  "Kochi",
  "Jaipur",
  "Lucknow",
  "Chandigarh",
  "Mysuru",
];
const places = (count) => `${count} ${count === 1 ? "property" : "properties"}`;

/** Full-screen page to choose any city in India, opened from the city name. */
export default function CityPicker({
  city,
  title,
  counts = {},
  onPick,
  onClose,
}) {
  const page = useRef(null);
  const [india, setIndia] = useState(null);
  const [failed, setFailed] = useState(false);
  const [term, setTerm] = useState("");
  const [openState, setOpenState] = useState("");
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState("");
  const close = useRef(onClose);
  close.current = onClose;
  useOverlayBack(true, () => close.current());

  const mounted = useRef(true);
  const load = () => {
    setFailed(false);
    loadIndia().then(
      (list) => mounted.current && setIndia(list),
      () => mounted.current && setFailed(true),
    );
  };
  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    page.current?.querySelector("h1")?.focus({ preventScroll: true });
    const key = (e) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab") return;
      const stops = [...page.current.querySelectorAll("button, input")];
      const edge = e.shiftKey ? stops[0] : stops.at(-1);
      if (
        document.activeElement === edge ||
        !page.current.contains(document.activeElement)
      ) {
        e.preventDefault();
        (e.shiftKey ? stops.at(-1) : stops[0]).focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", key);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  const states = useMemo(() => {
    const groups = new Map();
    for (const c of india || [])
      groups.set(c.state, [...(groups.get(c.state) || []), c]);
    return [...groups];
  }, [india]);
  const found = useMemo(
    () => (india ? searchCities(india, term) : []),
    [india, term],
  );
  const searching = term.trim().length > 0;

  const pick = (name) => {
    const known = india?.find((c) => c.name === name);
    if (known) addCity(name, known.center, true);
    if (name !== city) onPick(name);
    onClose();
  };
  const locate = () => {
    setNotice("");
    if (!navigator.geolocation) {
      setNotice("Location is not available here. Choose a city below.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const list = await loadIndia().catch(() => []);
        if (!mounted.current) return;
        setLocating(false);
        const name = nearestCity(list, [coords.latitude, coords.longitude]);
        if (!name) {
          setNotice("We could not find a city near you. Choose one below.");
          return;
        }
        const place = list.find((c) => c.name === name);
        if (place) addCity(name, place.center, true);
        if (name !== city) onPick(name);
        onClose();
      },
      () => {
        if (!mounted.current) return;
        setLocating(false);
        setNotice("Allow location access, or choose a city below.");
      },
      { timeout: 12000, maximumAge: 300000 },
    );
  };

  const row = (c, withState) => (
    <li key={c.name}>
      <button
        type="button"
        className="city-row"
        aria-current={c.name === city || undefined}
        onClick={() => pick(c.name)}
      >
        <span>
          <b>{c.name.replace(/ \(.*\)$/, "")}</b>
          {withState && <small>{c.state}</small>}
        </span>
        {counts[c.name] > 0 && <em>{places(counts[c.name])}</em>}
        {c.name === city && <Check size={16} aria-hidden="true" />}
      </button>
    </li>
  );
  const withHomes = [
    ...new Set([
      ...cityNames,
      ...Object.keys(counts).sort((a, b) => counts[b] - counts[a]),
    ]),
  ].filter((name) => name !== city && counts[name] > 0);
  const popular = POPULAR.filter(
    (name) => name !== city && !withHomes.includes(name),
  );

  return createPortal(
    <LeaveBox
      kind="toast"
      className="city-page"
      role="dialog"
      aria-modal="true"
      aria-label="Choose a city"
    >
      <div className="city-wrap" ref={page}>
        <button
          type="button"
          className="city-back"
          aria-label="Back"
          onClick={onClose}
        >
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <h1 tabIndex={-1}>{title}</h1>
        <p className="city-sub">Any city or town in India</p>

        <div className="city-search" role="search">
          <Search size={19} aria-hidden="true" />
          <input
            aria-label="Search city"
            placeholder="Search city or state"
            autoComplete="off"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && found[0]) pick(found[0].name);
            }}
          />
          {searching && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setTerm("")}
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        {failed && (
          <p className="city-notice" role="alert">
            The full city list did not load.{" "}
            <button type="button" className="city-retry" onClick={load}>
              Try again
            </button>
          </p>
        )}

        {searching ? (
          <>
            {found.length > 0 ? (
              <ul className="city-list" aria-label="Cities found">
                {found.map((c) => row(c, true))}
              </ul>
            ) : (
              india && (
                <p className="city-none" role="status">
                  No city called “{term.trim()}”. Check the spelling, or pick
                  the nearest town.
                </p>
              )
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className="city-locate"
              disabled={locating}
              onClick={locate}
            >
              <i>
                <LocateFixed size={18} aria-hidden="true" />
              </i>
              {locating ? "Finding your city…" : "Use my current location"}
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <p className="city-notice" role="status">
              {notice}
            </p>

            <h2>Your city</h2>
            <button
              type="button"
              className="city-now"
              aria-label={`${city}, selected`}
              onClick={onClose}
            >
              <CityArt name={city} />
              <span>
                <b>{city}</b>
                {counts[city] > 0 && <small>{places(counts[city])}</small>}
              </span>
              <i>
                <Check size={16} strokeWidth={2.6} aria-hidden="true" />
              </i>
            </button>

            {withHomes.length > 0 && (
              <>
                <h2>Cities with properties</h2>
                <ul className="city-grid">
                  {withHomes.map((name) => (
                    <li key={name}>
                      <button type="button" onClick={() => pick(name)}>
                        <CityArt name={name} />
                        <b>{name}</b>
                        <small>{places(counts[name])}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {india && (
              <>
                <h2>Popular cities</h2>
                <div className="city-chips">
                  {popular.map((name) => (
                    <button type="button" key={name} onClick={() => pick(name)}>
                      {name}
                    </button>
                  ))}
                </div>

                <h2>All cities by state</h2>
                <div className="city-states">
                  {states.map(([state, list]) => {
                    const open = openState === state;
                    return (
                      <div key={state}>
                        <button
                          type="button"
                          className="city-state"
                          aria-expanded={open}
                          onClick={() => setOpenState(open ? "" : state)}
                        >
                          <b>{state}</b>
                          <small>{list.length}</small>
                          <ChevronDown size={18} aria-hidden="true" />
                        </button>
                        {open && (
                          <ul aria-label={`Cities in ${state}`}>
                            {list.map((c) => row(c, false))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="city-credit">City list from GeoNames</p>
              </>
            )}
          </>
        )}
      </div>
    </LeaveBox>,
    document.body,
  );
}
