import WhatsAppLink from "../WhatsAppLink";
import React from "react";
import {
  BadgeCheck,
  Instagram,
  MapPin,
  Phone,
  Share2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import WhatsAppIcon from "../WhatsAppIcon";
import { indianMobile } from "../../PropertyModel";
import { responseLabel } from "../../lib/agents";
import StatsRow from "./StatsRow";
import { notifyAgent, toggleStore, useAgentStore } from "../../lib/agentStore";
import { openExternal } from "../../lib/externalLink";
import { publicAsset } from "../../lib/publicAsset";

function ContactButton({ agent }) {
  const number = agent.phone || agent.whatsapp || "";
  const digits = indianMobile(number);
  const content = (
    <>
      <Phone size={17} aria-hidden="true" /> Contact
    </>
  );
  if (digits) {
    return (
      <a className="secondary agent-reach" href={"tel:+91" + digits}>
        {content}
      </a>
    );
  }
  return (
    <button
      type="button"
      className="secondary agent-reach"
      onClick={() =>
        notifyAgent(
          number
            ? number + " is not a working contact number."
            : "No contact number is listed for this agent.",
        )
      }
    >
      {content}
    </button>
  );
}
export default function AgentHeader({ agent: a, count, onShare }) {
  const s = useAgentStore();
  const followed = s.followed.includes(a.id);
  const areas = Array.isArray(a.serviceAreas) ? a.serviceAreas : [];
  const specialties = Array.isArray(a.specialties) ? a.specialties : [];
  return (
    <header className="agent-profile-heading av-hero">
      <div
        className={"av-cover tone-" + (a.coverTone || "zinc")}
        aria-hidden="true"
      />
      <div className="av-hero-body">
        <div className="av-hero-top">
          <span className="av-avatar lg">
            <img src={publicAsset(a.avatar)} alt="" width="84" height="84" />
          </span>
          <button
            type="button"
            className="av-follow"
            aria-pressed={followed}
            onClick={() => toggleStore("followed", a.id)}
          >
            {followed ? (
              <UserCheck size={15} aria-hidden="true" />
            ) : (
              <UserPlus size={15} aria-hidden="true" />
            )}
            {followed ? "Following" : "Follow"}
          </button>
        </div>
        <h1>
          {a.name}
          {a.verified && (
            <abbr title="Verification flag, not an independent identity or RERA check">
              <BadgeCheck size={20} aria-hidden="true" />
              <span className="av-sr">Verified</span>
            </abbr>
          )}
        </h1>
        <p className="av-handle">
          @{a.handle}
          {a.reraAgentNo ? " · RERA " + a.reraAgentNo : ""}
        </p>
        <p className="av-loc">
          <MapPin size={14} aria-hidden="true" />
          {a.city}
          {Array.isArray(a.languages) && a.languages.length
            ? " · Speaks " + a.languages.join(", ")
            : ""}
        </p>
        {responseLabel(a) && (
          <p className="agent-response av-reply">
            <span aria-hidden="true" />
            {responseLabel(a)}
          </p>
        )}
        {a.bio && <p className="av-bio">{a.bio}</p>}
        <StatsRow agent={a} count={count} compact />
        <div className="action-row av-actions">
          <ContactButton agent={a} />
          <WhatsAppLink
            className="primary agent-reach"
            number={a.whatsapp}
            message={
              "Hello " +
              a.name +
              ", I am interested in your CentoMeter listings."
            }
          >
            <WhatsAppIcon size={17} /> WhatsApp
          </WhatsAppLink>
        </div>
        <div className="av-links">
          <button type="button" onClick={onShare}>
            <Share2 size={15} aria-hidden="true" /> Share
          </button>
          {a.instagramUrl ? (
            <a
              href={a.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={openExternal}
            >
              <Instagram size={15} aria-hidden="true" /> Instagram
            </a>
          ) : null}
        </div>
        {(areas.length > 0 || specialties.length > 0) && (
          <div className="av-areas">
            {areas.length > 0 && (
              <div>
                <h2>Works in</h2>
                <p>
                  {areas.map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                </p>
              </div>
            )}
            {specialties.length > 0 && (
              <div>
                <h2>Specialises in</h2>
                <p>
                  {specialties.map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
