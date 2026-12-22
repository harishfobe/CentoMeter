import {
  Bath,
  BedDouble,
  Compass,
  MoveDiagonal2,
  Route,
  Scan,
  Sofa,
} from "lucide-react";
import { typeLabel } from "../PropertyTypes";
import { listingCardPrice, listingCardRate } from "../listingPresentation";

/* Shared labels for the property card and the property page. */
export const SQFT_PER_CENT = 435.6;
export const trim = (n, d) => String(Number(n.toFixed(d)));
export const isLand = (p) => p.type === "Land";

/** "₹50L", "₹1.09Cr"; rent keeps the app's monthly format. */
export function bigPrice(p) {
  if (p.mode === "RENT") return listingCardPrice(p);
  const v = Number(p.price);
  if (!Number.isFinite(v)) return "";
  if (v >= 1e7) return `₹${trim(v / 1e7, 2)}Cr`;
  return `₹${trim(v / 1e5, 1)}L`;
}

/** Price per sq ft only (rent keeps the app's own rate line). */
export function rates(p) {
  const v = Number(p.price);
  const sqft = Number(p.area);
  if (p.mode === "RENT" || !(v > 0) || !(sqft > 0))
    return listingCardRate(p)?.text || "";
  return `₹${Math.round(v / sqft).toLocaleString("en-IN")} / sq ft`;
}

export function kindLabel(p) {
  if (isLand(p)) {
    const kind = p.landType || p.subtype;
    return kind === "Agricultural"
      ? "Agricultural land"
      : `${kind || "Residential"} plot`;
  }
  return typeLabel(p.type) || p.type;
}

export function headline(p) {
  const where = p.locality ? ` in ${p.locality}` : "";
  if (isLand(p) && Number(p.area) > 0) {
    const cents = trim(Number(p.area) / SQFT_PER_CENT, 2);
    const kind = kindLabel(p)
      .replace(/\bplot\b/, "Plot")
      .replace(/\bland\b/, "Land");
    return `${cents} Cents ${kind.charAt(0).toUpperCase() + kind.slice(1)}${where}`;
  }
  if (Number(p.beds) > 0) return `${p.beds} BHK ${kindLabel(p)}${where}`;
  return `${kindLabel(p)}${where}`;
}

export function chips(p) {
  const out = [];
  const sqft = Number(p.area);
  if (isLand(p)) {
    if (sqft > 0)
      out.push([
        Scan,
        `${trim(sqft / SQFT_PER_CENT, 2)} Cents (${Math.round(sqft).toLocaleString("en-IN")} sq ft)`,
      ]);
    if (p.width && p.length)
      out.push([MoveDiagonal2, `${p.width} × ${p.length} ft`]);
    if (p.facing) out.push([Compass, p.facing]);
    if (p.roadWidth) {
      const road = String(p.roadWidth).trim();
      out.push([
        Route,
        `${/^\d+(\.\d+)?$/.test(road) ? road + " ft" : road} road`,
      ]);
    }
    return out;
  }
  if (sqft > 0)
    out.push([Scan, `${Math.round(sqft).toLocaleString("en-IN")} sq ft`]);
  if (Number(p.beds) > 0) out.push([BedDouble, `${p.beds} BHK`]);
  if (Number(p.baths) > 0)
    out.push([Bath, `${p.baths} ${Number(p.baths) === 1 ? "Bath" : "Baths"}`]);
  if (p.furnishing) out.push([Sofa, p.furnishing]);
  else if (p.facing) out.push([Compass, p.facing]);
  return out;
}

export function highlights(p) {
  const pool = [
    ...(p.tag ? [p.tag] : []),
    ...(Array.isArray(p.amenities) ? p.amenities : []),
    ...(Array.isArray(p.features) ? p.features : []),
  ];
  const skip = /road access|negotiable|parking/i;
  return [...new Set(pool)].filter((x) => !skip.test(x)).slice(0, 3);
}

/** Short age for the footer: "Today", "3d ago", "9w ago", "4mo ago". */
export function postedShort(p) {
  const t = Date.parse(p?.postedAt || p?.createdAt || "");
  if (!Number.isFinite(t)) return "";
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days < 0) return "";
  if (days === 0) return "Today";
  if (days < 14) return `${days}d ago`;
  if (days < 90) return `${Math.round(days / 7)}w ago`;
  return `${Math.round(days / 30)}mo ago`;
}
