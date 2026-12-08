import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "../../components/T";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useApp } from "../../context/AppContext";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { SNACKS_PRICES } from "../../lib/movies";
import { buildFutureDates } from "../../lib/dates";
import { EMPTY_SNACKS, SNACK_ITEMS, computeDiscount, computeSnacksTotal, describeSnacks } from "../../lib/pricing";
import { MAX_SEATS_PER_ORDER, buildTicketQrValue, createTicketId, mergeSeatLists } from "../../lib/tickets";
import {
  confirmCheckout, createHold, createRemoteTicket, fetchSlotSeats, releaseHold, serverTicketToLocal, startCheckout
} from "../../lib/backend";
import { scheduleTicketReminder } from "../../lib/reminders";
import { Button, Card, Chip, SectionTitle, Tag } from "../../components/ui";
import { FONTS } from "../../theme";
import Poster from "../../components/Poster";
import SeatMap from "../../components/SeatMap";
import PaymentModal from "../../components/PaymentModal";

const MAX_SNACK_QTY = 20;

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
  const { colors, getOccupiedForSlot, recordBooking, updateTicket, getToken, stripeEnabled } = useApp();
  const router = useRouter();
  const dates = useMemo(() => buildFutureDates(), []);
  const [date, setDate] = useState(dates[0]);
  const [time, setTime] = useState(movie.times[0]);
  const [selected, setSelected] = useState([]);
  const [snacks, setSnacks] = useState(EMPTY_SNACKS);
  const [notice, setNotice] = useState("");
  const [payOpen, setPayOpen] = useState(false);
  const [hold, setHold] = useState(null);
  const [opening, setOpening] = useState(false);

  const [remoteSeats, setRemoteSeats] = useState([]);

  const slotKey = `${movie.id}_${movie.format}_${date}_${time}`;
  const occupied = mergeSeatLists(getOccupiedForSlot(slotKey), remoteSeats);

  useEffect(() => {
    let stale = false;
    setRemoteSeats([]);
    fetchSlotSeats(slotKey).then((seats) => {
      if (!stale) setRemoteSeats(seats);
    });
    return () => {
      stale = true;
    };
  }, [slotKey]);
  const selectedIds = selected.map((s) => s.id);
  const ticketsTotal = selected.reduce((sum, s) => sum + s.price, 0);
  const snacksTotal = computeSnacksTotal(snacks);

  function changeSlot(setter) {
    return (value) => {
      setter(value);
      setSelected([]);
      setNotice("");
    };
  }

  function toggleSeat(seat) {
    setNotice("");
    setSelected((prev) => {
      if (prev.some((s) => s.id === seat.id)) return prev.filter((s) => s.id !== seat.id);
      if (prev.length >= MAX_SEATS_PER_ORDER) {
        setNotice(`Poți rezerva maximum ${MAX_SEATS_PER_ORDER} locuri într-o comandă.`);
        return prev;
      }
      return [...prev, seat];
    });
  }

  function changeSnack(key, delta) {
    setSnacks((prev) => ({ ...prev, [key]: Math.min(MAX_SNACK_QTY, Math.max(0, prev[key] + delta)) }));
  }

  function dropSeats(seats, message) {
    setSelected((prev) => prev.filter((s) => !seats.includes(s.id)));
    setRemoteSeats((prev) => mergeSeatLists(prev, seats));
    setNotice(message);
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
    if (res.status === "error") {
      setNotice("Serverul nu a putut rezerva locurile. Încearcă din nou.");
      return;
    }
    setHold(res.status === "ok" ? res : null);
    setPayOpen(true);
  }

  function closePayment() {
    releaseHold(hold?.holdId);
    setHold(null);
    setPayOpen(false);
  }

  const expireHold = useCallback(() => {
    setHold(null);
    setPayOpen(false);
    setNotice("Rezervarea locurilor a expirat (5 minute). Apasă din nou „Continuă la plată”.");
  }, []);

  async function finish(ticket) {
    recordBooking(ticket, slotKey, selectedIds);
    setHold(null);
    setPayOpen(false);
    setSelected([]);
    setSnacks(EMPTY_SNACKS);
    router.replace(`/bilet/${ticket.id}`);
    const reminder = await scheduleTicketReminder(ticket);
    updateTicket(ticket.id, { reminder });
  }

  async function payWithStripe(payload, token, email, snacksText) {
    const returnUrl = Linking.createURL("plata");
    const started = await startCheckout({ ...payload, returnUrl }, token);
    if (started.status === "created") return finish(serverTicketToLocal(started.ticket, started.ticket.sig, { email, snacksText }));
    if (started.status === "conflict") {
      closePayment();
      return dropSeats(started.seats, "Rezervarea a expirat și unele locuri au fost luate. Alege din nou.");
    }
    if (started.status !== "redirect") {
      closePayment();
      return setNotice("Nu am putut porni plata cu cardul. Încearcă din nou.");
    }
    setHold((h) => h && { ...h, expiresAt: Date.now() + 30 * 60000 });
    await WebBrowser.openAuthSessionAsync(started.url, returnUrl);
    const confirmed = await confirmCheckout(started.sessionId);
    if (confirmed.status === "created") {
      return finish(serverTicketToLocal(confirmed.ticket, confirmed.ticket.sig, { email, snacksText }));
    }
    closePayment();
    if (confirmed.status === "unpaid") return setNotice("Plata nu a fost finalizată. Locurile au fost eliberate.");
    if (confirmed.status === "conflict") {
      return dropSeats(confirmed.seats, "Locurile au fost luate între timp. Plata ți-a fost returnată automat.");
    }
    return setNotice("Nu am putut confirma plata. Dacă ai plătit, biletul apare în contul tău.");
  }

  async function confirmPayment({ email, promo }) {
    const conflicts = selectedIds.filter((seat) => getOccupiedForSlot(slotKey).includes(seat));
    if (conflicts.length > 0) {
      closePayment();
      setSelected((prev) => prev.filter((s) => !conflicts.includes(s.id)));
      setNotice(`Locurile ${conflicts.join(", ")} au fost ocupate între timp. Alege alte locuri.`);
      return;
    }

    const snacksText = describeSnacks(snacks);
    const token = await getToken();
    const payload = {
      movieTitle: movie.title,
      format: movie.format,
      date,
      time,
      seats: selectedIds,
      snacks,
      promo: promo || "",
      email,
      slotKey,
      holdId: hold?.holdId
    };

    if (stripeEnabled && hold) return payWithStripe(payload, token, email, snacksText);

    const remote = await createRemoteTicket(payload, token);
    if (remote.status === "conflict") {
      closePayment();
      dropSeats(remote.seats, `Locurile ${remote.seats.join(", ")} au fost luate între timp. Alege alte locuri.`);
      return;
    }
    if (remote.status === "error" || remote.status === "payment_required") {
      closePayment();
      setNotice("Serverul nu a putut finaliza comanda. Încearcă din nou.");
      return;
    }

    if (remote.status === "created") {
      await finish(serverTicketToLocal(remote.ticket, remote.ticket.sig, { email, snacksText }));
      return;
    }
    const id = createTicketId();
    const seats = selectedIds.join(", ");
    await finish({
      id,
      movieTitle: movie.title,
      format: movie.format,
      date,
      time,
      seats,
      snacksText,
      qrValue: buildTicketQrValue({ id, film: movie.title, data: date, ora: time, locuri: seats, format: movie.format }),
      price: Math.max(0, ticketsTotal + snacksTotal - computeDiscount(promo, ticketsTotal, snacksTotal)),
      email,
      createdAt: new Date().toISOString(),
      reminder: null,
      synced: false
    });
  }

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <View>
        <Poster movie={movie} style={{ width: "100%", height: 400 }} />
        <LinearGradient
          colors={["transparent", colors.bg]}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 220 }}
        />
        <View style={{ position: "absolute", left: 16, right: 16, bottom: 12 }}>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
            <Tag label={`${movie.format} EXPERIENCE`} color={colors.accent} textColor="#000000" filled />
            <Tag label={movie.genre} color={colors.blue} />
            <Tag label={`★ ${movie.rating} / 10`} color={colors.gold} />
          </View>
          <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 34, lineHeight: 38, textTransform: "uppercase" }}>
            {movie.title}
          </Text>
        </View>
      </View>

      <View style={{ padding: 16 }}>
        <Text style={{ color: colors.muted, lineHeight: 21, marginBottom: 18 }}>{movie.desc}</Text>

        <SectionTitle>Alege proiecția</SectionTitle>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {dates.map((d) => (
            <Chip key={d} label={d} selected={d === date} onPress={() => changeSlot(setDate)(d)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
          {movie.times.map((t) => (
            <Chip key={t} label={t} selected={t === time} onPress={() => changeSlot(setTime)(t)} />
          ))}
        </ScrollView>

        <Card>
          <SectionTitle>Selectare locuri</SectionTitle>
          <SeatMap format={movie.format} occupiedSeats={occupied} selectedIds={selectedIds} onToggleSeat={toggleSeat} />
          {notice ? <Text style={{ color: colors.bad, marginTop: 12, fontWeight: "700" }}>{notice}</Text> : null}
        </Card>

        <Card>
          <SectionTitle>Cinema Bar</SectionTitle>
          {SNACK_ITEMS.map((item) => (
            <View key={item.key} style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
              <Text style={{ fontSize: 26, marginRight: 10 }}>{item.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>{item.title}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{SNACKS_PRICES[item.key]} RON</Text>
              </View>
              <Stepper label="−" onPress={() => changeSnack(item.key, -1)} />
              <Text style={{ color: colors.text, width: 30, textAlign: "center", fontFamily: FONTS.heading, fontSize: 18 }}>{snacks[item.key]}</Text>
              <Stepper label="+" onPress={() => changeSnack(item.key, 1)} />
            </View>
          ))}
        </Card>

        <Card style={{ borderColor: colors.accent }}>
          <Text style={{ color: colors.muted, fontSize: 12, letterSpacing: 1 }}>LOCURI ALESE</Text>
          <Text style={{ color: colors.text, fontWeight: "700", marginTop: 2 }}>
            {selectedIds.length > 0 ? selectedIds.join(", ") : "—"}
          </Text>
          <Text style={{ color: colors.muted, marginTop: 10, fontSize: 13 }}>
            Bilete: {ticketsTotal} RON • Snacks: {snacksTotal} RON
          </Text>
          <Text style={{ color: colors.accent, fontFamily: FONTS.heading, fontSize: 32, marginVertical: 8 }}>
            {ticketsTotal + snacksTotal} RON
          </Text>
          <Button testID="go-pay" title={opening ? "Se rezervă locurile..." : "Continuă la plată"} disabled={selected.length === 0 || opening} onPress={openPayment} />
        </Card>
      </View>

      <PaymentModal
        visible={payOpen}
        ticketsTotal={ticketsTotal}
        snacksTotal={snacksTotal}
        onClose={closePayment}
        onConfirm={confirmPayment}
        expiresAt={hold?.expiresAt}
        onExpire={expireHold}
        stripe={stripeEnabled && Boolean(hold)}
      />
    </ScrollView>
  );
}

function Stepper({ label, onPress }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === "+" ? "Mărește cantitatea" : "Scade cantitatea"}
      onPress={onPress}
      style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: colors.accent, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ color: colors.accent, fontSize: 18, fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );
}
