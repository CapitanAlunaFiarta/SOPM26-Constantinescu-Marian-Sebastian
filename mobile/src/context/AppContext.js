import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { generateOccupiedSeats, mergeSeatLists } from "../lib/tickets";
import { cancelTicketReminder, scheduleTicketReminder } from "../lib/reminders";
import { loadJson, saveJson } from "../lib/storage";

const TICKETS_KEY = "cinema_tickets";
const SLOTS_KEY = "cinema_occupied_slots";
const THEME_KEY = "cinema_theme";

export const PALETTES = {
  dark: {
    mode: "dark", bg: "#0b0b12", card: "#161622", border: "#2a2a3d", text: "#f4f4f8",
    muted: "#9a9ab0", accent: "#ff7a00", onAccent: "#ffffff", ok: "#22c55e", bad: "#ef4444",
    seatFree: "#3b3b55", seatPremium: "#6d4aff", seatVip: "#d4a017", seatBusy: "#1f1f2b", seatSelected: "#ff7a00"
  },
  light: {
    mode: "light", bg: "#f5f5f9", card: "#ffffff", border: "#dcdce8", text: "#14141f",
    muted: "#5c5c72", accent: "#e56a00", onAccent: "#ffffff", ok: "#15803d", bad: "#b91c1c",
    seatFree: "#c9c9dd", seatPremium: "#8b6cff", seatVip: "#e0b000", seatBusy: "#e9e9f0", seatSelected: "#e56a00"
  }
};

const isTicketList = (v) =>
  Array.isArray(v) && v.every((t) => t && typeof t.id === "string" && typeof t.movieTitle === "string");
const isSlotMap = (v) =>
  v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every(Array.isArray);
const isTheme = (v) => v === "dark" || v === "light";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [slots, setSlots] = useState({});
  const [themeName, setThemeName] = useState("dark");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadJson(TICKETS_KEY, [], isTicketList),
      loadJson(SLOTS_KEY, {}, isSlotMap),
      loadJson(THEME_KEY, "dark", isTheme)
    ]).then(([t, s, th]) => {
      if (cancelled) return;
      setTickets(t);
      setSlots(s);
      setThemeName(th);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (ready) saveJson(TICKETS_KEY, tickets);
  }, [ready, tickets]);
  useEffect(() => {
    if (ready) saveJson(SLOTS_KEY, slots);
  }, [ready, slots]);
  useEffect(() => {
    if (ready) saveJson(THEME_KEY, themeName);
  }, [ready, themeName]);

  const getOccupiedForSlot = useCallback(
    (slotKey) => mergeSeatLists(generateOccupiedSeats(slotKey), slots[slotKey] || []),
    [slots]
  );

  const recordBooking = useCallback((ticket, slotKey, seatIds) => {
    setTickets((prev) => [ticket, ...prev]);
    setSlots((prev) => ({ ...prev, [slotKey]: mergeSeatLists(prev[slotKey] || [], seatIds) }));
  }, []);

  const updateTicket = useCallback((id, patch) => {
    setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const addTicketFromServer = useCallback(
    async (ticket) => {
      if (tickets.some((t) => t.id === ticket.id)) return false;
      setTickets((prev) => (prev.some((t) => t.id === ticket.id) ? prev : [ticket, ...prev]));
      const reminder = await scheduleTicketReminder(ticket);
      setTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, reminder } : t)));
      return true;
    },
    [tickets]
  );

  const removeTicket = useCallback(
    (id) => {
      const target = tickets.find((t) => t.id === id);
      cancelTicketReminder(target?.reminder?.id);
      setTickets((prev) => prev.filter((t) => t.id !== id));
    },
    [tickets]
  );

  const toggleTheme = useCallback(() => setThemeName((n) => (n === "dark" ? "light" : "dark")), []);

  const value = useMemo(
    () => ({
      ready, tickets, colors: PALETTES[themeName], toggleTheme,
      getOccupiedForSlot, recordBooking, updateTicket, removeTicket, addTicketFromServer
    }),
    [ready, tickets, themeName, toggleTheme, getOccupiedForSlot, recordBooking, updateTicket, removeTicket, addTicketFromServer]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp trebuie folosit în interiorul AppProvider");
  return ctx;
}
