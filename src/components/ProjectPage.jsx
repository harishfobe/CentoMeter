import React from "react";
import {
  ArrowUpRight,
  BedDouble,
  Building,
  CalendarDays,
  CheckCircle2,
  Heart,
  LandPlot,
  MapPin,
  Navigation,
  Phone,
  Scan,
  Trash2,
} from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { ListedBy } from "./PropertyMore";
import { contactProject } from "../lib/projectContact";
import ProjectVisits from "./ProjectVisits";
import {
  areaText,
  projectListing,
  projectPhotos,
  projectTypes,
} from "../data/projects";
import { FadeSwap } from "../lib/motionUi";
import LandRate from "./LandRate";
import DetailHero from "./DetailHero";
import LoadingSkeleton from "./LoadingSkeleton";
import NearView from "./NearView";
import MapView from "../MapView";
import { EmiCalculator } from "../PropertyExtras";
import { openExternal } from "../lib/externalLink";
import { publicAsset } from "../lib/publicAsset";
import { priceRange, projectMix, sqftText } from "./ProjectCard";
import "../styles/project-card.css";

const perSqft = (options) => Math.min(...options.map((o) => o.price / o.area));

/** Everything the builder filled in, in the order the post form asks it. */
function detailRows(project) {
  const plot = project.image === "land";
  const [, possession] = project.status.match(/^Possession (.+)/) || [];
  const unit = project.units.replace(/^[\d,.]+ /, "");
  return [
    ["Project type", plot ? "Plot" : projectTypes[project.image]],
    ["Builder", project.builder],
    possession ? ["Possession", possession] : ["Status", project.status],
    !plot && ["Configuration", projectMix(project)],
    [`Total ${unit}`, project.units.slice(0, -unit.length - 1)],
    ["Land area", project.land],
    ...project.facts,
    ...project.approvals.map((a) => [`${a} approval`, "Claimed by builder"]),
  ].filter(Boolean);
}

/** Used when the builder left the description blank: only what they filled in. */
const aboutText = (p) =>
  `${p.name} is ${{ apartment: "an apartment", villa: "a villa", land: "a plot" }[p.image]} project by ${p.builder} in ${p.locality}, ${p.city}, with ${p.units} on ${p.land}.`;

/** One card for each BHK, or one for the plots: area range, then price. */
function Sizes({ project }) {
  const plot = project.image === "land";
  const groups = new Map();
  for (const o of project.options) {
    const name = plot ? "Plots" : `${parseInt(o.label, 10)} BHK`;
    groups.set(name, [...(groups.get(name) || []), o]);
  }
  return (
    <>
      <h2>Sizes and prices</h2>
      <ul className="pj-sizes" aria-label="Sizes and prices">
        {[...groups].sort().map(([name, options]) => (
          <li key={name}>
            <b>{name}</b>
            <small>{plot ? "Plot area" : "Built-up area"}</small>
            <span>{areaText({ options }, " – ")} sq ft</span>
            <strong>{priceRange({ options })}</strong>
          </li>
        ))}
      </ul>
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

function SimilarProjects({ items, saved, onSave, onOpen }) {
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
            <button
              type="button"
              className="sc-heart save-button heart-btn"
              aria-label={(saved.includes(p.id) ? "Unsave " : "Save ") + p.name}
              aria-pressed={saved.includes(p.id)}
              onClick={() => onSave(p.id)}
            >
              <FadeSwap
                className="save-heart"
                swapKey={saved.includes(p.id) ? "on" : "off"}
              >
                <Heart
                  size={18}
                  fill={saved.includes(p.id) ? "currentColor" : "none"}
                />
              </FadeSwap>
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
  saved = [],
  onSave,
  onOpen,
  onBack,
  onShare,
  onVisit,
  visits = [],
  onRemove,
}) {
  // The same pin the property map draws, at the project's starting price.
  const start = projectListing(project);
  const [lat, lng] = project.point;
  const plot = project.image === "land";
  const keyFacts = [
    [Scan, `${areaText(project)} sq ft`],
    !plot && [BedDouble, projectMix(project)],
    [plot ? LandPlot : Building, project.units],
    [CalendarDays, project.status],
  ].filter(Boolean);
  return (
    <section className="page detail-page pd2 pj-page">
      <DetailHero
        photos={projectPhotos(project).map(publicAsset)}
        title={project.name}
        onBack={onBack}
        saved={saved.includes(project.id)}
        onSave={() => onSave(project.id)}
        onShare={onShare}
      />
      <div className="detail-columns">
        <div className="pd-main">
          <header className="pd-head">
            <p className="detail-eyebrow">{project.kind} · For sale</p>
            <h1>{project.name}</h1>
            <p className="muted location-line">
              <MapPin size={15} aria-hidden="true" />
              {project.locality}, {project.city}
            </p>
            <div className="pd-price">
              <div className="pd-price-top">
                <strong>{priceRange(project)}</strong>
              </div>
              <p className="pd-rates">
                <span>
                  from{" "}
                  {plot ? (
                    <LandRate perSqft={perSqft(project.options)} />
                  ) : (
                    `₹${sqftText(Math.round(perSqft(project.options)))}/sq ft`
                  )}
                </span>
              </p>
            </div>
            <ul className="pd-chips" aria-label="Key details">
              {keyFacts.map(([Icon, text]) => (
                <li key={text}>
                  <Icon size={15} aria-hidden="true" />
                  {text}
                </li>
              ))}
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

          <Sizes project={project} />

          <h2>Project details</h2>
          <dl className="land-details-list">
            {detailRows(project).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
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

          <section className="pj-about" aria-label="About the project">
            <h2>About the project</h2>
            <p className="description">{project.about || aboutText(project)}</p>
          </section>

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

          {project.mine && project.live && <ProjectVisits visits={visits} />}

          <div className="pd-report">
            <small>
              {project.live
                ? project.mine
                  ? "Your project. Buyers can see it."
                  : "Details come from the builder and are not verified by CentoMeter."
                : project.mine
                  ? "Saved on this device. Other people cannot see it yet."
                  : "Sample project"}
            </small>
            {project.mine && (
              <button type="button" className="text-button" onClick={onRemove}>
                <Trash2 size={14} aria-hidden="true" />
                Remove project
              </button>
            )}
          </div>

          <EmiCalculator p={start} />
        </div>
      </div>
      <SimilarProjects
        items={similar}
        saved={saved}
        onSave={onSave}
        onOpen={onOpen}
      />
      <ContactBar project={project} />
    </section>
  );
}
