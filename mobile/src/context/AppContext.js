import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { generateOccupiedSeats, mergeSeatLists } from "../lib/tickets";
import { cancelTicketReminder, scheduleTicketReminder } from "../lib/reminders";
import { loadJson, saveJson } from "../lib/storage";
import { PALETTES } from "../theme";
import { MOVIES_DATA, normalizeMovie } from "../lib/movies";
import { MAX_DAYS_AHEAD, addDays, cinemaNow, tierFor } from "../lib/catalog";
import {
  authRequest, fetchConfig, fetchLoyalty, fetchMyTickets, fetchProgram, refreshSession, serverTicketToLocal, spinWheelRemote
} from "../lib/backend";

const TICKETS_KEY = "cinema_tickets";
const SLOTS_KEY = "cinema_occupied_slots";
const THEME_KEY = "cinema_theme";
const SESSION_KEY = "cinema_session";
const WHEEL_KEY = "cinema_wheel";
const DEVICE_KEY = "cinema_device";
const isWheelSpin = (v) => v === null || (v && typeof v.day === "string" && typeof v.percent === "number");
const isDeviceId = (v) => typeof v === "string" && /^[0-9a-f]{24}$/.test(v);
const randomDeviceId = () => Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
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
  const [now, setNow] = useState(() => cinemaNow());
  const [pickedDate, setShowDate] = useState("");
  const [loyalty, setLoyalty] = useState(null);
  const [wheelSpin, setWheelSpin] = useState(null);
  const [deviceId, setDeviceId] = useState(randomDeviceId);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadJson(TICKETS_KEY, [], isTicketList),
      loadJson(SLOTS_KEY, {}, isSlotMap),
      loadJson(THEME_KEY, "dark", isTheme),
      loadJson(SESSION_KEY, null, isSession),
      loadJson(WHEEL_KEY, null, isWheelSpin),
      loadJson(DEVICE_KEY, null, isDeviceId)
    ]).then(([t, s, th, se, wh, dev]) => {
      if (cancelled) return;
      setTickets(t);
      setSlots(s);
      setThemeName(th);
      setSession(se);
      setWheelSpin(wh);
      if (dev) setDeviceId(dev);
      setReady(true);
    });
    fetchProgram().then((list) => {
      if (!cancelled && list) setMovies(list.map(normalizeMovie));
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
  useEffect(() => {
    if (ready) saveJson(WHEEL_KEY, wheelSpin);
  }, [ready, wheelSpin]);
  useEffect(() => {
    if (ready) saveJson(DEVICE_KEY, deviceId);
  }, [ready, deviceId]);

  useEffect(() => {
    const timer = setInterval(() => setNow(cinemaNow()), 30000);
    return () => clearInterval(timer);
  }, []);

  const showDate = pickedDate >= now.today && pickedDate <= addDays(now.today, MAX_DAYS_AHEAD) ? pickedDate : now.today;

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
    const list = await fetchProgram();
    if (list) setMovies(list.map(normalizeMovie));
  }, []);

  const getOccupiedForSlot = useCallback(
    (slotKey, hall) => mergeSeatLists(generateOccupiedSeats(slotKey, hall), slots[slotKey] || []),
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

  const refreshLoyalty = useCallback(async () => {
    const token = await getToken();
    setLoyalty(token ? await fetchLoyalty(token) : null);
  }, [getToken]);

  const sessionUserId = session?.user?.id;
  useEffect(() => {
    if (ready && sessionUserId) {
      syncAccountTickets();
      refreshLoyalty();
    } else {
      setLoyalty(null);
    }
  }, [ready, sessionUserId]);

  const member = useMemo(() => {
    if (!session) return null;
    const points = loyalty ? loyalty.points : tickets.reduce((sum, t) => sum + (Number(t.points) || 0), 0);
    return { name: loyalty?.name || session.user.name || session.user.email, email: session.user.email, points, tier: tierFor(points) };
  }, [session, loyalty, tickets]);

  const wheelToday = wheelSpin && wheelSpin.day === now.today ? wheelSpin : null;
  const wheelReward = wheelToday && !wheelToday.used ? wheelToday : null;

  const spinWheel = useCallback(async () => {
    if (wheelToday) return { status: "already", percent: wheelToday.percent };
    const res = await spinWheelRemote(deviceId, await getToken());
    if (res.status !== "ok") return { status: res.status };
    setWheelSpin({ day: res.day, percent: res.percent, id: res.id, used: res.used });
    return { status: res.already ? "already" : "ok", percent: res.percent };
  }, [wheelToday, deviceId, getToken]);

  const consumeWheel = useCallback(() => setWheelSpin((prev) => (prev ? { ...prev, used: true } : prev)), []);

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
      movies, reloadMovies, stripeEnabled, now, showDate, setShowDate,
      member, refreshLoyalty, wheelToday, wheelReward, spinWheel, consumeWheel
    }),
    [ready, tickets, themeName, toggleTheme, getOccupiedForSlot, recordBooking, updateTicket, removeTicket, addTicketFromServer,
      session, getToken, authenticate, logout, updateSessionUser, syncAccountTickets, movies, reloadMovies, stripeEnabled,
      now, showDate, member, refreshLoyalty, wheelToday, wheelReward, spinWheel, consumeWheel]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp trebuie folosit în interiorul AppProvider");
  return ctx;
}
