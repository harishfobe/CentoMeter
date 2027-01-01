import React, { useState } from "react";
import { decideVisit, notifyAgent } from "../lib/agentStore";

const LABELS = {
  requested: "New",
  accepted: "Accepted",
  declined: "Declined",
  cancelled: "Cancelled by buyer",
};

/** Site visits buyers asked for; shown only to the builder who posted the project. */
export default function ProjectVisits({ visits }) {
  const [busy, setBusy] = useState("");
  const decide = async (visit, status) => {
    setBusy(visit.id);
    try {
      await decideVisit(visit.id, status);
    } catch (error) {
      notifyAgent(error.message);
    } finally {
      setBusy("");
    }
  };
  return (
    <section aria-label="Visit requests">
      <h2>Visit requests</h2>
      {!visits.length && <p className="muted">No requests yet.</p>}
      <ul className="pj-sizes pj-visits">
        {visits.map((v) => (
          <li key={v.id}>
            <b>{v.buyer.name}</b>
            <small>{LABELS[v.status] || v.status}</small>
            <span>
              {[v.date, v.slot, v.method].filter(Boolean).join(" · ")}
            </span>
            <a href={`tel:+91${v.buyer.phone}`}>+91 {v.buyer.phone}</a>
            {v.status === "requested" && (
              <div className="options">
                {[
                  ["accepted", "Accept"],
                  ["declined", "Decline"],
                ].map(([status, label]) => (
                  <button
                    type="button"
                    key={status}
                    className="chip"
                    disabled={busy === v.id}
                    onClick={() => decide(v, status)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
