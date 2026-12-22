import React, { useCallback, useMemo } from "react";
import { BadgeCheck, UserCheck, UserPlus } from "lucide-react";
import { activeListings, responseLabel } from "../lib/agents";
import { toggleStore, useAgentSelector } from "../lib/agentStore";
import { publicAsset } from "../lib/publicAsset";

/** Compact agent card for the Home "Featured local agents" carousel. */
export default function HomeAgentCard({ agent: a, items, onNavigate }) {
  const selectFollowed = useCallback((s) => s.followed.includes(a.id), [a.id]);
  const followed = useAgentSelector(selectFollowed);
  const count = useMemo(
    () => activeListings(items, a.id).length,
    [items, a.id],
  );
  const reply = responseLabel(a).replace("Usually replies", "Replies");
  const areas = Array.isArray(a.serviceAreas) ? a.serviceAreas : [];
  return (
    <article className="agent-card ha-card" data-agent-id={a.id}>
      <div className="ha-top">
        <img
          className="ha-avatar"
          width="52"
          height="52"
          src={publicAsset(a.avatar)}
          alt=""
        />
        <button
          type="button"
          className="ha-follow"
          aria-pressed={followed}
          onClick={() => toggleStore("followed", a.id)}
        >
          {followed ? (
            <UserCheck size={14} aria-hidden="true" />
          ) : (
            <UserPlus size={14} aria-hidden="true" />
          )}
          {followed ? "Following" : "Follow"}
        </button>
      </div>
      <h3>
        {a.name}
        {a.verified && <BadgeCheck size={16} aria-label="Verified agent" />}
      </h3>
      <p className="ha-areas">{areas.slice(0, 2).join(" · ") || a.city}</p>
      <p className="ha-reply">
        {reply ? (
          <>
            <span aria-hidden="true" />
            {reply}
          </>
        ) : (
          <em>{a.city}</em>
        )}
      </p>
      <dl className="ha-stats">
        <div>
          <dd>{count}</dd>
          <dt>{count === 1 ? "Listing" : "Listings"}</dt>
        </div>
        {a.closedDeals != null && (
          <div>
            <dd>{a.closedDeals}</dd>
            <dt>Deals</dt>
          </div>
        )}
        <div>
          <dd>{a.experienceYears}</dd>
          <dt>{a.experienceYears === 1 ? "Year" : "Years"}</dt>
        </div>
      </dl>
      <button
        type="button"
        className="ha-view"
        onClick={() => onNavigate("agent/" + a.handle)}
      >
        View profile
      </button>
    </article>
  );
}
