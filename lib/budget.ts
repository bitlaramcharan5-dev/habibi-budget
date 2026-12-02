// Smart Budget maths. Everything comes from the user's real transactions.
import { Tx, spendOf, monthKey, normalizeCategory, todayISO, activeMonth } from "./finance";
import type { Budget } from "./extras";

export type CatMonths = Record<string, Record<string, number>>; // month -> category -> spend

export function categoryMonths(txs: Tx[]): CatMonths {
  const out: CatMonths = {};
  for (const t of txs) {
    const s = spendOf(t); if (!s) continue;
    const m = monthKey(t.date); if (!m) continue;
    const c = normalizeCategory(t.merchant, t.category);
    out[m] = out[m] || {}; out[m][c] = (out[m][c] || 0) + s;
  }
  return out;
}

export function spentIn(cm: CatMonths, month: string, category: string): number { return cm[month]?.[category] || 0; }

// Average monthly spend per category across every month that has data.
export function averageSpend(cm: CatMonths): { avg: Record<string, number>; months: number } {
  const months = Object.keys(cm);
  const avg: Record<string, number> = {};
  for (const m of months) for (const [c, v] of Object.entries(cm[m])) avg[c] = (avg[c] || 0) + v / months.length;
  return { avg, months: months.length };
}

export const roundLimit = (n: number) => Math.max(50, Math.ceil(n / 50) * 50);

export function monthAfter(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}
export const currentBudgetMonth = (txs: Tx[]) => activeMonth(txs, todayISO());

// When a new calendar month starts, next month's plan becomes this month's budget.
export function rollBudgets(cur: Budget[], next: Budget[], stored: string, today = todayISO()) {
  const thisMonth = today.slice(0, 7);
  if (stored && stored < thisMonth && next.length) return { budgets: next, next: [] as Budget[], month: thisMonth, changed: true };
  return { budgets: cur, next, month: thisMonth, changed: stored !== thisMonth };
}
