import React, { useState } from "react";
import RemoveCard from "./components/RemoveCard";
import PhoneInput from "./components/PhoneInput";
import { LockKeyhole } from "lucide-react";
import { indianMobile } from "./PropertyModel";
import {
  accessStatus,
  isLocationLocked,
  requestFor,
} from "./lib/locationAccess";
export function LocationGate({ p, requests, onRequest }) {
  if (!isLocationLocked(p, requests)) return null;
  const status = accessStatus(requestFor(requests, p.id));
  const place = [p.locality, p.city].filter(Boolean).join(", ");
  const step = status === "requested" ? 2 : status === "approved" ? 3 : 1;
  return (
    <section className="location-gate lg2">
      <div className="lg2-map" aria-hidden="true">
        <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="190" fill="#eef1ea" />
          <path
            d="M-10 150 C 60 120, 110 175, 190 140 S 320 120, 380 150"
            fill="none"
            stroke="#cfe3f3"
            strokeWidth="16"
          />
          <rect x="18" y="16" width="70" height="44" rx="6" fill="#e2e7dc" />
          <rect x="104" y="16" width="56" height="44" rx="6" fill="#e2e7dc" />
          <rect x="250" y="20" width="88" height="40" rx="6" fill="#dbe9d2" />
          <rect x="18" y="78" width="52" height="40" rx="6" fill="#e2e7dc" />
          <rect x="196" y="78" width="60" height="42" rx="6" fill="#e2e7dc" />
          <rect x="276" y="78" width="66" height="42" rx="6" fill="#e2e7dc" />
          <path
            d="M0 68 H360 M94 0 V190 M180 0 V128 M266 0 V190 M0 126 H360"
            stroke="#fff"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M0 68 H360 M94 0 V190 M180 0 V128 M266 0 V190 M0 126 H360"
            stroke="#f6f2e8"
            strokeWidth="2"
            strokeDasharray="6 8"
          />
        </svg>
        <span className="lg2-area" />
        <span className="lg2-pin">
          <LockKeyhole size={18} />
        </span>
        {place ? <span className="lg2-place">Somewhere in {place}</span> : null}
      </div>
      <div className="lg2-body">
        <h3>Exact location is private</h3>
        <p>
          {p.privacy?.mode === "radius"
            ? "The map shows an approximate area."
            : "This listing has no public map pin."}{" "}
          Request the location from the agent.
        </p>
        <ol className="lg2-steps">
          {["Request access", "Agent approves", "See exact pin"].map(
            (label, i) => (
              <li key={label} className={i + 1 <= step ? "is-on" : ""}>
                <b>{i + 1}</b>
                {label}
              </li>
            ),
          )}
        </ol>
        <div className="lg2-row">
          <span className={"request-status status-" + status}>
            {status === "unrequested"
              ? "Location locked"
              : status.charAt(0).toUpperCase() + status.slice(1)}
          </span>
          <button
            className="primary"
            disabled={status === "requested"}
            onClick={() => onRequest(p)}
          >
            {status === "requested"
              ? "Request pending"
              : status === "declined"
                ? "Request again"
                : "Request location"}
          </button>
        </div>
      </div>
    </section>
  );
}
export function LocationRequestForm({ p, profile, onSubmit }) {
  const [name, setName] = useState(profile.name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  return (
    <form
      className="form-stack location-request-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (sending) return;
        const mobile = indianMobile(phone);
        if (!name.trim() || !mobile) {
          setError("Enter your name and a valid phone number.");
          return;
        }
        setSending(true);
        onSubmit({ name: name.trim(), phone: mobile });
      }}
    >
      <p>{p.title}</p>
      <label>
        Name
        <input
          name="name"
          required
          maxLength="80"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
        />
      </label>
      <label>
        Phone
        <PhoneInput
          name="phone"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <p className="fine-print">The agent approves access for each listing.</p>
      <button className="primary" type="submit" disabled={sending}>
        {sending ? "Sending request…" : "Send location request"}
      </button>
    </form>
  );
}
export function LocationRequests({ requests, items, onOpen, onRemove }) {
  return (
    <div className="location-requests">
      {requests.map((r) => {
        const p = items.find((p) => p.id === r.propertyId);
        return (
          <article className="request-card" key={r.id}>
            <div className={onRemove ? "rq-head" : undefined}>
              {onRemove && (
                <RemoveCard title={p?.title} onClick={() => onRemove(r)} />
              )}
              <strong>{p?.title || "Listing unavailable"}</strong>
              <span className={"request-status status-" + accessStatus(r)}>
                {accessStatus(r)}
              </span>
            </div>
            <p>
              {r.source === "ig" ? "Instagram link" : "CentoMeter"} ·{" "}
              {new Date(r.createdAt).toLocaleDateString("en-IN")}
            </p>
            {r.expiresAt && (
              <small>
                Access ends {new Date(r.expiresAt).toLocaleString("en-IN")}
              </small>
            )}
            {p && (
              <button className="secondary" onClick={() => onOpen(p)}>
                View listing
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
