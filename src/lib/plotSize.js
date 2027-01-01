/** Area in sq ft from a plot's width and length in ft, or null without both. */
export function areaFromDimensions({ width, length } = {}) {
  const area = Number(width) * Number(length);
  return Number(width) > 0 && Number(length) > 0 && Number.isFinite(area)
    ? Math.round(area * 100) / 100
    : null;
}

/** A plot's area always follows its width and length, so the two agree. */
export function withPlotSize(p) {
  const area = areaFromDimensions(p);
  if (!area) return p;
  if (p.type === "Land") return Number(p.area) === area ? p : { ...p, area };
  // A house keeps its built-up area; only its plot is measured this way.
  return Number(p.plotArea) > 0 && Number(p.plotArea) !== area
    ? { ...p, plotArea: area }
    : p;
}
