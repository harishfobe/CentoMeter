import RemoveCard from "./components/RemoveCard";
import { todayInIndia } from "./lib/ownerVisits";
import { visitDates } from "./JourneyUX";
import { typeLabel } from "./PropertyTypes";
import { SLOTS } from "./components/SiteVisit";
import React, { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Pencil,
  Search,
  Trash2,
  User,
} from "lucide-react";
import "./styles/sheets.css";

/** Suffix-only price basis for legacy call sites ("/month"). Prefer listingPresentation.priceWithBasis. */
export const priceBasis = (p) => {
  if (p?.mode !== "RENT") return "";
  if (p.type === "PG") {
    return p.occupancy === "Private room" ? "/room/month" : "/bed/month";
  }
  return "/month";
};

/** Area basis noun only. Prefer listingPresentation.areaWithBasis for labelled amounts. */
export const areaBasis = (p) => {
  if (p?.type === "Land") return "plot area";
  if (p?.type === "Commercial") {
    if (p.mode === "RENT" && /land|plot/i.test(String(p.subtype || ""))) {
      return "plot area";
    }
    if (p.mode === "RENT" && p.carpetArea) return "carpet area";
    return "built-up area";
  }
  if (p?.type === "PG") return "room area";
  return "built-up area";
};
export function nearText(text, query) {
  const a = text.toLowerCase(),
    b = query.trim().toLowerCase();
  if (!b || a.includes(b)) return true;
  if (b.length < 4 || b.includes(" ")) return false;
  return a.split(/\W+/).some((word) => {
    if (Math.abs(word.length - b.length) > 1) return false;
    const rows = Array.from({ length: b.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= word.length; j++) rows[0][j] = j;
    for (let i = 1; i <= b.length; i++)
      for (let j = 1; j <= word.length; j++)
        rows[i][j] = Math.min(
          rows[i - 1][j] + 1,
          rows[i][j - 1] + 1,
          rows[i - 1][j - 1] + (b[i - 1] === word[j - 1] ? 0 : 1),
        );
    return rows[b.length][word.length] <= 1;
  });
}
export { distanceKm } from "./PropertyModel";
function SearchCard({ entry, onRename, onRemove, onOpen }) {
  const [editing, setEditing] = useState(false);
  const name = entry.name || `${entry.city} · ${entry.mode}`;
  const tags = [
    entry.query && entry.query !== entry.city ? entry.query : entry.city,
    entry.mode === "RENT" ? "Rent" : "Buy",
    typeLabel(entry.filters?.type || "All"),
    entry.bounds ? "Saved map area" : "Entire city",
  ].filter(Boolean);
  return (
    <article className="ss-card library-item">
      <div className="ss-top">
        <span className="ss-icon" aria-hidden="true">
          <Search size={18} />
        </span>
        {editing ? (
          <form
            className="ss-rename"
            onSubmit={(e) => {
              e.preventDefault();
              const next = String(
                new FormData(e.currentTarget).get("name") || "",
              ).trim();
              if (!next) return;
              onRename(next);
              setEditing(false);
            }}
          >
            <label className="sr-only" htmlFor={"ss-name-" + entry.id}>
              Search name
            </label>
            <input
              id={"ss-name-" + entry.id}
              name="name"
              required
              maxLength="70"
              defaultValue={name}
              autoFocus
            />
            <button type="submit" className="ss-save">
              Save
            </button>
          </form>
        ) : (
          <h3>{name}</h3>
        )}
        {!editing && (
          <div className="ss-tools">
            <button
              type="button"
              aria-label={"Rename " + name}
              onClick={() => setEditing(true)}
            >
              <Pencil size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={"Remove " + name}
              onClick={onRemove}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <ul className="ss-tags" aria-label="Search details">
        {tags.map((tag) => (
          <li key={tag}>{tag}</li>
        ))}
      </ul>
      <button
        className="primary ss-open"
        type="button"
        onClick={() => onOpen(entry)}
      >
        Show properties
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </article>
  );
}

export function SearchLibrary({ entries, onChange, onOpen }) {
  return (
    <div className="ss-list">
      {entries.length ? (
        entries.map((entry, i) => (
          <SearchCard
            key={entry.id || i}
            entry={entry}
            onRename={(name) =>
              onChange(entries.map((x, j) => (j === i ? { ...x, name } : x)))
            }
            onRemove={() => onChange(entries.filter((_, j) => j !== i))}
            onOpen={onOpen}
          />
        ))
      ) : (
        <div className="ss-empty">
          <span aria-hidden="true">
            <Search size={24} />
          </span>
          <b>No saved searches yet</b>
          <p>Tap the bookmark on the map or results to save a search.</p>
        </div>
      )}
      <p className="ss-note">Saved on this device.</p>
    </div>
  );
}
/** "2026-12-23" → "Wed, 23 Dec 2026"; anything else is shown as stored. */
function visitDay(value) {
  const day = new Date(value + "T00:00:00");
  return Number.isNaN(day.getTime())
    ? value
    : day.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}
export function Visits({
  items,
  onChange,
  onOpen,
  onRemove,
  onCancel,
  onReschedule,
}) {
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(null);
  // Live visits go to the server, so wait for its answer before closing.
  const send = async (id, task) => {
    setBusy(id);
    const done = await task();
    setBusy(null);
    if (done) setEditing(null);
  };
  const today = todayInIndia();
  const canChange = (a) =>
    a.date && a.status !== "Cancelled" && (!a.live || a.date >= today);
  return (
    <div className="form-stack">
      {items.length ? (
        items.map((a) => (
          <article className="library-item visit-request" key={a.id}>
            <div className={"vr-head" + (onRemove ? " rq-head" : "")}>
              {onRemove && (
                <RemoveCard title={a.title} onClick={() => onRemove(a)} />
              )}
              <h3>{a.title}</h3>
              <span className={"vr-status is-" + a.status.toLowerCase()}>
                {a.status}
              </span>
            </div>
            {a.date ? (
              <p className="vr-line">
                <CalendarDays size={16} aria-hidden="true" />
                {visitDay(a.date)} · {a.slot}
              </p>
            ) : (
              <p className="vr-line">{a.kind}</p>
            )}
            {(a.person || a.method) && (
              <p className="vr-line">
                <User size={16} aria-hidden="true" />
                {[a.person, a.method && "Contact by " + a.method]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <div className="vr-actions">
              {onOpen && !a.gone && (
                <button type="button" onClick={() => onOpen(a)}>
                  View property
                </button>
              )}
              {canChange(a) && (
                <>
                  <button
                    type="button"
                    disabled={busy === a.id}
                    hidden={a.gone}
                    onClick={() => setEditing(a.id)}
                  >
                    Reschedule
                  </button>
                  {!a.live && a.status !== "Confirmed" && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange(
                          items.map((x) =>
                            x.id === a.id ? { ...x, status: "Confirmed" } : x,
                          ),
                        )
                      }
                    >
                      Mark as confirmed
                    </button>
                  )}
                  <button
                    type="button"
                    className="is-danger"
                    hidden={a.status === "Declined"}
                    disabled={busy === a.id}
                    onClick={() => {
                      if (a.live) return void send(a.id, () => onCancel(a));
                      setEditing(null);
                      onChange(
                        items.map((x) =>
                          x.id === a.id ? { ...x, status: "Cancelled" } : x,
                        ),
                      );
                    }}
                  >
                    Cancel request
                  </button>
                </>
              )}
            </div>
            {editing === a.id && (
              <form
                className="form-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (a.live)
                    return void send(a.id, () =>
                      onReschedule(a, {
                        date: String(f.get("date") || ""),
                        slot: String(f.get("slot") || ""),
                      }),
                    );
                  onChange(
                    items.map((x) =>
                      x.id === a.id
                        ? {
                            ...x,
                            date: f.get("date"),
                            slot: f.get("slot"),
                            status: "Rescheduled",
                          }
                        : x,
                    ),
                  );
                  setEditing(null);
                }}
              >
                <label>
                  New date
                  <input
                    name="date"
                    type="date"
                    required
                    min={visitDates()[0].value}
                    defaultValue={a.date}
                  />
                </label>
                <label>
                  New time
                  <select name="slot" defaultValue={a.slot}>
                    {[...new Set([...SLOTS, a.slot].filter(Boolean))].map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                </label>
                <button className="primary" disabled={busy === a.id}>
                  {a.live ? "Send new time" : "Save new time"}
                </button>
              </form>
            )}
            <p className="fine-print">
              {a.live
                ? "The lister sees your changes in their visit requests."
                : "Saved on this device only. The lister is not notified."}
            </p>
          </article>
        ))
      ) : (
        <p>No visit requests yet. Book a visit from any property page.</p>
      )}
    </div>
  );
}
