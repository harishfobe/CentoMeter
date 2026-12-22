import React from "react";
import { ArrowRight, BadgeCheck, Heart } from "lucide-react";
import { FadeSwap } from "../lib/motionUi";
import { publicAsset } from "../lib/publicAsset";
import { posterRole } from "../listingPresentation";
import {
  bigPrice,
  chips,
  headline,
  postedShort,
  rates,
} from "../lib/listingSummary";
import HomeAgentCard from "./HomeAgentCard";
import "../styles/home-agents.css";
import "../styles/heart.css";

const postedText = (p) => {
  const age = postedShort(p);
  if (!age) return "";
  return age === "Today" ? "Posted today" : `Posted ${age}`;
};

/** "Listed by" row near the top of the property page. */
export function ListedBy({ p, agent, onAgent }) {
  const posted = postedText(p);
  if (agent)
    return (
      <button
        type="button"
        className="pd-lister agent-profile-link"
        onClick={() => onAgent(agent)}
      >
        {agent.avatar ? (
          <img
            className="pd-lister-avatar"
            src={publicAsset(agent.avatar)}
            width="40"
            height="40"
            alt=""
          />
        ) : (
          <span className="pd-lister-avatar" aria-hidden="true">
            {agent.name?.[0] || "A"}
          </span>
        )}
        <span className="pd-lister-copy">
          <small>Listed by agent</small>
          <b>
            {agent.name}
            {agent.verified ? (
              <BadgeCheck size={15} aria-label="Verified" />
            ) : null}
          </b>
          {posted ? <small>{posted}</small> : null}
        </span>
        <span className="pd-lister-go">
          View profile
          <ArrowRight size={14} aria-hidden="true" />
        </span>
      </button>
    );
  const role = posterRole(p);
  const name =
    p.contactName && !/^property owner$/i.test(p.contactName)
      ? p.contactName
      : role === "Owner"
        ? "Property owner"
        : role;
  return (
    <div className="pd-lister">
      <span className="pd-lister-avatar" aria-hidden="true">
        {name[0] || "O"}
      </span>
      <span className="pd-lister-copy">
        <small>Listed by {role.toLowerCase()}</small>
        <b>{name}</b>
        {posted ? <small>{posted}</small> : null}
      </span>
    </div>
  );
}

function SimilarCard({ p, saved, onSave, onOpen }) {
  const photo = publicAsset(
    p.photos?.[0] ||
      (p.type === "Land" ? "/land.jpg" : `/${p.image || "apartment"}.jpg`),
  );
  const facts = chips(p)
    .slice(0, 3)
    .map(([, text]) => text)
    .join(" · ");
  const rate = rates(p);
  return (
    <article className="sc-card">
      <button
        type="button"
        className="sc-open"
        aria-label={"Open " + p.title}
        onClick={() => onOpen(p)}
      >
        <span className="sc-photo">
          <img src={photo} width="300" height="220" loading="lazy" alt="" />
        </span>
        <span className="sc-body">
          <span className="sc-price">
            <b>{bigPrice(p)}</b>
            {rate ? <small>{rate}</small> : null}
          </span>
          <span className="sc-title">{headline(p)}</span>
          {facts ? <span className="sc-facts">{facts}</span> : null}
        </span>
      </button>
      <button
        type="button"
        className="sc-heart save-button heart-btn"
        aria-label={(saved ? "Unsave " : "Save ") + p.title}
        aria-pressed={saved}
        onClick={() => onSave(p.id)}
      >
        <FadeSwap className="save-heart" swapKey={saved ? "on" : "off"}>
          <Heart size={18} fill={saved ? "currentColor" : "none"} />
        </FadeSwap>
      </button>
    </article>
  );
}

/** Swipeable row of similar listings. */
export function SimilarProperties({ items, saved, onSave, onOpen }) {
  if (!items.length) return null;
  return (
    <section
      className="similar-properties pd-similar"
      aria-label="Similar properties"
    >
      <h2>Similar properties</h2>
      <div className="sc-row">
        {items.map((p) => (
          <SimilarCard
            key={p.id}
            p={p}
            saved={saved.includes(p.id)}
            onSave={onSave}
            onOpen={onOpen}
          />
        ))}
      </div>
    </section>
  );
}

/** Other agents in the same city (shown on agent listings). */
export function SimilarAgents({ agents, items, onNavigate }) {
  if (!agents.length) return null;
  return (
    <section
      className="home-top-agents agent-finder pd-agents"
      aria-label="Similar agents"
    >
      <h2>Similar agents</h2>
      <div className="ha-row">
        {agents.map((a) => (
          <HomeAgentCard
            key={a.id}
            agent={a}
            items={items}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </section>
  );
}
