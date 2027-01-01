import React, { memo, useRef } from "react";
import { motion } from "motion/react";
import { Heart, Phone } from "lucide-react";
import { FadeSwap, tapTransition } from "../lib/motionUi";
import { typeLabel } from "../PropertyTypes";
import { publicAsset } from "../lib/publicAsset";
import { notifyAgent } from "../lib/agentStore";
import { useCardContact } from "../PropertyContact";
import WhatsAppIcon from "./WhatsAppIcon";
import WhatsAppLink from "./WhatsAppLink";
import "../styles/property-card.css";
import "../styles/heart.css";
import { CardOpen, Rate, landPerSqft } from "./LandRate";
import ResultCard from "./ResultCard";
import {
  landCardFooter,
  listingCardArea,
  listingCardFacts,
  listingCardPrice,
  listingCardRate,
  listingCardTitle,
} from "../listingPresentation";

function keepUnitsTogether(text) {
  return String(text)
    .replace(/sq\s+ft/gi, "sq\u00A0ft")
    .replace(/(\d)\s+(baths?|built-up)/gi, "$1\u00A0$2");
}

function PriceLine({ p, price, rate }) {
  if (!price && !rate) return null;
  return (
    <p className="listing-row-price price">
      {price ? <strong>{price}</strong> : null}
      {rate ? (
        <span
          className="listing-row-rate"
          data-unit={rate.unit ? "true" : "false"}
        >
          {landPerSqft(p) ? <Rate p={p} /> : rate.text}
        </span>
      ) : null}
    </p>
  );
}

function PriceBlock({ p, price, rate }) {
  const text = [price, rate?.text].filter(Boolean).join("|");
  return (
    <FadeSwap swapKey={text || "price"}>
      <span className="listing-price-stack">
        <PriceLine p={p} price={price} rate={rate} />
      </span>
    </FadeSwap>
  );
}

function CardContact({ p }) {
  const { links, needsReveal, reveal } = useCardContact(p);
  const callLabel = "Call " + p.title;
  const whatsappLabel = "WhatsApp " + p.title;
  if (needsReveal)
    return (
      <div className="listing-card-actions">
        <button
          type="button"
          className="listing-card-whatsapp"
          aria-label={whatsappLabel}
          onClick={() => reveal("whatsapp")}
        >
          <WhatsAppIcon size={20} />
        </button>
        <button
          type="button"
          className="listing-card-call"
          aria-label={callLabel}
          onClick={() => reveal("call")}
        >
          <Phone size={17} aria-hidden="true" />
        </button>
      </div>
    );
  return (
    <div className="listing-card-actions">
      <WhatsAppLink
        className="listing-card-whatsapp"
        href={links.whatsapp || undefined}
        aria-label={whatsappLabel}
      >
        <WhatsAppIcon size={20} />
      </WhatsAppLink>
      {links.call ? (
        <a
          className="listing-card-call"
          href={links.call}
          aria-label={callLabel}
        >
          <Phone size={17} aria-hidden="true" />
        </a>
      ) : (
        <button
          type="button"
          className="listing-card-call"
          aria-label={callLabel}
          onClick={() => notifyAgent("Contact number not provided")}
        >
          <Phone size={17} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function RowCard({
  p,
  saved,
  onSave,
  onOpen,
  compact = false,
  priceUnit = "total",
  layout = "row",
  entrance = null,
}) {
  void compact;
  void priceUnit;
  const enterAt = useRef(entrance);
  const slot = enterAt.current;
  const play = typeof slot === "number";
  const feature = layout === "feature";
  const price = listingCardPrice(p);
  const rate = listingCardRate(p);
  const area = listingCardArea(p);
  const facts = listingCardFacts(p);
  const footer = landCardFooter(p);
  const factParts = facts
    ? String(facts)
        .split(" • ")
        .map((part) => part.trim())
        .filter(Boolean)
    : [];
  return (
    <motion.article
      className={
        "property-card listing-row motion-tap pc2" +
        (feature ? " listing-feature" : "")
      }
      initial={play ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      whileTap={{ scale: 0.97 }}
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
      <button
        className="property-image"
        onClick={() => onOpen(p)}
        aria-label={"View " + p.title}
      >
        <img
          width="600"
          height="400"
          decoding="async"
          src={publicAsset(
            p.photos?.[0] || "/" + (p.image || "apartment") + ".jpg",
          )}
          alt={
            p.type === "Land"
              ? "Illustrative green residential land"
              : `Illustrative ${String(typeLabel(p.type) || "property").toLowerCase()}`
          }
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.opacity = 0;
            e.currentTarget.parentElement.classList.add("photo-unavailable");
          }}
        />
      </button>
      <button
        className={"save-button heart-btn " + (saved ? "is-saved" : "")}
        aria-label={(saved ? "Unsave " : "Save ") + p.title}
        aria-pressed={saved}
        onClick={() => onSave(p.id)}
      >
        <FadeSwap swapKey={saved ? "saved" : "open"} className="save-heart">
          <Heart size={18} fill={saved ? "currentColor" : "none"} />
        </FadeSwap>
      </button>
      <div className="listing-row-main">
        <CardOpen
          split={!!landPerSqft(p)}
          className="property-copy"
          label={landPerSqft(p) ? listingCardTitle(p) : undefined}
          onClick={() => onOpen(p)}
        >
          <PriceBlock p={p} price={price} rate={rate} />
          <h3>{listingCardTitle(p)}</h3>
          {area ? (
            <p className="listing-row-area">{keepUnitsTogether(area)}</p>
          ) : null}
          {feature && factParts.length ? (
            <p className="listing-feature-facts">
              {factParts.map((part) => (
                <span key={part}>{part}</span>
              ))}
            </p>
          ) : null}
          {!feature && facts ? (
            <p className="listing-row-facts">{facts}</p>
          ) : null}
        </CardOpen>
        <div className="listing-card-bar">
          {footer ? (
            <button
              type="button"
              className="listing-row-footer"
              onClick={() => onOpen(p)}
            >
              {footer}
            </button>
          ) : (
            <span className="listing-row-footer" />
          )}
          {feature ? <CardContact p={p} /> : null}
        </div>
      </div>
    </motion.article>
  );
}

/** Results page and map list use the large ResultCard; other lists use the compact row. */
function PropertyCard(props) {
  return props.layout === "feature" ? (
    <ResultCard
      p={props.p}
      saved={props.saved}
      onSave={props.onSave}
      onOpen={props.onOpen}
      entrance={props.entrance}
    />
  ) : (
    <RowCard {...props} />
  );
}

export default memo(PropertyCard);
