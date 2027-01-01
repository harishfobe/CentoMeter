import React, { useMemo } from "react";
import { motion } from "motion/react";
import { ArrowRight, Heart, MapPin, Sparkles } from "lucide-react";
import { FadeSwap, TapButton, tapTransition } from "../lib/motionUi";
import HomeAgentCard from "./HomeAgentCard";
import "../styles/home-agents.css";
import CarouselCard from "./CarouselCard";
import ProjectCard from "./ProjectCard";
import { useProjects } from "../lib/projectStore";
import Empty from "./Empty";
import { shortMoney } from "../PropertyModel";
import { landPrice } from "../JourneyUX";
import { priceBasis } from "../Journeys";
import { pinPrice } from "../PlotUI";
import { usePageState } from "../lib/backStack";
import { listingCardTitle } from "../listingPresentation";
import { publicAsset } from "../lib/publicAsset";

const kind = (p) =>
  p.type === "PG" && p.occupancy
    ? `${p.occupancy} PG`
    : listingCardTitle(p)
        .split(" • ")
        .pop()
        // Two cards share the row, so long names take their short form.
        .replace(/independent house/i, "house");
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
  onProjects,
  onCities = null,
  priceUnit,
  mode = "BUY",
}) {
  const allProjects = useProjects();
  // Developments are for sale, so renters don't see them.
  const projects =
    mode === "RENT" ? [] : allProjects.filter((p) => p.city === city);
  // Keep the order of this visit, so a card is still in its place on return.
  const [basis] = usePageState("basis", { saved, recent });
  const { suggested, spotlight, popular, hasActivity } = useMemo(() => {
    const seen = new Set(basis.recent),
      kept = new Set(basis.saved);
    const last = items.find((p) => p.id === basis.recent[0]);
    const suggested = [...items]
      .sort((a, b) => {
        const score = (p) =>
          Number(p.type === last?.type) + Number(p.locality === last?.locality);
        return score(b) - score(a);
      })
      .slice(0, 6);
    const spotlight =
      items.find((p) => ["Villa", "Independent House"].includes(p.type)) ||
      items[0];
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
  const heading = (title, description, more = onBrowse) => (
    <div className="home-section-heading">
      <div>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {more && (
        <button
          className="text-button"
          onClick={more}
          aria-label={`See all ${title.toLowerCase()}`}
        >
          See all <ArrowRight size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
  const projectRow = projects.length > 0 && (
    <section aria-label="Property projects">
      {heading("Projects", "Apartments, communities and plots", onProjects)}
      <div className="pj-row">
        {projects.map((p) => (
          <ProjectCard
            key={p.id}
            project={p}
            onOpen={() => onNavigate("project/" + p.id)}
          />
        ))}
      </div>
    </section>
  );
  if (!items.length)
    return (
      <div className="home-discovery">
        {projectRow ? (
          projectRow
        ) : onCities ? (
          <Empty
            title={`No properties in ${city} yet`}
            description="Be the first to list one here, or choose another city."
            action="Choose another city"
            onAction={onCities}
          />
        ) : (
          <Empty
            title="No properties found"
            description="Try another property type or adjust your filters."
            action="Browse all properties"
            onAction={onBrowse}
          />
        )}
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
      {projectRow}
      <section aria-label="Popular properties">
        {heading(
          "Most popular",
          hasActivity
            ? "Based on what you saved and viewed"
            : `Picks in ${city}`,
        )}
        <ul className="home-popular-list">
          {popular.map((p) => {
            // "₹26,500/month": the amount leads, its basis is small print.
            const [amount, ...basis] = price(p).split("/");
            return (
              <li key={p.id}>
                <TapButton
                  className="home-popular-open"
                  aria-label={"View " + p.title}
                  onClick={() => onOpen(p)}
                >
                  <img
                    src={photo(p)}
                    alt=""
                    width="320"
                    height="240"
                    loading="lazy"
                  />
                  <span className="home-popular-copy">
                    <strong>
                      {amount}
                      {basis.length > 0 && (
                        <>
                          <wbr />
                          <small>/{basis.join("/")}</small>
                        </>
                      )}
                    </strong>
                    <span>{kind(p)}</span>
                    <small>{p.area.toLocaleString("en-IN")} sq ft</small>
                    <small>
                      <MapPin size={12} aria-hidden="true" />
                      {p.locality}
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
            );
          })}
        </ul>
      </section>
      {topAgents}
    </div>
  );
}
