import React, { lazy, Suspense, useState } from "react";
import { ArrowLeft, Check, Plus, Trash2, X } from "lucide-react";
import PhoneInput from "./PhoneInput";
import LoadingSkeleton from "./LoadingSkeleton";
import { compressPhotos } from "../JourneyUX";
import { cities } from "../data/cities";
import { cityForLocation, indianMobile } from "../PropertyModel";
import { addProject } from "../lib/projectStore";
import "../styles/post-flow.css";

const PostLocationMap = lazy(() => import("./PostLocationMap"));

const MAX_PHOTOS = 4;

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

const blankSize = () => ({ bhk: "2", size: "", area: "", price: "" });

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
    options: data.sizes.map((s) => {
      const area = Number(s.area);
      return {
        label: plot
          ? `${s.size.trim() || `${area} sq ft`} plot`
          : `${s.bhk} BHK${data.image === "villa" ? " villa" : ""}`,
        area,
        price: Number(s.price),
      };
    }),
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

export function projectErrors(data) {
  const found = [];
  if (!data.name.trim()) found.push("Enter the project name.");
  if (!data.builder.trim()) found.push("Enter the builder name.");
  if (!data.locality.trim()) found.push("Enter the locality.");
  if (!data.point || !cityForLocation(data.point))
    found.push("Place the map pin in a listed city.");
  if (!(Number(data.units) > 0)) found.push("Enter the total units.");
  if (!(Number(data.land) > 0)) found.push("Enter the land area in acres.");
  if (
    data.sizes.some(
      (s) => !(Number(s.area) >= 100) || !(Number(s.price) >= 100000),
    )
  )
    found.push(
      "Every size needs an area of 100 sq ft or more and a price of ₹1L or more.",
    );
  if (!data.photos.length) found.push("Add at least one photo.");
  if (!indianMobile(data.phone))
    found.push("Enter a valid 10-digit phone number starting with 6–9.");
  if (data.whatsapp && !indianMobile(data.whatsapp))
    found.push("Enter a valid WhatsApp number or leave it blank.");
  return found;
}

export default function ProjectPostForm({
  city = "Coimbatore",
  phone = "",
  onBack,
  onExit,
  onView,
}) {
  const [data, setData] = useState(() => ({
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
    sizes: [blankSize()],
    approvals: [],
    facts: {},
    amenities: [],
    about: "",
    photos: [],
    phone,
    whatsapp: "",
  }));
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");
  const form = PROJECT_FORMS[data.image];
  const plot = data.image === "land";
  const set = (key, value) => setData((d) => ({ ...d, [key]: value }));
  const toggle = (key, value) =>
    set(
      key,
      data[key].includes(value)
        ? data[key].filter((x) => x !== value)
        : [...data[key], value],
    );
  const setSize = (i, key, value) =>
    set(
      "sizes",
      data.sizes.map((s, n) => (n === i ? { ...s, [key]: value } : s)),
    );

  const field = (key, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input
        aria-label={label}
        value={data[key]}
        onChange={(e) => set(key, e.target.value)}
        {...props}
      />
    </label>
  );
  const chips = (label, options, selected, pick) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="options">
        {options.map((option) => (
          <button
            type="button"
            key={option}
            className={`chip ${selected(option) ? "selected" : ""}`}
            aria-pressed={selected(option)}
            onClick={() => pick(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );

  const upload = async (files) => {
    setBusy(true);
    try {
      const added = await compressPhotos(
        [...files].slice(0, MAX_PHOTOS - data.photos.length),
      );
      setData((d) => ({
        ...d,
        photos: [...d.photos, ...added].slice(0, MAX_PHOTOS),
      }));
      setErrors([]);
    } catch (e) {
      setErrors([e.message || "Could not use this photo."]);
    } finally {
      setBusy(false);
    }
  };
  const save = (e) => {
    e.preventDefault();
    const found = projectErrors(data);
    setErrors(found);
    if (found.length) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    const project = buildProject(data);
    try {
      addProject(project);
    } catch {
      setErrors([
        "This device has no room for the project. Remove a photo and try again.",
      ]);
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    setSaved(project.id);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  return (
    <section className="post-flow project-post">
      <form className="shell" onSubmit={save} noValidate>
        <header>
          <button
            type="button"
            className="icon-button"
            onClick={saved ? onExit : onBack}
            aria-label={saved ? "Close posting flow" : "Back to property type"}
          >
            <ArrowLeft size={20} />
          </button>
          <strong>Post project</strong>
          <button
            type="button"
            className="icon-button"
            onClick={onExit}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>
        <div className="content">
          {saved ? (
            <div className="success">
              <span className="success-icon">
                <Check size={30} />
              </span>
              <h1>Project saved</h1>
              <p>Saved on this device. Other people cannot see it yet.</p>
              <button
                className="primary"
                type="button"
                onClick={() => onView(saved)}
              >
                View project
              </button>
            </div>
          ) : (
            <>
              <h1>Tell us about the project</h1>
              {errors.length > 0 && (
                <p className="flow-error" role="alert">
                  {errors.join(" ")}
                </p>
              )}
              <fieldset>
                <legend>Project type</legend>
                <div className="options">
                  {Object.entries(PROJECT_FORMS).map(([key, f]) => (
                    <button
                      type="button"
                      key={key}
                      className={`chip ${data.image === key ? "selected" : ""}`}
                      aria-pressed={data.image === key}
                      onClick={() =>
                        setData((d) => ({
                          ...d,
                          image: key,
                          status: "New launch",
                          approvals: [],
                          amenities: [],
                          facts: {},
                        }))
                      }
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              {field("name", "Project name")}
              {field("builder", "Builder name")}

              <section className="input-section">
                <h2>Location</h2>
                <label className="field">
                  <span>City</span>
                  <select
                    aria-label="City"
                    value={data.city}
                    onChange={(e) =>
                      setData((d) => ({
                        ...d,
                        city: e.target.value,
                        point: null,
                      }))
                    }
                  >
                    {cities.map((c) => (
                      <option key={c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
                {field("locality", "Locality")}
                <p className="hint">Tap the map where the project is.</p>
                <Suspense fallback={<LoadingSkeleton kind="map" />}>
                  <PostLocationMap
                    key={data.city}
                    city={data.city}
                    point={data.point}
                    onPick={(point) =>
                      setData((d) => ({
                        ...d,
                        point,
                        city: cityForLocation(point) || d.city,
                      }))
                    }
                  />
                </Suspense>
              </section>

              <section className="input-section">
                <h2>{plot ? "Plot sizes and prices" : "Sizes and prices"}</h2>
                {data.sizes.map((s, i) => (
                  <div className="pj-size" key={i}>
                    {plot ? (
                      <label className="field">
                        <span>
                          Dimensions<small>Optional</small>
                        </span>
                        <input
                          aria-label={`Dimensions ${i + 1}`}
                          placeholder="30 × 40"
                          value={s.size}
                          onChange={(e) => setSize(i, "size", e.target.value)}
                        />
                      </label>
                    ) : (
                      <label className="field">
                        <span>Bedrooms</span>
                        <select
                          aria-label={`Bedrooms ${i + 1}`}
                          value={s.bhk}
                          onChange={(e) => setSize(i, "bhk", e.target.value)}
                        >
                          {["1", "2", "3", "4", "5"].map((n) => (
                            <option key={n} value={n}>
                              {n} BHK
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="field">
                      <span>{plot ? "Area" : "Built-up area"} (sq ft)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label={`Area ${i + 1}`}
                        value={s.area}
                        onChange={(e) => setSize(i, "area", e.target.value)}
                      />
                    </label>
                    <label className="field">
                      <span>Price (₹)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label={`Price ${i + 1}`}
                        value={s.price}
                        onChange={(e) => setSize(i, "price", e.target.value)}
                      />
                    </label>
                    {data.sizes.length > 1 && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          set(
                            "sizes",
                            data.sizes.filter((_, n) => n !== i),
                          )
                        }
                      >
                        <Trash2 size={15} aria-hidden="true" /> Remove size
                      </button>
                    )}
                  </div>
                ))}
                {data.sizes.length < 6 && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => set("sizes", [...data.sizes, blankSize()])}
                  >
                    <Plus size={16} aria-hidden="true" /> Add another size
                  </button>
                )}
              </section>

              <section className="input-section">
                <h2>Project details</h2>
                {chips(
                  "Status",
                  form.statuses,
                  (v) => data.status === v,
                  (v) => set("status", v),
                )}
                {data.status === "Under construction" &&
                  field("possession", "Possession month", {
                    placeholder: "Dec 2028",
                  })}
                {field("units", `Total ${form.units}`, {
                  type: "number",
                  inputMode: "numeric",
                })}
                {field("land", "Land area (acres)", {
                  type: "number",
                  inputMode: "decimal",
                })}
                {form.facts.map((label) => (
                  <label className="field" key={label}>
                    <span>
                      {label}
                      <small>Optional</small>
                    </span>
                    <input
                      aria-label={label}
                      value={data.facts[label] || ""}
                      onChange={(e) =>
                        set("facts", {
                          ...data.facts,
                          [label]: e.target.value,
                        })
                      }
                    />
                  </label>
                ))}
                {chips(
                  "Approvals you hold",
                  form.approvals,
                  (v) => data.approvals.includes(v),
                  (v) => toggle("approvals", v),
                )}
                {chips(
                  "Amenities",
                  form.amenities,
                  (v) => data.amenities.includes(v),
                  (v) => toggle("amenities", v),
                )}
                <label className="field">
                  <span>
                    About the project<small>Optional</small>
                  </span>
                  <textarea
                    aria-label="About the project"
                    rows={4}
                    value={data.about}
                    onChange={(e) => set("about", e.target.value)}
                  />
                </label>
              </section>

              <section className="input-section">
                <h2>Photos</h2>
                <div className="pj-photos">
                  {data.photos.map((src, i) => (
                    <div key={src.slice(-40) + i}>
                      <img src={src} alt={`Project photo ${i + 1}`} />
                      <button
                        type="button"
                        aria-label={`Remove photo ${i + 1}`}
                        onClick={() =>
                          set(
                            "photos",
                            data.photos.filter((_, n) => n !== i),
                          )
                        }
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                {data.photos.length < MAX_PHOTOS && (
                  <label className="field">
                    <span>Add up to {MAX_PHOTOS} photos</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      aria-label="Add project photos"
                      disabled={busy}
                      onChange={(e) => {
                        upload(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </section>

              <section className="input-section">
                <h2>Contact</h2>
                <label className="field">
                  <span>Phone number</span>
                  <PhoneInput
                    aria-label="Phone number"
                    value={data.phone}
                    onChange={(e) => set("phone", e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>
                    WhatsApp number<small>Optional</small>
                  </span>
                  <PhoneInput
                    aria-label="WhatsApp number"
                    value={data.whatsapp}
                    onChange={(e) => set("whatsapp", e.target.value)}
                  />
                </label>
              </section>
            </>
          )}
        </div>
        {!saved && (
          <footer>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? "Preparing photos…" : "Save project"}
              <Check size={18} />
            </button>
          </footer>
        )}
      </form>
    </section>
  );
}
