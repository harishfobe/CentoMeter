import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Building,
  Building2,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  LandPlot,
  LocateFixed,
  MapPin,
  Ruler,
  X,
} from "lucide-react";
import PhoneInput from "./PhoneInput";
import LandRate from "./LandRate";
import PostPhotos from "./PostPhotos";
import VillaIcon from "./VillaIcon";
import LoadingSkeleton from "./LoadingSkeleton";
import ProjectResultCard from "./ProjectResultCard";
import { priceRange, sqftText } from "./ProjectCard";
import { areaText } from "../data/projects";
import useOverlayBack from "../OverlayHistory";
import { compressPhotos } from "../JourneyUX";
import CityPicker from "./CityPicker";
import { cityForLocation } from "../PropertyModel";
import { backendEnabled } from "../lib/supabase";
import { useStepMotion } from "../lib/appMotion";
import {
  MAX_PROJECT_PHOTOS,
  MAX_OWN_AMENITIES,
  PROJECT_FORMS,
  PROJECT_STEPS,
  addAmenity,
  BHKS,
  blankProject,
  buildProject,
  chosenSizes,
  newProjectId,
  ownAmenities,
  stepErrors,
} from "../lib/projectForm";
import {
  addProject,
  clearProjectDraft,
  readProjectDraft,
  saveProjectDraft,
} from "../lib/projectStore";
import "../styles/post-flow.css";

const PostLocationMap = lazy(() => import("./PostLocationMap"));
const ICONS = { apartment: Building2, villa: VillaIcon, land: LandPlot };
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const LAST = PROJECT_STEPS.length - 1;
const TITLES = [
  "Tell us about the project",
  "Add sizes and prices",
  "What does the project offer?",
  "Help people picture the project",
  "Where is the project?",
  "Check what buyers will see",
];
const INTROS = [
  "One listing covers the whole project.",
  "Enter the smallest and largest area you sell, and their prices.",
  "Add what you know. Everything here can stay blank.",
  `Add 1–${MAX_PROJECT_PHOTOS} clear photos. The first photo becomes the cover.`,
  "Place the pin where the project is, then enter the locality.",
  "Edit anything that is wrong, then add your contact number.",
];
const DRAFT_NOTES = {
  all: "Draft saved on this device",
  "no-photos": "Draft saved without photos",
  none: "Draft could not be saved",
};

export default function ProjectPostForm({
  city = "Coimbatore",
  phone = "",
  onBack,
  onExit,
  onView,
}) {
  const [draft] = useState(readProjectDraft);
  const [data, setData] = useState(
    () => draft?.data || blankProject(city, phone),
  );
  const [step, setStep] = useState(draft?.step || 0);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");
  const [editing, setEditing] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [saved, setSaved] = useState("");
  const [posting, setPosting] = useState(false);
  // One id for this form, so trying again never posts the project twice.
  const [id] = useState(newProjectId);
  const [draftNote, setDraftNote] = useState(draft ? "all" : "");
  const heading = useRef(null);
  const content = useRef(null);
  const first = useRef(true);
  const form = PROJECT_FORMS[data.image];
  const plot = data.image === "land";

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    if (saved) return undefined;
    const timer = setTimeout(
      () => setDraftNote(saveProjectDraft(data, step)),
      400,
    );
    return () => clearTimeout(timer);
  }, [data, step, saved]);

  const set = (key, value) => {
    setData((d) => ({ ...d, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: "" } : e));
  };
  const toggle = (key, value) =>
    set(
      key,
      data[key].includes(value)
        ? data[key].filter((x) => x !== value)
        : [...data[key], value],
    );
  const setSize = (bhk, key, value) => {
    set(
      "sizes",
      data.sizes.map((s) => (s.bhk === bhk ? { ...s, [key]: value } : s)),
    );
    setErrors((e) => ({ ...e, [`${key}-${bhk}`]: "" }));
  };

  const addTyped = () => {
    if (!typed.trim()) return;
    set("amenities", addAmenity(data, typed));
    setTyped("");
  };
  const move = (next) => {
    // A typed amenity counts even when Add was not tapped.
    addTyped();
    setStep(next);
    setErrors({});
    setNotice("");
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  };
  const back = () => {
    if (step) move(step - 1);
    else {
      if (draftNote) saveProjectDraft(data, 0);
      onBack();
    }
  };
  const leave = () => {
    if (!saved && draftNote) saveProjectDraft(data, step);
    onExit();
  };
  useStepMotion(content, saved ? LAST + 1 : step);
  // Phone Back steps through the form like the arrow.
  const [backKey, setBackKey] = useState(1);
  useOverlayBack(saved ? 0 : backKey, () => {
    back();
    if (step) setBackKey((k) => k + 1);
  });

  const showErrors = (found) => {
    setErrors(found);
    requestAnimationFrame(() => {
      const bad = content.current?.querySelector("[aria-invalid=true]");
      if (bad) {
        bad.focus({ preventScroll: true });
        bad.scrollIntoView({ block: "center", behavior: "instant" });
      } else window.scrollTo({ top: 0, behavior: "instant" });
    });
  };
  const next = async (e) => {
    e.preventDefault();
    if (busy || posting) return;
    if (step < LAST) {
      const found = stepErrors(data, step);
      if (Object.keys(found).length) return showErrors(found);
      const target = editing ? LAST : step + 1;
      setEditing(false);
      return move(target);
    }
    for (let i = 0; i <= LAST; i++) {
      const found = stepErrors(data, i);
      if (!Object.keys(found).length) continue;
      if (i !== LAST) {
        setEditing(true);
        move(i);
      }
      return showErrors(found);
    }
    const project = buildProject(data, id);
    setPosting(true);
    setNotice("");
    // On this device the draft holds the same photos, so free its space first.
    if (!backendEnabled) clearProjectDraft();
    try {
      await addProject(project);
      clearProjectDraft();
    } catch (error) {
      setDraftNote(saveProjectDraft(data, step));
      setNotice(
        backendEnabled
          ? error.message || "Your project could not be posted. Try again."
          : "This device has no room for the project. Remove a photo and try again.",
      );
      window.scrollTo({ top: 0, behavior: "instant" });
      return undefined;
    } finally {
      setPosting(false);
    }
    setSaved(project.id);
    window.scrollTo({ top: 0, behavior: "instant" });
    return undefined;
  };

  const upload = async (files, replaceAt) => {
    setBusy(true);
    setNotice("");
    try {
      const replacing = Number.isInteger(replaceAt);
      const room = replacing ? 1 : MAX_PROJECT_PHOTOS - data.photos.length;
      const added = await compressPhotos([...files].slice(0, room));
      setData((d) => ({
        ...d,
        photos: replacing
          ? d.photos.map((p, i) => (i === replaceAt ? added[0] : p))
          : [...d.photos, ...added].slice(0, MAX_PROJECT_PHOTOS),
      }));
      setErrors({});
    } catch (e) {
      setNotice(e.message || "Could not use this photo.");
    } finally {
      setBusy(false);
    }
  };
  const locate = () => {
    if (!navigator.geolocation)
      return setNotice("Location is unavailable. Tap the map instead.");
    return navigator.geolocation.getCurrentPosition(
      (p) => pick([p.coords.latitude, p.coords.longitude]),
      () => setNotice("Location is unavailable. Tap the map instead."),
      { timeout: 10000 },
    );
  };
  const pick = (point) => {
    setNotice("");
    setErrors((e) => ({ ...e, point: "" }));
    setData((d) => ({ ...d, point, city: cityForLocation(point) || d.city }));
  };
  const startOver = () => {
    clearProjectDraft();
    first.current = true;
    setDraftNote("");
    setData(blankProject(city, phone));
    setErrors({});
  };
  const edit = (target) => {
    setEditing(true);
    move(target);
  };

  const wrap = (key, label, control, optional) => (
    <label className="field" key={key}>
      <span>
        {label}
        {optional && <small>Optional</small>}
      </span>
      {control}
      {errors[key] && (
        <span className="error" id={`project-${key}-error`}>
          {errors[key]}
        </span>
      )}
    </label>
  );
  const invalid = (key) => ({
    "aria-invalid": !!errors[key],
    "aria-describedby": errors[key] ? `project-${key}-error` : undefined,
  });
  const field = (key, label, props = {}) =>
    wrap(
      key,
      label,
      <input
        aria-label={label}
        value={data[key]}
        onChange={(e) => set(key, e.target.value)}
        {...invalid(key)}
        {...props}
      />,
    );
  const sizeField = (s, key, label, props = {}) =>
    wrap(
      `${key}-${s.bhk}`,
      label,
      <input
        type="number"
        inputMode="numeric"
        aria-label={plot ? label : `${s.bhk} BHK ${label}`}
        value={s[key] ?? ""}
        onChange={(e) => setSize(s.bhk, key, e.target.value)}
        {...invalid(`${key}-${s.bhk}`)}
        {...props}
      />,
    );
  const chips = (label, options, selected, choose) => (
    <div className="options" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          type="button"
          key={option}
          className={`chip ${selected(option) ? "selected" : ""}`}
          aria-pressed={selected(option)}
          onClick={() => choose(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
  const summary = (label, target, Icon, rows) => (
    <section className="review-section">
      <div className="review-icon">
        <Icon size={20} />
      </div>
      <div>
        <h2>{label}</h2>
        <dl className="review-values">
          {rows
            .filter(([, value]) => value)
            .map(([name, value], i) => (
              <div key={name + i}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
      </div>
      <button
        type="button"
        className="edit"
        onClick={() => edit(target)}
        aria-label={`Edit ${label}`}
      >
        Edit
      </button>
    </section>
  );

  const own = ownAmenities(data);
  const [month = "", year = ""] = data.possession.split(" ");
  const thisYear = new Date().getFullYear();
  const project = step === LAST ? buildProject(data, "prj-preview") : null;

  return (
    <section className="post-flow project-post">
      {cityOpen && (
        <CityPicker
          city={data.city}
          title="Where is the project?"
          onPick={(name) => setData((d) => ({ ...d, city: name, point: null }))}
          onClose={() => setCityOpen(false)}
        />
      )}
      <form className="shell" onSubmit={next} noValidate>
        <header>
          <button
            type="button"
            className="icon-button"
            onClick={saved ? onExit : back}
            disabled={busy}
            aria-label={
              saved
                ? "Close posting flow"
                : step
                  ? "Previous step"
                  : "Back to property type"
            }
          >
            <ArrowLeft size={20} />
          </button>
          <strong>Post project</strong>
          <button
            type="button"
            className="icon-button"
            onClick={leave}
            disabled={busy}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>
        {!saved && (
          <div className="progress">
            <nav aria-label="Project steps">
              {PROJECT_STEPS.map((label, i) => (
                <button
                  type="button"
                  key={label}
                  aria-label={`${label} step`}
                  aria-current={i === step ? "step" : undefined}
                  className={i <= step ? "completed" : ""}
                  disabled={busy || i > step}
                  onClick={() => {
                    setEditing(false);
                    move(i);
                  }}
                />
              ))}
            </nav>
            <div>
              <span>
                {PROJECT_STEPS[step]}{" "}
                <span className="muted">
                  {step + 1} of {PROJECT_STEPS.length}
                </span>
              </span>
              <span className="save-status" role="status">
                {draftNote && (
                  <>
                    {draftNote !== "none" && <Check size={14} />}
                    {DRAFT_NOTES[draftNote]}
                  </>
                )}
              </span>
            </div>
          </div>
        )}
        <div className="content" ref={content}>
          {saved ? (
            <div className="success">
              <span className="success-icon">
                <Check size={30} />
              </span>
              <h1>{backendEnabled ? "Project posted" : "Project saved"}</h1>
              <p>
                {backendEnabled
                  ? "Buyers can see it now. Visit requests appear on the project page."
                  : "Saved on this device. Other people cannot see it yet."}
              </p>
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
              <h1 ref={heading} tabIndex={-1}>
                {TITLES[step]}
              </h1>
              <p className="pj-intro">{INTROS[step]}</p>
              {(notice || errors.photos || errors.point) && (
                <p className="flow-error" role="alert">
                  {notice || errors.photos || errors.point}
                </p>
              )}

              {step === 0 && (
                <>
                  <section className="pj-box">
                    <h2>Project type</h2>
                    <div className="type-grid">
                      {Object.entries(PROJECT_FORMS).map(([key, f]) => {
                        const Icon = ICONS[key];
                        return (
                          <button
                            type="button"
                            key={key}
                            className={data.image === key ? "selected" : ""}
                            aria-pressed={data.image === key}
                            onClick={() =>
                              data.image !== key &&
                              setData((d) => ({
                                ...d,
                                image: key,
                                status: "New launch",
                                possession: "",
                                approvals: [],
                                amenities: [],
                                facts: {},
                              }))
                            }
                          >
                            <Icon size={25} />
                            <span>{f.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                  <section className="pj-box">
                    <h2>Project and builder</h2>
                    {field("name", "Project name", {
                      placeholder: "e.g. Skyline Residences",
                      maxLength: 60,
                    })}
                    {field("builder", "Builder name", {
                      placeholder: "Company name",
                      maxLength: 60,
                    })}
                  </section>
                  <section className="pj-box">
                    <h2>Status</h2>
                    {chips(
                      "Status",
                      form.statuses,
                      (v) => data.status === v,
                      (v) => set("status", v),
                    )}
                    {data.status === "Under construction" && (
                      <div className="pj-pair">
                        {wrap(
                          "month",
                          "Possession month",
                          <select
                            aria-label="Possession month"
                            value={month}
                            onChange={(e) =>
                              set(
                                "possession",
                                e.target.value &&
                                  `${e.target.value} ${year || thisYear + 1}`,
                              )
                            }
                          >
                            <option value="">Not sure</option>
                            {MONTHS.map((m) => (
                              <option key={m}>{m}</option>
                            ))}
                          </select>,
                        )}
                        {month &&
                          wrap(
                            "year",
                            "Year",
                            <select
                              aria-label="Possession year"
                              value={year}
                              onChange={(e) =>
                                set("possession", `${month} ${e.target.value}`)
                              }
                            >
                              {Array.from({ length: 8 }, (_, i) => (
                                <option key={i}>{thisYear + i}</option>
                              ))}
                            </select>,
                          )}
                      </div>
                    )}
                  </section>
                  {draftNote && (
                    <button
                      type="button"
                      className="pj-fresh"
                      onClick={startOver}
                    >
                      Clear draft and start over
                    </button>
                  )}
                </>
              )}

              {step === 1 && (
                <>
                  {!plot && (
                    <section className="pj-box">
                      <h2>Which homes do you sell?</h2>
                      <p className="pj-note-text">
                        Tap each BHK to add its area and price.
                      </p>
                      <div className="pj-beds" role="group" aria-label="BHK">
                        {BHKS.map((n) => {
                          const on = data.sizes.find((s) => s.bhk === n).on;
                          return (
                            <button
                              type="button"
                              key={n}
                              className={`chip ${on ? "selected" : ""}`}
                              aria-pressed={on}
                              onClick={() => setSize(n, "on", !on)}
                            >
                              {n} BHK
                            </button>
                          );
                        })}
                      </div>
                      {errors.sizes && (
                        <p className="error pj-note-text" role="alert">
                          {errors.sizes}
                        </p>
                      )}
                    </section>
                  )}
                  {chosenSizes(data).map((s) => {
                    const min = Number(s.min);
                    const price = Number(s.price);
                    return (
                      <section className="pj-box" key={s.bhk}>
                        <h2>{plot ? "Plot area and price" : `${s.bhk} BHK`}</h2>
                        <div className="pj-pair">
                          {sizeField(s, "min", "Min area (sq ft)", {
                            placeholder: "1200",
                          })}
                          {sizeField(s, "max", "Max area (sq ft)", {
                            placeholder: "1800",
                          })}
                        </div>
                        <div className="pj-pair">
                          {sizeField(s, "price", "Min price (₹)", {
                            placeholder: "6000000",
                          })}
                          {sizeField(s, "priceMax", "Max price (₹)", {
                            placeholder: "Optional",
                          })}
                        </div>
                        {min >= 100 && price >= 100000 && (
                          <p className="pj-sum">
                            <b>
                              {priceRange({
                                options: [
                                  {
                                    price,
                                    priceMax: Number(s.priceMax),
                                    area: min,
                                    areaMax: Number(s.max),
                                  },
                                ],
                              })}
                            </b>
                            <span>
                              from{" "}
                              {plot ? (
                                <LandRate perSqft={price / min} />
                              ) : (
                                `₹${sqftText(Math.round(price / min))}/sq ft`
                              )}
                            </span>
                          </p>
                        )}
                      </section>
                    );
                  })}
                  <section className="pj-box">
                    <h2>Whole project</h2>
                    <div className="pj-pair">
                      {field("units", `Total ${form.units}`, {
                        type: "number",
                        inputMode: "numeric",
                        placeholder: "120",
                      })}
                      {field("land", "Land (acres)", {
                        type: "number",
                        inputMode: "decimal",
                        step: "any",
                        placeholder: "2.5",
                      })}
                    </div>
                  </section>
                </>
              )}

              {step === 2 && (
                <>
                  <section className="pj-box">
                    <h2>Approvals you hold</h2>
                    <p className="pj-note-text">
                      Shown as claimed by the builder. Not verified by
                      CentoMeter.
                    </p>
                    {chips(
                      "Approvals you hold",
                      form.approvals,
                      (v) => data.approvals.includes(v),
                      (v) => toggle("approvals", v),
                    )}
                  </section>
                  <section className="pj-box">
                    <h2>Amenities</h2>
                    <p className="pj-note-text">
                      {data.amenities.length
                        ? `${data.amenities.length} selected`
                        : "Tap everything the project has."}
                    </p>
                    {Object.entries(form.amenities).map(([title, names]) => (
                      <div className="pj-group" key={title}>
                        <h3>{title}</h3>
                        {chips(
                          title,
                          names,
                          (v) => data.amenities.includes(v),
                          (v) => toggle("amenities", v),
                        )}
                      </div>
                    ))}
                    <div className="pj-group">
                      <h3>Add your own</h3>
                      {own.length > 0 && (
                        <div className="options">
                          {own.map((name) => (
                            <button
                              type="button"
                              key={name}
                              className="chip selected pj-own"
                              aria-label={`Remove ${name}`}
                              onClick={() => toggle("amenities", name)}
                            >
                              {name}
                              <X size={14} aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      )}
                      {own.length < MAX_OWN_AMENITIES ? (
                        <div className="pj-type">
                          <input
                            aria-label="Add an amenity"
                            placeholder="e.g. Mini theatre"
                            maxLength={30}
                            value={typed}
                            onChange={(e) => setTyped(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key !== "Enter") return;
                              e.preventDefault();
                              addTyped();
                            }}
                          />
                          <button
                            type="button"
                            className="secondary"
                            disabled={!typed.trim()}
                            onClick={addTyped}
                          >
                            Add
                          </button>
                        </div>
                      ) : (
                        <p className="pj-note-text">
                          You can add up to {MAX_OWN_AMENITIES}.
                        </p>
                      )}
                    </div>
                  </section>
                  <section className="pj-box">
                    <h2>More details</h2>
                    <div className="pj-pair">
                      {form.facts.map((label) =>
                        wrap(
                          label,
                          label,
                          <input
                            aria-label={label}
                            maxLength={40}
                            value={data.facts[label] || ""}
                            onChange={(e) =>
                              set("facts", {
                                ...data.facts,
                                [label]: e.target.value,
                              })
                            }
                          />,
                        ),
                      )}
                    </div>
                  </section>
                  <section className="pj-box">
                    <h2>About the project</h2>
                    <label className="field">
                      <textarea
                        aria-label="About the project"
                        rows={4}
                        maxLength={1000}
                        placeholder="What should buyers know before a visit?"
                        value={data.about}
                        onChange={(e) => set("about", e.target.value)}
                      />
                    </label>
                  </section>
                </>
              )}

              {step === 3 && (
                <PostPhotos
                  photos={data.photos}
                  onChange={(photos) => set("photos", photos)}
                  onFiles={upload}
                  uploading={busy}
                  disabled={busy}
                  max={MAX_PROJECT_PHOTOS}
                  subject="project"
                />
              )}

              {step === 4 && (
                <>
                  <section className="pj-box">
                    <h2>Map pin</h2>
                    {wrap(
                      "city",
                      "City",
                      <button
                        type="button"
                        className="pj-city"
                        aria-label={`City: ${data.city}. Change`}
                        aria-haspopup="dialog"
                        onClick={() => setCityOpen(true)}
                      >
                        {data.city}
                        <ChevronDown size={18} aria-hidden="true" />
                      </button>,
                    )}
                    <Suspense fallback={<LoadingSkeleton kind="map" />}>
                      <PostLocationMap
                        key={data.point ? "pinned" : data.city}
                        city={data.city}
                        point={data.point}
                        onPick={pick}
                      />
                    </Suspense>
                    <button
                      type="button"
                      className="secondary location-button"
                      onClick={locate}
                    >
                      <LocateFixed size={18} aria-hidden="true" />
                      Use my current location
                    </button>
                    <p className="pj-note-text" role="status">
                      {data.point
                        ? "Pin placed. Drag it to adjust."
                        : "Tap the map to place the pin."}
                    </p>
                  </section>
                  <section className="pj-box">
                    <h2>Address</h2>
                    {field("locality", "Locality", {
                      placeholder: "e.g. Peelamedu",
                      maxLength: 60,
                    })}
                  </section>
                </>
              )}

              {step === LAST && (
                <>
                  <div className="pj-preview" inert>
                    <ProjectResultCard
                      project={project}
                      saved={false}
                      onSave={() => {}}
                      onOpen={() => {}}
                    />
                  </div>
                  {summary("Project", 0, Building, [
                    ["Type", form.label],
                    ["Name", project.name],
                    ["Builder", project.builder],
                    ["Status", project.status],
                  ])}
                  {summary("Sizes", 1, Ruler, [
                    ...project.options.map((o) => [
                      o.label,
                      `${areaText({ options: [o] })} sq ft · ${priceRange({ options: [o] })}`,
                    ]),
                    ["Total", project.units],
                    ["Land", project.land],
                  ])}
                  {summary("Details", 2, ClipboardList, [
                    ["Approvals", project.approvals.join(", ") || "None added"],
                    ["Amenities", project.amenities.join(", ") || "None added"],
                    ...project.facts,
                    ["About", project.about],
                  ])}
                  {summary("Photos", 3, Camera, [
                    ["Added", `${data.photos.length} of ${MAX_PROJECT_PHOTOS}`],
                  ])}
                  {summary("Location", 4, MapPin, [
                    ["Locality", project.locality],
                    ["City", project.city],
                  ])}
                  <section className="pj-box">
                    <h2>Contact</h2>
                    <p className="pj-note-text">
                      Buyers call or message these numbers.
                    </p>
                    {wrap(
                      "phone",
                      "Phone number",
                      <PhoneInput
                        aria-label="Phone number"
                        value={data.phone}
                        onChange={(e) => set("phone", e.target.value)}
                        {...invalid("phone")}
                      />,
                    )}
                    {wrap(
                      "whatsapp",
                      "WhatsApp number",
                      <PhoneInput
                        aria-label="WhatsApp number"
                        placeholder="Same as phone if blank"
                        value={data.whatsapp}
                        onChange={(e) => set("whatsapp", e.target.value)}
                        {...invalid("whatsapp")}
                      />,
                      true,
                    )}
                  </section>
                </>
              )}
            </>
          )}
        </div>
        {!saved && (
          <footer>
            {step > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={back}
                disabled={busy}
              >
                Back
              </button>
            )}
            <button
              type="submit"
              className="primary"
              disabled={busy || posting}
            >
              {busy
                ? "Preparing photos…"
                : step === LAST
                  ? posting
                    ? "Posting…"
                    : backendEnabled
                      ? "Post project"
                      : "Save project"
                  : editing
                    ? "Back to review"
                    : step === LAST - 1
                      ? "Review project"
                      : "Continue"}
              {step === LAST ? <Check size={18} /> : <ChevronRight size={18} />}
            </button>
          </footer>
        )}
      </form>
    </section>
  );
}
