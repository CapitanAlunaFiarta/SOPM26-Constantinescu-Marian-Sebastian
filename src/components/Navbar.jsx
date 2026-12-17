import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import BrandLogo from "./BrandLogo";
import WheelIcon from "./WheelIcon";
import { useCinema } from "../context/CinemaContext";

const NAV_LINKS = [
  { to: "/", label: "Program", end: true },
  { to: "/imax", label: "IMAX" },
  { to: "/4dx", label: "4DX" },
  { to: "/vip", label: "VIP Lounge" },
  { to: "/club", label: "Card membru" }
];

export default function Navbar() {
  const navigate = useNavigate();
  const {
    theme,
    toggleTheme,
    currency,
    setCurrency,
    weatherTemp,
    liveDateLabel,
    tickets,
    setIsWheelOpen,
    session,
    member,
    isWheelOpen,
    wheelToday,
    wheelReward
  } = useCinema();

  function handleLogoKeyDown(e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      navigate("/");
    }
  }

  return (
    <>
      <div className="util-bar">
        <div className="util-inner">
          <div className="util-group">
            <span className="util-item">{liveDateLabel}</span>
            <span className="util-item">
              <i className="fa-solid fa-cloud-sun" aria-hidden="true" /> {weatherTemp} Brașov
            </span>
          </div>

          <div className="util-group">
            <select
              aria-label="Schimbă moneda"
              className="util-control currency-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="RON">RON</option>
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
            </select>

            <button
              type="button"
              className="util-control"
              aria-label={theme === "light" ? "Comută pe modul întuneric" : "Comută pe modul luminos"}
              onClick={toggleTheme}
            >
              <i className={`fa-solid ${theme === "light" ? "fa-moon" : "fa-sun"}`} aria-hidden="true" />{" "}
              <span className="util-text">{theme === "light" ? "Mod întunecat" : "Mod luminos"}</span>
            </button>
          </div>
        </div>
      </div>

      <nav className="navbar" aria-label="Navigare principală">
        <div className="nav-container">
          <div
            className="logo"
            role="link"
            tabIndex={0}
            aria-label="Cinema NIII7 — pagina principală"
            onClick={() => navigate("/")}
            onKeyDown={handleLogoKeyDown}
          >
            <span className="logo-small" aria-hidden="true">CINEMA</span>
            <BrandLogo />
          </div>

          <div className="nav-links">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              >
                {link.label}
                {link.to === "/club" && member && (
                  <span className={`nav-tier tier-${member.tier.id}`}>{member.points} pct</span>
                )}
              </NavLink>
            ))}
          </div>

          <div className="nav-actions">
            <button
              type="button"
              className="nav-btn"
              aria-label="Roata Norocului"
              title={
                wheelReward ? `Ai ${wheelReward.percent}% reducere azi` : wheelToday ? "Ai învârtit roata azi" : "O învârtire gratuită pe zi"
              }
              onClick={() => setIsWheelOpen(true)}
            >
              <WheelIcon />
              <span className="nav-btn-text">
                Roata Norocului{wheelReward && !isWheelOpen && <strong> −{wheelReward.percent}%</strong>}
              </span>
            </button>

            <button
              type="button"
              className="nav-btn"
              aria-label={session ? "Contul meu" : "Intră în cont"}
              title={session ? session.user.email : "Intră în cont"}
              onClick={() => navigate("/cont")}
            >
              <i className="fa-solid fa-user" aria-hidden="true" />
              <span className="nav-btn-text">{session ? "Contul meu" : "Cont"}</span>
            </button>

            <button
              type="button"
              className="nav-ticket-btn"
              aria-label={`Biletele Mele (${tickets.length})`}
              onClick={() => navigate("/biletele-mele")}
            >
              <i className="fa-solid fa-ticket" aria-hidden="true" />
              <span className="nav-ticket-text">Biletele Mele</span> ({tickets.length})
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
