import React, { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "../../components/T";
import { useLocalSearchParams } from "expo-router";
import { useApp } from "../../context/AppContext";
import { addTicketToCalendar } from "../../lib/calendar";
import { saveViewToGallery } from "../../lib/gallery";
import { scheduleTicketReminder, sendTestNotification } from "../../lib/reminders";
import { Button, Card, SectionTitle, StatusNote } from "../../components/ui";
import TicketCard from "../../components/TicketCard";

function describeReminder(reminder) {
  if (!reminder) return { ok: true, text: "Memento: se programează..." };
  switch (reminder.status) {
    case "scheduled":
      return {
        ok: true,
        text: `Notificare programată pe ${new Date(reminder.at).toLocaleString("ro-RO")}, cu o oră înainte de film.`
      };
    case "soon":
      return { ok: true, text: "Filmul începe în mai puțin de o oră: notificarea vine în câteva secunde." };
    case "past":
      return { ok: false, text: "Filmul a început deja, nu am programat nicio notificare." };
    case "denied":
      return { ok: false, text: "Notificările sunt dezactivate. Activează-le din setările telefonului." };
    default:
      return { ok: false, text: "Nu am putut programa notificarea." };
  }
}

const CALENDAR_MESSAGES = {
  added: { ok: true, text: "Filmul a fost adăugat în calendar, cu alarmă cu o oră înainte." },
  dialog: { ok: true, text: "Calendarul s-a deschis pentru confirmare." },
  canceled: { ok: false, text: "Adăugarea în calendar a fost anulată." },
  error: { ok: false, text: "Nu am putut adăuga filmul în calendar." }
};

const GALLERY_MESSAGES = {
  saved: { ok: true, text: "Biletul a fost salvat în galerie." },
  denied: { ok: false, text: "Fără permisiune pentru galerie nu pot salva imaginea." },
  error: { ok: false, text: "Nu am putut salva imaginea." }
};

export default function TicketScreen() {
  const { id } = useLocalSearchParams();
  const { tickets, colors, updateTicket } = useApp();
  const ticket = tickets.find((t) => t.id === id);
  const cardRef = useRef(null);
  const [calendarNote, setCalendarNote] = useState(null);
  const [galleryNote, setGalleryNote] = useState(null);
  const [testNote, setTestNote] = useState(null);

  if (!ticket) {
    return <Text style={{ color: colors.text, padding: 24 }}>Biletul nu a fost găsit.</Text>;
  }

  const reminderNote = describeReminder(ticket.reminder);
  const canRetryReminder = !!ticket.reminder && ticket.reminder.status !== "scheduled" && ticket.reminder.status !== "soon";

  async function addToCalendar() {
    const result = await addTicketToCalendar(ticket);
    setCalendarNote(CALENDAR_MESSAGES[result.status] || CALENDAR_MESSAGES.error);
    if (result.status === "added" || result.status === "dialog") {
      updateTicket(ticket.id, { calendarAdded: true });
    }
  }

  async function saveToGallery() {
    const result = await saveViewToGallery(cardRef);
    setGalleryNote(GALLERY_MESSAGES[result.status] || GALLERY_MESSAGES.error);
  }

  async function retryReminder() {
    const reminder = await scheduleTicketReminder(ticket);
    updateTicket(ticket.id, { reminder });
  }

  async function testNotification() {
    const result = await sendTestNotification();
    setTestNote(
      result.status === "scheduled"
        ? { ok: true, text: "Notificarea de test ajunge în 5 secunde. Poți ieși din aplicație." }
        : { ok: false, text: "Nu pot trimite notificări. Verifică permisiunea în setările telefonului." }
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <TicketCard ref={cardRef} ticket={ticket} />
      {ticket.synced === false ? (
        <Text style={{ color: colors.bad, marginTop: 10 }}>
          Biletul a fost cumpărat fără internet și e salvat doar pe acest telefon: nu apare pe server și nu poate fi validat la intrare.
        </Text>
      ) : null}

      <Card style={{ marginTop: 16 }}>
        <SectionTitle>Memento</SectionTitle>
        <StatusNote note={reminderNote} />
        <View style={{ marginTop: 10, gap: 8 }}>
          {canRetryReminder ? <Button title="Programează din nou" onPress={retryReminder} /> : null}
          <Button title="Trimite o notificare de test (5 s)" kind="outline" onPress={testNotification} />
        </View>
        <StatusNote note={testNote} />
      </Card>

      <View style={{ gap: 10 }}>
        <Button
          testID="add-calendar"
          title={ticket.calendarAdded ? "Adăugat în calendar ✓" : "Adaugă în calendarul telefonului"}
          disabled={!!ticket.calendarAdded}
          onPress={addToCalendar}
        />
        <StatusNote note={calendarNote} />
        <Button testID="save-gallery" title="Salvează biletul în galerie" onPress={saveToGallery} />
        <StatusNote note={galleryNote} />
      </View>
    </ScrollView>
  );
}
