import React from "react";
import { Heart, MapPin } from "lucide-react";
import { FadeSwap } from "../lib/motionUi";
import { publicAsset } from "../lib/publicAsset";
import { bigPrice, chips } from "../lib/listingSummary";
import {
  landCardFooter,
  listingCardRate,
  listingCardTitle,
} from "../listingPresentation";
import { CardOpen, Rate, landPerSqft } from "./LandRate";
import "../styles/carousel-card.css";

/** Size facts for one line; bedrooms and sharing are already in the title. */
const factsLine = (p) =>
  chips(p)
    .map(([, text]) => text.replace(/ \(.*\)$/, ""))
    .filter((text) => !/ BHK$/.test(text) && text !== p.occupancy)
    .slice(0, 3)
    .join(" · ");

/** Vertical property card for the swipeable Home row. */
export default function CarouselCard({ p, saved, onSave, onOpen }) {
  const photo = publicAsset(
    p.photos?.[0] ||
      (p.type === "Land" ? "/land.jpg" : `/${p.image || "apartment"}.jpg`),
  );
  const kind = listingCardTitle(p).split(" • ").pop();
  const title = p.type === "PG" && p.occupancy ? `${p.occupancy} PG` : kind;
  const rate = listingCardRate(p)?.text;
  const facts = factsLine(p);
  const footer = landCardFooter(p);
  return (
    <article className="hc-card">
      <CardOpen
        split={!!landPerSqft(p)}
        className="hc-open"
        label={"View " + p.title}
        onClick={() => onOpen(p)}
      >
        <img src={photo} width="320" height="200" loading="lazy" alt="" />
        <span className="hc-body">
          <span className="hc-price">
            <b>{bigPrice(p)}</b>
            {rate ? (
              <small>{landPerSqft(p) ? <Rate p={p} /> : rate}</small>
            ) : null}
          </span>
          <span className="hc-title">{title}</span>
          <span className="hc-place">
            <MapPin size={13} aria-hidden="true" />
            {p.locality}, {p.city}
          </span>
          {facts ? <span className="hc-facts">{facts}</span> : null}
          {footer ? <span className="hc-foot">{footer}</span> : null}
        </span>
      </CardOpen>
      <button
        type="button"
        className="hc-heart save-button heart-btn"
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
