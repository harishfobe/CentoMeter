import {
  facingDirections,
  filterDefaults,
  pickedValues,
  PG_GENDERS,
} from "./Discovery";
import {
  FURNISHING_OPTIONS,
  POSSESSION_OPTIONS,
  commercialFacilitiesFor,
  commercialSubtypesFor,
  furnishingOptionsFor,
} from "./listingFit";

/** Detail rows (per property type) shared by the search page and the map filter sheet. */
export const BEDS = [
  ["1", "1 BHK"],
  ["2", "2 BHK"],
  ["3", "3 BHK"],
  ["4,5,6", "4+ BHK"],
];
const RENT_MOVE_IN = ["Ready now", "Within 30 days"];

/** Rows of options shown under the selected property type (field = filter key). */
export function detailRows(type, intent) {
  const possession =
    intent === "RENT"
      ? { key: "available", label: "Move-in", options: RENT_MOVE_IN }
      : { key: "available", label: "Possession", options: POSSESSION_OPTIONS };
  if (type === "Land")
    return [
      {
        key: "subtype",
        label: "Plot type",
        options: ["Residential", "Commercial", "Agricultural"],
      },
      { key: "facing", label: "Facing", options: facingDirections },
      {
        key: "minArea",
        label: "Plot size",
        options: [
          ["1200", "1,200+ sq ft"],
          ["2400", "2,400+ sq ft"],
          ["4800", "4,800+ sq ft"],
          ["9600", "9,600+ sq ft"],
        ],
      },
      {
        key: "feature",
        label: "Must have",
        options: ["Road access", "Corner plot"],
      },
      possession,
    ];
  if (type === "Commercial")
    return [
      {
        key: "subtype",
        label: "Space type",
        options: commercialSubtypesFor(intent),
      },
      {
        key: "furnishing",
        label: "Furnishing",
        options: furnishingOptionsFor("Commercial"),
      },
      {
        key: "feature",
        label: intent === "RENT" ? "Amenities" : "Facilities",
        options: commercialFacilitiesFor(intent),
      },
      possession,
    ];
  if (type === "PG")
    return [
      {
        key: "occupancy",
        label: "Room",
        options: ["Private room", "Twin sharing", "Triple sharing"],
      },
      { key: "gender", label: "Suitable for", options: PG_GENDERS },
      { key: "meals", label: "Meals", options: ["Included", "Not included"] },
      possession,
    ];
  return [
    { key: "beds", label: "Bedrooms", options: BEDS, multi: true },
    { key: "furnishing", label: "Furnishing", options: FURNISHING_OPTIONS },
    { key: "facing", label: "Facing", options: facingDirections },
    {
      key: "feature",
      label: "Must have",
      options: ["Parking", "Lift access", "Balcony"],
    },
    ...(intent === "RENT"
      ? [{ key: "pets", label: "Pets allowed", options: ["Yes", "No"] }]
      : []),
    possession,
  ];
}

export const DETAIL_KEYS = [
  "beds",
  "furnishing",
  "facing",
  "feature",
  "subtype",
  "occupancy",
  "gender",
  "meals",
  "pets",
  "available",
  "minArea",
];

/** Is this option picked? Bedrooms hold "1,2" lists; other rows hold "a|b" lists. */
export function optionOn(f, row, value) {
  if (row.multi)
    return (
      f[row.key] !== "Any" &&
      value.split(",").every((v) => String(f[row.key]).split(",").includes(v))
    );
  if (row.key === "minArea")
    return f.unit !== "cent" && String(f.minArea) === String(value);
  return pickedValues(f[row.key]).includes(String(value));
}

/** Filter changes for tapping one option of a detail row. */
export function toggleDetail(f, row, value) {
  if (row.multi) {
    const current = f.beds === "Any" ? [] : String(f.beds).split(",");
    const values = value.split(",");
    const on = values.every((v) => current.includes(v));
    const next = on
      ? current.filter((v) => !values.includes(v))
      : [...new Set([...current, ...values])];
    return { beds: next.length ? next.join(",") : "Any" };
  }
  if (row.key === "minArea") {
    const on = String(f.minArea) === String(value);
    return { minArea: on ? 0 : Number(value), unit: filterDefaults.unit };
  }
  const current = pickedValues(f[row.key]);
  const next = current.includes(String(value))
    ? current.filter((v) => v !== String(value))
    : [...current, String(value)];
  return { [row.key]: next.length ? next.join("|") : filterDefaults[row.key] };
}
