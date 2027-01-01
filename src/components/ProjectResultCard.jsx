import React from "react";
import { motion } from "motion/react";
import { BedDouble, Check, LandPlot, MapPin, Phone, Scan } from "lucide-react";
import { tapTransition } from "../lib/motionUi";
import { contactProject } from "../lib/projectContact";
import { areaText, projectPhotos } from "../data/projects";
import LandRate, { CardOpen } from "./LandRate";
import { CardMedia } from "./CardParts";
import WhatsAppIcon from "./WhatsAppIcon";
import { priceRange, projectMix, sqftText } from "./ProjectCard";
import "../styles/project-card.css";

/** A builder project, drawn like the property cards around it. */
export default function ProjectResultCard({ project, saved, onSave, onOpen }) {
  const plot = project.image === "land";
  const lowest = Math.min(...project.options.map((o) => o.price / o.area));
  const open = () => onOpen(project);
  const media = {
    id: project.id,
    title: project.name,
    photos: projectPhotos(project),
  };
  const facts = [
    [Scan, `${areaText(project)} sq ft`],
    [plot ? LandPlot : BedDouble, plot ? project.units : projectMix(project)],
  ];
  const ticks = [
    ...project.approvals.map((name) => `${name} Approved`),
    project.amenities[0],
  ].filter(Boolean);
  return (
    <motion.article
      className="property-card pf-card pj-result"
      transition={{ scale: tapTransition }}
      onClick={(e) => {
        if (e.target.closest("button, a, input, select, label")) return;
        open();
      }}
    >
      <CardMedia
        p={media}
        title={project.name}
        path={"project/" + project.id}
        saved={saved}
        onSave={onSave}
        onOpen={open}
      >
        <span className="pj-status">Project · {project.status}</span>
      </CardMedia>
      <div className="pf-body">
        <CardOpen
          split={plot}
          className="property-copy"
          label={plot ? project.name : undefined}
          onClick={open}
        >
          <span className="pf-eyebrow">
            <MapPin size={15} aria-hidden="true" />
            {project.locality} • {project.kind}
          </span>
          <h3>{project.name}</h3>
          <span className="pf-price price">
            <strong>{priceRange(project)}</strong>
            <small>
              from{" "}
              {plot ? (
                <LandRate perSqft={lowest} />
              ) : (
                `₹${sqftText(Math.round(lowest))}/sq ft`
              )}
            </small>
          </span>
        </CardOpen>
        <ul className="pf-chips">
          {facts.map(([Icon, text]) => (
            <li key={text}>
              <Icon size={13} aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
        <ul className="pf-ticks">
          {ticks.map((text) => (
            <li key={text}>
              <Check size={13} strokeWidth={2.8} aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
        <div className="pf-foot">
          <span className="pf-avatar" aria-hidden="true">
            B
          </span>
          <p className="pf-meta">
            <b>Builder</b>
            <small>{project.builder}</small>
          </p>
          <div className="pf-actions">
            <button
              type="button"
              className="pf-wa"
              aria-label={"WhatsApp " + project.name}
              onClick={() => contactProject(project, "whatsapp")}
            >
              <WhatsAppIcon size={17} />
              WhatsApp
            </button>
            <button
              type="button"
              className="pf-call"
              aria-label={"Call " + project.name}
              onClick={() => contactProject(project, "call")}
            >
              <Phone size={16} aria-hidden="true" />
              Contact
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
