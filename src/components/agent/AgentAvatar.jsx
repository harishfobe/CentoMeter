import React, { useState } from "react";
import { publicAsset } from "../../lib/publicAsset";
import "../../styles/agent-avatar.css";

const initials = (name) =>
  String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase() || "A";

/**
 * Agent picture with a fallback: when there is no photo, or it fails to
 * load, show the agent's initials in an orange circle instead of a blank.
 */
export default function AgentAvatar({ agent, src, size = 56, className = "" }) {
  const url = src || agent?.avatar;
  const [failed, setFailed] = useState("");
  if (!url || failed === url)
    return (
      <span
        className={"agent-initials " + className}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
        aria-hidden="true"
      >
        {initials(agent?.name)}
      </span>
    );
  return (
    <img
      className={className}
      src={publicAsset(url)}
      width={size}
      height={size}
      alt=""
      onError={() => setFailed(url)}
    />
  );
}
