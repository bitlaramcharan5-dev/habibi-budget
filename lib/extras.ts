// Small on-device stores: bills, goals, notification settings, chat style, notification inbox.
import type { Bill } from "./finance";

export interface Goal { name: string; target: number; saved: number; emoji?: string }
export interface Budget { category: string; limit: number }
export interface NotifPrefs { rent: boolean; bills: boolean; subscriptions: boolean; goals: boolean; nudges: boolean }
export interface InboxItem { id: string; kind: keyof NotifPrefs; title: string; body: string; at: string; read: boolean }

const K = { bills: "habibi_bills", goals: "habibi_sprints", prefs: "habibi_notif_prefs", inbox: "habibi_inbox", sent: "habibi_notified", budgets: "habibi_budgets", budgetsNext: "habibi_budgets_next", budgetMonth: "habibi_budget_month", chats: "habibi_chats" };

export interface ChatConvo { id: string; title: string; at: number; messages: { sender: "ai" | "user"; agent?: string; text: string }[] }

function get<T>(key: string, fallback: T): T {
  try { const r = window.localStorage.getItem(key); return r ? (JSON.parse(r) as T) : fallback; } catch { return fallback; }
}
function set(key: string, v: any) { try { window.localStorage.setItem(key, JSON.stringify(v)); } catch {} }

export const extras = {
  bills: (): Bill[] => get<Bill[]>(K.bills, []),
  saveBills: (b: Bill[]) => set(K.bills, b),
  goals: (): Goal[] => get<Goal[]>(K.goals, []),
  saveGoals: (g: Goal[]) => set(K.goals, g),
  budgets: (): Budget[] => get<Budget[]>(K.budgets, []),
  saveBudgets: (b: Budget[]) => set(K.budgets, b),
  budgetsNext: (): Budget[] => get<Budget[]>(K.budgetsNext, []),
  saveBudgetsNext: (b: Budget[]) => set(K.budgetsNext, b),
  budgetMonth: (): string => get<string>(K.budgetMonth, ""),
  saveBudgetMonth: (m: string) => set(K.budgetMonth, m),
  chats: (): ChatConvo[] => get<ChatConvo[]>(K.chats, []),
  saveChats: (c: ChatConvo[]) => set(K.chats, c.slice(0, 15)),
  prefs: (): NotifPrefs => ({ rent: true, bills: true, subscriptions: true, goals: true, nudges: true, ...get<Partial<NotifPrefs>>(K.prefs, {}) }),
  savePrefs: (p: NotifPrefs) => set(K.prefs, p),
  inbox: (): InboxItem[] => get<InboxItem[]>(K.inbox, []),
  saveInbox: (i: InboxItem[]) => set(K.inbox, i.slice(0, 60)),
  sent: (): Record<string, string> => get<Record<string, string>>(K.sent, {}),
  saveSent: (s: Record<string, string>) => set(K.sent, s),
  clearAll() { Object.values(K).forEach(k => { try { window.localStorage.removeItem(k); } catch {} }); }
};

// Words that suggest a bill is a subscription (so the "Subscriptions" switch controls it).
export const isSubscriptionName = (n: string) => /netflix|spotify|shahid|anghami|disney|osn|youtube|icloud|apple|google|prime|chatgpt|subscription|gym|membership|adobe|microsoft/i.test(n);
