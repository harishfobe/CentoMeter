import React, { useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { galleryPhotos } from "../Discovery";
import { bigPrice, headline } from "../lib/listingSummary";
import "../styles/site-visit.css";

const SLOTS = [
  "10:00 AM",
  "11:30 AM",
  "1:00 PM",
  "3:00 PM",
  "4:30 PM",
  "6:00 PM",
];
const METHODS = [
  ["WhatsApp", "WhatsApp", MessageCircle],
  ["Phone", "Call", Phone],
  ["Email", "Email", Mail],
];

const iso = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const fromIso = (v) => {
  const [y, m, d] = String(v).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const longDate = (v) =>
  fromIso(v).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/** Next ten days, starting from the first allowed visit date. */
function nextDays(first) {
  const start = fromIso(first);
  return Array.from({ length: 10 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return {
      value: iso(d),
      week: d.toLocaleDateString("en-IN", { weekday: "short" }),
      day: d.getDate(),
      month: d.toLocaleDateString("en-IN", { month: "short" }),
      weekend: d.getDay() === 0 || d.getDay() === 6,
    };
  });
}

function PropertySummary({ p }) {
  const photo = galleryPhotos(p)[0];
  return (
    <div className="sv-property">
      <img src={photo} width="72" height="72" alt="" />
      <div>
        <b>{bigPrice(p)}</b>
        <span>{headline(p)}</span>
        <small>
          <MapPin size={12} aria-hidden="true" />
          {[p.locality, p.city].filter(Boolean).join(", ")}
        </small>
      </div>
    </div>
  );
}

export function SiteVisitForm({
  p,
  profile,
  live,
  firstDate,
  date,
  onDate,
  sending,
  error,
  onClearError,
  onSubmit,
}) {
  const days = useMemo(() => nextDays(firstDate), [firstDate]);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [method, setMethod] = useState("WhatsApp");
  const inRow = days.some((d) => d.value === date);
  return (
    <form className="sv-form" onSubmit={onSubmit}>
      <PropertySummary p={p} />

      <section className="sv-step" aria-labelledby="sv-day">
        <h3 id="sv-day">
          <CalendarDays size={17} aria-hidden="true" />
          Pick a day
        </h3>
        <div className="sv-days" role="group" aria-label="Quick visit dates">
          {days.map((d) => (
            <button
              type="button"
              key={d.value}
              className={d.weekend ? "is-weekend" : ""}
              aria-pressed={date === d.value}
              aria-label={longDate(d.value)}
              onClick={() => onDate(d.value)}
            >
              <small>{d.week}</small>
              <b>{d.day}</b>
              <small>{d.month}</small>
            </button>
          ))}
          <label className={"sv-more" + (inRow ? "" : " is-on")}>
            <small>More</small>
            <CalendarDays size={18} aria-hidden="true" />
            <small>dates</small>
            <input
              name="date"
              aria-label="Preferred visit date"
              type="date"
              required
              min={firstDate}
              value={date}
              onChange={(e) => onDate(e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="sv-step" aria-labelledby="sv-time">
        <h3 id="sv-time">
          <Clock3 size={17} aria-hidden="true" />
          Pick a time
        </h3>
        <div
          className="sv-slots"
          role="radiogroup"
          aria-label="Visit time (IST)"
        >
          {SLOTS.map((s) => (
            <button
              type="button"
              role="radio"
              key={s}
              aria-checked={slot === s}
              onClick={() => setSlot(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <input type="hidden" name="slot" value={slot} readOnly />
      </section>

      <section className="sv-step" aria-labelledby="sv-you">
        <h3 id="sv-you">Your details</h3>
        <div className="sv-fields">
          <label>
            Name
            <input
              name="name"
              required
              defaultValue={profile?.name}
              maxLength={80}
              autoComplete="name"
              placeholder="Your name"
            />
          </label>
          <label>
            Phone / WhatsApp
            <span className="sv-phone">
              <span aria-hidden="true">+91</span>
              <input
                name="phone"
                type="tel"
                inputMode="tel"
                required
                autoComplete="tel"
                placeholder="10-digit mobile number"
                onChange={onClearError}
              />
            </span>
          </label>
          <label>
            <span className="sv-label-text">
              Email <em>(optional)</em>
            </span>
            <input
              name="email"
              type="email"
              defaultValue={profile?.email}
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
        </div>
        <p className="sv-label">How should they reach you?</p>
        <div
          className="sv-methods"
          role="radiogroup"
          aria-label="Preferred contact"
        >
          {METHODS.map(([value, label, Icon]) => (
            <button
              type="button"
              role="radio"
              key={value}
              aria-checked={method === value}
              onClick={() => setMethod(value)}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <input type="hidden" name="method" value={method} readOnly />
      </section>

      <p className="sv-note">
        {live
          ? "Your details are shared with this listing’s contact only."
          : "Preview only: use placeholder details. Nothing is sent."}
      </p>

      <div className="sv-bar">
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <p className="sv-chosen">
          <CalendarDays size={15} aria-hidden="true" />
          {date ? longDate(date) : "Choose a day"} · {slot}
        </p>
        <button className="primary" type="submit" disabled={sending}>
          {sending
            ? "Sending request…"
            : live
              ? "Send visit request"
              : "Preview visit request"}
        </button>
      </div>
    </form>
  );
}

export function SiteVisitSent({ p, live, visit, onDone }) {
  return (
    <div className="sv-sent">
      <span className="sv-sent-icon">
        <CheckCircle2 size={34} aria-hidden="true" />
      </span>
      <h3>{live ? "Visit request sent" : "Visit request recorded"}</h3>
      <p>
        {live
          ? "The lister will confirm the visit with you directly."
          : "No appointment was booked and no message was sent."}
      </p>
      <div className="sv-ticket">
        <PropertySummary p={p} />
        {visit ? (
          <dl>
            <div>
              <dt>Day</dt>
              <dd>{longDate(visit.date)}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{visit.slot}</dd>
            </div>
            <div>
              <dt>Contact by</dt>
              <dd>{visit.method === "Phone" ? "Call" : visit.method}</dd>
            </div>
          </dl>
        ) : null}
      </div>
      <button className="primary" onClick={onDone}>
        Done
      </button>
    </div>
  );
}
