/* Sample developments, one of each kind per city, until builders can post
   real ones. Every name and figure here is made up for illustration. */
import { cities } from "./cities";

// Price level of each city compared with Coimbatore.
const level = { Coimbatore: 1, Chennai: 1.35, Madurai: 0.85, Trichy: 0.8 };

const kinds = [
  {
    kind: "Apartments",
    name: "Skyline Residences",
    image: "apartment",
    status: "Possession Dec 2027",
    land: "4.5 acres",
    units: "240 flats",
    options: [
      ["2 BHK", 1080, 5400000],
      ["3 BHK", 1520, 7600000],
      ["3 BHK premium", 1860, 9800000],
    ],
    amenities: ["Clubhouse", "Pool", "Lift", "Power backup", "Security"],
  },
  {
    kind: "Gated community",
    name: "Palm Enclave",
    image: "villa",
    status: "Ready to move",
    land: "9 acres",
    units: "86 villas",
    options: [
      ["3 BHK villa", 2250, 14500000],
      ["4 BHK villa", 3100, 21500000],
    ],
    amenities: ["Gated entry", "Park", "Clubhouse", "Wide roads", "Security"],
  },
  {
    kind: "Plot layout",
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
  },
];

export const projects = cities.flatMap((city) =>
  kinds.map((k, i) => ({
    ...k,
    id: `prj-${city.name.toLowerCase()}-${i + 1}`,
    city: city.name,
    // Large plot layouts sit on the edge of town.
    locality:
      k.image === "land" ? city.localities.at(-1) : city.localities[i + 1],
    builder: city.builders[i % city.builders.length],
    options: k.options.map(([label, area, price]) => ({
      label,
      area,
      price: Math.round((price * (level[city.name] || 0.9)) / 100000) * 100000,
    })),
  })),
);
