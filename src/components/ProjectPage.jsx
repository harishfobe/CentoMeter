import React from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
} from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { ListedBy } from "./PropertyMore";
import { notifyAgent } from "../lib/agentStore";
import { projectListing } from "../data/projects";
import DetailHero from "./DetailHero";
import LoadingSkeleton from "./LoadingSkeleton";
import NearView from "./NearView";
import MapView from "../MapView";
import { EmiCalculator } from "../PropertyExtras";
import { openExternal } from "../lib/externalLink";
import { publicAsset } from "../lib/publicAsset";
import { priceRange, projectMix, projectPrice, sqftText } from "./ProjectCard";
import "../styles/project-card.css";

// Sample photos: the project's own first, then the shared interior shot.
const photos = (project) =>
  (project.image === "land" ? ["land"] : [project.image, "interior"]).map(
    (name) => publicAsset(`/${name}.jpg`),
  );

const areaRange = (project) => {
  const areas = project.options.map((o) => o.area);
  return `${sqftText(Math.min(...areas))} to ${sqftText(Math.max(...areas))} sq ft`;
};

const bedrooms = (project) =>
  [...new Set(project.options.map((o) => `${parseInt(o.label, 10)} BHK`))].join(
    " and ",
  );

const noNumber = () =>
  notifyAgent("Sample project. No phone number is listed yet.");

/** The property page's contact bar; sample builders have no numbers. */
function ContactBar({ builder }) {
  return (
    <div
      className="sticky-contact-bar"
      role="region"
      aria-label="Contact listing"
    >
      <div className="sticky-contact-bar-inner">
        <div className="sticky-contact-meta">
          <span
            className="sticky-contact-avatar sticky-contact-initials"
            aria-hidden="true"
          >
            {builder[0]}
          </span>
          <div className="sticky-contact-copy">
            <strong className="sticky-contact-name">{builder}</strong>
            <span className="sticky-contact-status">Builder</span>
          </div>
        </div>
        <div className="sticky-contact-actions">
          <button
            type="button"
            className="sticky-contact-whatsapp"
            onClick={noNumber}
          >
            <WhatsAppIcon size={18} />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            className="sticky-contact-call"
            aria-label="Call now"
            onClick={noNumber}
          >
            <Phone size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

function SimilarProjects({ items, onOpen }) {
  if (!items.length) return null;
  return (
    <section
      className="similar-properties pd-similar"
      aria-label="Similar projects"
    >
      <h2>Similar projects</h2>
      <div className="sc-row">
        {items.map((p) => (
          <article className="sc-card" key={p.id}>
            <button
              type="button"
              className="sc-open"
              aria-label={"Open " + p.name}
              onClick={() => onOpen(p)}
            >
              <span className="sc-photo">
                <img
                  src={publicAsset(`/${p.image}.jpg`)}
                  width="300"
                  height="220"
                  loading="lazy"
                  alt=""
                />
              </span>
              <span className="sc-body">
                <span className="sc-price">
                  <b>{priceRange(p)}</b>
                </span>
                <span className="sc-title">{p.name}</span>
                <span className="sc-facts">
                  {projectMix(p)} · {p.locality}
                </span>
              </span>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

/** One whole development: what it is and every unit listed in it. */
export default function ProjectPage({
  project,
  similar = [],
  onOpen,
  onBack,
  onShare,
  onVisit,
}) {
  const plot = project.image === "land";
  // The same pin the property map draws, at the project's starting price.
  const start = {
    ...projectListing(project),
    lat: project.point[0],
    lng: project.point[1],
  };
  const [lat, lng] = project.point;
  return (
    <section className="page detail-page pd2 pj-page">
      <DetailHero
        photos={photos(project)}
        title={project.name}
        onBack={onBack}
        onShare={onShare}
      />
      <div className="detail-columns">
        <div className="pd-main">
          <header className="pd-head">
            <p className="detail-eyebrow">{project.kind}</p>
            <h1>{project.name}</h1>
            <p className="muted location-line">
              <MapPin size={15} aria-hidden="true" />
              {project.locality}, {project.city}
            </p>
            <p className="pj-range">{priceRange(project)}</p>
            <ul className="pd-chips" aria-label="Key details">
              <li>{project.status}</li>
              <li>{project.units}</li>
              <li>{project.land}</li>
            </ul>
            <div className="land-approval-banner" role="note">
              <ul className="land-approval-chips">
                {project.approvals.map((name) => (
                  <li key={name} className="land-approval-banner-item">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    {name} approved
                  </li>
                ))}
              </ul>
              <p>Claimed by the builder. Not verified by CentoMeter.</p>
            </div>
          </header>

          <h2>Sizes</h2>
          <dl className="land-details-list">
            {!plot && (
              <div>
                <dt>Configuration</dt>
                <dd>{bedrooms(project)}</dd>
              </div>
            )}
            <div>
              <dt>{plot ? "Plot area" : "Built-up area"}</dt>
              <dd>{areaRange(project)}</dd>
            </div>
            <div>
              <dt>Starting price</dt>
              <dd>{projectPrice(start.price)}</dd>
            </div>
          </dl>

          <h2>About the project</h2>
          <p className="description">{project.about}</p>

          <h2>Project details</h2>
          <dl className="land-details-list">
            {[["Builder", project.builder], ...project.facts].map(
              ([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ),
            )}
          </dl>

          <h2>Amenities</h2>
          <div className="amenities">
            {project.amenities.map((a) => (
              <span key={a}>
                <CheckCircle2 size={16} />
                {a}
              </span>
            ))}
          </div>

          <button
            type="button"
            className="primary contact-visit detail-mobile-visit"
            onClick={() => onVisit(start)}
          >
            Book a site visit
          </button>
          <ListedBy p={start} />

          <div className="surroundings-heading">
            <h2>Location</h2>
          </div>
          <div className="detail-map">
            <NearView fallback={<LoadingSkeleton kind="map" />}>
              <MapView
                staticView
                city={project.city}
                focusPoint={project.point}
                items={[start]}
                selected={project.id}
              />
            </NearView>
          </div>
          <a
            className="map-directions pd-directions"
            href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={openExternal}
          >
            <span className="pd-directions-icon" aria-hidden="true">
              <Navigation size={18} />
            </span>
            <span className="pd-directions-copy">
              <b>Get directions</b>
              <small>
                {project.locality}, {project.city}
              </small>
            </span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>

          <EmiCalculator p={start} />

          <p className="pj-note">
            Sample project. The details are for illustration only.
          </p>
        </div>
      </div>
      <SimilarProjects items={similar} onOpen={onOpen} />
      <ContactBar builder={project.builder} />
    </section>
  );
}
