import React from "react";
import { ArrowRight } from "lucide-react";
import { publicAsset } from "../lib/publicAsset";
import { bigPrice } from "../lib/listingSummary";
import "../styles/project-card.css";
import { areaText, projectPhotos } from "../data/projects";

export const projectPrice = (price) => bigPrice({ price, mode: "BUY" });
export const sqftText = (n) => n.toLocaleString("en-IN");

/** Lowest to highest price across the sizes of the project. */
export const priceRange = (project) => {
  const prices = project.options.map((o) => o.price);
  const low = projectPrice(Math.min(...prices));
  // A size with an area range has only its starting price.
  if (project.options.some((o) => o.areaMax > o.area)) return `${low} onwards`;
  const high = projectPrice(Math.max(...prices));
  return low === high ? low : `${low} – ${high}`;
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
  return (
    <article className="pj-card">
      <button
        type="button"
        className="pj-open"
        aria-label={`View ${project.name}, ${project.locality}`}
        onClick={() => onOpen(project)}
      >
        <img
          src={publicAsset(projectPhotos(project)[0])}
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
            {projectMix(project)} · {areaText(project)} sq ft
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
