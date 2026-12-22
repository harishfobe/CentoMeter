import React from "react";
import "../styles/phone-input.css";

/** Keep only the 10-digit Indian number (drops +91, 91 or a leading 0). */
export function phoneDigits(value) {
  let d = String(value ?? "").replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
}

/**
 * Show a phone number with the fixed +91 code: "+91 98765 43210".
 * Masked or partial numbers keep their characters after "+91 ".
 */
export function formatPhone(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/[x•*]/i.test(raw)) return "+91 " + raw.replace(/^\+?91[\s-]*/, "");
  const d = phoneDigits(raw);
  if (d.length === 10) return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
  return "+91 " + d;
}

/**
 * Phone input with a fixed "+91" in front. Takes only the 10-digit number.
 * Works controlled (value/onChange) or uncontrolled (defaultValue).
 */
export default function PhoneInput({
  value,
  defaultValue,
  onChange,
  className = "",
  placeholder = "10-digit mobile number",
  ...props
}) {
  const controlled = value !== undefined;
  return (
    <span className={"phone91 " + className}>
      {/* "+91" is drawn by CSS so it never becomes part of a label's text. */}
      <span className="phone91-code" aria-hidden="true" />
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={16}
        placeholder={placeholder}
        {...props}
        {...(controlled
          ? { value: phoneDigits(value) }
          : { defaultValue: phoneDigits(defaultValue) })}
        onChange={(e) => {
          const clean = phoneDigits(e.target.value);
          if (e.target.value !== clean) e.target.value = clean;
          onChange?.(e);
        }}
      />
    </span>
  );
}
