import React from "react";
import {
  BadgeCheck,
  ChevronRight,
  CirclePlus,
  UsersRound,
  Zap,
} from "lucide-react";
import { publicAsset } from "../lib/publicAsset";
import "../styles/post-property-card.css";

const POINTS = [
  [BadgeCheck, "List for", "Free"],
  [UsersRound, "Reach", "Genuine Buyers"],
  [Zap, "Zero", "Brokerage"],
];

/** Home card that starts the posting flow. */
export default function PostPropertyCard({ onPost }) {
  return (
    <section className="ppc" aria-labelledby="ppc-title">
      <img
        className="ppc-house"
        src={publicAsset("/post-house.webp")}
        width="520"
        height="405"
        alt=""
      />
      <h2 id="ppc-title">Have a Property to List?</h2>
      <p>Sell or Rent it on CentoMeter</p>
      <ul>
        {POINTS.map(([Icon, first, second]) => (
          <li key={second}>
            <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
            <span>
              {first} <br />
              {second}
            </span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onPost}>
        <CirclePlus size={22} aria-hidden="true" />
        Post Property
        <ChevronRight size={18} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </section>
  );
}
