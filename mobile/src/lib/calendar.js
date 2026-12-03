import { Platform } from "react-native";
import * as Calendar from "expo-calendar/legacy";
import { parseRomanianDateTime } from "./dates";

export const CALENDAR_LOCATION =
  "Cinema NIII7, Corpul N, Universitatea Transilvania, Bulevardul Eroilor, Brașov";

function buildEvent(ticket) {
  const { startDate, endDate } = parseRomanianDateTime(ticket.date, ticket.time);
  return {
    title: `🎬 Cinema NIII7: ${ticket.movieTitle}`,
    startDate,
    endDate,
    location: CALENDAR_LOCATION,
    notes: `Bilet: ${ticket.id}\nLocuri: ${ticket.seats}\nFormat: ${ticket.format}\nVizionare plăcută!`,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    alarms: [{ relativeOffset: -60 }]
  };
}

async function pickWritableCalendar() {
  if (Platform.OS === "ios") {
    try {
      const fallback = await Calendar.getDefaultCalendarAsync();
      if (fallback?.allowsModifications) return fallback;
    } catch {}
  }
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const writable = calendars.filter((c) => c.allowsModifications);
  return writable.find((c) => c.isPrimary) || writable[0] || null;
}

export async function addTicketToCalendar(ticket) {
  try {
    const event = buildEvent(ticket);
    const permission = await Calendar.requestCalendarPermissionsAsync();
    if (permission.granted) {
      const calendar = await pickWritableCalendar();
      if (calendar) {
        const eventId = await Calendar.createEventAsync(calendar.id, event);
        return { status: "added", eventId };
      }
    }
    const result = await Calendar.createEventInCalendarAsync(event);
    return result.action === "canceled" ? { status: "canceled" } : { status: "dialog" };
  } catch {
    return { status: "error" };
  }
}
