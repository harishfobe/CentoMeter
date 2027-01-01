/** Places project cards among property cards without breaking the sort. */
export function mixProjects(items, projects, sort = "recommended") {
  const start = (p) => Math.min(...p.options.map((o) => o.price));
  const perSqft = (p) => Math.min(...p.options.map((o) => o.price / o.area));
  const rows = items.map((item) => ({ item }));
  const value = { low: start, high: start, sqft: perSqft }[sort];
  if (!value) {
    // No price order to keep: after every second property.
    projects.forEach((project, i) =>
      rows.splice(Math.min(rows.length, 3 * i + 2), 0, { project }),
    );
    return rows;
  }
  const down = sort === "high";
  const own = (p) =>
    sort === "sqft" ? (p.area > 0 ? p.price / p.area : Infinity) : p.price;
  [...projects]
    .sort((a, b) => (down ? value(b) - value(a) : value(a) - value(b)))
    .forEach((project) => {
      const v = value(project);
      const at = rows.findIndex(
        (r) => r.item && (down ? own(r.item) < v : own(r.item) > v),
      );
      rows.splice(at < 0 ? rows.length : at, 0, { project });
    });
  return rows;
}
