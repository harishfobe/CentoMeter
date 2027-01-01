import { addCity, cities } from "../data/cities";
import { distanceKm } from "../PropertyModel";

// City names and positions: GeoNames (geonames.org), CC BY 4.0. Large, so it
// loads only when someone opens the city page.
let loading = null;
export function loadIndia() {
  loading ??= import("../data/indiaCities.json")
    .then(({ default: states }) =>
      Object.entries(states).flatMap(([state, rows]) =>
        rows.map(([name, lat, lng, size, alias = ""]) => ({
          name,
          state,
          center: [lat, lng],
          size,
          text: `${name} ${alias}`.toLowerCase(),
        })),
      ),
    )
    .catch((error) => {
      loading = null;
      throw error;
    });
  return loading;
}

/** Cities whose name, or old name, matches; the best and biggest come first. */
export function searchCities(list, term, limit = 40) {
  const words = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const rank = ({ name, text }) => {
    const query = words.join(" ");
    if (name.toLowerCase() === query) return 0;
    if (name.toLowerCase().startsWith(query)) return 1;
    return text.split(/[\s,]+/).some((w) => w.startsWith(words[0])) ? 2 : 3;
  };
  return list
    .filter((c) =>
      words.every(
        (w) => c.text.includes(w) || c.state.toLowerCase().includes(w),
      ),
    )
    .map((c) => [rank(c), c])
    .sort(([a, x], [b, y]) => a - b || y.size - x.size)
    .slice(0, limit)
    .map(([, c]) => c);
}

/** The city a person would say they are in: a large one close by, or the nearest. */
export function nearestCity(list, point) {
  const near = (pool, km) =>
    pool
      .map((c) => [distanceKm(point, c.center), c.name])
      .filter(([d]) => d <= km)
      .sort((a, b) => a[0] - b[0])[0]?.[1] || null;
  return (
    near(cities, 20) ||
    near(
      list.filter((c) => c.size >= 100),
      25,
    ) ||
    near(list, 100)
  );
}

/** Makes cities known to the map and to posting. */
export async function knowCities(names) {
  const list = await loadIndia();
  for (const name of names) {
    const found = list.find((c) => c.name === name);
    if (found) addCity(name, found.center);
  }
}
