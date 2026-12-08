import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo
} from "react";
import { MOVIES_DATA } from "../data/moviesData";
import { useSavedState } from "../hooks/useSavedState";
import {
  FALLBACK_RATES,
  buildFutureDates,
  fetchLiveTime,
  fetchBrasovWeather,
  fetchExchangeRates,
  fetchTmdbMoviesOrFallback,
  buildQrValidationUrl
} from "../services/api";
import { authRequest, fetchConfig, fetchMovies, fetchMyTickets, refreshSession } from "../services/backend";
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

  const [initialDates] = useState(() => buildFutureDates(new Date()));
  const [availableDates, setAvailableDates] = useState(initialDates.dates);
  const [liveDateLabel, setLiveDateLabel] = useState(initialDates.todayLabel);

  const [tickets, setTickets] = useSavedState("cinema_tickets", EMPTY_TICKETS, isArray);
  const [revenue, setRevenue] = useSavedState("cinema_revenue", 0, isFiniteNumber);
  const [occupiedBySlot, setOccupiedBySlot] = useSavedState(
    "cinema_occupied_slots",
    EMPTY_OCCUPIED,
    isPlainObject
  );

  const [session, setSession] = useSavedState("cinema_session", null, isSession);
  const [stripeEnabled, setStripeEnabled] = useState(false);

  const [isWheelOpen, setIsWheelOpen] = useState(false);
  const [forceVipJackpot, setForceVipJackpot] = useState(false);
  const [fxClass, setFxClass] = useState("");
  const [isZooming, setIsZooming] = useState(false);
  const fxTimerRef = useRef(null);

  useEffect(() => {
    document.body.classList.toggle("light-mode", theme === "light");
  }, [theme]);

  useEffect(() => {
    document.body.classList.toggle("zooming-in", isZooming);
    return () => document.body.classList.remove("zooming-in");
  }, [isZooming]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    fetchLiveTime(signal)
      .then((liveDate) => {
        const built = buildFutureDates(liveDate);
        setAvailableDates(built.dates);
        setLiveDateLabel(built.todayLabel);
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

    fetchMovies()
      .then((fromServer) => fromServer || fetchTmdbMoviesOrFallback(MOVIES_DATA, signal))
      .then((loaded) => {
        if (!signal.aborted) setMovies(loaded);
      })
      .catch(() => {});

    fetchConfig().then((cfg) => {
      if (!signal.aborted) setStripeEnabled(Boolean(cfg.stripe));
    });

    return () => controller.abort();
  }, []);

  useEffect(() => () => clearTimeout(fxTimerRef.current), []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, [setTheme]);

  const formatPrice = useCallback(
    (ronAmount) => {
      const rate = exchangeRates[currency] ?? 1;
      const converted = ronAmount * rate;
      return `${currency === "RON" ? Math.round(converted) : converted.toFixed(2)} ${currency}`;
    },
    [currency, exchangeRates]
  );

  const getOccupiedForSlot = useCallback(
    (slotKey) => mergeSeatLists(generateOccupiedSeats(slotKey), occupiedBySlot[slotKey] || []),
    [occupiedBySlot]
  );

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
  }, [session, setSession]);

  const authenticate = useCallback(
    async (kind, email, password) => {
      const res = await authRequest(kind, email, password);
      if (res.session) setSession(res.session);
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
    const list = await fetchMovies();
    if (list) setMovies(list);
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

  const triggerFx = useCallback((className, durationMs = 2000) => {
    clearTimeout(fxTimerRef.current);
    setFxClass(className);
    fxTimerRef.current = setTimeout(() => setFxClass(""), durationMs);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      currency,
      setCurrency,
      exchangeRates,
      formatPrice,
      weatherTemp,
      availableDates,
      liveDateLabel,
      movies,
      tickets,
      revenue,
      getOccupiedForSlot,
      recordBooking,
      resetAllData,
      isWheelOpen,
      setIsWheelOpen,
      forceVipJackpot,
      setForceVipJackpot,
      fxClass,
      triggerFx,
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
      availableDates,
      liveDateLabel,
      movies,
      tickets,
      revenue,
      getOccupiedForSlot,
      recordBooking,
      resetAllData,
      isWheelOpen,
      forceVipJackpot,
      fxClass,
      triggerFx,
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
