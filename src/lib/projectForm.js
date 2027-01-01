import { cityForLocation, indianMobile } from "../PropertyModel";

const HOME_AMENITIES = {
  "Sports and fitness": [
    "Gym",
    "Pool",
    "Kids pool",
    "Jogging track",
    "Cycling track",
    "Yoga deck",
    "Indoor games",
    "Badminton court",
    "Basketball court",
    "Tennis court",
  ],
  "Family and community": [
    "Clubhouse",
    "Park",
    "Kids play area",
    "Party hall",
    "Amphitheatre",
    "Library",
    "Co-working space",
    "Senior citizen area",
    "Pet park",
    "Temple",
  ],
  "Safety and services": [
    "Security",
    "CCTV",
    "Power backup",
    "Fire safety",
    "Visitor parking",
    "EV charging",
    "Piped gas",
    "Rainwater harvesting",
    "Solar lighting",
    "Sewage treatment",
  ],
};
const withServices = (...extra) => ({
  ...HOME_AMENITIES,
  "Safety and services": [...extra, ...HOME_AMENITIES["Safety and services"]],
});

/** What each kind of project asks for; the project page shows the same. */
export const PROJECT_FORMS = {
  apartment: {
    label: "Apartment",
    kind: "Apartments",
    units: "flats",
    statuses: ["New launch", "Under construction", "Ready to move"],
    approvals: ["RERA"],
    facts: ["Car parking"],
    amenities: withServices("Lift", "Intercom"),
  },
  villa: {
    label: "Villa",
    kind: "Gated community",
    units: "villas",
    statuses: ["New launch", "Under construction", "Ready to move"],
    approvals: ["RERA"],
    facts: ["Floors", "Balcony", "Road width", "Car parking", "Water"],
    amenities: withServices("Gated entry", "Wide roads", "Street lights"),
  },
  land: {
    label: "Plot",
    kind: "Plot layout",
    units: "plots",
    statuses: ["New launch", "Plots open"],
    approvals: ["DTCP", "RERA"],
    facts: ["Road width", "Water"],
    amenities: {
      "Roads and utilities": [
        "Tar roads",
        "Street lights",
        "Water line",
        "Electricity line",
        "Drainage",
        "Underground cabling",
        "Overhead tank",
        "Rainwater harvesting",
      ],
      "Safety and community": [
        "Gated entry",
        "Compound wall",
        "Security",
        "CCTV",
        "Park",
        "Kids play area",
        "Clubhouse",
        "Jogging track",
        "Avenue trees",
        "Temple",
      ],
    },
  },
};

export const BHKS = ["1", "2", "3", "4", "5"];
const PLOT = "plot";
const blankSize = (bhk) => ({
  bhk,
  on: false,
  min: "",
  max: "",
  price: "",
  priceMax: "",
});

/** The sizes on offer: one set for plots, one for each chosen BHK. */
export const chosenSizes = ({ image, sizes }) =>
  image === "land"
    ? sizes.filter((s) => s.bhk === PLOT)
    : sizes.filter((s) => s.on && s.bhk !== PLOT);

export const MAX_OWN_AMENITIES = 10;
export const amenityList = (image) =>
  Object.values(PROJECT_FORMS[image].amenities).flat();
/** Amenities the builder typed in. */
export const ownAmenities = ({ image, amenities }) =>
  amenities.filter((a) => !amenityList(image).includes(a));

/** Adds a typed amenity; a known or repeated one is not added twice. */
export function addAmenity(data, text) {
  const name = text.trim().replace(/\s+/g, " ");
  if (!name) return data.amenities;
  const same = (a) => a.toLowerCase() === name.toLowerCase();
  if (data.amenities.some(same)) return data.amenities;
  const known = amenityList(data.image).find(same);
  if (!known && ownAmenities(data).length >= MAX_OWN_AMENITIES)
    return data.amenities;
  return [...data.amenities, known || name[0].toUpperCase() + name.slice(1)];
}

export const newProjectId = () =>
  `prj-my-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

/** Turns the form into the record the project page reads. */
export function buildProject(data, id = newProjectId()) {
  const form = PROJECT_FORMS[data.image];
  const plot = data.image === "land";
  return {
    id,
    mine: true,
    postedAt: new Date().toISOString(),
    image: data.image,
    kind: form.kind,
    name: data.name.trim(),
    builder: data.builder.trim(),
    city: data.city,
    locality: data.locality.trim(),
    point: data.point,
    status:
      data.status === "Under construction" && data.possession.trim()
        ? `Possession ${data.possession.trim()}`
        : data.status,
    units: `${Number(data.units)} ${form.units}`,
    land: `${Number(data.land)} acres`,
    options: chosenSizes(data).map((s) => ({
      label: plot
        ? "Plot"
        : `${s.bhk} BHK${data.image === "villa" ? " villa" : ""}`,
      area: Number(s.min),
      areaMax: Number(s.max),
      price: Number(s.price),
      ...(Number(s.priceMax) ? { priceMax: Number(s.priceMax) } : {}),
    })),
    approvals: form.approvals.filter((a) => data.approvals.includes(a)),
    facts: form.facts
      .map((label) => [label, (data.facts[label] || "").trim()])
      .filter(([, value]) => value),
    amenities: [
      ...amenityList(data.image).filter((a) => data.amenities.includes(a)),
      ...ownAmenities(data),
    ],
    about: data.about.trim(),
    photos: data.photos,
    phone: indianMobile(data.phone),
    whatsapp: indianMobile(data.whatsapp) || indianMobile(data.phone),
  };
}

export const PROJECT_STEPS = [
  "Project",
  "Sizes",
  "Details",
  "Photos",
  "Location",
  "Review",
];
export const MAX_PROJECT_PHOTOS = 4;

export const blankProject = (city, phone) => ({
  image: "apartment",
  name: "",
  builder: "",
  city,
  locality: "",
  point: null,
  status: "New launch",
  possession: "",
  units: "",
  land: "",
  sizes: [...BHKS, PLOT].map(blankSize),
  approvals: [],
  facts: {},
  amenities: [],
  about: "",
  photos: [],
  phone,
  whatsapp: "",
});

/** What is missing on one step, by field. */
export function stepErrors(data, step) {
  const found = {};
  if (step === 0) {
    if (data.name.trim().length < 2) found.name = "Enter the project name.";
    if (data.builder.trim().length < 2)
      found.builder = "Enter the builder name.";
  }
  if (step === 1) {
    const sizes = chosenSizes(data);
    if (!sizes.length) found.sizes = "Choose at least one BHK.";
    for (const s of sizes) {
      if (!(Number(s.min) >= 100))
        found[`min-${s.bhk}`] = "Enter 100 sq ft or more.";
      if (!(Number(s.max) >= 100))
        found[`max-${s.bhk}`] = "Enter 100 sq ft or more.";
      else if (Number(s.max) < Number(s.min))
        found[`max-${s.bhk}`] = "Must not be below the minimum.";
      if (!(Number(s.price) >= 100000))
        found[`price-${s.bhk}`] = "Enter ₹1,00,000 or more.";
      if (s.priceMax && !(Number(s.priceMax) >= Number(s.price)))
        found[`priceMax-${s.bhk}`] = "Must not be below the minimum.";
    }
    if (!(Number(data.units) > 0))
      found.units = `Enter the total ${PROJECT_FORMS[data.image].units}.`;
    if (!(Number(data.land) > 0)) found.land = "Enter the land area in acres.";
  }
  if (step === 3 && !data.photos.length)
    found.photos = "Add at least one photo.";
  if (step === 4) {
    if (!data.point || !cityForLocation(data.point))
      found.point = "Place the map pin within 60 km of the city.";
    if (!data.locality.trim()) found.locality = "Enter the locality.";
  }
  if (step === 5) {
    if (!indianMobile(data.phone))
      found.phone = "Enter a valid 10-digit phone number starting with 6–9.";
    if (data.whatsapp && !indianMobile(data.whatsapp))
      found.whatsapp = "Enter a valid WhatsApp number or leave it blank.";
  }
  return found;
}
