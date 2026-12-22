import React, { useRef, useState } from "react";
import { ArrowLeft, Heart, Share2 } from "lucide-react";
import { FadeSwap } from "../lib/motionUi";
import { chips } from "../lib/listingSummary";
import "../styles/heart.css";
import "../styles/property-detail.css";

/**
 * Edge-to-edge photo header shared by the property page and the agent
 * listing sheet. One swipeable strip (native scroll-snap) with round
 * buttons over it and a "1/3" count.
 */
export default function DetailHero({
  photos,
  title,
  onBack,
  saved,
  onSave,
  onShare,
  empty = null,
}) {
  const strip = useRef(null);
  const [index, setIndex] = useState(0);
  const count = photos.length;
  return (
    <div className="pd-hero">
      {count ? (
        <div
          className="pd-hero-strip"
          ref={strip}
          tabIndex={0}
          role="region"
          aria-label={"Photos of " + title}
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
          onKeyDown={(e) => {
            if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
            e.preventDefault();
            const el = strip.current;
            el?.scrollBy({
              left: (e.key === "ArrowRight" ? 1 : -1) * el.clientWidth,
              behavior: "smooth",
            });
          }}
        >
          {photos.map((src, i) => (
            <img
              key={src + i}
              src={src}
              width="800"
              height="640"
              decoding="async"
              loading={i ? "lazy" : "eager"}
              draggable={false}
              alt={`${title} photo ${i + 1}`}
            />
          ))}
        </div>
      ) : (
        empty
      )}
      <div className="pd-hero-bar">
        {onBack ? (
          <button
            type="button"
            className="pd-round"
            aria-label="Back"
            onClick={onBack}
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
        ) : (
          <span />
        )}
        <div className="pd-hero-tools">
          {onShare && (
            <button
              type="button"
              className="pd-round"
              aria-label="Share property"
              onClick={onShare}
            >
              <Share2 size={19} aria-hidden="true" />
            </button>
          )}
          {onSave && (
            <button
              type="button"
              className={
                "pd-round save-button heart-btn" + (saved ? " is-saved" : "")
              }
              aria-label={saved ? "Unsave property" : "Save property"}
              aria-pressed={saved}
              onClick={onSave}
            >
              <FadeSwap className="save-heart" swapKey={saved ? "on" : "off"}>
                <Heart
                  size={20}
                  fill={saved ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </FadeSwap>
            </button>
          )}
        </div>
      </div>
      {count > 1 && (
        <span className="pd-hero-count" aria-hidden="true">
          {index + 1}/{count}
        </span>
      )}
    </div>
  );
}

/** The same detail chips as the property card. */
export function DetailChips({ p }) {
  const list = chips(p);
  if (!list.length) return null;
  return (
    <ul className="pd-chips" aria-label="Key details">
      {list.map(([Icon, text]) => (
        <li key={text}>
          <Icon size={15} aria-hidden="true" />
          {text}
        </li>
      ))}
    </ul>
  );
}
