import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { generateOccupiedSeats, mergeSeatLists } from "../lib/tickets";
import { cancelTicketReminder, scheduleTicketReminder } from "../lib/reminders";
import { loadJson, saveJson } from "../lib/storage";
import { PALETTES } from "../theme";
import { MOVIES_DATA } from "../lib/movies";
import { authRequest, fetchConfig, fetchMovies, fetchMyTickets, refreshSession, serverTicketToLocal } from "../lib/backend";

const TICKETS_KEY = "cinema_tickets";
const SLOTS_KEY = "cinema_occupied_slots";
const THEME_KEY = "cinema_theme";
const SESSION_KEY = "cinema_session";
const isSession = (v) => v === null || (v && typeof v.accessToken === "string" && typeof v.refreshToken === "string" && v.user);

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
  const [session, setSession] = useState(null);
  const [movies, setMovies] = useState(MOVIES_DATA);
  const [stripeEnabled, setStripeEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadJson(TICKETS_KEY, [], isTicketList),
      loadJson(SLOTS_KEY, {}, isSlotMap),
      loadJson(THEME_KEY, "dark", isTheme),
      loadJson(SESSION_KEY, null, isSession)
    ]).then(([t, s, th, se]) => {
      if (cancelled) return;
      setTickets(t);
      setSlots(s);
      setThemeName(th);
      setSession(se);
      setReady(true);
    });
    fetchMovies().then((list) => {
      if (!cancelled && list) setMovies(list);
    });
    fetchConfig().then((cfg) => {
      if (!cancelled) setStripeEnabled(Boolean(cfg.stripe));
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
  useEffect(() => {
    if (ready) saveJson(SESSION_KEY, session);
  }, [ready, session]);

  const getToken = useCallback(async () => {
    if (!session) return null;
    if (session.expiresAt - 60000 > Date.now()) return session.accessToken;
    const res = await refreshSession(session.refreshToken);
    if (res.status === "ok") {
      setSession(res.session);
      return res.session.accessToken;
    }
    if (res.status === "expired") setSession(null);
    return null;
  }, [session]);

  const authenticate = useCallback(async (kind, email, password) => {
    const res = await authRequest(kind, email, password);
    if (res.session) setSession(res.session);
    return res;
  }, []);

  const logout = useCallback(() => setSession(null), []);

  const updateSessionUser = useCallback((user) => {
    setSession((prev) => (prev ? { ...prev, user } : prev));
  }, []);

  const reloadMovies = useCallback(async () => {
    const list = await fetchMovies();
    if (list) setMovies(list);
  }, []);

  const getOccupiedForSlot = useCallback(
    (slotKey) => mergeSeatLists(generateOccupiedSeats(slotKey), slots[slotKey] || []),
    [slots]
  );

  const recordBooking = useCallback((ticket, slotKey, seatIds) => {
    setTickets((prev) => (prev.some((t) => t.id === ticket.id) ? prev : [ticket, ...prev]));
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

  const syncAccountTickets = useCallback(async () => {
    const token = await getToken();
    if (!token) return null;
    const remote = await fetchMyTickets(token);
    if (!remote) return null;
    const missing = remote.filter((r) => !tickets.some((t) => t.id === r.id));
    for (const r of missing) await addTicketFromServer(serverTicketToLocal(r, r.sig));
    return missing.length;
  }, [getToken, tickets, addTicketFromServer]);

  const sessionUserId = session?.user?.id;
  useEffect(() => {
    if (ready && sessionUserId) syncAccountTickets();
  }, [ready, sessionUserId]);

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
      getOccupiedForSlot, recordBooking, updateTicket, removeTicket, addTicketFromServer,
      session, getToken, authenticate, logout, updateSessionUser, syncAccountTickets,
      movies, reloadMovies, stripeEnabled
    }),
    [ready, tickets, themeName, toggleTheme, getOccupiedForSlot, recordBooking, updateTicket, removeTicket, addTicketFromServer,
      session, getToken, authenticate, logout, updateSessionUser, syncAccountTickets, movies, reloadMovies, stripeEnabled]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp trebuie folosit în interiorul AppProvider");
  return ctx;
}
