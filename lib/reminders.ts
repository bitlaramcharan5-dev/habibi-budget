// Free reminders: an in-app inbox plus on-device phone notifications (Web Notifications through the service worker).
// Checked whenever the app opens or comes back to the foreground. No server, no cost.
import { Profile, Tx, Bill, rentFacts, upcoming, nudges, aed, todayISO } from "./finance";
import { extras, InboxItem, isSubscriptionName, Goal } from "./extras";

export function notificationSupport(): "granted" | "denied" | "default" | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function askPermission(): Promise<"granted" | "denied" | "default" | "unsupported"> {
  if (notificationSupport() === "unsupported") return "unsupported";
  try { await Notification.requestPermission(); } catch {}
  return notificationSupport();
}

async function show(title: string, body: string, tag: string) {
  if (notificationSupport() !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, tag, icon: "/logo.png", badge: "/logo.png" });
    else new Notification(title, { body, tag, icon: "/logo.png" });
  } catch {}
}

export async function testNotification() {
  push({ id: "test-" + Date.now(), kind: "nudges", title: "Reminders are on", body: "You will get rent, bill and goal reminders here." });
  await show("Habibi Budget", "Reminders are on. This is a test.", "habibi-test");
}

function push(item: Omit<InboxItem, "at" | "read">) {
  const inbox = extras.inbox();
  if (inbox.some(i => i.id === item.id)) return;
  inbox.unshift({ ...item, at: new Date().toISOString(), read: false });
  extras.saveInbox(inbox);
}

// Build today's reminders and add the ones we have not shown before.
export async function runReminders(profile: Profile, txs: Tx[], bills: Bill[], goals: Goal[]): Promise<number> {
  const prefs = extras.prefs();
  const today = todayISO();
  const sent = extras.sent();
  const fresh: { id: string; kind: InboxItem["kind"]; title: string; body: string }[] = [];

  const rent = rentFacts(profile, today);
  if (prefs.rent && rent.hasRent && rent.daysToNext !== null && [7, 3, 1, 0].includes(rent.daysToNext)) {
    const when = rent.daysToNext === 0 ? "today" : rent.daysToNext === 1 ? "tomorrow" : `in ${rent.daysToNext} days`;
    fresh.push({ id: `rent-${rent.nextDue}-${rent.daysToNext}`, kind: "rent", title: "Rent cheque coming up", body: `${aed(rent.perCheque)} is due ${when}${rent.estimated ? " (estimated date, set the real one in Profile)" : ""}.` });
  }
  for (const u of upcoming({ ...profile, rent_amount: 0 }, bills, today, 3)) {
    const sub = isSubscriptionName(u.label);
    if ((sub && !prefs.subscriptions) || (!sub && !prefs.bills)) continue;
    const when = u.days === 0 ? "today" : u.days === 1 ? "tomorrow" : `in ${u.days} days`;
    fresh.push({ id: `bill-${u.label}-${u.date}`, kind: sub ? "subscriptions" : "bills", title: sub ? "Subscription renews soon" : "Bill due soon", body: `${u.label}: ${aed(u.amount)} ${when}.` });
  }
  if (prefs.goals) {
    const day = new Date().getDate();
    for (const g of goals) {
      if (g.target > 0 && g.saved < g.target && day === 1) fresh.push({ id: `goal-${g.name}-${today.slice(0, 7)}`, kind: "goals", title: `Top up "${g.name}"`, body: `${aed(g.saved)} of ${aed(g.target)} saved. A small top-up this month keeps you on track.` });
      if (g.target > 0 && g.saved >= g.target) fresh.push({ id: `goal-done-${g.name}`, kind: "goals", title: "Goal reached", body: `You hit ${aed(g.target)} for "${g.name}". Nice one.` });
    }
  }
  if (prefs.nudges) {
    const week = Math.floor(new Date().getTime() / (7 * 86400000));
    const warn = nudges(profile, txs, bills, today).find(n => n.tone === "warn" && !/Rent cheque/.test(n.text));
    if (warn) fresh.push({ id: `nudge-${week}`, kind: "nudges", title: "Spending nudge", body: warn.text });
  }

  let added = 0;
  for (const f of fresh) {
    if (sent[f.id]) continue;
    sent[f.id] = today;
    push(f);
    await show(f.title, f.body, f.id);
    added++;
  }
  extras.saveSent(sent);
  return added;
}
