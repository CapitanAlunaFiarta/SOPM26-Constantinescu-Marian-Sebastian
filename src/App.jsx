import React, { useEffect } from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import WheelModal from "./components/WheelModal";
import HomePage from "./pages/HomePage";
import MovieDetailPage from "./pages/MovieDetailPage";
import ImaxPage from "./pages/ImaxPage";
import FourDxPage from "./pages/FourDxPage";
import VipLoungePage from "./pages/VipLoungePage";
import MyTicketsPage from "./pages/MyTicketsPage";
import ValidateTicketPage from "./pages/ValidateTicketPage";
import AdminPage from "./pages/AdminPage";
import AccountPage from "./pages/AccountPage";
import PaymentReturnPage from "./pages/PaymentReturnPage";
import ClubPage from "./pages/ClubPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export default function App() {
  const navigate = useNavigate();

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.ctrlKey && e.shiftKey && e.code === "KeyA") {
        e.preventDefault();
        navigate("/admin");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  return (
    <>
      <Navbar />
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/film/:id" element={<MovieDetailPage />} />
        <Route path="/imax" element={<ImaxPage />} />
        <Route path="/4dx" element={<FourDxPage />} />
        <Route path="/vip" element={<VipLoungePage />} />
        <Route path="/biletele-mele" element={<MyTicketsPage />} />
        <Route path="/validare" element={<ValidateTicketPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/cont" element={<AccountPage />} />
        <Route path="/club" element={<ClubPage />} />
        <Route path="/plata" element={<PaymentReturnPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
      <footer className="footer">
        <div className="footer-inner">
          <span>Cinema NIII7 — Corpul N, Universitatea Transilvania din Brașov</span>
          <span>© 2026 Cinema NIII7</span>
        </div>
      </footer>
      <WheelModal />
    </>
  );
}
