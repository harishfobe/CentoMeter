import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import useOverlayBack from "../OverlayHistory";
import { useLeave } from "../lib/appMotion";
import { publicAsset } from "../lib/publicAsset";
import { projectPrice, sqftText } from "./ProjectCard";

/** Everything about one development, over the Home page. */
export default function ProjectSheet({ project, onClose }) {
  useOverlayBack(true, onClose);
  const overlay = useRef(null);
  const close = useRef(null);
  useLeave(overlay, "sheet");
  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);
  // The close button is the only control, so Tab stays on it.
  const key = (e) => {
    if (e.key === "Escape") onClose();
    if (e.key === "Tab") e.preventDefault();
  };
  return createPortal(
    <div className="pj-overlay" ref={overlay} onKeyDown={key}>
      <div className="pj-scrim" onClick={onClose} aria-hidden="true" />
      <div
        className="pj-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={project.name}
      >
        <div className="pj-sheet-head">
          <img src={publicAsset(`/${project.image}.jpg`)} alt="" />
          <button
            ref={close}
            type="button"
            className="pj-close"
            aria-label="Close project"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className="pj-sheet-body">
          <p className="pj-developer">
            {project.kind} · By {project.builder}
          </p>
          <h3>{project.name}</h3>
          <p className="pj-place">
            {project.locality}, {project.city}
          </p>
          <dl className="pj-facts">
            {[
              ["Status", project.status],
              ["Total", project.units],
              ["Land", project.land],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h4>Sizes and prices</h4>
          <ul className="pj-options">
            {project.options.map((o) => (
              <li key={o.label}>
                <span>
                  {o.label}
                  <small>{sqftText(o.area)} sq ft</small>
                </span>
                <b>{projectPrice(o.price)}</b>
              </li>
            ))}
          </ul>
          <h4>Amenities</h4>
          <ul className="pj-amenities">
            {project.amenities.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <p className="pj-note">
            Sample project. The details are for illustration only.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
