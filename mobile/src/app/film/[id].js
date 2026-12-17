import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "../../components/T";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useApp } from "../../context/AppContext";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import {
  FORMAT_PRICES, HALLS, MAX_SEATS_PER_ORDER, bestSeats, cartTotal, dateLabel, describeCart, hallCapacity, hallLabel,
  isShowOpen, priceOrder, resolveCart, showKey
} from "../../lib/catalog";
import { buildTicketQrValue, createTicketId, mergeSeatLists } from "../../lib/tickets";
import {
  confirmCheckout, createHold, createRemoteTicket, fetchSlotSeats, releaseHold, serverTicketToLocal, startCheckout
} from "../../lib/backend";
import { scheduleTicketReminder } from "../../lib/reminders";
import { Button, Card, FieldLabel, Tag } from "../../components/ui";
import { FONTS } from "../../theme";
import SeatMap from "../../components/SeatMap";
import SeatView from "../../components/SeatView";
import SnackBar from "../../components/SnackBar";
import PaymentModal from "../../components/PaymentModal";
import DateChips from "../../components/DateChips";
import Trailer from "../../components/Trailer";

const STEPS = ["Locuri", "Snack bar", "Plată"];

function LinkPill({ label, url }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => WebBrowser.openBrowserAsync(url)}
      style={({ pressed }) => ({ minHeight: 40, justifyContent: "center", paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: pressed ? colors.accent : colors.borderStrong })}
    >
      <Text style={{ color: colors.soft, fontWeight: "700", fontSize: 12.5 }}>{label}</Text>
    </Pressable>
  );
}
const ORDER_MESSAGES = {
  reward: "Reducerea de la roată a fost deja folosită. Verifică totalul și confirmă din nou.",
  price_changed: "Reducerea cardului tău s-a schimbat între timp. Verifică totalul și confirmă din nou.",
  show_closed: "Proiecția a început deja și nu mai poate fi rezervată.",
  hold_expired: "Rezervarea locurilor a expirat (5 minute). Continuă din nou spre plată."
};

export default function MovieScreen() {
  const { id } = useLocalSearchParams();
  const { colors, movies } = useApp();
  const movie = movies.find((m) => String(m.id) === String(id));
  if (!movie) {
    return <Text style={{ color: colors.text, padding: 24 }}>Filmul nu a fost găsit.</Text>;
  }
  return <MovieBooking key={movie.id} movie={movie} />;
}

function MovieBooking({ movie }) {
  const params = useLocalSearchParams();
  const {
    colors, now, showDate, setShowDate, getOccupiedForSlot, recordBooking, updateTicket, getToken, stripeEnabled,
    member, refreshLoyalty, wheelReward, consumeWheel
  } = useApp();
  const router = useRouter();
  const scrollRef = useRef(null);
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState({ time: params.ora, hall: Number(params.sala) });
  const [selected, setSelected] = useState([]);
  const [cart, setCart] = useState([]);
  const [notice, setNotice] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [hold, setHold] = useState(null);
  const [opening, setOpening] = useState(false);
  const [remoteSeats, setRemoteSeats] = useState([]);

  const openShows = movie.showtimes.filter((s) => isShowOpen(showDate, s.time, now));
  const show = openShows.find((s) => s.time === picked.time && s.hall === picked.hall) || openShows[0] || null;
  const hall = show ? HALLS[show.hall] : null;
  const slotKey = show ? showKey(movie.id, show.hall, showDate, show.time) : "";
  const occupied = show ? mergeSeatLists(getOccupiedForSlot(slotKey, hall), remoteSeats) : [];
  const selectedIds = mergeSeatLists(selected.map((s) => s.id));

  const holdRef = useRef(null);
  holdRef.current = hold;
  const dropHold = useCallback(() => {
    releaseHold(holdRef.current?.holdId);
    setHold(null);
  }, []);
  useEffect(() => () => releaseHold(holdRef.current?.holdId), []);

  const slotRef = useRef(slotKey);
  useEffect(() => {
    if (slotRef.current === slotKey) return;
    slotRef.current = slotKey;
    dropHold();
    setSelected([]);
    setNotice("");
    setAiNote("");
    setStep(1);
  }, [slotKey, dropHold]);

  useEffect(() => {
    let stale = false;
    setRemoteSeats([]);
    if (slotKey) {
      fetchSlotSeats(slotKey).then((seats) => {
        if (!stale) setRemoteSeats(seats);
      });
    }
    return () => {
      stale = true;
    };
  }, [slotKey]);

  const cartLines = resolveCart(cart) || [];
  const ticketsTotal = selected.reduce((sum, s) => sum + s.price, 0);
  const snacksTotal = cartTotal(cartLines);
  const subtotal = priceOrder({ ticketsTotal, snacksTotal: step === 1 ? 0 : snacksTotal, tier: member?.tier }).total;

  function goTo(next) {
    setStep(next);
    scrollRef.current?.scrollTo({ y: 380, animated: true });
  }

  function toggleSeat(seat) {
    setAiNote("");
    setNotice("");
    setSelected((prev) => {
      if (prev.some((s) => s.id === seat.id)) return prev.filter((s) => s.id !== seat.id);
      if (prev.length >= MAX_SEATS_PER_ORDER) {
        setNotice(`Poți rezerva cel mult ${MAX_SEATS_PER_ORDER} locuri într-o comandă.`);
        return prev;
      }
      return [...prev, seat];
    });
  }

  function pickBest() {
    const count = selected.length || 2;
    const ids = bestSeats(hall, occupied, count);
    if (!ids) {
      setAiNote(`Nu mai sunt ${count} locuri libere alăturate în această proiecție.`);
      return;
    }
    const price = FORMAT_PRICES[show.format];
    setSelected(ids.map((seatId) => {
      const [, row, col] = /^R(\d+)L(\d+)$/.exec(seatId).map(Number);
      return { id: seatId, row, col, price };
    }));
    setNotice("");
    setAiNote(`AI-ul a ales ${ids.join(", ")}: pe mijloc, cam la două treimi din sală, unde imaginea și sunetul se văd și se aud cel mai bine.`);
  }

  function backToSeats(message) {
    dropHold();
    setNotice(message);
    setStep(1);
  }

  function dropSeats(seats, message) {
    setSelected((prev) => prev.filter((s) => !seats.includes(s.id)));
    setRemoteSeats((prev) => mergeSeatLists(prev, seats));
    backToSeats(message);
  }

  async function openPayment() {
    if (opening) return;
    setNotice("");
    setOpening(true);
    const res = await createHold(slotKey, selectedIds);
    setOpening(false);
    if (res.status === "conflict") {
      dropSeats(res.seats, `Locurile ${res.seats.join(", ")} tocmai au fost rezervate de altcineva. Alege alte locuri.`);
      return;
    }
    if (res.status !== "ok" && res.status !== "offline") {
      backToSeats(ORDER_MESSAGES[res.status] || "Serverul nu a putut rezerva locurile. Încearcă din nou.");
      return;
    }
    setHold(res.status === "ok" ? res : null);
    setStep(3);
  }

  function closePayment() {
    dropHold();
    setStep(2);
  }

  const expireHold = useCallback(() => {
    setHold(null);
    setStep(1);
    setNotice(ORDER_MESSAGES.hold_expired);
  }, []);

  async function finish(ticket, usesWheel) {
    recordBooking(ticket, slotKey, selectedIds);
    if (usesWheel) consumeWheel();
    if (ticket.synced) refreshLoyalty();
    setHold(null);
    setStep(1);
    setSelected([]);
    setCart([]);
    router.replace(`/bilet/${ticket.id}`);
    const reminder = await scheduleTicketReminder(ticket);
    updateTicket(ticket.id, { reminder });
  }

  function problem(res) {
    if (res.status === "conflict") {
      dropSeats(res.seats, `Locurile ${res.seats.join(", ")} au fost luate între timp. Alege alte locuri.`);
      return true;
    }
    if (res.status === "reward" || res.status === "price_changed") {
      if (res.status === "reward") consumeWheel();
      refreshLoyalty();
      throw new Error(ORDER_MESSAGES[res.status]);
    }
    if (res.status !== "created") {
      backToSeats(ORDER_MESSAGES[res.status] || "Serverul nu a putut finaliza comanda. Încearcă din nou.");
      return true;
    }
    return false;
  }

  async function payWithStripe(payload, token, extra, usesWheel) {
    const returnUrl = Linking.createURL("plata");
    const started = await startCheckout({ ...payload, returnUrl }, token);
    if (started.status === "created") return finish(serverTicketToLocal(started.ticket, started.ticket.sig, extra), usesWheel);
    if (started.status !== "redirect") {
      if (!problem(started)) backToSeats("Nu am putut porni plata cu cardul. Încearcă din nou.");
      return undefined;
    }
    setHold((h) => h && { ...h, expiresAt: Date.now() + 30 * 60000 });
    await WebBrowser.openAuthSessionAsync(started.url, returnUrl);
    const confirmed = await confirmCheckout(started.sessionId);
    if (confirmed.status === "created") return finish(serverTicketToLocal(confirmed.ticket, confirmed.ticket.sig, extra), usesWheel);
    if (confirmed.status === "unpaid") return backToSeats("Plata nu a fost finalizată. Locurile au fost eliberate.");
    if (confirmed.status === "conflict") return dropSeats(confirmed.seats, "Locurile au fost luate între timp. Plata ți-a fost returnată automat.");
    return backToSeats("Nu am putut confirma plata. Dacă ai plătit, biletul apare în contul tău.");
  }

  async function confirmPayment({ email, finalTotal, promo, usesWheel, points }) {
    if (!isShowOpen(showDate, show.time, now)) return backToSeats(ORDER_MESSAGES.show_closed);
    const taken = getOccupiedForSlot(slotKey, hall).filter((seat) => selectedIds.includes(seat));
    if (taken.length > 0) {
      return dropSeats(taken, `Locurile ${taken.join(", ")} au fost ocupate între timp. Alege alte locuri.`);
    }
    const snacksText = describeCart(cartLines, member?.tier.freeRefill);
    const extra = { email, snacksText };

    if (hold) {
      const token = await getToken();
      const payload = {
        slotKey, seats: selectedIds, cart, promo, email, holdId: hold.holdId, expectedTotal: finalTotal,
        wheelId: usesWheel ? wheelReward?.id : undefined
      };
      if (stripeEnabled) return payWithStripe(payload, token, extra, usesWheel);
      const remote = await createRemoteTicket(payload, token);
      if (problem(remote)) return undefined;
      return finish(serverTicketToLocal(remote.ticket, remote.ticket.sig, extra), usesWheel);
    }

    const id = createTicketId();
    const date = dateLabel(showDate);
    const seats = selectedIds.join(", ");
    return finish({
      id, movieTitle: movie.title, format: show.format, hall: show.hall, date, time: show.time, seats, snacksText,
      qrValue: buildTicketQrValue({ id, film: movie.title, data: date, ora: show.time, locuri: seats, format: hallLabel(hall, show.format) }),
      price: finalTotal, points: member ? points : 0, email, createdAt: new Date().toISOString(), reminder: null, synced: false
    }, usesWheel);
  }

  function selectStep(next) {
    if (next === step || (next > 1 && selected.length === 0)) return;
    if (next === 3) openPayment();
    else {
      if (step === 3) dropHold();
      goTo(next);
    }
  }

  const halls = [...new Set(openShows.map((s) => `${s.hall}|${s.format}`))].map((k) => {
    const [h, format] = k.split("|");
    return { hall: HALLS[h], format, times: openShows.filter((s) => s.hall === Number(h) && s.format === format) };
  });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 150 }}>
        <View style={{ padding: 16 }}>
          <Card style={{ padding: 20, alignItems: "center", marginBottom: 20 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginBottom: 16 }}>
              {movie.formats.map((f) => <Tag key={f} label={f} kind="orange" />)}
              <Tag label={movie.genre} />
              {movie.duration ? <Tag label={`${movie.duration} min`} /> : null}
              {movie.age ? <Tag label={movie.age} /> : null}
              {movie.rating ? <Tag label={`★ ${movie.rating} / 10`} /> : null}
            </View>
            <Text accessibilityRole="header" style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 27, lineHeight: 32, textAlign: "center" }}>{movie.title}</Text>
            <Text style={{ color: colors.muted, lineHeight: 23, textAlign: "center", marginTop: 12, marginBottom: 18 }}>{movie.desc}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginBottom: 18 }}>
              {movie.imdb ? <LinkPill label="Pagina IMDb" url={movie.imdb} /> : null}
              <LinkPill label="Letterboxd" url={`https://letterboxd.com/search/${encodeURIComponent(movie.title)}/`} />
            </View>
            <Trailer movie={movie} />
          </Card>

          <View style={{ flexDirection: "row", gap: 8, marginBottom: 20 }}>
            {STEPS.map((label, i) => {
              const active = step === i + 1;
              const disabled = i > 0 && selected.length === 0;
              const done = step > i + 1;
              return (
                <Pressable
                  key={label}
                  testID={`step-${i + 1}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active, disabled }}
                  disabled={disabled || opening}
                  onPress={() => selectStep(i + 1)}
                  style={{ flex: 1, minHeight: 62, borderWidth: 1, borderColor: active ? colors.accent : colors.border, borderRadius: 12, paddingVertical: 8, alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: colors.card }}
                >
                  <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1, alignItems: "center", justifyContent: "center", borderColor: active || done ? colors.accent : colors.borderStrong, backgroundColor: active ? colors.accent : "transparent" }}>
                    <Text style={{ color: active ? colors.onAccent : done ? colors.accentText : disabled ? colors.muted : colors.soft, fontFamily: FONTS.mono, fontWeight: "700", fontSize: 12 }}>{i + 1}</Text>
                  </View>
                  <Text style={{ color: active ? colors.text : disabled ? colors.muted : colors.soft, fontWeight: "700", fontSize: 12.5 }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>

          {step === 1 ? (
            <>
              <Card style={{ padding: 18 }}>
                <FieldLabel>Data</FieldLabel>
                <DateChips value={showDate} today={now.today} onChange={setShowDate} />
                {halls.length === 0 ? <Text style={{ color: colors.muted, marginTop: 8 }}>Nu mai sunt proiecții în ziua aleasă. Alege altă dată.</Text> : null}
                {halls.map(({ hall: h, format, times }) => {
                  const active = show && show.hall === h.id && show.format === format;
                  return (
                    <View key={`${h.id}${format}`} style={{ borderWidth: 1, borderColor: active ? colors.accent : colors.border, borderRadius: 12, padding: 16, marginTop: 12, backgroundColor: colors.inset }}>
                      <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 20 }}>
                        {format}  <Text style={{ color: colors.soft, fontFamily: FONTS.bodyBold, fontSize: 14 }}>{FORMAT_PRICES[format]} RON</Text>
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12.5, marginTop: 4 }}>Sala {h.id} · {hallCapacity(h)} de locuri</Text>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
                        {times.map((s) => {
                          const on = active && show.time === s.time;
                          return (
                            <Pressable
                              key={s.time}
                              testID={`show-${s.time}-${s.hall}`}
                              accessibilityRole="button"
                              accessibilityLabel={`${s.time} ${format} · Sala ${s.hall}`}
                              accessibilityState={{ selected: on }}
                              onPress={() => setPicked({ time: s.time, hall: s.hall })}
                              style={{ minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: on ? colors.accent : colors.borderStrong, backgroundColor: on ? colors.accent : colors.elevated, borderRadius: 8, paddingHorizontal: 15 }}
                            >
                              <Text style={{ color: on ? colors.onAccent : colors.text, fontFamily: FONTS.mono, fontWeight: "700", fontSize: 15 }}>{s.time}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </Card>

              {hall ? (
                <Card style={{ padding: 18 }}>
                  <SeatView hall={hall} seatId={selected.at(-1)?.id} poster={movie.poster} onPickBest={pickBest} note={aiNote} />
                  <SeatMap hall={hall} format={show.format} occupiedSeats={occupied} selectedIds={selectedIds} onToggleSeat={toggleSeat} />
                </Card>
              ) : null}
            </>
          ) : null}

          {step === 2 ? <SnackBar cart={cart} onChange={setCart} tier={member?.tier} people={selected.length} format={show?.format} /> : null}

          {notice ? <Text accessibilityLiveRegion="polite" style={{ alignSelf: "center", color: colors.bad, marginTop: 6, fontWeight: "700", textAlign: "center", borderWidth: 1, borderColor: colors.bad, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 16, backgroundColor: colors.card }}>{notice}</Text> : null}
        </View>
      </ScrollView>

      {hall && step < 3 ? (
        <View style={{ position: "absolute", left: 10, right: 10, bottom: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 16, padding: 14, shadowColor: "#000000", shadowOpacity: 0.45, shadowRadius: 17, shadowOffset: { width: 0, height: 14 }, elevation: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 10 }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={{ color: colors.muted, fontFamily: FONTS.bodyBold, fontSize: 10.5, letterSpacing: 1.1 }}>{selected.length ? `LOCURILE TALE (${selected.length})` : "LOCURILE TALE"}</Text>
              <Text numberOfLines={1} style={{ color: colors.text, fontWeight: "700" }}>{selected.length ? selectedIds.join(", ") : `Alege până la ${MAX_SEATS_PER_ORDER} locuri`}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: colors.muted, fontFamily: FONTS.bodyBold, fontSize: 10.5, letterSpacing: 1.1 }}>{step === 1 ? "TOTAL BILETE" : "BILETE + SNACK BAR"}</Text>
              <Text testID="subtotal" style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 22 }}>{subtotal} RON</Text>
            </View>
          </View>
          {step === 1 ? (
            <Button testID="go-snacks" title="Continuă spre snack bar" disabled={selected.length === 0} onPress={() => goTo(2)} />
          ) : (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}><Button title="Înapoi" kind="outline" onPress={() => goTo(1)} /></View>
              <View style={{ flex: 2 }}>
                <Button testID="go-pay" title={opening ? "Se rezervă..." : cart.length === 0 ? "Sari peste snack bar" : "Continuă spre plată"} disabled={opening} onPress={openPayment} />
              </View>
            </View>
          )}
        </View>
      ) : null}

      {show ? (
        <PaymentModal
          visible={step === 3}
          details={[
            ["Film", movie.title],
            ["Sala", hallLabel(hall, show.format)],
            ["Data și ora", `${dateLabel(showDate)}, ${show.time}`],
            [selectedIds.length === 1 ? "Loc" : `Locuri (${selectedIds.length})`, selectedIds.join(", ")],
            ...cartLines.map((l) => [`${l.qty}x`, l.name])
          ]}
          ticketsTotal={ticketsTotal}
          snacksTotal={snacksTotal}
          member={member}
          wheelPercent={wheelReward?.percent || 0}
          onClose={closePayment}
          onConfirm={confirmPayment}
          expiresAt={hold?.expiresAt}
          onExpire={expireHold}
          stripe={stripeEnabled && Boolean(hold)}
        />
      ) : null}
    </View>
  );
}
