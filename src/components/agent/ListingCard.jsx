import React, { memo } from "react";
import { motion } from "motion/react";
import { BadgeCheck, CalendarCheck, MapPin } from "lucide-react";
import { useCardEntrance } from "../../lib/agentMotion";
import { FadeSwap, tapTransition } from "../../lib/motionUi";
import { money, shortMoney } from "../../PropertyModel";
import { statusLabel } from "../../lib/agents";
import { accessStatus } from "../../lib/locationAccess";
import { bigPrice, kindLabel, rates } from "../../lib/listingSummary";
import {
  priceWithBasis,
  availabilityLine,
  depositLabel,
  recentlyConfirmedSafe,
} from "../../listingPresentation";
import { CardFacts, CardMedia } from "../CardParts";
import { CardOpen, Rate, landPerSqft } from "../LandRate";
import LocationPrivacyChip from "./LocationPrivacyChip";
import "../../styles/agent-listing-card.css";

/** The results card, for a page where every listing has the same agent: no
    contact buttons, the whole card opens the property, and every card is the
    same height whatever the property type. */
function ListingCard({
  p,
  onOpen,
  onSave,
  saved,
  unit = "total",
  compared,
  request,
  unlocked = false,
  entranceIndex = 0,
  onCompare,
}) {
  const entrance = useCardEntrance(entranceIndex);
  const deposit =
    p.mode === "RENT" ? depositLabel(p, { formatMoney: money }) : null;
  const closed = ["sold", "rented"].includes(p.status);
  const available = !p.status || p.status === "available";
  const open = () => onOpen(p.id);
  const price =
    unit === "total"
      ? bigPrice(p)
      : priceWithBasis(p, { unit, formatMoney: shortMoney });
  const rate = [
    unit === "total" ? rates(p) : "",
    /₹/.test(deposit) ? deposit + " deposit" : "",
  ]
    .filter(Boolean)
    .join(" • ");
  const plotRate = unit === "total" && !!landPerSqft(p);
  const ready = closed ? null : availabilityLine(p);
  return (
    <motion.article
      ref={entrance}
      whileTap={{ scale: 0.985 }}
      transition={tapTransition}
      data-listing-id={p.id}
      data-below-fold={entranceIndex >= 3}
      className={"property-card pf-card al-card" + (closed ? " is-closed" : "")}
      onClick={(e) => {
        if (!e.target.closest("button, a, input, select, label")) open();
      }}
    >
      <CardMedia
        p={p}
        title={p.title}
        saved={saved}
        onSave={onSave}
        onOpen={open}
      >
        {!available ? (
          <span className={"pf-badge al-badge is-" + p.status}>
            {statusLabel(p.status)}
          </span>
        ) : recentlyConfirmedSafe(p) ? (
          <span className="pf-badge al-badge">
            <BadgeCheck size={15} aria-hidden="true" />
            Recently confirmed
          </span>
        ) : null}
      </CardMedia>
      <div className="pf-body">
        <CardOpen
          split={plotRate}
          className="property-copy"
          label={plotRate ? p.title : undefined}
          onClick={open}
        >
          <span className="pf-eyebrow property-card-type">
            <MapPin size={15} aria-hidden="true" />
            {[p.locality, kindLabel(p)].filter(Boolean).join(" • ")}
          </span>
          <h3>{p.title}</h3>
          <span className="pf-price price">
            <strong>
              <FadeSwap swapKey={unit + "|" + price}>{price}</FadeSwap>
            </strong>
            {rate && <small>{plotRate ? <Rate p={p} /> : rate}</small>}
          </span>
        </CardOpen>
        <CardFacts
          sameSize
          p={p}
          extra={ready ? [[CalendarCheck, ready]] : []}
        />
        <div className="pf-foot">
          <p className="pf-meta">
            <b className={"al-status" + (available ? "" : " is-off")}>
              {statusLabel(p.status || "available")}
            </b>
            {request ? (
              <small role="status">{accessStatus(request)}</small>
            ) : (
              <LocationPrivacyChip p={p} unlocked={unlocked} />
            )}
          </p>
          {onCompare && (
            <label className="al-compare">
              <input
                type="checkbox"
                checked={compared}
                onChange={() => onCompare(p.id)}
              />
              Compare
            </label>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export default memo(ListingCard);
