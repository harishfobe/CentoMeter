import React from "react";
import { Map as MapIcon } from "lucide-react";
import "../styles/explore-map-card.css";

/** Home card that opens the Map page. The thumbnail is a drawing, not a live map. */
export default function ExploreMapCard({ onOpen }) {
  return (
    <section className="emc" aria-labelledby="emc-title">
      <svg
        className="emc-art"
        viewBox="0 0 96 88"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect width="96" height="88" fill="#ebe7e1" />
        <path d="M30 0h66v30L62 40 26 22z" fill="#c5dcae" />
        <path d="M0 52l24-10 14 20-20 26H0z" fill="#d3e3c1" />
        <path d="M70 50l26-8v30l-20 6z" fill="#dcd6cd" />
        <path
          d="M-4 66C20 58 34 74 56 62s26-10 44-18"
          fill="none"
          stroke="#a9cbe6"
          strokeWidth="7"
        />
        <g fill="none" stroke="#fff" strokeLinecap="round">
          <path d="M-4 34L100 62" strokeWidth="5" />
          <path d="M20-4l34 96" strokeWidth="5" />
          <path d="M100 8L-4 88" strokeWidth="4" />
          <path d="M66-4l24 96" strokeWidth="3" />
          <path d="M-4 12l60 14" strokeWidth="3" />
        </g>
        <ellipse cx="49" cy="66" rx="9" ry="3" fill="#18181b" opacity=".18" />
        <path
          d="M49 65C38 51 33 44 33 35a16 16 0 0 1 32 0c0 9-5 16-16 30z"
          fill="#ea580c"
        />
        <circle cx="49" cy="35" r="6.5" fill="#fff" />
      </svg>
      <div className="emc-copy">
        <h2 id="emc-title">Explore on Map</h2>
        <p>Find properties around</p>
      </div>
      <button type="button" onClick={onOpen}>
        <MapIcon size={16} aria-hidden="true" />
        Open Map
      </button>
    </section>
  );
}
