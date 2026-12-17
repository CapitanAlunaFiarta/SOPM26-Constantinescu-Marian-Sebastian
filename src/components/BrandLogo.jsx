import React from "react";

const FULL = [100, 100, 100];

/** Logo-ul NIII7, comun pentru antet și cardul de membru. `bars` spune cât la sută este plină fiecare bară. */
export default function BrandLogo({ bars = FULL, label }) {
  return (
    <span className="brand-logo" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <b>N</b>
      {bars.map((percent, i) => (
        <i key={i}>
          <span style={{ height: `${percent}%` }} />
        </i>
      ))}
      <b>7</b>
    </span>
  );
}
