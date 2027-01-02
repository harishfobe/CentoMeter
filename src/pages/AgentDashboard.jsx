import { SlidingIndicator } from "../lib/motionUi";
import { usePageState } from "../lib/backStack";
import React, { useEffect, useRef, useState } from "react";
import { formatPhone } from "../components/PhoneInput";
import AgentAvatar from "../components/agent/AgentAvatar";
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  House,
  Inbox,
  Languages,
  Link2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Share2,
} from "lucide-react";
import { galleryPhotos } from "../Discovery";
import "../styles/agent-dashboard-v2.css";
import CopyButton from "../components/CopyButton";
import QRCode from "../components/agent/QRCode";
import {
  decideRequest,
  decideVisit,
  notifyAgent,
  updateStore,
  useAgentStore,
} from "../lib/agentStore";
import { backendEnabled } from "../lib/supabase";
import {
  fetchAgentStats,
  fetchExactLocation,
  updateListingFields,
} from "../lib/backend";
import { upsertCatalogListing, useCatalog } from "../lib/catalog";
import AgentDetailsSheet from "../components/agent/AgentDetailsSheet";
import { accessStatus } from "../lib/locationAccess";
import { agents, listings, mergeListings, responseLabel } from "../lib/agents";
import { money } from "../PropertyModel";
import { typeLabel } from "../PropertyTypes";

const TABS = ["Requests", "Listings", "Link & insights"];
const REQUEST_STATUSES = [
  "requested",
  "approved",
  "accepted",
  "declined",
  "cancelled",
  "expired",
  "revoked",
];
const LISTING_STATUSES = ["available", "under-offer", "sold", "rented"];

function sentenceCase(value) {
  return String(value || "")
    .replace(/-/g, " ")
    .replace(/^\w/, (letter) => letter.toUpperCase());
}

function sourceLabel(source) {
  if (source === "ig") return "Instagram";
  if (source === "share") return "Share";
  if (source === "direct") return "Direct";
  return source || "Direct";
}

function buyerText(buyer, key) {
  const value = buyer?.[key];
  return typeof value === "string" ? value : "";
}

function agentForProfile(profile) {
  const name = String(profile?.name || "")
    .trim()
    .toLowerCase();
  const local = String(profile?.email || "")
    .split("@")[0]
    .trim()
    .toLowerCase();
  return (
    agents.find((agent) => agent.name.toLowerCase() === name) ||
    agents.find((agent) => agent.handle.toLowerCase() === local) ||
    agents[0]
  );
}

export default function AgentDashboard({
  onPost,
  onNavigate,
  onBack = () => onNavigate("profile"),
  profile,
  agent,
  Modal,
}) {
  const s = useAgentStore();
  useCatalog();
  const [editDetails, setEditDetails] = useState(false);
  // With Supabase the dashboard belongs to the signed-in agent's own profile only.
  const a = backendEnabled ? agent : agentForProfile(profile);
  const id = a?.id;
  const [stats, setStats] = useState(null);
  useEffect(() => {
    if (!backendEnabled || !id) return;
    let live = true;
    fetchAgentStats(90)
      .then((result) => live && setStats(result.totals))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id]);
  const [tab, setTab] = usePageState("tab", "Requests");
  const [filter, setFilter] = usePageState("filter", "requested");
  const [query, setQuery] = usePageState("query", "");
  const [expiry, setExpiry] = useState(24);
  const [copyStatus, setCopyStatus] = useState(null);
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const pendingRef = useRef(pendingIds);
  const alive = useRef(true);
  const timers = useRef([]);
  useEffect(
    () => () => {
      alive.current = false;
      timers.current.forEach((timer) => clearTimeout(timer));
    },
    [],
  );
  const hold = (id, action) => {
    if (pendingRef.current.has(id)) return;
    const next = new Set(pendingRef.current);
    next.add(id);
    pendingRef.current = next;
    setPendingIds(next);
    try {
      // Server actions return a promise; local ones finish immediately.
      action()?.catch?.((error) => notifyAgent(error.message));
    } catch (error) {
      notifyAgent(error.message);
    }
    timers.current.push(
      window.setTimeout(() => {
        if (!alive.current) return;
        const cleared = new Set(pendingRef.current);
        cleared.delete(id);
        pendingRef.current = cleared;
        setPendingIds(cleared);
      }, 400),
    );
  };
  if (!a)
    return (
      <section className="page agent-feature agent-desk">
        <p className="desk-empty">Loading your agent profile…</p>
      </section>
    );
  const own = mergeListings(listings, s.customListings || []).filter(
    (p) => p.agentId === id,
  );
  const requests = s.requests.filter((r) => r.agentId === id);
  const visits = s.visits.filter((v) => v.agentId === id);
  const samples = requests
    .filter((r) => r.repliedAt)
    .map((r) => (Date.parse(r.repliedAt) - Date.parse(r.createdAt)) / 60000)
    .sort((left, right) => left - right);
  const median = samples.length
    ? (samples[Math.floor((samples.length - 1) / 2)] +
        samples[Math.floor(samples.length / 2)]) /
      2
    : null;
  const link =
    location.origin + location.pathname + "#agent/" + a.handle + "?src=ig";
  const waiting =
    requests.filter((r) => accessStatus(r) === "requested").length +
    visits.filter((v) => v.status === "requested").length;
  const live = own.filter(
    (p) => !["sold", "rented"].includes(s.overrides[p.id]?.status || p.status),
  ).length;
  const views = stats
    ? stats.views || 0
    : s.events.filter((e) => e.kind === "views" && e.agentId === id).length;
  const saves = stats
    ? stats.saves || 0
    : s.events.filter((e) => e.kind === "saves" && e.agentId === id).length;
  const approvals = requests.filter((r) => r.status === "approved").length;
  const reply = responseLabel(a);
  const needle = query.toLowerCase();
  const shownVisits = visits.filter(
    (v) =>
      v.status === filter &&
      buyerText(v.buyer, "name").toLowerCase().includes(needle),
  );
  const shownRequests = requests.filter(
    (r) =>
      accessStatus(r) === filter &&
      buyerText(r.buyer, "name").toLowerCase().includes(needle),
  );
  const alter = (p, patch) => {
    const previous = s.overrides[p.id];
    updateStore((store) => ({
      ...store,
      overrides: {
        ...store.overrides,
        [p.id]: { ...store.overrides[p.id], ...patch },
      },
    }));
    if (!backendEnabled) return;
    updateListingFields(p.id, patch)
      .then((saved) => saved && upsertCatalogListing({ ...p, ...saved }))
      .catch((error) => {
        updateStore((store) => ({
          ...store,
          overrides: { ...store.overrides, [p.id]: previous },
        }));
        notifyAgent(error.message);
      });
  };

  const editListing = async (p) => {
    // The exact pin is private, so the agent's own copy comes from the server.
    const exact = backendEnabled
      ? await fetchExactLocation(p.id).catch(() => null)
      : null;
    onPost(a, {
      ...p,
      intent: p.mode === "RENT" ? "RENT" : "SELL",
      shareDefault: p.privacy,
      location: exact?.point || null,
      ...(exact?.boundary ? { boundary: exact.boundary } : {}),
    });
  };

  const counts = Object.fromEntries(
    REQUEST_STATUSES.map((status) => [
      status,
      visits.filter((v) => v.status === status).length +
        requests.filter((r) => accessStatus(r) === status).length,
    ]),
  );
  const listingFor = (id) => own.find((p) => p.id === id);
  const shareLink = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: a.name + " on CentoMeter", url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      notifyAgent("Link copied");
    } catch (error) {
      if (error?.name !== "AbortError") notifyAgent("Could not share the link");
    }
  };
  const funnel = [
    ["Views", views],
    ["Saves", saves],
    ["Requests", requests.length],
    ["Approved", approvals],
  ];
  const top = Math.max(1, ...funnel.map(([, n]) => n));

  return (
    <section className="page agent-feature agent-desk ad2">
      <div className="ad2-bar">
        <button
          type="button"
          className="ad2-round"
          aria-label="Back to profile"
          onClick={() => onBack()}
        >
          <ArrowLeft size={19} aria-hidden="true" />
        </button>
        <p>Agent dashboard</p>
        <button
          type="button"
          className="ad2-pill"
          onClick={() => onNavigate("agent/" + a.handle)}
        >
          <Eye size={15} aria-hidden="true" />
          View profile
        </button>
      </div>

      <header className="ad2-id">
        <AgentAvatar agent={a} src={profile?.photo || a.avatar} size={56} />
        <div>
          <div className="ad2-name">
            <h1>{a.name}</h1>
            {a.verified ? <BadgeCheck size={17} aria-label="Verified" /> : null}
          </div>
          <span>
            <MapPin size={13} aria-hidden="true" /> {a.city}
            {reply
              ? " · " + reply.replace("Usually replies in ", "Replies in ")
              : ""}
          </span>
        </div>
        <div className="ad2-id-actions">
          <button type="button" className="ad2-ghost" onClick={shareLink}>
            <Share2 size={16} aria-hidden="true" />
            Share link
          </button>
          <button type="button" className="ad2-solid" onClick={() => onPost(a)}>
            <Plus size={16} aria-hidden="true" />
            Add listing
          </button>
        </div>
      </header>

      <section className="ad2-card ad2-details" aria-label="Your agent details">
        <div className="ad2-details-top">
          <h2 className="ad2-h">Your agent details</h2>
          {Modal ? (
            <button
              type="button"
              className="ad2-pill"
              onClick={() => setEditDetails(true)}
            >
              <Pencil size={14} aria-hidden="true" />
              Edit details
            </button>
          ) : null}
        </div>
        <dl>
          <div>
            <dt>
              <MapPin size={15} aria-hidden="true" />
              Location
            </dt>
            <dd>
              {a.city}
              {Array.isArray(a.serviceAreas) && a.serviceAreas.length
                ? " · " + a.serviceAreas.join(", ")
                : " · Add service areas"}
            </dd>
          </div>
          <div>
            <dt>
              <Briefcase size={15} aria-hidden="true" />
              Experience
            </dt>
            <dd>
              {Number(a.experienceYears) > 0
                ? `${a.experienceYears} ${Number(a.experienceYears) === 1 ? "year" : "years"}`
                : "Not added"}
            </dd>
          </div>
          <div>
            <dt>
              <Languages size={15} aria-hidden="true" />
              Languages
            </dt>
            <dd>
              {Array.isArray(a.languages) && a.languages.length
                ? a.languages.join(", ")
                : "Not added"}
            </dd>
          </div>
        </dl>
      </section>
      {editDetails && Modal ? (
        <AgentDetailsSheet
          agent={a}
          Modal={Modal}
          onClose={() => setEditDetails(false)}
        />
      ) : null}

      <div className="ad2-metrics" aria-label="Inbox summary">
        {[
          [Inbox, waiting, "Waiting", waiting > 0],
          [House, live, "Live"],
          [Eye, views, "Views"],
          [CheckCircle2, approvals, "Approved"],
        ].map(([Icon, n, label, hot]) => (
          <div key={label} className={hot ? "is-hot" : ""}>
            <Icon size={17} aria-hidden="true" />
            <strong>{n}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>

      <div className="ad2-tabs" role="tablist" aria-label="Agent dashboard">
        {TABS.map((name) => (
          <button
            key={name}
            role="tab"
            aria-selected={name === tab}
            onClick={() => setTab(name)}
          >
            {name === tab && (
              <SlidingIndicator id="dashboard-tab" className="seg-pill" />
            )}
            {name}
            {name === "Requests" ? ` (${waiting})` : ""}
          </button>
        ))}
      </div>

      {tab === "Requests" && (
        <div className="ad2-panel">
          <div className="ad2-chips" role="group" aria-label="Request status">
            {REQUEST_STATUSES.map((status) => (
              <button
                type="button"
                key={status}
                aria-pressed={filter === status}
                onClick={() => setFilter(status)}
              >
                {status === "requested" ? "New" : sentenceCase(status)}
                <b>{counts[status]}</b>
              </button>
            ))}
          </div>
          <div className="ad2-find">
            <label className="ad2-search">
              <Search size={16} aria-hidden="true" />
              <input
                aria-label="Search buyer"
                value={query}
                placeholder="Search buyer name"
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="ad2-expiry">
              <Clock3 size={15} aria-hidden="true" />
              <select
                aria-label="Approval validity"
                value={expiry}
                onChange={(e) => setExpiry(Number(e.target.value))}
              >
                {[
                  [24, "24 hours"],
                  [168, "7 days"],
                  [720, "30 days"],
                  [0, "No expiry"],
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    Access: {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {shownVisits.length === 0 && shownRequests.length === 0 && (
            <div className="ad2-empty">
              <Inbox size={24} aria-hidden="true" />
              <p>
                No {filter === "requested" ? "new" : filter} visits or location
                requests{query ? " for this search" : ""}.
              </p>
            </div>
          )}

          {shownVisits.map((v) => {
            const p = listingFor(v.propertyId);
            return (
              <article className="ad2-card" key={v.id}>
                <div className="ad2-card-type is-visit">
                  <CalendarDays size={14} aria-hidden="true" />
                  Site visit
                  <span className={"request-status status-" + v.status}>
                    {sentenceCase(v.status)}
                  </span>
                </div>
                <div className="ad2-card-prop">
                  {p ? (
                    <img
                      src={galleryPhotos(p)[0]}
                      width="56"
                      height="56"
                      alt=""
                    />
                  ) : null}
                  <h2>Site visit · {p?.title}</h2>
                </div>
                <p className="ad2-buyer">
                  <i aria-hidden="true">
                    {(buyerText(v.buyer, "name") || "B")[0]}
                  </i>
                  {buyerText(v.buyer, "name") || "Buyer"} ·{" "}
                  {formatPhone(buyerText(v.buyer, "phone")) || "No phone"}
                </p>
                <ul className="ad2-tags">
                  <li>
                    <CalendarDays size={13} aria-hidden="true" />
                    {v.date}
                  </li>
                  {v.slot ? <li>{v.slot}</li> : null}
                </ul>
                {v.status === "cancelled" ? null : (
                  <div className="ad2-actions">
                    <button
                      className="primary"
                      disabled={pendingIds.has(v.id)}
                      onClick={() =>
                        hold(v.id, () => decideVisit(v.id, "accepted"))
                      }
                    >
                      Accept
                    </button>
                    <button
                      className="secondary"
                      disabled={pendingIds.has(v.id)}
                      onClick={() =>
                        hold(v.id, () => decideVisit(v.id, "declined"))
                      }
                    >
                      Decline
                    </button>
                  </div>
                )}
              </article>
            );
          })}

          {shownRequests.map((r) => {
            const status = accessStatus(r);
            const p = listingFor(r.propertyId);
            return (
              <article className="ad2-card" key={r.id}>
                <div className="ad2-card-type">
                  <MapPin size={14} aria-hidden="true" />
                  Location request
                  <span className={"request-status status-" + status}>
                    {sentenceCase(status)}
                  </span>
                </div>
                <div className="ad2-card-prop">
                  {p ? (
                    <img
                      src={galleryPhotos(p)[0]}
                      width="56"
                      height="56"
                      alt=""
                    />
                  ) : null}
                  <h2>{p?.title || "Listing"}</h2>
                </div>
                <p className="ad2-buyer">
                  <i aria-hidden="true">
                    {(buyerText(r.buyer, "name") || "B")[0]}
                  </i>
                  {buyerText(r.buyer, "name") || "Buyer"} ·{" "}
                  {status === "approved"
                    ? formatPhone(buyerText(r.buyer, "phone")) || "No phone"
                    : formatPhone(
                        "••••••" + buyerText(r.buyer, "phone").slice(-4),
                      )}
                </p>
                <ul className="ad2-tags">
                  <li>
                    Budget: {buyerText(r.buyer, "budget") || "Not specified"}
                  </li>
                  <li>{buyerText(r.buyer, "timeline") || "No timeline"}</li>
                  <li>Source: {sourceLabel(r.source)}</li>
                </ul>
                <div className="ad2-actions">
                  <button
                    className="primary"
                    disabled={pendingIds.has(r.id)}
                    onClick={() =>
                      hold(r.id, () => decideRequest(r.id, "approved", expiry))
                    }
                  >
                    Approve
                  </button>
                  <button
                    className="secondary"
                    disabled={pendingIds.has(r.id)}
                    onClick={() =>
                      hold(r.id, () => decideRequest(r.id, "declined", 0))
                    }
                  >
                    Decline
                  </button>
                </div>
                <div className="ad2-more">
                  <button
                    type="button"
                    className="text-button"
                    disabled={pendingIds.has(r.id)}
                    onClick={() =>
                      hold(r.id, () => decideRequest(r.id, "revoked", 0))
                    }
                  >
                    Revoke
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    disabled={pendingIds.has(r.id)}
                    onClick={() =>
                      requests
                        .filter(
                          (x) =>
                            x.viewerId === r.viewerId &&
                            accessStatus(x) === "requested",
                        )
                        .forEach((x) =>
                          hold(x.id, () =>
                            decideRequest(x.id, "approved", expiry),
                          ),
                        )
                    }
                  >
                    Approve all from buyer
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === "Listings" && (
        <div className="ad2-panel">
          <button className="ad2-add" onClick={() => onPost(a)}>
            <span aria-hidden="true">
              <Plus size={20} />
            </span>
            <b>Add a new listing</b>
            <small>Post a property to your profile in a few steps</small>
          </button>
          {own.length === 0 && (
            <div className="ad2-empty">
              <House size={24} aria-hidden="true" />
              <p>No listings for this agent yet.</p>
            </div>
          )}
          {own.map((p) => {
            const raw = s.overrides[p.id]?.status || p.status;
            const status = raw === "reserved" ? "under-offer" : raw;
            return (
              <article className="ad2-card ad2-listing" key={p.id}>
                <div className="ad2-listing-top">
                  <img
                    src={galleryPhotos(p)[0]}
                    width="84"
                    height="84"
                    alt=""
                  />
                  <div>
                    <b className="ad2-price">{money(p.price)}</b>
                    <h2>{p.title}</h2>
                    <p>
                      {p.locality} · {p.mode === "RENT" ? "Rent" : "Sale"} ·{" "}
                      {typeLabel(p.type) || p.type}
                    </p>
                  </div>
                </div>
                <div
                  className="ad2-status"
                  role="radiogroup"
                  aria-label={"Status for " + p.title}
                >
                  {LISTING_STATUSES.map((value) => (
                    <button
                      type="button"
                      role="radio"
                      key={value}
                      aria-checked={status === value}
                      className={"is-" + value}
                      onClick={() => alter(p, { status: value })}
                    >
                      {sentenceCase(value)}
                    </button>
                  ))}
                </div>
                <div className="ad2-listing-actions">
                  <button
                    type="button"
                    onClick={() =>
                      alter(p, { confirmedAt: new Date().toISOString() })
                    }
                  >
                    <CheckCircle2 size={16} aria-hidden="true" />
                    Still available
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate("property/" + p.id)}
                  >
                    <Eye size={16} aria-hidden="true" />
                    Preview
                  </button>
                  <button
                    type="button"
                    disabled={pendingIds.has("edit:" + p.id)}
                    onClick={() => hold("edit:" + p.id, () => editListing(p))}
                  >
                    <Pencil size={16} aria-hidden="true" />
                    Edit
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === "Link & insights" && (
        <div className="ad2-panel">
          <article className="ad2-card ad2-link">
            <div className="ad2-link-top">
              <div className="ad2-qr">
                <QRCode value={link} />
              </div>
              <div>
                <h2>
                  <Link2 size={17} aria-hidden="true" /> Your profile link
                </h2>
                <p>
                  Put it in your Instagram bio or WhatsApp status. Buyers who
                  open it are tracked as Instagram leads.
                </p>
              </div>
            </div>
            <p className="ad2-url" role="status">
              {copyStatus?.value === link ? copyStatus.text : link}
            </p>
            <div className="ad2-actions">
              <CopyButton
                className="primary"
                value={link}
                onResult={(ok) =>
                  setCopyStatus({
                    value: link,
                    text: ok
                      ? "Link copied"
                      : "Copy failed. Select and copy this link: " + link,
                  })
                }
              >
                Copy my link
              </CopyButton>
              <button
                className="secondary"
                onClick={() => onNavigate("agent/" + a.handle)}
              >
                Buyer view
              </button>
            </div>
          </article>

          <article className="ad2-card">
            <h2 className="ad2-h">From view to approval</h2>
            <div className="ad2-funnel" aria-label="From view to approval">
              {funnel.map(([label, n]) => (
                <div key={label}>
                  <span>{label}</span>
                  <i>
                    <b style={{ width: Math.max(4, (n / top) * 100) + "%" }} />
                  </i>
                  <strong>{n}</strong>
                </div>
              ))}
            </div>
            <div className="ad2-kpis">
              <div>
                <strong>
                  {median == null ? "—" : Math.round(median) + " min"}
                </strong>
                <span>Median reply</span>
              </div>
              <div>
                <strong>
                  {requests.length
                    ? Math.round((approvals / requests.length) * 100)
                    : 0}
                  %
                </strong>
                <span>Approval rate</span>
              </div>
            </div>
          </article>

          <article className="ad2-card">
            <h2 className="ad2-h">Where requests come from</h2>
            <ul className="ad2-sources">
              {["ig", "direct", "share"].map((source) => {
                const n = requests.filter((r) => r.source === source).length;
                return (
                  <li key={source}>
                    <span>{sourceLabel(source)}</span>
                    <i>
                      <b
                        style={{
                          width:
                            (requests.length
                              ? (n / requests.length) * 100
                              : 0) + "%",
                        }}
                      />
                    </i>
                    <strong>{n}</strong>
                  </li>
                );
              })}
            </ul>
          </article>
          <p className="fine-print">Counted on this device only</p>
        </div>
      )}
    </section>
  );
}
