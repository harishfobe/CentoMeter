import React from "react";
import { X } from "lucide-react";

/** The × at the top right of a request or visit card. */
export default function RemoveCard({ title, onClick }) {
  return (
    <button
      type="button"
      className="rq-remove"
      aria-label={"Remove " + (title || "this request") + " from the list"}
      onClick={onClick}
    >
      <X size={16} aria-hidden="true" />
    </button>
  );
}
