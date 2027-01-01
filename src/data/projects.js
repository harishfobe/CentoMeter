/* Sample developments, one of each kind per city, until builders can post
   real ones. Every name and figure here is made up for illustration. */
import { cities } from "./cities";

// Price level of each city compared with Coimbatore.
const level = { Coimbatore: 1, Chennai: 1.35, Madurai: 0.85, Trichy: 0.8 };

const kinds = [
  {
    kind: "Apartments",
    approvals: ["RERA"],
    name: "Skyline Residences",
    image: "apartment",
    status: "Possession Dec 2027",
    land: "4.5 acres",
    units: "240 flats",
    options: [
      ["2 BHK", 1080, 5400000],
      ["3 BHK", 1520, 7600000],
      ["3 BHK", 1860, 9800000],
    ],
    amenities: ["Clubhouse", "Pool", "Lift", "Power backup", "Security"],
    about:
      "A mid-rise apartment community with open courtyards, covered parking and shared spaces for families.",
    facts: [
      ["Towers", "3 towers, 10 floors"],
      ["Open space", "60%"],
      ["Car parking", "Covered"],
      ["Water", "Borewell and corporation"],
    ],
  },
  {
    kind: "Gated community",
    approvals: ["RERA"],
    name: "Palm Enclave",
    image: "villa",
    status: "Ready to move",
    land: "9 acres",
    units: "86 villas",
    options: [
      ["2 BHK villa", 1650, 11000000],
      ["3 BHK villa", 2250, 14500000],
    ],
    amenities: ["Gated entry", "Park", "Clubhouse", "Wide roads", "Security"],
    about:
      "Independent villas inside one compound, with a shared park, clubhouse and a single guarded entry.",
    facts: [
      ["Floors", "Ground + 1"],
      ["Road width", "30 ft"],
      ["Car parking", "2 per villa"],
      ["Water", "Borewell and corporation"],
    ],
  },
  {
    kind: "Plot layout",
    approvals: ["DTCP", "RERA"],
    name: "Green Meadows",
    image: "land",
    status: "Plots open",
    land: "12 acres",
    units: "164 plots",
    options: [
      ["30 × 40 plot", 1200, 2160000],
      ["30 × 50 plot", 1500, 2700000],
      ["40 × 60 plot", 2400, 4320000],
    ],
    amenities: ["Tar roads", "Street lights", "Water line", "Park"],
    about:
      "A residential plot layout with marked boundaries, internal roads and space set aside for a park.",
    facts: [
      ["Road width", "30 ft and 40 ft"],
      ["Water", "Line to each plot"],
    ],
  },
];

// Approximate centre of each locality used below, for the map pin.
const points = {
  Coimbatore: {
    Peelamedu: [11.0257, 77.0025],
    "Saibaba Colony": [11.0236, 76.9432],
    Singanallur: [11.0003, 77.0286],
  },
  Chennai: {
    "T Nagar": [13.0418, 80.2341],
    "Anna Nagar": [13.085, 80.2101],
    Porur: [13.0382, 80.1565],
  },
  Madurai: {
    "Anna Nagar": [9.9196, 78.1481],
    Tallakulam: [9.9363, 78.133],
    Thirunagar: [9.885, 78.0535],
  },
};

const rounded = (price) => Math.round(price / 100000) * 100000;

export const projects = cities.flatMap((city) => {
  const rate = level[city.name] || 0.9;
  return kinds.map((k, i) => {
    const options = k.options.map(([label, area, price]) => ({
      label,
      area,
      price: rounded(price * rate),
    }));
    // Large plot layouts sit on the edge of town.
    const locality =
      k.image === "land" ? city.localities.at(-1) : city.localities[i + 1];
    return {
      ...k,
      id: `prj-${city.name.toLowerCase()}-${i + 1}`,
      city: city.name,
      locality,
      builder: city.builders[i % city.builders.length],
      options,
      point: points[city.name]?.[locality] || city.center,
    };
  });
});

export const projectTypes = {
  apartment: "Apartment",
  villa: "Villa",
  land: "Land",
};

/** Uploaded photos first, otherwise the sample pictures. */
export const projectPhotos = (project) =>
  project.photos?.length
    ? project.photos
    : (project.image === "land" ? ["land"] : [project.image, "interior"]).map(
        (name) => `/${name}.jpg`,
      );

/** Smallest to largest area: "1,080–1,860", or one figure when they match. */
export const areaText = ({ options }, between = "–") => {
  const low = Math.min(...options.map((o) => o.area));
  const high = Math.max(...options.map((o) => o.areaMax || o.area));
  return [...new Set([low, high])]
    .map((a) => a.toLocaleString("en-IN"))
    .join(between);
};

/** A project in the shape the map, site visit form and Activity understand. */
export const projectListing = (project) =>
  project && {
    id: project.id,
    title: project.name,
    type: projectTypes[project.image],
    image: project.image,
    photos: projectPhotos(project),
    mode: "BUY",
    price: Math.min(...project.options.map((o) => o.price)),
    city: project.city,
    locality: project.locality,
    lat: project.point[0],
    lng: project.point[1],
    line: `Project · ${areaText(project)} sq ft`,
    contactName: project.builder,
    seller: "Builder",
    listedBy: "Builder",
    // Not a listing on the server: requests stay on this device.
    isProject: true,
    source: project,
  };
