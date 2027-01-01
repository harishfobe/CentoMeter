import React, { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
} from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { ListedBy } from "./PropertyMore";
import { contactProject } from "../lib/projectContact";
import { areaText, projectListing, projectPhotos } from "../data/projects";
import DetailHero from "./DetailHero";
import LoadingSkeleton from "./LoadingSkeleton";
import NearView from "./NearView";
import MapView from "../MapView";
import { EmiCalculator } from "../PropertyExtras";
import { openExternal } from "../lib/externalLink";
import { publicAsset } from "../lib/publicAsset";
import { priceRange, projectMix, projectPrice } from "./ProjectCard";
import "../styles/project-card.css";

/** Each BHK opens its own area range and starting price; plots have one set. */
function Sizes({ project }) {
  const groups = new Map();
  for (const o of project.options) {
    const name =
      project.image === "land" ? "Plot" : `${parseInt(o.label, 10)} BHK`;
    groups.set(name, [...(groups.get(name) || []), o]);
  }
  const names = [...groups.keys()].sort();
  const [picked, setPicked] = useState(names[0]);
  const options = groups.get(picked) || project.options;
  return (
    <>
      <h2>Sizes and prices</h2>
      {project.image !== "land" && (
        <div className="pj-bhk" role="group" aria-label="Choose a BHK">
          {names.map((name) => (
            <button
              type="button"
              key={name}
              aria-pressed={name === picked}
              onClick={() => setPicked(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <dl className="land-details-list">
        <div>
          <dt>{project.image === "land" ? "Plot area" : "Built-up area"}</dt>
          <dd>{areaText({ options }, " to ")} sq ft</dd>
        </div>
        <div>
          <dt>Starting price</dt>
          <dd>{projectPrice(Math.min(...options.map((o) => o.price)))}</dd>
        </div>
      </dl>
    </>
  );
}

/** The property page's contact bar. */
function ContactBar({ project }) {
  const { builder } = project;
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
            onClick={() => contactProject(project, "whatsapp")}
          >
            <WhatsAppIcon size={18} />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            className="sticky-contact-call"
            aria-label="Call now"
            onClick={() => contactProject(project, "call")}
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
                  src={publicAsset(projectPhotos(p)[0])}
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
  onRemove,
}) {
  // The same pin the property map draws, at the project's starting price.
  const start = projectListing(project);
  const [lat, lng] = project.point;
  return (
    <section className="page detail-page pd2 pj-page">
      <DetailHero
        photos={projectPhotos(project).map(publicAsset)}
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
            <div
              className="land-approval-banner"
              role="note"
              hidden={!project.approvals.length}
            >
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

          <Sizes key={project.id} project={project} />

          {project.about && (
            <>
              <h2>About the project</h2>
              <p className="description">{project.about}</p>
            </>
          )}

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

          {project.amenities.length > 0 && (
            <>
              <h2>Amenities</h2>
              <div className="amenities">
                {project.amenities.map((a) => (
                  <span key={a}>
                    <CheckCircle2 size={16} />
                    {a}
                  </span>
                ))}
              </div>
            </>
          )}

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

          {project.mine ? (
            <div className="pj-note">
              Saved on this device. Other people cannot see it yet.
              <button type="button" className="text-button" onClick={onRemove}>
                Remove this project
              </button>
            </div>
          ) : (
            <p className="pj-note">
              Sample project. The details are for illustration only.
            </p>
          )}
        </div>
      </div>
      <SimilarProjects items={similar} onOpen={onOpen} />
      <ContactBar project={project} />
    </section>
  );
}
