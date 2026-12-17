import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo
} from "react";
import { MOVIES_DATA, normalizeMovie } from "../data/moviesData";
import {
  API_VERSION,
  HALLS,
  WHEEL_PERCENTS,
  addDays,
  cinemaNow,
  dateLabel,
  hallLabel,
  isIsoDate,
  isShowOpen,
  MAX_DAYS_AHEAD,
  tierFor
} from "../data/catalog";
import { useSavedState } from "../hooks/useSavedState";
import {
  FALLBACK_RATES,
  fetchLiveTime,
  fetchBrasovWeather,
  fetchExchangeRates,
  fetchTmdbMoviesOrFallback,
  buildQrValidationUrl
} from "../services/api";
import {
  BACKEND_URL,
  authRequest,
  fetchConfig,
  fetchLoyalty,
  fetchMyTickets,
  fetchProgram,
  refreshSession,
  spinWheelRemote
} from "../services/backend";
import { generateOccupiedSeats, mergeSeatLists } from "../utils/tickets";

const CinemaContext = createContext(null);

const EMPTY_TICKETS = [];
const EMPTY_OCCUPIED = {};
const isArray = (value) => Array.isArray(value);
const isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);
const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isTheme = (value) => value === "dark" || value === "light";
const isSession = (value) =>
  value === null || (isPlainObject(value) && typeof value.accessToken === "string" && isPlainObject(value.user));
const isWheelSpin = (value) =>
  value === null || (isPlainObject(value) && isIsoDate(value.day) && WHEEL_PERCENTS.includes(value.percent));
const isText = (value) => typeof value === "string" && value.length > 0;

/** Serverul vechi nu trimite numele înapoi; îl păstrăm pe cel scris la înregistrare. */
const keepName = (session, name) => ({ ...session, user: { ...session.user, name: session.user.name || name || "" } });

function randomDeviceId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Sala scrisă pe bilet: "IMAX · Sala 10"; biletele vechi au doar formatul. */
export const ticketHall = (t) => (HALLS[t.hall] ? hallLabel(HALLS[t.hall], t.format) : t.format || "PASS");

export function serverTicketToWeb(t, extra = {}) {
  const { qrUrl } = buildQrValidationUrl({
    sig: t.sig, ticketId: t.id, movieTitle: t.movieTitle, date: t.date, time: t.time, seats: t.seats, format: t.format
  });
  return {
    id: t.id,
    movie: `${t.movieTitle} [${t.format}]`,
    movieTitle: t.movieTitle,
    format: t.format,
    date: t.date,
    time: t.time,
    seats: t.seats,
    snacksText: t.snacksText,
    hall: t.hall || null,
    points: t.points || 0,
    qrUrl,
    price: t.price,
    email: "",
    createdAt: t.createdAt,
    ...extra
  };
}

export function CinemaProvider({ children }) {
  const [theme, setTheme] = useSavedState("cinema_theme", "dark", isTheme);
  const [currency, setCurrency] = useState("RON");
  const [exchangeRates, setExchangeRates] = useState(FALLBACK_RATES);
  const [weatherTemp, setWeatherTemp] = useState("--°C");
  const [movies, setMovies] = useState(MOVIES_DATA);

  const clockOffsetRef = useRef(0);
  const [now, setNow] = useState(() => cinemaNow());
  const [pickedDate, setShowDate] = useState("");

  const [tickets, setTickets] = useSavedState("cinema_tickets", EMPTY_TICKETS, isArray);
  const [revenue, setRevenue] = useSavedState("cinema_revenue", 0, isFiniteNumber);
  const [occupiedBySlot, setOccupiedBySlot] = useSavedState(
    "cinema_occupied_slots",
    EMPTY_OCCUPIED,
    isPlainObject
  );

  const [session, setSession] = useSavedState("cinema_session", null, isSession);
  const [stripeEnabled, setStripeEnabled] = useState(false);
  // "ready" = server cu noul program, "off" = fără server (comanda rămâne în acest browser),
  // "outdated" = server care nu cunoaște încă sălile noi: rezervările sunt oprite pe site-ul public.
  const [serverStatus, setServerStatus] = useState(BACKEND_URL ? "loading" : "off");

  const [loyalty, setLoyalty] = useState(null);
  const [wheelSpin, setWheelSpin] = useSavedState("cinema_wheel", null, isWheelSpin);
  const [deviceId] = useSavedState("cinema_device", useState(randomDeviceId)[0], isText);

  const [isWheelOpen, setIsWheelOpen] = useState(false);
  const [isZooming, setIsZooming] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("light-mode", theme === "light");
  }, [theme]);

  useEffect(() => {
    document.body.classList.toggle("zooming-in", isZooming);
    return () => document.body.classList.remove("zooming-in");
  }, [isZooming]);

  const tickClock = useCallback(() => {
    const next = cinemaNow(new Date(Date.now() + clockOffsetRef.current));
    setNow((prev) => (prev.today === next.today && prev.time === next.time ? prev : next));
  }, []);

  useEffect(() => {
    const timer = setInterval(tickClock, 15000);
    return () => clearInterval(timer);
  }, [tickClock]);

  const connectServer = useCallback(async () => {
    const cfg = await fetchConfig();
    const ready = cfg.reachable && cfg.api >= API_VERSION;
    const status = ready ? "ready" : cfg.reachable && !import.meta.env.DEV ? "outdated" : "off";
    const program = ready ? await fetchProgram() : null;
    if (program) setMovies(program.map(normalizeMovie));
    setStripeEnabled(ready && Boolean(cfg.stripe));
    setServerStatus(status);
    return { status, hasProgram: Boolean(program) };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    fetchLiveTime(signal)
      .then((liveDate) => {
        clockOffsetRef.current = liveDate.getTime() - Date.now();
        tickClock();
      })
      .catch(() => {});

    fetchBrasovWeather(signal)
      .then((temp) => setWeatherTemp(temp))
      .catch(() => {
        if (!signal.aborted) setWeatherTemp("16°C");
      });

    fetchExchangeRates(signal)
      .then((rates) => setExchangeRates(rates))
      .catch(() => {});

    (async () => {
      const { hasProgram } = await connectServer();
      if (hasProgram || signal.aborted) return;
      const loaded = await fetchTmdbMoviesOrFallback(MOVIES_DATA, signal);
      if (!signal.aborted) setMovies(loaded);
    })().catch(() => {});

    return () => controller.abort();
  }, [tickClock, connectServer]);


  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, [setTheme]);

  const formatPrice = useCallback(
    (ronAmount) => {
      const rate = exchangeRates[currency] ?? 1;
      const converted = ronAmount * rate;
      return `${Number.isInteger(converted) ? converted : converted.toFixed(2)} ${currency}`;
    },
    [currency, exchangeRates]
  );

  const getOccupiedForSlot = useCallback(
    (slotKey, hall) => mergeSeatLists(generateOccupiedSeats(slotKey, hall), occupiedBySlot[slotKey] || []),
    [occupiedBySlot]
  );

  const getToken = useCallback(async () => {
    if (!session) return null;
    if (session.expiresAt - 60000 > Date.now()) return session.accessToken;
    const res = await refreshSession(session.refreshToken);
    if (res.status === "ok") {
      setSession((prev) => keepName(res.session, prev?.user.name));
      return res.session.accessToken;
    }
    if (res.status === "expired") setSession(null);
    return null;
  }, [session, setSession]);

  const authenticate = useCallback(
    async (kind, email, password, name) => {
      const res = await authRequest(kind, email, password, name);
      if (res.session) setSession(keepName(res.session, name));
      return res;
    },
    [setSession]
  );

  const logout = useCallback(() => setSession(null), [setSession]);

  const updateSessionUser = useCallback(
    (user) => setSession((prev) => (prev ? { ...prev, user } : prev)),
    [setSession]
  );

  const reloadMovies = useCallback(async () => {
    const list = await fetchProgram();
    if (list) setMovies(list.map(normalizeMovie));
  }, []);

  const syncAccountTickets = useCallback(async () => {
    const token = await getToken();
    if (!token) return null;
    const remote = await fetchMyTickets(token);
    if (!remote) return null;
    const missing = remote.filter((r) => !tickets.some((t) => t.id === r.id));
    setTickets((prev) => [
      ...missing.filter((r) => !prev.some((t) => t.id === r.id)).map((r) => serverTicketToWeb(r)),
      ...prev
    ]);
    return missing.length;
  }, [getToken, tickets, setTickets]);

  const sessionUserId = session?.user?.id;
  useEffect(() => {
    if (sessionUserId) syncAccountTickets();
  }, [sessionUserId]);

  const refreshLoyalty = useCallback(async () => {
    const token = await getToken();
    const data = token ? await fetchLoyalty(token) : null;
    setLoyalty(data);
  }, [getToken]);

  useEffect(() => {
    if (serverStatus === "ready" && sessionUserId) refreshLoyalty();
    else setLoyalty(null);
  }, [serverStatus, sessionUserId]);

  // Membru înseamnă cont. Punctele vin de pe server sau, fără server, din biletele salvate în acest browser.
  const member = useMemo(() => {
    if (!session || serverStatus === "loading") return null;
    const build = (name, points) => ({ name: name || session.user.email, email: session.user.email, points, tier: tierFor(points) });
    if (serverStatus === "ready") return loyalty ? build(loyalty.name || session.user.name, loyalty.points) : null;
    return build(session.user.name, tickets.reduce((sum, t) => sum + (Number(t.points) || 0), 0));
  }, [serverStatus, session, loyalty, tickets]);

  const wheelToday = wheelSpin && wheelSpin.day === now.today ? wheelSpin : null;
  const wheelReward = wheelToday && !wheelToday.used ? wheelToday : null;

  const spinWheel = useCallback(async () => {
    if (wheelToday) return { status: "already", percent: wheelToday.percent };
    if (serverStatus === "ready") {
      const res = await spinWheelRemote(deviceId, await getToken());
      if (res.status !== "ok") return { status: "error" };
      setWheelSpin({ day: res.day, percent: res.percent, id: res.id, used: res.used });
      return { status: res.already ? "already" : "ok", percent: res.percent };
    }
    if (serverStatus !== "off") return { status: "error" };
    const percent = WHEEL_PERCENTS[Math.floor(Math.random() * WHEEL_PERCENTS.length)];
    setWheelSpin({ day: now.today, percent, id: "", used: false });
    return { status: "ok", percent };
  }, [wheelToday, serverStatus, deviceId, getToken, setWheelSpin, now.today]);

  const consumeWheel = useCallback(
    () => setWheelSpin((prev) => (prev ? { ...prev, used: true } : prev)),
    [setWheelSpin]
  );

  const showDate = useMemo(() => {
    const last = addDays(now.today, MAX_DAYS_AHEAD);
    if (pickedDate >= now.today && pickedDate <= last) return pickedDate;
    const openToday = movies.some((m) => m.showtimes.some((s) => isShowOpen(now.today, s.time, now)));
    return openToday ? now.today : addDays(now.today, 1);
  }, [pickedDate, now, movies]);

  const liveDateLabel = dateLabel(now.today);

  const recordBooking = useCallback(
    (ticketObj, slotKey, newSeatIds) => {
      setTickets((prev) => (prev.some((t) => t.id === ticketObj.id) ? prev : [ticketObj, ...prev]));
      setRevenue((prev) => Number((Number(prev) + Number(ticketObj.price)).toFixed(2)));
      setOccupiedBySlot((prev) => ({
        ...prev,
        [slotKey]: mergeSeatLists(prev[slotKey] || [], newSeatIds)
      }));
    },
    [setTickets, setRevenue, setOccupiedBySlot]
  );

  const resetAllData = useCallback(() => {
    setTickets([]);
    setRevenue(0);
    setOccupiedBySlot({});
  }, [setTickets, setRevenue, setOccupiedBySlot]);

  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      currency,
      setCurrency,
      exchangeRates,
      formatPrice,
      weatherTemp,
      now,
      showDate,
      setShowDate,
      liveDateLabel,
      movies,
      tickets,
      revenue,
      getOccupiedForSlot,
      recordBooking,
      resetAllData,
      isWheelOpen,
      setIsWheelOpen,
      wheelToday,
      wheelReward,
      spinWheel,
      consumeWheel,
      member,
      refreshLoyalty,
      serverStatus,
      connectServer,
      isZooming,
      setIsZooming,
      session,
      getToken,
      authenticate,
      logout,
      updateSessionUser,
      syncAccountTickets,
      reloadMovies,
      stripeEnabled
    }),
    [
      theme,
      toggleTheme,
      currency,
      exchangeRates,
      formatPrice,
      weatherTemp,
      now,
      showDate,
      liveDateLabel,
      movies,
      tickets,
      revenue,
      getOccupiedForSlot,
      recordBooking,
      resetAllData,
      isWheelOpen,
      wheelToday,
      wheelReward,
      spinWheel,
      consumeWheel,
      member,
      refreshLoyalty,
      serverStatus,
      connectServer,
      isZooming,
      session,
      getToken,
      authenticate,
      logout,
      updateSessionUser,
      syncAccountTickets,
      reloadMovies,
      stripeEnabled
    ]
  );

  return <CinemaContext.Provider value={value}>{children}</CinemaContext.Provider>;
}

export function useCinema() {
  const ctx = useContext(CinemaContext);
  if (!ctx) throw new Error("useCinema trebuie folosit în interiorul CinemaProvider");
  return ctx;
}
