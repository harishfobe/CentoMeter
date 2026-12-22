import React from "react";
import { ArrowLeft } from "lucide-react";

const packages = [
  {
    name: "Free",
    price: "₹0",
    period: "Listing",
    current: true,
    points: ["1 listing", "Shown in search and on the map", "Standard photos"],
  },
  {
    name: "Featured",
    price: "₹1,499",
    period: "30 days",
    points: [
      "Featured label on your listing",
      "More photos",
      "Shown higher in results",
    ],
  },
  {
    name: "Agent",
    price: "₹4,999",
    period: "30 days",
    points: [
      "Several listings under one profile",
      "Your profile on the Agents page",
      "Visit requests from buyers",
    ],
  },
];

export default function PackagePricing({ onBack }) {
  return (
    <section className="page packages-page" aria-label="Packages and pricing">
      <button
        type="button"
        className="packages-back"
        onClick={onBack}
        aria-label="Back to profile"
      >
        <ArrowLeft size={22} aria-hidden="true" />
      </button>
      <div className="page-intro">
        <p className="eyebrow">PROFILE</p>
        <h1>Packages and pricing</h1>
        <p>Sample prices. Nothing is charged and no plan is activated.</p>
      </div>
      <ul className="package-list">
        {packages.map((item) => (
          <li key={item.name} className="package-card">
            <div className="package-card-head">
              <h2>{item.name}</h2>
              {item.current ? <span className="pill">Current</span> : null}
            </div>
            <p className="package-price">
              <strong>{item.price}</strong>
              <span>{item.period}</span>
            </p>
            <ul>
              {item.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
