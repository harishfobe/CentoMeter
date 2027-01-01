import RemoveCard from "../RemoveCard";
import { shownRequests } from "../../lib/hiddenRequests";
import WhatsAppLink from "../WhatsAppLink";
import { mergeListings } from "../../lib/agents";
import useExpiryTick from "../../lib/useExpiryTick";
import React from "react";
import { agents, listings } from "../../lib/agents";
import { useAgentStore, viewerId, canRequest } from "../../lib/agentStore";
import { accessStatus } from "../../lib/locationAccess";
export function AgentRequests({
  onNavigate,
  items = [],
  hidden = [],
  onRemove,
}) {
  const s = useAgentStore();
  useExpiryTick(s.requests.filter((r) => r.viewerId === viewerId));
  return (
    <>
      {shownRequests(s.visits, hidden)
        .filter((v) => v.viewerId === viewerId)
        .map((v) => {
          const title = (
            mergeListings(listings, s.customListings || []).find(
              (p) => p.id === v.propertyId,
            ) ||
            // Owner listings are not in the agents' list.
            items.find((p) => String(p.id) === String(v.propertyId))
          )?.title;
          return (
            <article className="request-card" key={v.id}>
              <div className="rq-head">
                {onRemove && (
                  <RemoveCard title={title} onClick={() => onRemove(v)} />
                )}
                <h2>Site visit · {title}</h2>
              </div>
              <p>{[v.date, v.slot].filter(Boolean).join(" · ")}</p>
              <p role="status">{v.status}</p>
            </article>
          );
        })}
      {shownRequests(s.requests, hidden)
        .filter((r) => r.viewerId === viewerId)
        .map((r) => {
          const p = mergeListings(listings, s.customListings || []).find(
            (p) => p.id === r.propertyId,
          );
          const status = accessStatus(r);
          return (
            <article className="request-card" key={r.id}>
              <div className="rq-head">
                {onRemove && (
                  <RemoveCard title={p?.title} onClick={() => onRemove(r)} />
                )}
                <h2>{p?.title}</h2>
              </div>
              <p role="status">
                {status}
                {status === "approved" && r.expiresAt
                  ? " · " +
                    Math.max(
                      0,
                      Math.ceil(
                        (Date.parse(r.expiresAt) - Date.now()) / 3600000,
                      ),
                    ) +
                    " h remaining"
                  : ""}
              </p>
              <button
                className={
                  ["expired", "declined", "revoked"].includes(status) &&
                  !canRequest(s.requests, r.propertyId)
                    ? "primary"
                    : "secondary"
                }
                onClick={() => onNavigate("property/" + r.propertyId)}
              >
                {["expired", "declined", "revoked"].includes(status) &&
                !canRequest(s.requests, r.propertyId)
                  ? "Request again"
                  : "View listing"}
              </button>
            </article>
          );
        })}
    </>
  );
}
/** Send the saved listings of each agent to that agent on WhatsApp. */
export function AgentShortlist({ items }) {
  return (
    <section>
      {agents.map((a) => {
        const rows = items.filter((p) => p.agentId === a.id);
        return rows.length ? (
          <article className="request-card" key={a.id}>
            <h3>{a.name}</h3>
            <WhatsAppLink
              className="secondary"
              number={a.whatsapp}
              message={
                "My CentoMeter shortlist: " +
                rows.map((p) => p.title).join(", ")
              }
            >
              Send shortlist to agent on WhatsApp
            </WhatsAppLink>
          </article>
        ) : null;
      })}
    </section>
  );
}
