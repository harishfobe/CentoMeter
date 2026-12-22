import React, { useMemo, useState } from "react";
import { LocateFixed, Minus, Plus, Search, X } from "lucide-react";
import { cities, cityNames } from "../../data/cities";
import { agents, listings } from "../../lib/agents";
import { properties } from "../../lib/catalog";
import { saveAgentDetails } from "../../lib/agentProfile";
import { notifyAgent } from "../../lib/agentStore";
import { cityForLocation, distanceKm, indianMobile } from "../../PropertyModel";
import "../../styles/agent-details.css";

const LANGUAGES = [
  "English",
  "Tamil",
  "Hindi",
  "Telugu",
  "Kannada",
  "Malayalam",
  "Marathi",
  "Bengali",
  "Gujarati",
  "Urdu",
];
const SPECIALTIES = [
  "Apartments",
  "Villas",
  "Houses",
  "Plots",
  "Commercial",
  "Rentals",
  "PG",
];
const BIO_MAX = 280;

const list = (value) => (Array.isArray(value) ? value : []);
const toggle = (items, item) =>
  items.includes(item) ? items.filter((x) => x !== item) : [...items, item];
// Demo numbers are stored masked ("98xxxxxx01"); start those empty.
const realNumber = (value) => (/x/i.test(String(value || "")) ? "" : value);

/** Known areas in a city: the city's localities, other agents' areas, listings. */
function areasFor(city) {
  const known = cities.find((c) => c.name === city);
  return [
    ...new Set([
      ...list(known?.localities),
      ...agents
        .filter((a) => a.city === city)
        .flatMap((a) => list(a.serviceAreas)),
      ...[...listings, ...properties]
        .filter((p) => p.city === city)
        .map((p) => p.locality),
    ]),
  ].filter(Boolean);
}

/** Centre of each area, from the listings in it. */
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

function Chips({ label, options, value, onToggle }) {
  return (
    <div className="adx-chips" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          type="button"
          key={option}
          aria-pressed={value.includes(option)}
          onClick={() => onToggle(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

export default function AgentDetailsSheet({ agent, Modal, onClose }) {
  const [city, setCity] = useState(agent.city || cityNames[0]);
  const [areas, setAreas] = useState(list(agent.serviceAreas));
  const [years, setYears] = useState(Number(agent.experienceYears) || 0);
  const [languages, setLanguages] = useState(list(agent.languages));
  const [specialties, setSpecialties] = useState(list(agent.specialties));
  const [bio, setBio] = useState(agent.bio || "");
  const [whatsapp, setWhatsapp] = useState(realNumber(agent.whatsapp) || "");
  const [search, setSearch] = useState("");
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const known = useMemo(() => areasFor(city), [city]);
  const typed = search.trim();
  const suggestions = known
    .filter(
      (x) =>
        !areas.includes(x) && x.toLowerCase().includes(typed.toLowerCase()),
    )
    .slice(0, typed ? 8 : 10);
  const canAddTyped =
    typed.length > 1 &&
    !known.some((x) => x.toLowerCase() === typed.toLowerCase()) &&
    !areas.some((x) => x.toLowerCase() === typed.toLowerCase());

  const addArea = (name) => {
    setAreas((current) =>
      current.includes(name) ? current : [...current, name],
    );
    setSearch("");
    setError("");
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setNote("Location isn’t available here. Search areas instead.");
      return;
    }
    setLocating(true);
    setNote("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const here = [pos.coords.latitude, pos.coords.longitude];
        const found = cityForLocation(here);
        const target = found || city;
        if (found && found !== city) setCity(found);
        const centres = areaCentres();
        const closest = areasFor(target)
          .filter((name) => centres.has(name))
          .map((name) => ({ name, km: distanceKm(here, centres.get(name)) }))
          .sort((a, b) => a.km - b.km)
          .slice(0, 3)
          .map((x) => x.name);
        if (closest.length) {
          setAreas((current) => [...new Set([...current, ...closest])]);
          setNote(`Added areas near you in ${target}`);
        } else setNote("No areas found near you. Search areas instead.");
      },
      () => {
        setLocating(false);
        setNote("Couldn’t get your location. Search areas instead.");
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  };

  const save = async (e) => {
    e.preventDefault();
    if (!areas.length) return setError("Add at least one service area.");
    if (!languages.length) return setError("Choose at least one language.");
    const phone = whatsapp.trim() ? indianMobile(whatsapp) : "";
    if (whatsapp.trim() && !phone)
      return setError("Enter a valid 10-digit WhatsApp number.");
    setSaving(true);
    try {
      await saveAgentDetails(agent, {
        city,
        serviceAreas: areas,
        experienceYears: years,
        languages,
        specialties,
        bio: bio.trim(),
        // Keep a masked demo number unless a new one is typed.
        ...(phone
          ? { whatsapp: phone }
          : realNumber(agent.whatsapp)
            ? { whatsapp: "" }
            : {}),
      });
      notifyAgent("Agent profile updated");
      onClose();
    } catch (err) {
      setError(err?.message || "Could not save your agent profile.");
      setSaving(false);
    }
  };

  return (
    <Modal title="Edit agent details" onClose={onClose}>
      <form className="adx" onSubmit={save}>
        <section>
          <h3>City</h3>
          <Chips
            label="City"
            options={cityNames}
            value={[city]}
            onToggle={(next) => {
              if (next === city) return;
              setCity(next);
              setAreas([]);
              setNote("");
            }}
          />
        </section>

        <section>
          <h3>
            Service areas
            <small>Where you show and sell properties</small>
          </h3>
          {areas.length > 0 && (
            <ul className="adx-picked" aria-label="Your service areas">
              {areas.map((name) => (
                <li key={name}>
                  {name}
                  <button
                    type="button"
                    aria-label={"Remove " + name}
                    onClick={() => setAreas((a) => a.filter((x) => x !== name))}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="adx-find">
            <label className="adx-search">
              <Search size={16} aria-hidden="true" />
              <input
                value={search}
                aria-label="Search service areas"
                placeholder={`Search areas in ${city}`}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  if (suggestions[0]) addArea(suggestions[0]);
                  else if (canAddTyped) addArea(typed);
                }}
              />
            </label>
            <button
              type="button"
              className="adx-locate"
              disabled={locating}
              onClick={locate}
            >
              <LocateFixed size={16} aria-hidden="true" />
              {locating ? "Finding…" : "Near me"}
            </button>
          </div>
          {note && <p className="adx-note">{note}</p>}
          <div className="adx-suggest">
            {suggestions.map((name) => (
              <button type="button" key={name} onClick={() => addArea(name)}>
                <Plus size={13} aria-hidden="true" />
                {name}
              </button>
            ))}
            {canAddTyped && (
              <button
                type="button"
                className="is-new"
                onClick={() => addArea(typed)}
              >
                <Plus size={13} aria-hidden="true" />
                Add “{typed}”
              </button>
            )}
          </div>
        </section>

        <section>
          <h3>Experience</h3>
          <div className="adx-years">
            <button
              type="button"
              aria-label="Less experience"
              disabled={years <= 0}
              onClick={() => setYears((y) => Math.max(0, y - 1))}
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <output aria-live="polite" aria-label="Years of experience">
              <b>{years}</b> {years === 1 ? "year" : "years"}
            </output>
            <button
              type="button"
              aria-label="More experience"
              disabled={years >= 50}
              onClick={() => setYears((y) => Math.min(50, y + 1))}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        </section>

        <section>
          <h3>
            Languages you speak
            <small>Buyers can filter agents by language</small>
          </h3>
          <Chips
            label="Languages"
            options={[...new Set([...LANGUAGES, ...languages])]}
            value={languages}
            onToggle={(x) => {
              setLanguages((l) => toggle(l, x));
              setError("");
            }}
          />
        </section>

        <section>
          <h3>Specialties</h3>
          <Chips
            label="Specialties"
            options={[...new Set([...SPECIALTIES, ...specialties])]}
            value={specialties}
            onToggle={(x) => setSpecialties((l) => toggle(l, x))}
          />
        </section>

        <section>
          <h3>About you</h3>
          <label className="adx-field">
            <textarea
              aria-label="About you"
              rows={3}
              maxLength={BIO_MAX}
              value={bio}
              placeholder="What buyers should know about how you work"
              onChange={(e) => setBio(e.target.value)}
            />
            <small>
              {bio.length}/{BIO_MAX}
            </small>
          </label>
        </section>

        <section>
          <h3>WhatsApp number</h3>
          <label className="adx-phone">
            <span aria-hidden="true">+91</span>
            <input
              type="tel"
              inputMode="tel"
              aria-label="WhatsApp number"
              placeholder="10-digit mobile number"
              value={whatsapp}
              onChange={(e) => {
                setWhatsapp(e.target.value);
                setError("");
              }}
            />
          </label>
        </section>

        <div className="adx-bar">
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="primary" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save details"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
