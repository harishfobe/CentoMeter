import { filterDefaults, activeFilters } from "../Discovery";
import { nearText, distanceKm } from "../Journeys";
import { matchesPropertyType } from "../PropertyTypes";
import { projectTypes as types } from "../data/projects";

// Filters a whole project can answer. With any other one set, none are shown.
const known = [
  "type",
  "projectType",
  "min",
  "max",
  "beds",
  "minArea",
  "localities",
  "areaRadius",
  "seller",
  "feature",
  "brokerage",
];
const sqft = { "sq yd": 9, acre: 43560, cent: 435.6 };
const list = (value) =>
  String(value || "")
    .split("|")
    .filter(Boolean);

/** Builder projects that fit the current search. */
export function matchProjects(
  projects,
  { city, mode, query = "", nearPlace = null, agentPicks = false, filters },
) {
  const f = { ...filterDefaults, ...filters };
  if (mode !== "BUY" || agentPicks) return [];
  if (activeFilters(f).some(([key]) => !known.includes(key))) return [];
  // No brokerage promise exists for a builder project.
  if (f.brokerage !== "Any") return [];
  if (f.seller !== "Any" && !list(f.seller).includes("Builder")) return [];
  const areas = [...list(f.localities), ...list(f.nearAreas)];
  return projects.filter(
    (p) =>
      p.city === city &&
      (!areas.length || areas.includes(p.locality)) &&
      (!nearPlace ||
        distanceKm(p.point, nearPlace.point) <= nearPlace.radius) &&
      (!query ||
        nearText(
          `${p.name} ${p.locality} ${p.city} ${p.builder} ${p.kind} ${types[p.image]}`,
          query,
        )) &&
      (f.type === "Projects"
        ? f.projectType === "Any" || f.projectType === types[p.image]
        : matchesPropertyType(types[p.image], f.type)) &&
      (f.feature === "Any" ||
        list(f.feature).some((v) =>
          p.approvals.some((a) => `${a} Approved` === v),
        )) &&
      // One size has to satisfy price, bedrooms and area together.
      p.options.some(
        (o) =>
          (!f.min || (o.priceMax || o.price) >= f.min) &&
          (!f.max || o.price <= f.max) &&
          (f.beds === "Any" ||
            String(f.beds)
              .split(",")
              .includes(String(parseInt(o.label, 10)))) &&
          (!f.minArea ||
            (o.areaMax || o.area) >= f.minArea * (sqft[f.unit] || 1)),
      ),
  );
}
