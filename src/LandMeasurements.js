// The app shows area in sq ft. Cents are only an entry unit when posting land
// (1 cent = 1/100 acre) and a unit in filters saved before that change.
export const SQFT_PER_CENT = 435.6;
export const positive = (value) =>
  Number.isFinite(Number(value)) && Number(value) > 0;
export const landNumber = (value) =>
  Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const landArea = (area) =>
  positive(area) ? `${landNumber(area)} sq ft` : "Not specified";
export const landDimensions = (p) =>
  positive(p.length) && positive(p.width)
    ? `${landNumber(p.width)} × ${landNumber(p.length)} ft`
    : "Not specified";
