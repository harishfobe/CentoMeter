import React, { useState } from "react";
import { money, hasValue, emiPayment } from "./PropertyModel";
const optionalFields = [
  ["reraNumber", "RERA number", "text"],
  ["possessionStatus", "Possession status", "text"],
  ["propertyAge", "Property age (years)", "number"],
  ["totalFloors", "Total floors", "number"],
  ["parking", "Parking", "text"],
  ["ownershipType", "Ownership type", "text"],
  ["postedAt", "Posted date", "date"],
];
export function OptionalListingFields({ data, set, hideFields = [] }) {
  const houseVilla = data.type === "Villa" || data.type === "Independent House";
  const fields = optionalFields.filter(
    ([key]) => !(houseVilla && key === "parking") && !hideFields.includes(key),
  );
  return (
    <details className="advanced-filters">
      <summary>Additional property details (optional)</summary>
      <div className="form-columns">
        {fields.map(([key, label, type]) => (
          <label key={key}>
            {label}
            <input
              type={type}
              min={
                key === "totalFloors" ? 1 : type === "number" ? 0 : undefined
              }
              value={
                type === "date"
                  ? String(data[key] || "").slice(0, 10)
                  : (data[key] ?? "")
              }
              placeholder="Optional"
              onChange={(e) => set(key, e.target.value)}
            />
          </label>
        ))}
      </div>
    </details>
  );
}
export function OptionalPropertyDetails({ p }) {
  const date = Date.parse(p.postedAt || "");
  const houseVilla = p.type === "Villa" || p.type === "Independent House";
  const fields = [
    ["RERA number", p.reraNumber],
    ["Possession", p.possessionStatus],
    [
      "Property age",
      hasValue(p.propertyAge)
        ? Number(p.propertyAge) === 0
          ? "New property"
          : p.propertyAge + " years"
        : null,
    ],
    ["Total floors", p.totalFloors],
    houseVilla
      ? [
          "Car parking",
          (() => {
            const counted = Number(p.carParking ?? p.parkingSpaces);
            if (Number.isFinite(counted) && counted >= 0) {
              return counted === 1 ? "1 car" : `${counted} cars`;
            }
            const match = String(p.parking ?? "").match(/(\d+)/);
            if (!match) return hasValue(p.parking) ? p.parking : null;
            const cars = Number(match[1]);
            return cars === 1 ? "1 car" : `${cars} cars`;
          })(),
        ]
      : ["Parking", p.parking],
    ["Ownership", p.ownershipType],
    [
      "Posted",
      Number.isFinite(date)
        ? new Date(date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : null,
    ],
    [
      "Price per sq ft",
      Number(p.area) > 0
        ? money(Number(p.price) / Number(p.area)) +
          (p.mode === "RENT" ? "/month" : "")
        : null,
    ],
  ].filter(([, value]) => hasValue(value));
  return fields.length ? (
    <div className="property-facts">
      {fields.map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  ) : null;
}
/** EMI is a purchase affordability tool — never show it on rent listings. */
export function showsEmi(p) {
  return p?.mode === "BUY";
}

function EmiSlider({ label, value, min, max, step, display, onChange }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="emi2-slider">
      <span className="emi2-slider-top">
        <span>{label}</span>
        <b>{display}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ "--emi-fill": pct + "%" }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function EmiCalculator({ p }) {
  const price = Number(p?.price) || 0;
  const [down, setDown] = useState(20),
    [rate, setRate] = useState(9),
    [years, setYears] = useState(20);
  if (!showsEmi(p)) return null;
  const loan = Math.round(price * (1 - down / 100));
  const monthly = emiPayment(loan, rate, years) || 0;
  const total = monthly * years * 12;
  const interest = Math.max(0, total - loan);
  const principalShare = total > 0 ? (loan / total) * 100 : 0;
  return (
    <section className="cost-breakdown emi2" aria-label="EMI calculator">
      <h2>EMI calculator</h2>
      <div className="emi2-result">
        <small>Estimated monthly EMI</small>
        <strong aria-live="polite">
          {money(Math.round(monthly))}
          <span>/month</span>
        </strong>
        <div
          className="emi2-bar"
          role="img"
          aria-label={`Principal ${Math.round(principalShare)}%, interest ${Math.round(100 - principalShare)}%`}
        >
          <i style={{ width: principalShare + "%" }} />
        </div>
        <dl className="emi2-split">
          <div>
            <dt>
              <i className="emi2-dot is-principal" aria-hidden="true" />
              Loan amount
            </dt>
            <dd>{money(loan)}</dd>
          </div>
          <div>
            <dt>
              <i className="emi2-dot is-interest" aria-hidden="true" />
              Total interest
            </dt>
            <dd>{money(Math.round(interest))}</dd>
          </div>
          <div>
            <dt>Total payable</dt>
            <dd>{money(Math.round(total))}</dd>
          </div>
        </dl>
      </div>
      <div className="emi2-controls">
        <EmiSlider
          label="Down payment"
          value={down}
          min={0}
          max={90}
          step={5}
          display={`${down}% · ${money(Math.round((price * down) / 100))}`}
          onChange={setDown}
        />
        <EmiSlider
          label="Interest rate"
          value={rate}
          min={6}
          max={15}
          step={0.1}
          display={`${rate.toFixed(1)}%`}
          onChange={setRate}
        />
        <EmiSlider
          label="Loan tenure"
          value={years}
          min={5}
          max={30}
          step={1}
          display={`${years} years`}
          onChange={setYears}
        />
      </div>
      <small className="emi2-note">
        Estimate only. Fees and insurance are not included, and lender terms may
        differ.
      </small>
    </section>
  );
}
