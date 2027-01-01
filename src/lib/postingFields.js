import {
  commercialSubtypesFor,
  furnishingOptionsFor,
  POSSESSION_OPTIONS,
  RENT_AVAILABLE_OPTIONS,
  CONDITION_OPTIONS,
  DECLARATION_YES_NO_UNSURE,
  DECLARATION_YES_NO_NA_UNSURE,
} from "../listingFit";
import {
  PREFERRED_TENANTS,
  VILLA_AMENITIES,
  WATER_SOURCES,
} from "../propertyTypeIds";
import { areaFromDimensions } from "./plotSize";
// Posting UI descriptors mapped to existing repository fields, not a new property model.
// Source: listingFit.js, HouseVillaDetails.jsx, LandDetails.jsx, CommercialDetails.jsx, PgDetails.jsx.
export const present = (value) =>
  value !== undefined && value !== null && String(value).trim() !== "";
export const commercialTypes = (d) => commercialSubtypesFor(d.intent);
export const home = (d) =>
  ["Apartment", "Independent House", "Villa"].includes(d.type);
export const openLand = (d) =>
  d.type === "Land" || (d.type === "Commercial" && d.subtype === "Land");
export const areaBasis = (d) =>
  openLand(d)
    ? "Plot area"
    : d.type === "PG"
      ? "Room area"
      : d.type === "Commercial" && d.intent === "RENT"
        ? "Carpet area"
        : "Built-up area";
/** Plot area units in dropdown order, with their size in sq ft. */
export const factors = {
  cents: 435.6,
  "sq ft": 1,
  "sq yards": 9,
  "sq metres": 10.763910417,
  grounds: 2400,
  acres: 43560,
  hectares: 107639.10417,
};
/** Width × length for a plot for sale; then the area is not typed by hand. */
export const measuredArea = (d) =>
  d.type === "Land" ? areaFromDimensions(d) : null;
export const toSqft = (d) =>
  measuredArea(d) ||
  Number(d.area) * (openLand(d) ? factors[d.areaUnit] || 1 : 1);
const n = (key, label, extra = {}) => ({
  key,
  label,
  type: "number",
  optional: true,
  ...extra,
});
const t = (key, label, extra = {}) => ({
  key,
  label,
  type: "text",
  optional: true,
  ...extra,
});
const s = (key, label, values, extra = {}) => ({
  key,
  label,
  type: "select",
  values,
  optional: true,
  ...extra,
});
const multi = (key, label, values) => ({
  key,
  label,
  type: "multi",
  values,
  optional: true,
});
const g = (title, fields, { open = false, hint = "" } = {}) => ({
  title,
  fields,
  open,
  hint,
});
const facing = () =>
  s("facing", "Facing direction", [
    "North",
    "North-East",
    "East",
    "South-East",
    "South",
    "South-West",
    "West",
    "North-West",
  ]);
const possession = () =>
  s("possessionStatus", "Possession", POSSESSION_OPTIONS);
const available = () =>
  s("available", "Available from", RENT_AVAILABLE_OPTIONS);
const furnishing = (d) =>
  s("furnishing", "Furnishing", furnishingOptionsFor(d.type));
const tenant = () =>
  s("preferredTenant", "Preferred tenant", PREFERRED_TENANTS);
const water = () => s("water", "Water source", WATER_SOURCES);
const ownership = () =>
  s("ownershipType", "Ownership", ["Freehold", "Leasehold"]);
const age = () =>
  n("propertyAge", "Property age (years)", {
    max: 200,
    integer: true,
    min: 0,
    hint: "Enter 0 for a new property.",
  });
const condition = () => s("condition", "Property condition", CONDITION_OPTIONS);
const parking = () =>
  n("carParking", "Car parking spaces", {
    max: 50,
    integer: true,
    min: 0,
    hint: "Enter 0 if no car space is provided.",
  });
const rentRules = () =>
  g(
    "Availability & house rules",
    [available(), tenant(), s("pets", "Pets allowed", ["Yes", "No"])],
    { open: true },
  );
const dimensions = () => [
  n("width", "Plot width (ft)", { max: 20000, min: 0.01 }),
  n("length", "Plot length (ft)", { max: 20000, min: 0.01 }),
];
/** Plots give their size beside the price, where the area is worked out. */
export const sizeFields = (d) => (d.type === "Land" ? dimensions() : []);
const access = (d) =>
  g(
    d.type === "Land" ? "Road & facing" : "Dimensions & access",
    [
      ...(d.type === "Land" ? [] : dimensions()),
      n("roadWidth", "Road width (ft)", { max: 500, min: 0.01 }),
      // Houses and villas already ask for facing under "Building & parking".
      ...(d.type === "Land"
        ? [
            facing(),
            s("roadAccess", "Road access", [
              "Public road",
              "Private road",
              "No direct access",
              "Not sure",
            ]),
          ]
        : []),
    ],
    {
      hint: "Not sure about a measurement? Leave it blank rather than guessing.",
    },
  );
export function priceExtras(d) {
  const fields = [];
  if (d.intent === "RENT")
    fields.push(
      n("deposit", "Security deposit (₹)", {
        max: 1000000000,
        min: 0,
        money: true,
      }),
      n("maintenance", "Monthly maintenance (₹)", {
        max: 10000000,
        min: 0,
        money: true,
      }),
    );
  else if (d.type === "Apartment")
    fields.push(
      n("maintenance", "Monthly maintenance (₹)", {
        max: 10000000,
        min: 0,
        money: true,
      }),
    );
  if (d.seller === "Agent")
    fields.push(
      n("brokerageRate", "Brokerage (% of price)", {
        min: 0,
        max: 100,
        percent: true,
        hint: "Enter a percentage. CentoMeter works out the rupee amount.",
      }),
    );
  return fields;
}
export function detailGroups(d) {
  const rent = d.intent === "RENT";
  if (d.type === "Land")
    return [
      access(d),
      g(
        "Utilities & plot features",
        [
          s("water", "Water availability", [
            "Available",
            "Not available",
            "Not sure",
            ...WATER_SOURCES,
          ]),
          s("electricity", "Electricity", [
            "Available",
            "Not available",
            "Not sure",
          ]),
          ...(d.landType === "Agricultural"
            ? [
                s("irrigation", "Irrigation", [
                  "Available",
                  "Not available",
                  "Not sure",
                ]),
              ]
            : []),
          multi("features", "Plot features", [
            "Corner plot",
            "Road access",
            "Gated community",
            "Near main road",
            "Water connection",
            "Electricity connection",
          ]),
        ],
        { open: true },
      ),
      g("Ownership", [ownership()]),
      g(
        "Land declarations",
        [
          s("pattaAvailable", "Patta available", DECLARATION_YES_NO_UNSURE),
          s(
            "planningApproval",
            "Planning / layout approval",
            DECLARATION_YES_NO_NA_UNSURE,
          ),
          s("reraRegistered", "RERA registered", DECLARATION_YES_NO_NA_UNSURE),
          multi("approvals", "Approval claimed by seller", ["DTCP", "RERA"]),
        ],
        {
          hint: "These details come from you and are not verified by CentoMeter. No documents needed.",
        },
      ),
    ];
  if (home(d)) {
    const apartment = d.type === "Apartment",
      villa = d.type === "Villa";
    const groups = [
      g(
        "Layout & configuration",
        [
          n("beds", "Bedrooms / BHK", {
            max: 20,
            optional: false,
            integer: true,
            min: 0,
            hint: "Enter 0 for Studio / 1 RK. Enter an exact count for 5 or more bedrooms.",
          }),
          n("baths", "Bathrooms", { max: 20, integer: true, min: 0 }),
          ...(apartment || villa
            ? [n("balconies", "Balconies", { max: 20, integer: true, min: 0 })]
            : []),
          ...(!villa || !rent
            ? [
                n("carpetArea", "Carpet area (sq ft)", {
                  max: 10000000,
                  min: 0.01,
                  hint: "Optional usable internal area. Never estimate this from built-up area.",
                }),
              ]
            : []),
          ...(!apartment && (!villa || !rent)
            ? [
                n("plotArea", "Land / plot area (sq ft)", {
                  max: 50000000,
                  min: 0.01,
                  hint: "Separate from the built-up area you entered earlier.",
                }),
              ]
            : []),
        ],
        { open: true },
      ),
    ];
    if (apartment)
      groups.push(
        g(
          "Floor & parking",
          [
            t("floor", "Property floor", { placeholder: "e.g. Ground or 5" }),
            n("totalFloors", "Total building floors", {
              max: 150,
              integer: true,
              min: 1,
            }),
            parking(),
            facing(),
          ],
          { open: true },
        ),
      );
    else
      groups.push(
        g(
          "Building & parking",
          [
            t("floorsLabel", "Floors", { placeholder: "e.g. G or G+1" }),
            parking(),
            facing(),
            ...(villa ? [] : [water()]),
          ],
          { open: true },
        ),
      );
    groups.push(
      g(
        "Furnishing & condition",
        [
          furnishing(d),
          ...(!rent ? [age(), condition(), possession(), ownership()] : []),
        ],
        { open: true },
      ),
    );
    if (villa)
      groups.push(
        g(
          "Gated community",
          [
            t("projectName", "Project / community name"),
            s("community", "Community", ["Gated"]),
            multi("features", "Community amenities", VILLA_AMENITIES),
          ],
          { open: true },
        ),
      );
    if (apartment)
      groups.push(
        g("Amenities", [
          multi("features", "Amenities", [
            "Parking",
            "Balcony",
            "Lift",
            "Power backup",
            "Security",
            "Gym",
            "CCTV",
          ]),
        ]),
      );
    if (!apartment && !rent) groups.push(access(d));
    if (rent) groups.push(rentRules());
    return groups;
  }
  if (d.type === "PG")
    return [
      g(
        "Room & bathroom",
        [
          s("bathroom", "Bathroom", ["Attached", "Shared"]),
          s("ac", "Air conditioning", ["Yes", "No"]),
          furnishing(d),
        ],
        { open: true },
      ),
      g(
        "Meals & recurring charges",
        [
          s("meals", "Meals", ["Included", "Not included"]),
          s("housekeeping", "Housekeeping", ["Included", "Not included"]),
          s("electricity", "Electricity charges", [
            "Included",
            "As per usage",
            "Extra",
          ]),
        ],
        { open: true },
      ),
      g(
        "Availability & stay",
        [
          available(),
          tenant(),
          s("noticePeriod", "Notice period", [
            "15 days",
            "1 month",
            "2 months",
          ]),
        ],
        { open: true },
      ),
      g(
        "Included services",
        [
          multi("services", "Services", [
            "Wi-Fi",
            "Laundry",
            "CCTV",
            "Security",
            "Power backup",
            "Two-wheeler parking",
          ]),
        ],
        { open: true },
      ),
    ];
  if (d.type === "Commercial") {
    if (openLand(d))
      return [
        g(
          "Land access",
          [
            s("roadAccess", "Road access", [
              "Main road",
              "Interior road",
              "Lane",
            ]),
            t("suitableFor", "Suitable for", {
              placeholder: "e.g. Commercial development",
            }),
          ],
          { open: true },
        ),
        g(
          "Utilities & parking",
          [
            s("parking", "Parking", [
              "Common",
              "Dedicated",
              "Available",
              "Not available",
            ]),
            s("powerBackup", "Power backup", ["Available", "Not available"]),
            s("waterSupply", "Water supply", ["Available", "Not available"]),
          ],
          { open: true },
        ),
        g("Availability", [available()], { open: true }),
      ];
    if (rent)
      return [
        g(
          "Space & access",
          [
            t("floor", "Floor", { placeholder: "e.g. Ground or 2" }),
            n("frontage", "Frontage (ft)", { max: 5000, min: 0.01 }),
            n("washrooms", "Washrooms", { max: 200, integer: true, min: 0 }),
            s("parking", "Parking", [
              "Common",
              "Dedicated",
              "Available",
              "Not available",
            ]),
            t("suitableFor", "Suitable for", {
              placeholder:
                d.subtype === "Shop" ? "e.g. Retail / Showroom" : "e.g. Office",
            }),
          ],
          { open: true },
        ),
        g(
          "Fit-out & availability",
          [
            furnishing(d),
            s("powerBackup", "Power backup", ["Available", "Not available"]),
            available(),
          ],
          { open: true },
        ),
        g(
          "Facilities",
          [
            multi("facilities", "Facilities", [
              "CCTV",
              "Power backup",
              "Common parking",
              "Water supply",
              "Main road access",
            ]),
          ],
          { open: true },
        ),
      ];
    return [
      g(
        "Building & income",
        [
          t("floorsLabel", "Number of floors", { placeholder: "e.g. G+2" }),
          ...(d.subtype === "Building"
            ? [
                n("shopCount", "Number of shops", {
                  max: 2000,
                  integer: true,
                  min: 0,
                }),
                n("monthlyRent", "Existing monthly rental income (₹)", {
                  max: 1000000000,
                  min: 0,
                  money: true,
                  hint: "This is existing income, not the asking sale price.",
                }),
              ]
            : []),
          s("carParking", "Car parking", ["Available", "Not available"]),
          s("roadAccess", "Road access", [
            "Main road",
            "Interior road",
            "Lane",
          ]),
        ],
        { open: true },
      ),
      g(
        "Utilities & possession",
        [
          s("powerBackup", "Power backup", ["Available", "Not available"]),
          s("waterSupply", "Water supply", ["Available", "Not available"]),
          possession(),
          condition(),
          ownership(),
        ],
        { open: true },
      ),
      g(
        "Facilities",
        [
          multi("facilities", "Facilities", [
            "Parking",
            "CCTV",
            "Power backup",
            "Water supply",
            "Separate meters",
            "Main road access",
          ]),
        ],
        { open: true },
      ),
    ];
  }
  return [];
}

export function applicableFields(d) {
  return [
    ...sizeFields(d),
    ...priceExtras(d),
    ...detailGroups(d).flatMap((g) => g.fields),
  ];
}
const numericKeys = new Set([
  "beds",
  "baths",
  "balconies",
  "totalFloors",
  "carpetArea",
  "plotArea",
  "width",
  "length",
  "roadWidth",
  "propertyAge",
  "shopCount",
  "monthlyRent",
  "washrooms",
  "frontage",
  "deposit",
  "maintenance",
  "brokerageRate",
]);
/**
 * "Posting as" is only a label on the listing. `dedicated` means the person is
 * signed in with an agent account, whose listings sit under an agent profile
 * and can keep the pin private. Every other account shares the exact pin.
 */
export function buildPayload(d, { dedicated = false } = {}) {
  const result = {
    intent: d.intent,
    mode: d.intent === "RENT" ? "RENT" : "BUY",
    type: d.type,
    seller: d.seller,
    posterRole: d.seller,
    title:
      d.title.trim() ||
      `${d.locality || d.city} · ${d.type === "Commercial" ? d.subtype : d.type === "Land" ? d.landType + " plot" : d.type}`,
    price: Number(d.price),
    area: toSqft(d),
    city: d.city,
    locality: d.locality,
    location: d.location,
    description: d.description.trim(),
    photos: [...d.photos],
    shareDefault: dedicated
      ? {
          ...d.shareDefault,
          mode: d.shareDefault?.mode === "radius" ? "radius" : "hidden",
        }
      : { mode: "exact" },
  };
  if (present(d.negotiable))
    result.negotiable = d.negotiable === true || d.negotiable === "true";
  if (d.type === "Land") {
    result.landType = d.landType;
    result.subtype = d.landType;
  }
  if (d.type === "Commercial") result.subtype = d.subtype;
  if (
    home(d) ||
    (d.type === "Commercial" && !openLand(d) && d.intent === "SELL")
  )
    result.builtUpArea = toSqft(d);
  if (d.type === "Commercial" && d.intent === "RENT" && !openLand(d))
    result.carpetArea = toSqft(d);
  if (d.type === "PG" && present(d.occupancy)) result.occupancy = d.occupancy;
  if (d.type === "PG" && present(d.gender)) result.gender = d.gender;
  for (const f of applicableFields(d)) {
    const v = d[f.key];
    if (!present(v) || (Array.isArray(v) && !v.length)) continue;
    result[f.key] = numericKeys.has(f.key)
      ? Number(v)
      : Array.isArray(v)
        ? [...v]
        : v;
  }
  // A house plot with both sides measured has exactly that plot area.
  if (home(d) && result.width && result.length)
    result.plotArea = areaFromDimensions(result);
  if (
    applicableFields(d).some((f) => f.key === "carParking") &&
    present(d.carParking) &&
    /^\d+$/.test(String(d.carParking))
  )
    result.carParking = Number(d.carParking);
  if (present(d.brokerageRate) && d.seller === "Agent" && Number(d.price) > 0)
    result.brokerage = Math.round(
      (Number(d.price) * Number(d.brokerageRate)) / 100,
    );
  if (present(result.reraNumber)) result.reraNo = result.reraNumber;
  // Match the repository's services/facilities fields; do not merge unrelated option pools.
  return result;
}

/** Floors are typed, so check they look like one: "Ground", "5" or "G+2". */
const FLOOR_RULES = {
  floor: [
    /^((lower |upper )?ground|g|basement|stilt|top|\d{1,3}(st|nd|rd|th)?)( floor)?$/i,
    'Enter a floor such as "Ground" or "5".',
  ],
  floorsLabel: [
    /^((g|ground|b|basement|s|stilt|\d{1,3})( ?\+ ?\d{1,3})*)( floors?)?$/i,
    'Enter floors such as "G", "G+1" or "2".',
  ],
};

/** Catch typing slips: prices and sizes no real property would have. */
export function priceProblem(d) {
  const price = Number(d.price);
  if (d.intent === "RENT") {
    if (price < 500) return "Enter the full monthly rent, ₹500 or more.";
    if (price > 10000000) return "Enter a monthly rent of ₹1Cr or less.";
  } else {
    if (price < 10000) return "Enter the full price, ₹10,000 or more.";
    if (price > 10000000000) return "Enter a price of ₹1,000Cr or less.";
  }
  return "";
}
export function areaProblem(d) {
  const area = toSqft(d);
  if (area < 20) return "Enter an area of 20 sq ft or more.";
  if (area > (openLand(d) ? 100 * 10 * 43560 : 10000000))
    return openLand(d)
      ? "Enter an area of 1,000 acres or less."
      : "Enter an area of 1,00,00,000 sq ft or less.";
  return "";
}

export function validateDetails(d) {
  const errors = {};
  for (const f of applicableFields(d)) {
    const value = d[f.key];
    if (!f.optional && !present(value))
      errors[f.key] = `Enter ${f.label.toLowerCase()}.`;
    if (
      f.type === "number" &&
      present(value) &&
      (!Number.isFinite(Number(value)) ||
        Number(value) < (f.min ?? 0) ||
        (f.integer && !Number.isInteger(Number(value))))
    )
      errors[f.key] =
        `Enter ${f.integer ? "a whole number" : "a number"} ${f.min > 0 ? "greater than zero" : "of zero or more"}.`;
    if (
      f.max != null &&
      present(value) &&
      Number.isFinite(Number(value)) &&
      Number(value) > f.max
    )
      errors[f.key] = `Enter ${f.max.toLocaleString("en-IN")} or less.`;
    if (f.type === "text" && FLOOR_RULES[f.key] && present(value)) {
      const [rule, message] = FLOOR_RULES[f.key];
      if (!rule.test(String(value).trim())) errors[f.key] = message;
    }
    if (f.type === "select" && present(value) && !f.values.includes(value))
      errors[f.key] = "Choose one of the available options.";
  }
  if (
    applicableFields(d).some((f) => f.key === "carpetArea") &&
    present(d.carpetArea) &&
    Number(d.carpetArea) > toSqft(d) &&
    home(d)
  )
    errors.carpetArea = "Carpet area cannot exceed the built-up area.";
  if (
    present(d.floor) &&
    /^\d+$/.test(d.floor) &&
    present(d.totalFloors) &&
    Number(d.floor) > Number(d.totalFloors)
  )
    errors.floor = "Property floor cannot exceed total building floors.";
  if (
    applicableFields(d).some((f) => f.key === "width") &&
    (present(d.width) || present(d.length)) &&
    (!present(d.width) || !present(d.length))
  )
    errors[present(d.width) ? "length" : "width"] =
      "Enter both dimensions, or leave both blank.";
  return errors;
}

export function changeContext(d, key, value) {
  const next = { ...d, [key]: value };
  const notes = [];
  if (key === "intent" && d.intent !== value) {
    next.price = "";
    notes.push("Enter the price for the new transaction.");
    if (value === "RENT" && next.type === "Land") {
      next.type = "Commercial";
      next.subtype = "Land";
      notes.push("Rental land is listed under Commercial · Land.");
    }
    if (value === "SELL" && next.type === "PG") {
      next.type = "Apartment";
      notes.push(
        "PG is available for rent only; choose the sale property type.",
      );
    }
  }
  if (
    next.type === "Commercial" &&
    !commercialTypes(next).includes(next.subtype)
  )
    next.subtype = commercialTypes(next)[0];
  const oldBasis = areaBasis(d),
    newBasis = areaBasis(next);
  if (oldBasis !== newBasis) {
    next.area = "";
    next.areaUnit = openLand(next) ? "cents" : "sq ft";
    notes.push(
      "Area cleared because the property type changed. Enter it again.",
    );
  }
  if (!(next.intent === "SELL" && home(next)) && next.seller === "Builder") {
    next.seller = "Owner";
    notes.push("Builder role is available only for homes for sale.");
  }
  const allowed = new Set(applicableFields(next).map((f) => f.key));
  const previous = new Set(applicableFields(d).map((f) => f.key));
  let removed = 0;
  for (const field of previous)
    if (!allowed.has(field) && present(next[field])) {
      delete next[field];
      removed++;
    }
  if (next.type !== "PG") {
    delete next.occupancy;
    delete next.gender;
  }
  if (next.type !== "Land") delete next.landType;
  if (next.type === "Land" && !next.landType) next.landType = "Residential";
  if (next.type !== "Commercial") delete next.subtype;
  for (const f of applicableFields(next))
    if (
      f.type === "select" &&
      present(next[f.key]) &&
      !f.values.includes(next[f.key])
    ) {
      delete next[f.key];
      removed++;
    }
  for (const f of applicableFields(next)) {
    if (f.type === "multi" && Array.isArray(next[f.key]))
      next[f.key] = next[f.key].filter((v) => f.values.includes(v));
    if (
      f.type === "number" &&
      present(next[f.key]) &&
      !Number.isFinite(Number(next[f.key]))
    ) {
      delete next[f.key];
      removed++;
    }
  }
  if (removed)
    notes.push("Details that do not apply to this property were cleared.");
  return { data: next, notice: notes.join(" ") };
}
