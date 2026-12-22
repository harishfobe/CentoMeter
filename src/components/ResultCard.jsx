import React, { memo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Bath,
  BedDouble,
  Check,
  Compass,
  Heart,
  MapPin,
  MoveDiagonal2,
  Phone,
  Route,
  Scan,
  Share2,
  Sofa,
} from "lucide-react";
import { FadeSwap, tapTransition } from "../lib/motionUi";
import { typeLabel } from "../PropertyTypes";
import { publicAsset } from "../lib/publicAsset";
import { notifyAgent } from "../lib/agentStore";
import { listingContactLinks } from "../PropertyContact";
import {
  landCardUpdated,
  listingCardPrice,
  listingCardRate,
  posterRole,
} from "../listingPresentation";
import WhatsAppLink from "./WhatsAppLink";
import "../styles/result-card.css";
import "../styles/heart.css";

const SQFT_PER_CENT = 435.6;
const trim = (n, d) => String(Number(n.toFixed(d)));
const isLand = (p) => p.type === "Land";

/** "₹50L", "₹1.09Cr"; rent keeps the app's monthly format. */
function bigPrice(p) {
  if (p.mode === "RENT") return listingCardPrice(p);
  const v = Number(p.price);
  if (!Number.isFinite(v)) return "";
  if (v >= 1e7) return `₹${trim(v / 1e7, 2)}Cr`;
  return `₹${trim(v / 1e5, 1)}L`;
}

/** Price per sq ft only (rent keeps the app's own rate line). */
function rates(p) {
  const v = Number(p.price);
  const sqft = Number(p.area);
  if (p.mode === "RENT" || !(v > 0) || !(sqft > 0))
    return listingCardRate(p)?.text || "";
  return `₹${Math.round(v / sqft).toLocaleString("en-IN")} / sq ft`;
}

function kindLabel(p) {
  if (isLand(p)) {
    const kind = p.landType || p.subtype;
    return kind === "Agricultural"
      ? "Agricultural land"
      : `${kind || "Residential"} plot`;
  }
  return typeLabel(p.type) || p.type;
}

function headline(p) {
  const where = p.locality ? ` in ${p.locality}` : "";
  if (isLand(p) && Number(p.area) > 0) {
    const cents = trim(Number(p.area) / SQFT_PER_CENT, 2);
    const kind = kindLabel(p)
      .replace(/\bplot\b/, "Plot")
      .replace(/\bland\b/, "Land");
    return `${cents} Cents ${kind.charAt(0).toUpperCase() + kind.slice(1)}${where}`;
  }
  if (Number(p.beds) > 0) return `${p.beds} BHK ${kindLabel(p)}${where}`;
  return `${kindLabel(p)}${where}`;
}

function chips(p) {
  const out = [];
  const sqft = Number(p.area);
  if (isLand(p)) {
    if (sqft > 0)
      out.push([
        Scan,
        `${trim(sqft / SQFT_PER_CENT, 2)} Cents (${Math.round(sqft).toLocaleString("en-IN")} sq ft)`,
      ]);
    if (p.width && p.length)
      out.push([MoveDiagonal2, `${p.width} × ${p.length} ft`]);
    if (p.facing) out.push([Compass, p.facing]);
    if (p.roadWidth) {
      const road = String(p.roadWidth).trim();
      out.push([
        Route,
        `${/^\d+(\.\d+)?$/.test(road) ? road + " ft" : road} road`,
      ]);
    }
    return out;
  }
  if (sqft > 0)
    out.push([Scan, `${Math.round(sqft).toLocaleString("en-IN")} sq ft`]);
  if (Number(p.beds) > 0) out.push([BedDouble, `${p.beds} BHK`]);
  if (Number(p.baths) > 0)
    out.push([Bath, `${p.baths} ${Number(p.baths) === 1 ? "Bath" : "Baths"}`]);
  if (p.furnishing) out.push([Sofa, p.furnishing]);
  else if (p.facing) out.push([Compass, p.facing]);
  return out;
}

function highlights(p) {
  const pool = [
    ...(p.tag ? [p.tag] : []),
    ...(Array.isArray(p.amenities) ? p.amenities : []),
    ...(Array.isArray(p.features) ? p.features : []),
  ];
  const skip = /road access|negotiable|parking/i;
  return [...new Set(pool)].filter((x) => !skip.test(x)).slice(0, 3);
}

/** Short age for the footer: "Today", "3d ago", "9w ago", "4mo ago". */
function postedShort(p) {
  const t = Date.parse(p?.postedAt || p?.createdAt || "");
  if (!Number.isFinite(t)) return "";
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days < 0) return "";
  if (days === 0) return "Today";
  if (days < 14) return `${days}d ago`;
  if (days < 90) return `${Math.round(days / 7)}w ago`;
  return `${Math.round(days / 30)}mo ago`;
}

function ResultCard({ p, saved, onSave, onOpen, entrance = null }) {
  const enterAt = useRef(entrance);
  const slot = enterAt.current;
  const play = typeof slot === "number";
  const photos = (
    p.photos?.length ? p.photos : [`/${p.image || "apartment"}.jpg`]
  ).slice(0, 8);
  const [index, setIndex] = useState(0);
  const swipe = useRef(null);
  const role = posterRole(p);
  const posted = postedShort(p);
  const postedFull = landCardUpdated(p) || "";
  const links = listingContactLinks(p);
  const title = headline(p);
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
      <div className="pf-media">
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
        {photos.length > 1 && (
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
      <div className="pf-body">
        <button
          type="button"
          className="property-copy"
          onClick={() => onOpen(p)}
        >
          <span className="pf-eyebrow">
            <MapPin size={15} aria-hidden="true" />
            {[p.locality, kindLabel(p)].filter(Boolean).join(" • ")}
          </span>
          <h3>{title}</h3>
          <span className="pf-price price">
            <strong>{bigPrice(p)}</strong>
            {rates(p) && <small>{rates(p)}</small>}
          </span>
        </button>
        {chips(p).length > 0 && (
          <ul className="pf-chips">
            {chips(p).map(([Icon, text]) => (
              <li key={text}>
                <Icon size={16} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        )}
        {highlights(p).length > 0 && (
          <ul className="pf-ticks">
            {highlights(p).map((text) => (
              <li key={text}>
                <Check size={13} strokeWidth={2.8} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        )}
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
            <WhatsAppLink
              className="pf-wa"
              href={links.whatsapp || undefined}
              aria-label={"WhatsApp " + p.title}
            >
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
              WhatsApp
            </WhatsAppLink>
            {links.call ? (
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
