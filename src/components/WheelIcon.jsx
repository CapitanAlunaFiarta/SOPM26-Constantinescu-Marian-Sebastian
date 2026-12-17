import React from "react";

const CX = 12;
const CY = 10.9;
const SLICES = [0, 45, 90, 135, 180, 225, 270, 315];

const polar = (radius, deg) => {
  const a = (deg * Math.PI) / 180;
  return `${(CX + radius * Math.sin(a)).toFixed(2)} ${(CY - radius * Math.cos(a)).toFixed(2)}`;
};

/** O felie centrată pe unghiul dat, cu un spațiu mic față de vecine. */
const slice = (deg) =>
  `M${polar(2.3, deg - 18)}L${polar(8.9, deg - 20)}A8.9 8.9 0 0 1 ${polar(8.9, deg + 20)}L${polar(2.3, deg + 18)}Z`;

/** Iconița roții norocului: roată cu felii alternate, pe picior, cu săgeata deasupra. */
export default function WheelIcon() {
  return (
    <svg className="wheel-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {SLICES.map((deg, i) => (
        <path key={deg} d={slice(deg)} fill="currentColor" opacity={i % 2 ? 0.45 : 1} />
      ))}
      <path className="wheel-icon-frame" d="M9 20.64A10.2 10.2 0 0 0 15 20.64L16.8 24H7.2Z" />
      <path className="wheel-icon-frame" d="M8.9 0h6.2L12 5.6Z" />
    </svg>
  );
}