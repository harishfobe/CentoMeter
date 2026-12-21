import React from "react";

/** Villa icon in the lucide line style (pitched wing + flat-roof block). */
export default function VillaIcon({
  size = 24,
  strokeWidth = 2,
  color = "currentColor",
  ...props
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 20V11l5-4 5 4" />
      <path d="M13 20V9h8v11" />
      <path d="M11 6h11" />
      <path d="M2 20h20" />
      <path d="M16 20v-4h2v4" />
      <path d="M6 20v-4h2v4" />
    </svg>
  );
}
