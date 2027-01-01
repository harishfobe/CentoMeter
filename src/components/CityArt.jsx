import React from "react";

// Small line drawings, one familiar sight for each city.
const ART = {
  // Western Ghats behind the town.
  Coimbatore: (
    <>
      <circle className="sun" cx="68" cy="16" r="8" />
      <path d="M6 50 30 18l13 17 11-13 36 28" />
      <path d="m23 27 7 5 6-5" />
      <path d="M40 50v-9h12v9M44 41v-4h4v4" />
    </>
  ),
  // Marina lighthouse and the sea.
  Chennai: (
    <>
      <circle className="sun" cx="28" cy="18" r="8" />
      <path d="m56 50 4-34h10l4 34M59 27h12M57.500 39h15M61 16v-6h8v6M59 10h12l-6-5z" />
      <path d="M8 38q4-4 8 0t8 0 8 0 8 0 8 0M6 45q4-4 8 0t8 0 8 0 8 0 8 0" />
    </>
  ),
  // Temple gopuram.
  Madurai: (
    <>
      <circle className="sun" cx="74" cy="16" r="8" />
      <path d="M26 50V40h44v10M30 40l3-9h30l3 9M36 31l3-9h18l3 9M41 22l2-8h10l2 8M45 14v-4M48 14V8M51 14v-4" />
      <path d="M43 50v-5a5 5 0 0 1 10 0v5M40 35.500h16M43 26.500h10" />
    </>
  ),
  // Rockfort hill.
  Trichy: (
    <>
      <circle className="sun" cx="24" cy="16" r="8" />
      <path d="M8 50c8-2 10-14 20-16 6-1 8-10 20-10s12 8 18 11c9 4 12 12 22 15" />
      <path d="M42 24v-9h14v9M45 15l4-7 4 7M49 24v-4" />
      <path d="m34 50 6-6-3-5 7-5" />
    </>
  ),
  // Industrial town.
  Hosur: (
    <>
      <circle className="sun" cx="76" cy="16" r="8" />
      <path d="M12 50V34l12-8v8l12-8v8l12-8v24M56 50l2-34h6l2 34M48 42h9M66 38h18v12" />
      <path d="M18 42h5M30 42h5M72 44h6" />
    </>
  ),
};

export default function CityArt({ name }) {
  return (
    <svg
      className="city-art"
      viewBox="0 0 96 54"
      width="96"
      height="54"
      aria-hidden="true"
    >
      {ART[name] || <path d="M20 50V24h18v26M42 50V14h20v36M66 50V30h12v20" />}
      <path d="M2 50.500h92" />
    </svg>
  );
}
