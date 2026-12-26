import React, { useRef, useState } from "react";
import { Check, Heart, Share2 } from "lucide-react";
import { FadeSwap } from "../lib/motionUi";
import { publicAsset } from "../lib/publicAsset";
import { notifyAgent } from "../lib/agentStore";
import { chips, highlights } from "../lib/listingSummary";
import WhatsAppLink from "./WhatsAppLink";
import "../styles/result-card.css";
import "../styles/heart.css";

/** Pieces shared by the results card and the agent profile card. */

const MAX_DOTS = 5;

/** Which photo is showing: small dots, with a bar that slides to the current
    one. No number and no background. */
function PhotoDots({ count, index }) {
  const shown = Math.min(count, MAX_DOTS);
  const at =
    count <= MAX_DOTS
      ? index
      : Math.round((index / (count - 1)) * (MAX_DOTS - 1));
  return (
    <span className="pf-bar" aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => (
        // Dots step aside for the wider bar, so every gap is the same.
        <i
          key={i}
          style={{ transform: `translateX(${Math.sign(i - at) * 6}px)` }}
        />
      ))}
      <b style={{ transform: `translateX(${at * 11}px)` }} />
    </span>
  );
}

/** Swipeable photo with heart, share and the 1/3 count. */
export function CardMedia({
  p,
  title,
  saved,
  onSave,
  onOpen,
  dots = false,
  children,
}) {
  const photos = (
    p.photos?.length ? p.photos : [`/${p.image || "apartment"}.jpg`]
  ).slice(0, 8);
  const [index, setIndex] = useState(0);
  const swipe = useRef(null);
  const share = async () => {
    const url = `${location.origin}${location.pathname}#property/${p.id}`;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        notifyAgent("Link copied");
      }
    } catch {
      /* share sheet closed */
    }
  };
  return (
    <div className="pf-media">
      {children}
      {/* One photo at a time; swipe sideways to change it. A strip of every
            photo in a scroller made iPhone Safari run out of memory on the map. */}
      <button
        type="button"
        className="pf-photo property-image"
        aria-label={"View " + p.title}
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY, moved: false };
        }}
        onPointerUp={(e) => {
          const start = swipe.current;
          if (!start || photos.length < 2) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
            start.moved = true;
            setIndex(
              (i) => (i + (dx < 0 ? 1 : -1) + photos.length) % photos.length,
            );
          }
        }}
        onClick={(e) => {
          if (swipe.current?.moved) {
            e.stopPropagation();
            swipe.current = null;
            return;
          }
          onOpen(p);
        }}
      >
        <img
          key={photos[index]}
          src={publicAsset(photos[index])}
          alt=""
          width="600"
          height="552"
          loading="lazy"
          decoding="async"
          draggable="false"
        />
      </button>
      <div className="pf-tools">
        <button
          type="button"
          className={"save-button heart-btn" + (saved ? " is-saved" : "")}
          aria-label={(saved ? "Unsave " : "Save ") + p.title}
          aria-pressed={saved}
          onClick={() => onSave(p.id)}
        >
          <FadeSwap swapKey={saved ? "saved" : "open"} className="save-heart">
            <Heart size={19} fill={saved ? "currentColor" : "none"} />
          </FadeSwap>
        </button>
        <button
          type="button"
          className="pf-share"
          aria-label={"Share " + p.title}
          onClick={share}
        >
          <Share2 size={18} aria-hidden="true" />
        </button>
      </div>
      {photos.length > 1 && dots && (
        <PhotoDots count={photos.length} index={index} />
      )}
      {photos.length > 1 && !dots && (
        <span className="pf-count" aria-hidden="true">
          <span className="pf-dots">
            {photos.slice(0, 3).map((src, i) => (
              <i
                key={src + i}
                className={
                  i ===
                  (photos.length <= 3
                    ? index
                    : Math.min(
                        2,
                        Math.round((index / (photos.length - 1)) * 2),
                      ))
                    ? "on"
                    : ""
                }
              />
            ))}
          </span>
          {index + 1}/{photos.length}
        </span>
      )}
    </div>
  );
}

/** Outlined facts, then ticked highlights on one line. `sameSize` keeps the
    empty rows, for lists where every card has the same height. */
export function CardFacts({ p, extra = [], sameSize = false }) {
  const facts = [...chips(p), ...extra];
  return (
    <>
      {(sameSize || facts.length > 0) && (
        <ul className="pf-chips">
          {facts.map(([Icon, text]) => (
            <li key={text}>
              <Icon size={13} aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
      )}
      {(sameSize || highlights(p).length > 0) && (
        <ul className="pf-ticks">
          {highlights(p).map((text) => (
            <li key={text}>
              <Check size={13} strokeWidth={2.8} aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const WhatsAppIcon = () => (
  <svg
    className="pf-wa-icon"
    width="17"
    height="17"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41" />
  </svg>
);

export function CardWhatsApp({ p, links, needsReveal, reveal }) {
  return needsReveal ? (
    <button
      type="button"
      className="pf-wa"
      aria-label={"WhatsApp " + p.title}
      onClick={() => reveal("whatsapp")}
    >
      <WhatsAppIcon />
      WhatsApp
    </button>
  ) : (
    <WhatsAppLink
      className="pf-wa"
      href={links.whatsapp || undefined}
      aria-label={"WhatsApp " + p.title}
    >
      <WhatsAppIcon />
      WhatsApp
    </WhatsAppLink>
  );
}
