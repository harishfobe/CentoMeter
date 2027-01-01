import { cityForLocation, indianMobile } from "../PropertyModel";

/** What each kind of project asks for; the project page shows the same. */
export const PROJECT_FORMS = {
  apartment: {
    label: "Apartment",
    kind: "Apartments",
    units: "flats",
    statuses: ["New launch", "Under construction", "Ready to move"],
    approvals: ["RERA"],
    facts: ["Towers", "Open space", "Car parking", "Water"],
    amenities: ["Clubhouse", "Pool", "Lift", "Power backup", "Security"],
  },
  villa: {
    label: "Villa",
    kind: "Gated community",
    units: "villas",
    statuses: ["New launch", "Under construction", "Ready to move"],
    approvals: ["RERA"],
    facts: ["Floors", "Road width", "Car parking", "Water"],
    amenities: ["Gated entry", "Park", "Clubhouse", "Wide roads", "Security"],
  },
  land: {
    label: "Plot",
    kind: "Plot layout",
    units: "plots",
    statuses: ["New launch", "Plots open"],
    approvals: ["DTCP", "RERA"],
    facts: ["Road width", "Water"],
    amenities: ["Tar roads", "Street lights", "Water line", "Park"],
  },
};

export const BHKS = ["1", "2", "3", "4", "5"];
const PLOT = "plot";
const blankSize = (bhk) => ({ bhk, on: false, min: "", max: "", price: "" });

/** The sizes on offer: one set for plots, one for each chosen BHK. */
export const chosenSizes = ({ image, sizes }) =>
  image === "land"
    ? sizes.filter((s) => s.bhk === PLOT)
    : sizes.filter((s) => s.on && s.bhk !== PLOT);

/** Turns the form into the record the project page reads. */
export function buildProject(data, id = `prj-my-${Date.now()}`) {
  const form = PROJECT_FORMS[data.image];
  const plot = data.image === "land";
  return {
    id,
    mine: true,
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
    })),
    approvals: form.approvals.filter((a) => data.approvals.includes(a)),
    facts: form.facts
      .map((label) => [label, (data.facts[label] || "").trim()])
      .filter(([, value]) => value),
    amenities: form.amenities.filter((a) => data.amenities.includes(a)),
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
    if (!data.name.trim()) found.name = "Enter the project name.";
    if (!data.builder.trim()) found.builder = "Enter the builder name.";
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
    }
    if (!(Number(data.units) > 0))
      found.units = `Enter the total ${PROJECT_FORMS[data.image].units}.`;
    if (!(Number(data.land) > 0)) found.land = "Enter the land area in acres.";
  }
  if (step === 3 && !data.photos.length)
    found.photos = "Add at least one photo.";
  if (step === 4) {
    if (!data.point || !cityForLocation(data.point))
      found.point = "Place the map pin in a listed city.";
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
