import { useSyncExternalStore } from "react";
import { factors } from "./postingFields";
import { bigPrice } from "./listingSummary";

// The unit a visitor likes to compare land prices in, kept on this device.
const KEY = "centometer-land-unit";

/** [id, label beside the price, label in the list, sq ft in one unit] */
export const LAND_UNITS = [
  ["sqft", "sq ft", "Sq ft", 1],
  ["cent", "cent", "Cent (435.6 sq ft)", factors.cents],
  ["ground", "ground", "Ground (2,400 sq ft)", factors.grounds],
  ["sqyd", "sq yd", "Sq yard (9 sq ft)", factors["sq yards"]],
  ["sqm", "sq m", "Sq metre (10.76 sq ft)", factors["sq metres"]],
  ["acre", "acre", "Acre (100 cents)", factors.acres],
  ["hectare", "hectare", "Hectare (2.47 acres)", factors.hectares],
];
const known = (id) => LAND_UNITS.some(([unit]) => unit === id);

const read = () => {
  try {
    const id = localStorage.getItem(KEY);
    return known(id) ? id : "sqft";
  } catch {
    return "sqft";
  }
};
let current = read();
const listeners = new Set();

export function setLandUnit(id) {
  if (!known(id)) return;
  current = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* Storage is blocked: the choice lasts until the app is closed. */
  }
  listeners.forEach((fn) => fn());
}
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export function useLandUnit() {
  const chosen = useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
  return LAND_UNITS.find(([id]) => id === chosen);
}

/** Rupees for one sq ft turned into the amount for one chosen unit. */
export function landAmount(perSqft, [, , , size]) {
  const amount = perSqft * size;
  return amount < 100000
    ? "₹" + Math.round(amount).toLocaleString("en-IN")
    : bigPrice({ price: amount, mode: "BUY" });
}
