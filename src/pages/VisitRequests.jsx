import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CalendarDays,
  Clock3,
  Inbox,
  Mail,
  MessageCircle,
  Phone,
} from "lucide-react";
import WhatsAppLink from "../components/WhatsAppLink";
import { formatPhone } from "../components/PhoneInput";
import { galleryPhotos } from "../Discovery";
import { decideVisit, notifyAgent } from "../lib/agentStore";
import { groupVisits, todayInIndia, visitGroup } from "../lib/ownerVisits";
import "../styles/agent-dashboard-v2.css";
import "../styles/visit-requests.css";

const TABS = [
  ["new", "New", "No new visit requests."],
  ["accepted", "Accepted", "No accepted visits coming up."],
  ["past", "Past", "No past or declined visits."],
];
const STATUS = {
  accepted: "Accepted",
  declined: "Declined",
  cancelled: "Cancelled",
};

function visitDay(value) {
  const day = new Date(value + "T00:00:00");
  return Number.isNaN(day.getTime())
    ? value
    : day.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
}

function VisitCard({
  visit: v,
  listing,
  today,
  busy,
  onDecide,
  onDone,
  onOpen,
}) {
  const name = v.buyer?.name || "Buyer";
  const phone = String(v.buyer?.phone || "");
  const title = listing?.title || "Your listing";
  const gone = !!v.date && v.date < today;
  // The New and Accepted tabs already say the status; Past mixes several.
  const past = visitGroup(v, today) === "past";
  const cancelled = v.status === "cancelled";
  const when = visitDay(v.date) + (v.slot ? ", " + v.slot : "");
  const message =
    v.status === "accepted" && !gone
      ? `Hi ${name}, your visit to ${title} on ${when} is confirmed.`
      : `Hi ${name}, about your visit request for ${title} on ${when}.`;
  return (
    <article className="ad2-card vq-card" aria-label={`Visit by ${name}`}>
      <button type="button" className="ad2-card-prop vq-prop" onClick={onOpen}>
        {listing ? (
          <img src={galleryPhotos(listing)[0]} width="48" height="48" alt="" />
        ) : null}
        <h2>{title}</h2>
        {past ? (
          <span className={"request-status status-" + v.status}>
            {v.status === "requested"
              ? "Not answered"
              : STATUS[v.status] || v.status}
          </span>
        ) : null}
      </button>
      <p className="vq-when">
        <span>
          <CalendarDays size={16} aria-hidden="true" />
          {visitDay(v.date)}
        </span>
        {v.slot ? (
          <span>
            <Clock3 size={16} aria-hidden="true" />
            {v.slot}
          </span>
        ) : null}
      </p>
      <div className="ad2-buyer">
        <i aria-hidden="true">{name[0].toUpperCase()}</i>
        <p>
          {name}
          <small>
            {[
              formatPhone(phone) || "No phone",
              v.method && "Prefers " + v.method,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </p>
      </div>
      {!cancelled && (phone || v.email) ? (
        <div className="vq-contact">
          {phone ? (
            <>
              <a href={"tel:+91" + phone} aria-label={"Call " + name}>
                <Phone size={16} aria-hidden="true" />
                Call
              </a>
              <WhatsAppLink
                number={phone}
                message={message}
                aria-label={"WhatsApp " + name}
              >
                <MessageCircle size={16} aria-hidden="true" />
                WhatsApp
              </WhatsAppLink>
            </>
          ) : null}
          {v.email ? (
            <a href={"mailto:" + v.email} aria-label={"Email " + name}>
              <Mail size={16} aria-hidden="true" />
              Email
            </a>
          ) : null}
        </div>
      ) : null}
      {!gone && v.status === "requested" ? (
        <div className="ad2-actions">
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => onDecide("accepted")}
          >
            Accept
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => onDecide("declined")}
          >
            Decline
          </button>
        </div>
      ) : null}
      {onDone &&
      (v.status === "accepted" || (gone && v.status === "requested")) ? (
        <button type="button" className="primary vq-done" onClick={onDone}>
          <Check size={17} aria-hidden="true" />
          Visit done
        </button>
      ) : null}
      {!gone && ["accepted", "declined"].includes(v.status) ? (
        <button
          type="button"
          className="text-button vq-change"
          disabled={busy}
          onClick={() =>
            onDecide(v.status === "accepted" ? "declined" : "accepted")
          }
        >
          {v.status === "accepted" ? "Can’t do this visit" : "Accept instead"}
        </button>
      ) : null}
    </article>
  );
}

/** Visits buyers booked on the signed-in owner's listings. */
export default function VisitRequests({
  visits,
  listings,
  onRefresh,
  onBack,
  onOpenListing,
  onDone,
}) {
  const today = todayInIndia();
  const groups = groupVisits(visits, today);
  const [tab, setTab] = useState("new");
  const [busy, setBusy] = useState(() => new Set());
  const [loading, setLoading] = useState(!!onRefresh);
  const [failed, setFailed] = useState(false);
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;
  const load = () => {
    if (!refresh.current) return;
    setLoading(true);
    setFailed(false);
    refresh
      .current()
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const decide = async (visit, status) => {
    if (busy.has(visit.id)) return;
    setBusy((ids) => new Set(ids).add(visit.id));
    try {
      await decideVisit(visit.id, status);
      notifyAgent(
        status === "accepted"
          ? "Visit accepted. Call or message to confirm."
          : "Visit declined.",
      );
    } catch (error) {
      notifyAgent(error.message);
    } finally {
      setBusy((ids) => {
        const next = new Set(ids);
        next.delete(visit.id);
        return next;
      });
    }
  };

  const shown = groups[tab];
  return (
    <section className="page agent-feature agent-desk ad2 vq">
      <div className="ad2-bar">
        <button
          type="button"
          className="ad2-round"
          aria-label="Back to profile"
          onClick={onBack}
        >
          <ArrowLeft size={19} aria-hidden="true" />
        </button>
        <h1>Visit requests</h1>
      </div>
      <p className="vq-intro">
        Buyers who want to see your property. They see your reply in Activity.
      </p>
      <div className="ad2-chips" role="group" aria-label="Show visits">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
            <b>{groups[key].length}</b>
          </button>
        ))}
      </div>
      {failed ? (
        <div className="ad2-empty" role="alert">
          <p>Visit requests could not be loaded.</p>
          <button type="button" className="secondary" onClick={load}>
            Try again
          </button>
        </div>
      ) : null}
      {!shown.length && !failed ? (
        <div className="ad2-empty" role="status">
          <Inbox size={24} aria-hidden="true" />
          <p>
            {loading
              ? "Loading visit requests…"
              : TABS.find(([key]) => key === tab)[2]}
          </p>
        </div>
      ) : null}
      {shown.map((v) => (
        <VisitCard
          key={v.id}
          visit={v}
          today={today}
          listing={listings.find((p) => String(p.id) === String(v.propertyId))}
          busy={busy.has(v.id)}
          onDecide={(status) => decide(v, status)}
          onDone={onDone && (() => onDone(v))}
          onOpen={() => onOpenListing(v.propertyId)}
        />
      ))}
    </section>
  );
}
