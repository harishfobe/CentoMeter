import React, { useMemo } from "react";
import { motion } from "motion/react";
import { ArrowRight, Heart, MapPin, Sparkles } from "lucide-react";
import { FadeSwap, TapButton, tapTransition } from "../lib/motionUi";
import HomeAgentCard from "./HomeAgentCard";
import "../styles/home-agents.css";
import PropertyCard from "./PropertyCard";
import CarouselCard from "./CarouselCard";
import Empty from "./Empty";
import { shortMoney } from "../PropertyModel";
import { landPrice } from "../JourneyUX";
import { priceBasis } from "../Journeys";
import { pinPrice } from "../PlotUI";
import { usePageState } from "../lib/backStack";
import { developerFor } from "../SearchSuggestions";
import { builderMayList } from "../listingFit";
import { publicAsset } from "../lib/publicAsset";

const photo = (p) =>
  publicAsset(p.photos?.[0] || `/${p.image || "apartment"}.jpg`);

export default function HomeDiscovery({
  items,
  city,
  agents = [],
  agentItems = [],
  onNavigate,
  saved,
  recent,
  onSave,
  onOpen,
  onBrowse,
  priceUnit,
}) {
  // Keep the order of this visit, so a card is still in its place on return.
  const [basis] = usePageState("basis", { saved, recent });
  const { suggested, spotlight, projects, popular, hasActivity } =
    useMemo(() => {
      const seen = new Set(basis.recent),
        kept = new Set(basis.saved);
      const last = items.find((p) => p.id === basis.recent[0]);
      const suggested = [...items]
        .sort((a, b) => {
          const score = (p) =>
            Number(p.type === last?.type) +
            Number(p.locality === last?.locality);
          return score(b) - score(a);
        })
        .slice(0, 6);
      const spotlight =
        items.find((p) => ["Villa", "Independent House"].includes(p.type)) ||
        items[0];
      const projects = items
        .filter((p) => p.seller === "Builder" && builderMayList(p))
        .slice(0, 3);
      const popular = [...items]
        .sort(
          (a, b) =>
            Number(kept.has(b.id)) * 2 +
            Number(seen.has(b.id)) -
            (Number(kept.has(a.id)) * 2 + Number(seen.has(a.id))),
        )
        .slice(0, 4);
      return {
        suggested,
        spotlight,
        projects,
        popular,
        hasActivity: items.some(
          (p) => saved.includes(p.id) || recent.includes(p.id),
        ),
      };
    }, [items, basis, saved, recent]);
  const localAgents = useMemo(
    () =>
      agents
        .filter((a) => a.city === city)
        .sort(
          (a, b) =>
            Number(b.verified) - Number(a.verified) ||
            (b.closedDeals || 0) - (a.closedDeals || 0),
        )
        .slice(0, 6),
    [agents, city],
  );
  const topAgents = localAgents.length > 0 && (
    <section
      className="home-top-agents agent-finder"
      aria-label="Featured local agents"
    >
      <div className="home-section-heading">
        <div>
          <h2>Featured local agents</h2>
        </div>
        <button className="text-button" onClick={() => onNavigate("agents")}>
          See all agents <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
      <div className="ha-row">
        {localAgents.map((a) => (
          <HomeAgentCard
            key={a.id}
            agent={a}
            items={agentItems}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </section>
  );
  const price = (p) => {
    if (p.type === "Land" && p.mode !== "BUY") return pinPrice(p, shortMoney);
    const amount = landPrice(p, priceUnit);
    return (
      shortMoney(amount.amount) +
      (p.type === "Land" && p.mode === "BUY"
        ? amount.suffix || ""
        : priceBasis(p))
    );
  };
  const card = (p) => (
    <PropertyCard
      key={p.id}
      p={p}
      saved={saved.includes(p.id)}
      onSave={onSave}
      onOpen={onOpen}
      priceUnit={priceUnit}
    />
  );
  const heading = (title, description, more = true) => (
    <div className="home-section-heading">
      <div>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {more && (
        <button
          className="text-button"
          onClick={onBrowse}
          aria-label={`See all ${title.toLowerCase()}`}
        >
          See all <ArrowRight size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
  if (!items.length)
    return (
      <div className="home-discovery">
        <Empty
          title="No properties found"
          description="Try another property type or adjust your filters."
          action="Browse all properties"
          onAction={onBrowse}
        />
        {topAgents}
      </div>
    );
  return (
    <div className="home-discovery">
      <section aria-label="Suggested properties">
        {heading("Suggested for you", `Properties in ${city}`)}
        <div className="hc-row">
          {suggested.map((p) => (
            <CarouselCard
              key={p.id}
              p={p}
              saved={saved.includes(p.id)}
              onSave={onSave}
              onOpen={onOpen}
            />
          ))}
        </div>
      </section>
      {spotlight && (
        <section aria-label="Spotlight property">
          {heading("Spotlight", "", false)}
          <motion.article
            className="home-spotlight motion-tap"
            whileTap={{ scale: 0.97 }}
            transition={tapTransition}
          >
            <img
              src={photo(spotlight)}
              alt=""
              width="800"
              height="500"
              loading="lazy"
            />
            <span className="home-spotlight-tag">
              <Sparkles size={12} aria-hidden="true" /> Spotlight
            </span>
            <button
              className="save-button heart-btn"
              aria-label={
                (saved.includes(spotlight.id) ? "Unsave " : "Save ") +
                spotlight.title
              }
              aria-pressed={saved.includes(spotlight.id)}
              onClick={() => onSave(spotlight.id)}
            >
              <FadeSwap
                swapKey={saved.includes(spotlight.id) ? "saved" : "open"}
                className="save-heart"
              >
                <Heart
                  size={18}
                  fill={saved.includes(spotlight.id) ? "currentColor" : "none"}
                />
              </FadeSwap>
            </button>
            <div className="home-spotlight-copy">
              <strong>{price(spotlight)}</strong>
              <h3>{spotlight.title}</h3>
              <p>
                <MapPin size={12} aria-hidden="true" />
                {spotlight.locality}, {spotlight.city} ·{" "}
                {spotlight.area.toLocaleString("en-IN")} sq ft
              </p>
              <TapButton className="primary" onClick={() => onOpen(spotlight)}>
                View property <ArrowRight size={14} aria-hidden="true" />
              </TapButton>
            </div>
          </motion.article>
        </section>
      )}
      {projects.length > 0 && (
        <section aria-label="Property projects">
          {heading("Projects", "Developments from local builders")}
          <div className="home-card-stack">
            {projects.map((p) => (
              <div className="home-project" key={p.id}>
                {card(p)}
                {developerFor(p) && (
                  <p className="home-project-developer">By {developerFor(p)}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      <section aria-label="Popular properties">
        {heading(
          "Most popular",
          hasActivity
            ? "Based on what you saved and viewed"
            : `Picks in ${city}`,
        )}
        <ol className="home-popular-list">
          {popular.map((p, i) => (
            <li key={p.id}>
              <TapButton
                className="home-popular-open"
                onClick={() => onOpen(p)}
              >
                <span className="home-popular-rank" aria-hidden="true">
                  {i + 1}
                </span>
                <img
                  src={photo(p)}
                  alt=""
                  width="72"
                  height="72"
                  loading="lazy"
                />
                <span className="home-popular-copy">
                  <strong>{price(p)}</strong>
                  <span>{p.title}</span>
                  <small>
                    {p.locality}, {p.city}
                  </small>
                </span>
              </TapButton>
              <button
                className="home-popular-save heart-btn"
                aria-label={
                  (saved.includes(p.id) ? "Unsave " : "Save ") + p.title
                }
                aria-pressed={saved.includes(p.id)}
                onClick={() => onSave(p.id)}
              >
                <FadeSwap
                  swapKey={saved.includes(p.id) ? "saved" : "open"}
                  className="save-heart"
                >
                  <Heart
                    size={18}
                    fill={saved.includes(p.id) ? "currentColor" : "none"}
                  />
                </FadeSwap>
              </button>
            </li>
          ))}
        </ol>
      </section>
      {topAgents}
    </div>
  );
}
