import React, { useEffect, useRef, useState } from "react";

/** Builds heavy content (a live map) only when it is about to be seen. The
    parent has a fixed height, so nothing moves when it arrives. */
export default function NearView({ fallback, children }) {
  const ref = useRef(null);
  const [near, setNear] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  useEffect(() => {
    if (near) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setNear(true),
      { rootMargin: "500px 0px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  return near ? (
    children
  ) : (
    <div ref={ref} style={{ height: "100%" }}>
      {fallback}
    </div>
  );
}
