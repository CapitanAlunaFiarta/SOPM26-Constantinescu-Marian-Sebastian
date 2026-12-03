import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { parseRomanianDateTime } from "./dates";

const HOUR_MS = 60 * 60 * 1000;
const SOON_DELAY_MS = 5000;
const CHANNEL_ID = "reminders";

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false
    })
  });
}

export function planReminder(startDate, now = Date.now()) {
  const start = startDate.getTime();
  if (start <= now) return { status: "past" };
  const at = start - HOUR_MS;
  if (at <= now) return { status: "soon", at: new Date(now + SOON_DELAY_MS) };
  return { status: "scheduled", at: new Date(at) };
}

async function ensurePermission() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Memento filme",
      importance: Notifications.AndroidImportance.HIGH
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

async function scheduleAt(at, content) {
  return Notifications.scheduleNotificationAsync({
    content,
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL_ID }
  });
}

export async function scheduleTicketReminder(ticket) {
  try {
    const { startDate } = parseRomanianDateTime(ticket.date, ticket.time);
    const plan = planReminder(startDate);
    if (plan.status === "past") return { status: "past" };
    if (!(await ensurePermission())) return { status: "denied" };
    const id = await scheduleAt(plan.at, {
      title: `🎬 ${ticket.movieTitle} începe în curând`,
      body: `Azi la ${ticket.time}, Cinema NIII7. Locuri: ${ticket.seats}.`,
      data: { ticketId: ticket.id }
    });
    return { status: plan.status, id, at: plan.at.toISOString() };
  } catch {
    return { status: "error" };
  }
}

export async function cancelTicketReminder(notificationId) {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {}
}

export async function sendTestNotification() {
  try {
    if (!(await ensurePermission())) return { status: "denied" };
    await scheduleAt(new Date(Date.now() + SOON_DELAY_MS), {
      title: "🎬 Notificare de test",
      body: "Așa arată memento-ul cu o oră înainte de film."
    });
    return { status: "scheduled" };
  } catch {
    return { status: "error" };
  }
}
