import { disposeMap } from "./lib/disposeMap";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "./styles/map-controls.css";
import React, { useState, useEffect, useRef } from "react";
import L from "leaflet";

import { agents } from "./lib/catalog";
import {
  isLocationLocked,
  mapPoint,
  publicBoundary,
} from "./lib/locationAccess";
import { centers, shortMoney } from "./PropertyModel";
import { publicAsset } from "./lib/publicAsset";
import { landPrice } from "./JourneyUX";
import { pinPrice, plotBoundary, plotStyle } from "./PlotUI";
import { mobileQuery, bindMapInteractions } from "./MapInteractions";
import "leaflet.markercluster";
import { reducedMotion } from "./lib/agentMotion";
// lucide "building", so a whole project reads differently from one home.
const PROJECT_ICON =
  '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M8 10h.01M16 10h.01"/></svg>';
const NO_ITEMS = Object.freeze([]),
  NO_HOTSPOTS = Object.freeze([]);

export default function MapView({
  city,
  items = NO_ITEMS,
  selected,
  onSelect,
  onBounds,
  location,
  onLocation,
  onDismiss,
  resetKey = 0,
  focusPoint,
  viewport,
  onViewport,
  scrollPreview = false,
  priceUnit = "total",
  hotspots = NO_HOTSPOTS,
  staticView = false,
  clustered = false,
  requests = NO_ITEMS,
  // Map explorer extras (all optional; other screens leave them unset).
  priceClusters = false,
  seen = NO_ITEMS,
  satellite = false,
  fitKey = 0,
  focusPadding = null,
}) {
  const host = useRef();
  const map = useRef();
  const markers = useRef();
  const clusters = useRef(null);
  const point = useRef();
  const callbacks = useRef({ onSelect, onBounds, onLocation });
  const markerById = useRef(new Map());
  callbacks.current = {
    onSelect,
    onBounds,
    onLocation,
    onDismiss,
    hotspots,
    focusPoint,
    items,
    requests,
  };
  const fitPropertyFrame = (m) => {
    const frame = callbacks.current;
    const points = [
      ...(frame.focusPoint ? [frame.focusPoint] : []),
      ...frame.hotspots.map((p) => [p.lat, p.lng]),
      ...frame.items.flatMap((p) => {
        const point = mapPoint(p, frame.requests);
        return point ? publicBoundary(p, frame.requests) || [point] : [];
      }),
    ];
    if (points.length)
      m.fitBounds(L.latLngBounds(points), {
        padding: [65, 65],
        maxZoom: 14,
        animate: false,
      });
  };
  const [tileError, setTileError] = useState(false);
  const tileLayer = useRef(null);
  useEffect(() => {
    const m = L.map(host.current, {
      zoomAnimation: !reducedMotion(),
      fadeAnimation: !reducedMotion(),
      markerZoomAnimation: !reducedMotion(),
      maxZoom: 19,
      zoomControl: false,
      dragging: !staticView,
      touchZoom: !staticView,
      scrollWheelZoom: !staticView,
      doubleClickZoom: !staticView,
      boxZoom: !staticView,
      keyboard: !staticView,
      tapHold: !staticView,
    }).setView(
      viewport?.center || focusPoint || centers[city] || centers.Coimbatore,
      viewport?.zoom || (window.innerWidth < 700 ? 11 : 12),
    );
    map.current = m;
    markers.current = L.layerGroup().addTo(m);
    if (clustered && !staticView)
      clusters.current = L.markerClusterGroup({
        animate: !reducedMotion(),
        maxClusterRadius: priceClusters ? 70 : 45,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        ...(priceClusters
          ? {
              // A group shows its lowest price and how many homes it holds.
              iconCreateFunction: (cluster) => {
                const homes = cluster
                  .getAllChildMarkers()
                  .map((marker) => marker.options.cmProperty)
                  .filter(Boolean);
                const cheapest = homes.reduce(
                  (low, p) => (!low || p.price < low.price ? p : low),
                  null,
                );
                const label = cheapest
                  ? shortMoney(cheapest.price).replace(/\s/g, "")
                  : "";
                return L.divIcon({
                  className: "price-cluster",
                  html:
                    "<span>" +
                    label +
                    "+<b>" +
                    cluster.getChildCount() +
                    "</b></span>",
                  iconSize: [94, 38],
                  iconAnchor: [47, 19],
                });
              },
            }
          : {}),
      }).addTo(m);
    const report = () => {
      callbacks.current.onBounds?.(m.getBounds());
      onViewport?.({
        center: [m.getCenter().lat, m.getCenter().lng],
        zoom: m.getZoom(),
      });
    };
    m.on("moveend zoomend", report);
    m.on("click", (e) => {
      if (callbacks.current.onLocation)
        callbacks.current.onLocation([e.latlng.lat, e.latlng.lng]);
      else callbacks.current.onDismiss?.();
    });
    report();
    const observer = new ResizeObserver(() => {
      m.invalidateSize({ pan: false });
      if (staticView) fitPropertyFrame(m);
      report();
    });
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      disposeMap(m);
    };
  }, []);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    tileLayer.current?.remove();
    setTileError(false);
    const tiles = (
      satellite
        ? L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            { maxZoom: 19, attribution: "Imagery &copy; Esri" },
          )
        : L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          })
    ).addTo(m);
    tiles.on("tileerror", () => setTileError(true));
    tiles.on("tileload", () => setTileError(false));
    tileLayer.current = tiles;
    return () => {
      tiles.off();
      tiles.remove();
    };
  }, [satellite]);
  useEffect(
    () =>
      bindMapInteractions(
        map.current,
        host.current,
        window.matchMedia(mobileQuery),
        scrollPreview,
        staticView,
      ),
    [scrollPreview, staticView],
  );
  useEffect(() => {
    map.current.setView(
      focusPoint || viewport?.center || centers[city] || centers.Coimbatore,
      focusPoint ? 14 : viewport?.zoom || (window.innerWidth < 700 ? 11 : 12),
    );
  }, [city, resetKey, focusPoint?.[0], focusPoint?.[1]]);
  useEffect(() => {
    markers.current.clearLayers();
    clusters.current?.clearLayers();
    markerById.current.clear();
    items.forEach((p) => {
      const point = mapPoint(p, requests);
      if (!point) return;
      const locked = isLocationLocked(p, requests);
      const agent = agents.find((a) => a.id === p.agentId);
      const boundary = plotBoundary({
        ...p,
        boundary: publicBoundary(p, requests),
      });
      if (boundary) {
        const polygon = L.polygon(boundary, {
          ...plotStyle(p, p.id === selected),
          bubblingMouseEvents: false,
          interactive: !staticView,
        }).addTo(markers.current);
        polygon.on("click", () => callbacks.current.onSelect?.(p.id));
        const path = polygon.getElement();
        if (path && !staticView) {
          path.setAttribute("role", "button");
          path.setAttribute("tabindex", "0");
          path.setAttribute("aria-label", p.title + " plot boundary");
          path.setAttribute("aria-pressed", String(p.id === selected));
          path.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              callbacks.current.onSelect?.(p.id);
            }
          });
        }
      }
      const label = p.isProject
        ? shortMoney(p.price).replace(/\s/g, "") + "+"
        : p.type === "Land" && p.mode === "BUY"
          ? shortMoney(landPrice(p, priceUnit).amount).replace(/\s/g, "") +
            { total: "", sqft: "/sqft" }[priceUnit]
          : pinPrice(p, shortMoney);
      if (locked) {
        L.circle(point, {
          radius: Math.max(100, Number(p.privacy?.radiusM) || 800),
          color: "#F96B13",
          weight: 1.5,
          fillColor: "#F96B13",
          fillOpacity: 0.1,
          interactive: false,
        }).addTo(markers.current);
      }
      const marker = L.marker(point, {
        icon: L.divIcon({
          className:
            (locked ? "agent-radius-marker " : "price-marker ") +
            (p.isProject
              ? "type-project "
              : p.type === "Land"
                ? "type-land "
                : "type-home ") +
            (p.id === selected ? "selected" : "") +
            (p.id !== selected && seen.includes(p.id) ? " seen" : ""),
          html: locked
            ? '<span><img alt="" src="' +
              publicAsset(agent?.avatar || "/agent-ananya.svg") +
              '"/></span>'
            : "<span>" + (p.isProject ? PROJECT_ICON : "") + label + "</span>",
          iconSize: [94, 38],
          iconAnchor: [47, 40],
        }),
        title: p.title + ", " + label,
        bubblingMouseEvents: false,
        keyboard: !staticView,
        interactive: !staticView,
        zIndexOffset: p.id === selected ? 1000 : p.isProject ? 500 : 0,
        cmProperty: p,
      }).addTo(
        // The chosen home and every project show on their own, never in a group.
        p.isProject || (priceClusters && p.id === selected)
          ? markers.current
          : clusters.current || markers.current,
      );
      markerById.current.set(p.id, marker);
      marker.on("click", () => callbacks.current.onSelect?.(p.id));
      const el = marker.getElement();
      el?.setAttribute("role", staticView ? "img" : "button");
      el?.setAttribute("aria-label", p.title + ", " + label);
      if (!staticView) {
        el?.setAttribute("tabindex", "0");
        el?.setAttribute("aria-pressed", String(selected === p.id));
        el?.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            callbacks.current.onSelect?.(p.id);
          }
        });
      }
      el?.setAttribute("data-property-id", p.id);
    });
    hotspots.forEach((spot) => {
      L.marker([spot.lat, spot.lng], {
        icon: L.divIcon({
          className: "hotspot-marker hotspot-" + spot.id,
          html:
            "<span><i>" +
            spot.glyph +
            "</i>" +
            spot.label +
            "<small>" +
            spot.distance +
            "</small></span>",
          iconSize: [116, 32],
          iconAnchor:
            spot.id === "school"
              ? [128, 54]
              : spot.id === "hospital"
                ? [40, 54]
                : spot.id === "transit"
                  ? [110, -12]
                  : [65, -12],
        }),
        title: spot.label + " · " + spot.distance + " · sample location",
        keyboard: !staticView,
        interactive: !staticView,
        zIndexOffset: 100,
      }).addTo(markers.current);
    });
  }, [items, selected, priceUnit, hotspots, staticView, requests, seen]);
  // Keep the chosen home's pin in view above any card covering the map.
  useEffect(() => {
    const m = map.current;
    const marker = markerById.current.get(selected);
    if (!m || !marker || !focusPadding) return;
    const reveal = () =>
      m.panInside(marker.getLatLng(), {
        paddingTopLeft: focusPadding[0],
        paddingBottomRight: focusPadding[1],
      });
    if (clusters.current?.hasLayer(marker))
      clusters.current.zoomToShowLayer(marker, reveal);
    else reveal();
  }, [selected, focusPadding?.[0]?.[1], focusPadding?.[1]?.[1]]);
  // Fit every matching home in view after the filters change.
  useEffect(() => {
    if (!fitKey || !map.current) return;
    const points = items.map((p) => mapPoint(p, requests)).filter(Boolean);
    if (points.length)
      map.current.fitBounds(L.latLngBounds(points), {
        paddingTopLeft: focusPadding?.[0] || [30, 30],
        paddingBottomRight: focusPadding?.[1] || [30, 30],
        maxZoom: 15,
      });
  }, [fitKey]);
  useEffect(() => {
    if (staticView) {
      fitPropertyFrame(map.current);
      return;
    }
    if (hotspots.length && focusPoint)
      map.current.fitBounds(
        L.latLngBounds([focusPoint, ...hotspots.map((p) => [p.lat, p.lng])]),
        { padding: [65, 65], maxZoom: 14 },
      );
  }, [hotspots, staticView, focusPoint?.[0], focusPoint?.[1]]);
  useEffect(() => {
    if (point.current) point.current.remove();
    if (location) {
      if (onLocation)
        map.current.setView(location, Math.max(map.current.getZoom(), 14));
      point.current = L.marker(location, {
        icon: L.divIcon({
          className: "location-pin",
          html: "<span></span>",
          iconSize: [26, 26],
        }),
      }).addTo(map.current);
    }
  }, [location]);
  return (
    <>
      <div
        className={"map-canvas" + (staticView ? " static-property-map" : "")}
        ref={host}
        role={staticView ? "region" : undefined}
        aria-label={
          staticView
            ? "Property and surrounding hotspots"
            : onLocation
              ? "Choose a property location on the map"
              : "Interactive property map"
        }
      >
        {tileError && (
          <div className="map-warning">
            The map could not load. Check your connection.
          </div>
        )}
      </div>
      {items.some(
        (p) =>
          !isLocationLocked(p, requests) &&
          plotBoundary({ ...p, boundary: publicBoundary(p, requests) }),
      ) && (
        <div className="plot-map-legend" aria-label="Plot status legend">
          {["available", "reserved", "sold"].map((status) => (
            <span key={status}>
              <i className={status} />
              {status}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
