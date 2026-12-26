import React from "react";
import { money } from "../../PropertyModel";
import { statusLabel } from "../../lib/agents";
export default function CompareTable({ items, onClear }) {
  return (
    <details className="agent-compare">
      <summary>
        <b>Compare {items.length} of 3</b>
        <small>
          {items.length === 1 ? "Add one more to compare" : "Tap to see them"}
        </small>
      </summary>
      <div className="agent-compare-scroll">
        <table>
          <caption>Property comparison</caption>
          <thead>
            <tr>
              <th scope="col">Feature</th>
              {items.map((p) => (
                <th scope="col" key={p.id}>
                  {p.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              [
                "Price",
                (p) => money(p.price) + (p.mode === "RENT" ? "/month" : ""),
              ],
              ["Area", (p) => p.area.toLocaleString("en-IN") + " sq ft"],
              [
                "Price per sq ft",
                (p) =>
                  p.area > 0
                    ? money(Math.round(p.price / p.area))
                    : "Not specified",
              ],
              [
                "Possession",
                (p) => p.possessionStatus || p.available || "Not specified",
              ],
              ["Status", (p) => statusLabel(p.status)],
            ].map(([label, value]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {items.map((p) => (
                  <td key={p.id}>{value(p)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="secondary" onClick={onClear}>
        Clear comparison
      </button>
    </details>
  );
}
