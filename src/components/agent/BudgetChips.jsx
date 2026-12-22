import React from "react";
const budgetRanges = (mode) =>
  mode === "RENT"
    ? [
        [0, 15000, "Under ₹15k"],
        [15000, 30000, "₹15k–30k"],
        [30000, 50000, "₹30k–50k"],
        [50000, 0, "₹50k+"],
      ]
    : [
        [0, 5000000, "Under ₹50L"],
        [5000000, 10000000, "₹50L–1Cr"],
        [10000000, 20000000, "₹1–2Cr"],
        [20000000, 0, "₹2Cr+"],
      ];
export default function BudgetChips({ f, onChange, onCustom }) {
  return (
    <div className="chips" aria-label="Budget ranges">
      {budgetRanges(f.mode).map(([min, max, label]) => (
        <button
          key={label}
          className="chip"
          aria-pressed={f.min === min && f.max === max && f.unit === "total"}
          onClick={() => onChange({ ...f, min, max, unit: "total" })}
        >
          {label}
          {f.mode === "RENT" ? "/month" : ""}
        </button>
      ))}
      <button className="chip" onClick={onCustom}>
        Custom budget
      </button>
    </div>
  );
}
