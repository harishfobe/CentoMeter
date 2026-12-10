import { properties, agentListings } from "./lib/catalog";
import { featuredAreas, sampleBuilders } from "./data/cities";
import { builderMayList } from "./listingFit";

// Demo builder names for sample builder listings, rebuilt whenever the catalog reloads.
let indexedFrom = null;
let buildersById = new Map();
function builders() {
  if (indexedFrom === properties) return buildersById;
  indexedFrom = properties;
  buildersById = new Map();
  const catalog = [...properties, ...agentListings];
  for (const city of new Set(catalog.map((property) => property.city))) {
    const names = sampleBuilders[city] || ["Square Homes"];
    catalog
      .filter(
        (property) =>
          property.city === city &&
          property.seller === "Builder" &&
          builderMayList(property),
      )
      .forEach((property, index) =>
        buildersById.set(property.id, names[index % names.length]),
      );
  }
  return buildersById;
}

export const developerFor = (property) =>
  property.developer || builders().get(property.id) || null;

export function orderedLocalities(city, localities) {
  const order = featuredAreas[city] || [];
  return [...localities].sort((a, b) => {
    const aRank = order.indexOf(a.name);
    const bRank = order.indexOf(b.name);
    if (aRank !== bRank)
      return (aRank < 0 ? Infinity : aRank) - (bRank < 0 ? Infinity : bRank);
    return b.count - a.count || a.name.localeCompare(b.name);
  });
}

export function localityPrice(propertyList, locality) {
  const rates = propertyList
    .filter(
      (property) =>
        property.locality === locality &&
        property.mode === "BUY" &&
        property.area > 0 &&
        !["Land", "Commercial"].includes(property.type),
    )
    .map((property) => property.price / property.area)
    .sort((a, b) => a - b);
  if (!rates.length) return null;
  return Math.round(rates[Math.floor(rates.length / 2)] / 10) * 10;
}
