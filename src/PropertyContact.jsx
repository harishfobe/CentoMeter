import { isSampleListing } from "./listingPresentation";
import WhatsAppLink from "./components/WhatsAppLink";
import React from "react";
import { exactLocation } from "./lib/locationAccess";
import { listedByRole } from "./listingFit";
import { indianMobile } from "./PropertyModel";
import { agents } from "./lib/catalog";
import { useContactReveal } from "./lib/contactContext";
import { Phone, UserRound } from "lucide-react";
import WhatsAppIcon from "./components/WhatsAppIcon";
/**
 * One number rule for every contact button. Calls prefer the phone number,
 * WhatsApp prefers the WhatsApp number, and each falls back to the other
 * (and to the listing agent's own number), so the two buttons never disagree.
 */
export function listingNumbers(p, agent = null) {
  const owner =
    agent || (p?.agentId ? agents.find((a) => a.id === p.agentId) : null);
  const agentNumber = indianMobile(owner?.whatsapp);
  const phone = indianMobile(p?.contactPhone) || indianMobile(p?.phone);
  const whatsapp = indianMobile(p?.whatsapp);
  const call = phone || whatsapp || agentNumber || null;
  const chat = whatsapp || phone || agentNumber || null;
  return {
    call: call ? "91" + call : null,
    whatsapp: chat ? "91" + chat : null,
    whatsappDigits: chat,
  };
}
function initials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
/** Resolve agent vs owner contact presentation for the sticky contact bar. */
export function resolveListingContact(p, agent = null) {
  // A dedicated agent has a profile; "Agent" alone is only the lister's role.
  const isAgent = Boolean(agent || p.agentId);
  const listed = isAgent ? "Agent" : listedByRole(p);
  const name =
    agent?.name ||
    p.contactName ||
    (listed === "Owner" ? "Property owner" : listed);
  const role = isAgent
    ? "Partner"
    : listed === "Owner"
      ? "Property owner"
      : listed;
  const numbers = listingNumbers(p, agent);
  const callDigits = numbers.call;
  // Keep the agent's listed WhatsApp (even a masked demo one) so the
  // button explains itself instead of disappearing.
  const whatsappNumber = numbers.whatsappDigits || agent?.whatsapp || null;
  const whatsappMessage = isAgent
    ? "Hello, I am interested in " + p.title + " (" + p.id + ") on CentoMeter."
    : "Hi, I saw your property on CentoMeter — " +
      p.title +
      " in " +
      [p.locality, p.city].filter(Boolean).join(", ") +
      ". Please share more details.";
  const replyMins = agent?.responseTimeMins;
  const hasReplyEstimate =
    replyMins != null &&
    Number.isFinite(Number(replyMins)) &&
    Number(replyMins) > 0;
  return {
    isAgent,
    name,
    role,
    avatar: agent?.avatar || null,
    initials: initials(name),
    callHref: callDigits ? "tel:+" + callDigits : null,
    whatsappNumber,
    whatsappMessage,
    hasReplyEstimate,
    replyLabel: hasReplyEstimate
      ? replyMins < 60
        ? replyMins + " mins"
        : Math.round(replyMins / 60) + " h"
      : null,
  };
}
export function listingContactLinks(p) {
  const { call: phone, whatsapp } = listingNumbers(p);
  return {
    call: phone ? "tel:+" + phone : null,
    whatsapp: whatsapp
      ? "https://wa.me/" +
        whatsapp +
        "?text=" +
        encodeURIComponent(
          "Hi, I am interested in " +
            p.title +
            " in " +
            p.locality +
            ", " +
            p.city +
            ". Please share more details.",
        )
      : null,
  };
}
export function SellerProfile({ p }) {
  return (
    <div className="seller-profile">
      <span className="seller-avatar" aria-hidden="true">
        <UserRound size={20} />
      </span>
      <div>
        <strong>{p.contactName || "Property owner"}</strong>
        <small>{listedByRole(p)}</small>
      </div>
    </div>
  );
}
export function ContactButtons({ p, onReveal, revealHint }) {
  const links = listingContactLinks(p);
  if (onReveal && !links.call && !links.whatsapp)
    return (
      <div className="direct-contact">
        <div className="direct-contact-buttons">
          <button type="button" className="contact-call" onClick={onReveal}>
            <Phone size={17} />
            Call now
          </button>
          <button type="button" className="contact-whatsapp" onClick={onReveal}>
            <WhatsAppIcon size={18} />
            WhatsApp
          </button>
        </div>
        {revealHint && (
          <small className="contact-unavailable">{revealHint}</small>
        )}
      </div>
    );
  return (
    <div className="direct-contact">
      <div className="direct-contact-buttons">
        {links.call ? (
          <a className="contact-call" href={links.call}>
            <Phone size={17} />
            Call now
          </a>
        ) : (
          <button className="contact-call" disabled>
            <Phone size={17} />
            Call now
          </button>
        )}
        {links.whatsapp ? (
          <WhatsAppLink className="contact-whatsapp" href={links.whatsapp}>
            <WhatsAppIcon size={18} />
            WhatsApp
          </WhatsAppLink>
        ) : (
          <button className="contact-whatsapp" disabled>
            <WhatsAppIcon size={18} />
            WhatsApp
          </button>
        )}
      </div>
      {!links.call && !links.whatsapp && (
        <small className="contact-unavailable">
          Contact number not provided
        </small>
      )}
    </div>
  );
}
export function propertyHotspots(p, requests = []) {
  const point = exactLocation(p, requests);
  // We only have example places; never show them on a real listing.
  if (!point || !isSampleListing(p)) return [];
  const [lat, lng] = point;
  const east = 111.32 * Math.cos((lat * Math.PI) / 180);
  return [
    {
      id: "school",
      label: "School",
      distance: "600 m",
      north: 0.45,
      east: -0.4,
      glyph: "S",
    },
    {
      id: "hospital",
      label: "Hospital",
      distance: "1.2 km",
      north: 0.75,
      east: 0.94,
      glyph: "H",
    },
    {
      id: "transit",
      label: "Transit",
      distance: "900 m",
      north: -0.65,
      east: -0.62,
      glyph: "T",
    },
    {
      id: "retail",
      label: "Retail",
      distance: "1.8 km",
      north: -1.25,
      east: 1.3,
      glyph: "R",
    },
  ].map((x) => ({
    ...x,
    lat: lat + x.north / 111.32,
    lng: lng + x.east / east,
  }));
}

/**
 * Contact links for a property card. On the live site an owner's number is
 * private, so when the card has none it can fetch it on tap (signing in first
 * if needed) and then open the call or WhatsApp with that same number.
 */
export function useCardContact(p) {
  const ctx = useContactReveal();
  const full = ctx?.withContact ? ctx.withContact(p) : p;
  const links = listingContactLinks(full);
  const needsReveal =
    !!ctx?.reveal && !p.agentId && !links.call && !links.whatsapp;
  const reveal = async (kind) => {
    const contact = await ctx.reveal(p);
    if (!contact) return;
    const next = listingContactLinks({ ...p, ...contact });
    const url = kind === "call" ? next.call : next.whatsapp;
    if (url) window.location.assign(url);
  };
  return { links, needsReveal, reveal };
}
