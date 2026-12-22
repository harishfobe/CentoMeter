import { useCardEntrance } from "../../lib/agentMotion";
import AgentAvatar from "./AgentAvatar";
import { BadgeCheck, ArrowRight, UserPlus, UserCheck } from "lucide-react";
import React, { memo, useMemo, useCallback } from "react";
import { responseLabel, activeListings } from "../../lib/agents";
import { toggleStore, useAgentSelector } from "../../lib/agentStore";
import { publicAsset } from "../../lib/publicAsset";
function AgentCard({ agent: a, items, onNavigate }) {
  const entrance = useCardEntrance();
  const selectFollowed = useCallback((s) => s.followed.includes(a.id), [a.id]);
  const followed = useAgentSelector(selectFollowed);
  const count = useMemo(
    () => activeListings(items, a.id).length,
    [items, a.id],
  );
  const previews = useMemo(
    () => items.filter((p) => p.agentId === a.id && p.photos?.length),
    [items, a.id],
  );
  const shown = previews.slice(0, 3);
  const extra = previews.length - shown.length;
  const languages = Array.isArray(a.languages) ? a.languages : [];
  const reply = responseLabel(a).replace("Usually replies", "Replies");
  return (
    <article ref={entrance} className="agent-card av-card" data-agent-id={a.id}>
      <div className="av-top">
        <span className="av-avatar">
          <AgentAvatar agent={a} size={56} />
        </span>
        <div className="av-id">
          <h2>
            {a.name}
            {a.verified && (
              <BadgeCheck
                size={17}
                className="agent-verified-icon"
                aria-label="Verified agent"
              />
            )}
          </h2>
          <p>
            {a.city} · {a.experienceYears}{" "}
            {a.experienceYears === 1 ? "yr" : "yrs"} exp
          </p>
        </div>
        <button
          type="button"
          className="av-follow follow-button"
          aria-pressed={followed}
          onClick={() => toggleStore("followed", a.id)}
        >
          {followed ? (
            <UserCheck size={15} aria-hidden="true" />
          ) : (
            <UserPlus size={15} aria-hidden="true" />
          )}
          {followed ? "Following" : "Follow"}
        </button>
      </div>
      {reply && (
        <p className="av-reply">
          <span aria-hidden="true" />
          {reply}
        </p>
      )}
      <dl className="av-stats">
        <div>
          <dd>{count}</dd>
          <dt>{count === 1 ? "Listing" : "Listings"}</dt>
        </div>
        {a.closedDeals != null && (
          <div>
            <dd>{a.closedDeals}</dd>
            <dt>Deals closed</dt>
          </div>
        )}
        {languages.length > 0 && (
          <div>
            <dd>{languages.join(", ")}</dd>
            <dt>Speaks</dt>
          </div>
        )}
      </dl>
      {shown.length > 0 && (
        <div className="av-photos">
          {shown.map((p, i) => (
            <span key={p.id}>
              <img
                width="96"
                height="72"
                loading="lazy"
                decoding="async"
                src={publicAsset(p.photos?.[0])}
                alt={p.type}
              />
              {i === shown.length - 1 && extra > 0 && <b>+{extra}</b>}
            </span>
          ))}
        </div>
      )}
      <div className="av-foot">
        <div className="av-tags">
          {(Array.isArray(a.specialties) ? a.specialties : [])
            .slice(0, 3)
            .map((x) => (
              <span key={x}>{x}</span>
            ))}
        </div>
        <button
          type="button"
          className="av-view follow-button"
          onClick={() => onNavigate("agent/" + a.handle)}
        >
          View profile <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export default memo(AgentCard);
