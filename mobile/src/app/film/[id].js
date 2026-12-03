import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useApp } from "../../context/AppContext";
import { MOVIES_DATA, SNACKS_PRICES } from "../../lib/movies";
import { buildFutureDates } from "../../lib/dates";
import { EMPTY_SNACKS, SNACK_ITEMS, computeSnacksTotal, describeSnacks } from "../../lib/pricing";
import { MAX_SEATS_PER_ORDER, buildTicketQrValue, createTicketId, mergeSeatLists } from "../../lib/tickets";
import { createRemoteTicket, fetchSlotSeats, serverTicketToLocal } from "../../lib/backend";
import { scheduleTicketReminder } from "../../lib/reminders";
import { Button, Card, Chip } from "../../components/ui";
import Poster from "../../components/Poster";
import SeatMap from "../../components/SeatMap";
import PaymentModal from "../../components/PaymentModal";

const MAX_SNACK_QTY = 20;

export default function MovieScreen() {
  const { id } = useLocalSearchParams();
  const movie = MOVIES_DATA.find((m) => String(m.id) === String(id));
  const { colors } = useApp();
  if (!movie) {
    return <Text style={{ color: colors.text, padding: 24 }}>Filmul nu a fost găsit.</Text>;
  }
  return <MovieBooking key={movie.id} movie={movie} />;
}

function MovieBooking({ movie }) {
  const { colors, getOccupiedForSlot, recordBooking, updateTicket } = useApp();
  const router = useRouter();
  const dates = useMemo(() => buildFutureDates(), []);
  const [date, setDate] = useState(dates[0]);
  const [time, setTime] = useState(movie.times[0]);
  const [selected, setSelected] = useState([]);
  const [snacks, setSnacks] = useState(EMPTY_SNACKS);
  const [notice, setNotice] = useState("");
  const [payOpen, setPayOpen] = useState(false);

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

  async function confirmPayment({ email, finalTotal }) {
    const conflicts = selectedIds.filter((seat) => getOccupiedForSlot(slotKey).includes(seat));
    if (conflicts.length > 0) {
      setSelected((prev) => prev.filter((s) => !conflicts.includes(s.id)));
      setPayOpen(false);
      setNotice(`Locurile ${conflicts.join(", ")} au fost ocupate între timp. Alege alte locuri.`);
      return;
    }

    const seats = selectedIds.join(", ");
    const snacksText = describeSnacks(snacks);
    const remote = await createRemoteTicket({
      movieTitle: movie.title,
      format: movie.format,
      date,
      time,
      seats: selectedIds,
      snacksText,
      price: finalTotal,
      email,
      slotKey
    });

    if (remote.status === "conflict") {
      setSelected((prev) => prev.filter((s) => !remote.seats.includes(s.id)));
      setRemoteSeats((prev) => mergeSeatLists(prev, remote.seats));
      setPayOpen(false);
      setNotice(`Locurile ${remote.seats.join(", ")} au fost luate între timp. Alege alte locuri.`);
      return;
    }
    if (remote.status === "error") {
      setPayOpen(false);
      setNotice("Serverul nu a putut finaliza comanda. Încearcă din nou.");
      return;
    }

    let ticket;
    if (remote.status === "created") {
      ticket = serverTicketToLocal(remote.ticket, remote.ticket.sig, { email, snacksText });
    } else {
      const id = createTicketId();
      ticket = {
        id,
        movieTitle: movie.title,
        format: movie.format,
        date,
        time,
        seats,
        snacksText,
        qrValue: buildTicketQrValue({
          id, film: movie.title, data: date, ora: time, locuri: seats, format: movie.format
        }),
        price: finalTotal,
        email,
        createdAt: new Date().toISOString(),
        reminder: null,
        synced: false
      };
    }
    const id = ticket.id;
    recordBooking(ticket, slotKey, selectedIds);
    setPayOpen(false);
    setSelected([]);
    setSnacks(EMPTY_SNACKS);
    router.replace(`/bilet/${id}`);

    const reminder = await scheduleTicketReminder(ticket);
    updateTicket(id, { reminder });
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
        <Poster movie={movie} style={{ width: 110, height: 165, borderRadius: 12 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: "800" }}>{movie.title}</Text>
          <Text style={{ color: colors.accent, fontWeight: "700", marginTop: 4 }}>
            {movie.format} • {movie.genre} • ⭐ {movie.rating}
          </Text>
          <Text style={{ color: colors.muted, marginTop: 8 }}>{movie.desc}</Text>
        </View>
      </View>

      <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 8 }}>Data</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {dates.map((d) => (
          <Chip key={d} label={d} selected={d === date} onPress={() => changeSlot(setDate)(d)} />
        ))}
      </ScrollView>

      <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 8 }}>Ora</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
        {movie.times.map((t) => (
          <Chip key={t} label={t} selected={t === time} onPress={() => changeSlot(setTime)(t)} />
        ))}
      </ScrollView>

      <Card>
        <SeatMap format={movie.format} occupiedSeats={occupied} selectedIds={selectedIds} onToggleSeat={toggleSeat} />
        <Text style={{ color: colors.muted, marginTop: 10, fontSize: 12 }}>
          Standard • Premium (mov) • VIP Ultra (auriu) • gri închis = ocupat
        </Text>
        {notice ? <Text style={{ color: colors.bad, marginTop: 8 }}>{notice}</Text> : null}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontWeight: "800", marginBottom: 8 }}>Cinema Bar</Text>
        {SNACK_ITEMS.map((item) => (
          <View key={item.key} style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
            <Text style={{ flex: 1, color: colors.text }}>
              {item.emoji} {item.title} ({SNACKS_PRICES[item.key]} RON)
            </Text>
            <Button title="−" kind="outline" onPress={() => changeSnack(item.key, -1)} />
            <Text style={{ color: colors.text, width: 32, textAlign: "center", fontWeight: "700" }}>{snacks[item.key]}</Text>
            <Button title="+" kind="outline" onPress={() => changeSnack(item.key, 1)} />
          </View>
        ))}
      </Card>

      <Card>
        <Text style={{ color: colors.text }}>
          Locuri: {selectedIds.length > 0 ? selectedIds.join(", ") : "—"}
        </Text>
        <Text style={{ color: colors.text, marginTop: 4 }}>Bilete: {ticketsTotal} RON • Snacks: {snacksTotal} RON</Text>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800", marginVertical: 8 }}>
          Total: {ticketsTotal + snacksTotal} RON
        </Text>
        <Button
          testID="go-pay"
          title="Continuă la plată"
          disabled={selected.length === 0}
          onPress={() => setPayOpen(true)}
        />
      </Card>

      <PaymentModal
        visible={payOpen}
        ticketsTotal={ticketsTotal}
        snacksTotal={snacksTotal}
        onClose={() => setPayOpen(false)}
        onConfirm={confirmPayment}
      />
    </ScrollView>
  );
}
