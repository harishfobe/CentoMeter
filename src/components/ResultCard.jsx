import React, { memo, useRef } from "react";
import { motion } from "motion/react";
import { MapPin, Phone } from "lucide-react";
import { tapTransition } from "../lib/motionUi";
import { notifyAgent } from "../lib/agentStore";
import { useCardContact } from "../PropertyContact";
import { landCardUpdated, posterRole } from "../listingPresentation";
import { CardOpen, Rate, landPerSqft } from "./LandRate";
import { CardFacts, CardMedia, CardWhatsApp } from "./CardParts";
import {
  bigPrice,
  headline,
  kindLabel,
  postedShort,
  rates,
} from "../lib/listingSummary";

function ResultCard({ p, saved, onSave, onOpen, entrance = null }) {
  const enterAt = useRef(entrance);
  const slot = enterAt.current;
  const play = typeof slot === "number";
  const role = posterRole(p);
  // The footer is narrow, so months are shortened here.
  const posted = postedShort(p).replace(/ months?/, " mo");
  const postedFull = landCardUpdated(p) || "";
  const { links, needsReveal, reveal } = useCardContact(p);
  const title = headline(p);
  return (
    <motion.article
      className="property-card pf-card"
      onClick={(e) => {
        if (e.target.closest("button, a, input, select, label")) return;
        onOpen(p);
      }}
      initial={play ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        opacity: play
          ? { duration: 0.22, delay: slot * 0.03, ease: [0.23, 1, 0.32, 1] }
          : { duration: 0 },
        y: play
          ? { duration: 0.22, delay: slot * 0.03, ease: [0.23, 1, 0.32, 1] }
          : { duration: 0 },
        scale: tapTransition,
      }}
    >
      <CardMedia
        p={p}
        title={title}
        saved={saved}
        onSave={onSave}
        onOpen={onOpen}
      />
      <div className="pf-body">
        <CardOpen
          split={!!landPerSqft(p)}
          className="property-copy"
          label={landPerSqft(p) ? title : undefined}
          onClick={() => onOpen(p)}
        >
          <span className="pf-eyebrow">
            <MapPin size={15} aria-hidden="true" />
            {[p.locality, kindLabel(p)].filter(Boolean).join(" • ")}
          </span>
          <h3>{title}</h3>
          <span className="pf-price price">
            <strong>{bigPrice(p)}</strong>
            {rates(p) && (
              <small>
                <Rate p={p} />
              </small>
            )}
          </span>
        </CardOpen>
        <CardFacts p={p} />
        <div className="pf-foot">
          <span className="pf-avatar" aria-hidden="true">
            {role.charAt(0)}
          </span>
          <p className="pf-meta">
            <b>{role}</b>
            {posted && (
              <small title={postedFull} aria-label={postedFull}>
                {posted}
              </small>
            )}
          </p>
          <div className="pf-actions">
            <CardWhatsApp
              p={p}
              links={links}
              needsReveal={needsReveal}
              reveal={reveal}
            />
            {needsReveal ? (
              <button
                type="button"
                className="pf-call"
                aria-label={"Call " + p.title}
                onClick={() => reveal("call")}
              >
                <Phone size={16} aria-hidden="true" />
                Contact
              </button>
            ) : links.call ? (
              <a
                className="pf-call"
                href={links.call}
                aria-label={"Call " + p.title}
              >
                <Phone size={16} aria-hidden="true" />
                Contact
              </a>
            ) : (
              <button
                type="button"
                className="pf-call"
                aria-label={"Call " + p.title}
                onClick={() => notifyAgent("Contact number not provided")}
              >
                <Phone size={16} aria-hidden="true" />
                Contact
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}

export default memo(ResultCard);
