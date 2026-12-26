import React, { useEffect, useRef, useState } from "react";
import { House, KeyRound } from "lucide-react";
import "../styles/intent-switch.css";

const OPTIONS = [
  ["BUY", "Buy", House],
  ["RENT", "Rent", KeyRound],
];

// On Home a tap opens the results page. Its switch starts where Home's was, so
// the slide is seen there instead of being lost with the page change.
let handover = null;

const afterPaint = (run) => {
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    run();
  };
  requestAnimationFrame(() => setTimeout(once));
  // Frames stop while the app is in the background.
  setTimeout(once, 60);
  return () => {
    done = true;
  };
};

/** The Buy / Rent switch shared by Home, results and agent profiles. */
export default function IntentSwitch({
  mode,
  onChange,
  label = "Property intent",
  tabs = false,
  opensPage = false,
}) {
  const [shown, setShown] = useState(() => {
    const from = handover;
    handover = null;
    return from && !opensPage && Date.now() - from.at < 1500 ? from.mode : mode;
  });
  const [moved, setMoved] = useState(false);
  const cancel = useRef(null);
  // Follow changes made elsewhere: filters, Back, or the hand-over from Home.
  useEffect(() => {
    if (shown === mode || cancel.current) return undefined;
    return afterPaint(() => {
      setMoved(true);
      setShown(mode);
    });
    // `shown` is only compared; the switch must not follow its own tap.
  }, [mode]);

  const choose = (value) => {
    if (opensPage) {
      if (value !== mode) handover = { mode, at: Date.now() };
      onChange(value);
      return;
    }
    if (value === shown && value === mode) {
      onChange(value);
      return;
    }
    // Slide first; the list reloads one frame later and cannot hold it up.
    setMoved(true);
    setShown(value);
    cancel.current?.();
    cancel.current = afterPaint(() => {
      cancel.current = null;
      onChange(value);
    });
  };

  return (
    <div
      className="intent-switch"
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      data-side={shown === "RENT" ? "right" : "left"}
      data-moved={moved || undefined}
    >
      {OPTIONS.map(([value, title, Icon]) => {
        const on = mode === value;
        return (
          <button
            type="button"
            key={value}
            {...(tabs
              ? { role: "tab", "aria-selected": on }
              : { "aria-pressed": on })}
            onClick={() => choose(value)}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{title}</span>
          </button>
        );
      })}
      {/* The orange side carries a white copy of the labels, so each letter
          changes colour exactly where the edge passes over it. */}
      <div className="intent-pill" aria-hidden="true">
        <div className="intent-pill-labels">
          {OPTIONS.map(([value, title, Icon]) => (
            <span key={value} data-on={shown === value || undefined}>
              <Icon size={20} />
              {title}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
