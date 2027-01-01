import React from "react";
import { ArrowRight } from "lucide-react";
import { publicAsset } from "../lib/publicAsset";
import { bigPrice } from "../lib/listingSummary";
import "../styles/project-card.css";

export const projectPrice = (price) => bigPrice({ price, mode: "BUY" });
export const sqftText = (n) => n.toLocaleString("en-IN");

/** Lowest to highest price across the sizes of the project. */
export const priceRange = (project) => {
  const prices = project.options.map((o) => o.price);
  return `${projectPrice(Math.min(...prices))} – ${projectPrice(Math.max(...prices))}`;
};

/** "2 & 3 BHK", "3 & 4 BHK villas" or "Plots": what a buyer can pick from. */
export const projectMix = (project) => {
  if (project.kind === "Plot layout") return "Plots";
  const beds = [...new Set(project.options.map((o) => parseInt(o.label, 10)))];
  return (
    beds.join(" & ") +
    " BHK" +
    (project.kind === "Gated community" ? " villas" : "")
  );
};

/** One whole development by a builder, not a single home. */
export default function ProjectCard({ project, onOpen }) {
  const sizes = project.options.map((o) => o.area);
  return (
    <article className="pj-card">
      <button
        type="button"
        className="pj-open"
        aria-label={`View ${project.name}, ${project.locality}`}
        onClick={() => onOpen(project)}
      >
        <img
          src={publicAsset(`/${project.image}.jpg`)}
          width="300"
          height="400"
          loading="lazy"
          alt=""
        />
        <span className="pj-status">{project.status}</span>
        <span className="pj-panel">
          <span className="pj-developer">
            {project.kind} · By {project.builder}
          </span>
          <span className="pj-name">{project.name}</span>
          <span className="pj-place">
            {project.locality} · {project.units} · {project.land}
          </span>
          <span className="pj-place">
            {projectMix(project)} · {sqftText(Math.min(...sizes))}–
            {sqftText(Math.max(...sizes))} sq ft
          </span>
          <span className="pj-foot">
            <b>{priceRange(project)}</b>
            <span className="pj-go" aria-hidden="true">
              <ArrowRight size={16} />
            </span>
          </span>
        </span>
      </button>
    </article>
  );
}
