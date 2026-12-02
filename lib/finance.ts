// All money math lives here, in code. The AI never does arithmetic: it only phrases
// numbers that come from these functions, so every screen and every agent agrees.

export type Persona = "salaried" | "student" | "housewife" | "business";

export interface Profile {
  id?: string;
  full_name: string;
  gender?: "female" | "male" | "other";
  persona?: Persona;
  household_size?: number;
  salary_aed: number; // monthly income, allowance or household budget
  tier?: string;
  rent_amount: number; // ANNUAL rent in AED (never a monthly figure)
  rent_cheques?: number;
  rent_next_due?: string; // YYYY-MM-DD, optional
  remittance_target?: number;
  lifestyle_area?: string;
  habibi_score?: number;
  [k: string]: any;
}

export interface Tx {
  merchant: string;
  amount: number;
  category: string;
  date: string;
  id?: string;
}

export interface Bill {
  name: string;
  amount: number;
  day: number; // day of month, 1-28
}

import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_COLOR, CATEGORY_GROUP, CATEGORY_DEFS, normalizeCategory, Learned } from "./categories";
export { CATEGORIES, CATEGORY_EMOJI, CATEGORY_COLOR, CATEGORY_GROUP, CATEGORY_DEFS, normalizeCategory };
export type { Learned };

const INCOME_CATS = /^(salary|freelance & side income|bonus|refunds & cashback|family support received|other income|income|refund|deposit|credited)$/i;
export const isIncome = (t: Tx) => Number(t.amount) > 0 && (INCOME_CATS.test(String(t.category || "")) || /salary|payroll|refund|cashback/i.test(String(t.merchant || "")));
const SIDE_INCOME_CATS = /^(freelance & side income|bonus|family support received|other income|income|deposit|credited)$/i;
export const isSideIncome = (t: Tx) => Number(t.amount) > 0 && SIDE_INCOME_CATS.test(String(t.category || "")) && !/salary|payroll/i.test(String(t.merchant || ""));
export const MAX_AMOUNT = 10000000;
export const spendOf = (t: Tx) => (isIncome(t) ? 0 : Math.abs(Number(t.amount) || 0));

// ---------- dates ----------
export function monthKey(d: string): string { return String(d || "").slice(0, 7); }
export function todayISO(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return todayISO(d);
}
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((new Date(toIso + "T00:00:00").getTime() - new Date(fromIso + "T00:00:00").getTime()) / 86400000);
}
export function fmt(n: number): string { return Math.round(n).toLocaleString("en-US"); }
export function aed(n: number): string { return `AED ${fmt(n)}`; }

// ---------- personas ----------
export interface PersonaInfo {
  label: string; plan: string; incomeLabel: string; incomeQuestion: string; tagline: string; toneHint: string; emoji: string;
  shares: Record<string, number>; // planned share of income per category (variable spend)
}
export function personaInfo(p: Pick<Profile, "persona" | "household_size">): PersonaInfo {
  const family = (p.household_size || 1) > 1;
  const base: Record<string, number> = { Groceries: 0.15, Restaurants: 0.05, "Cafes & Coffee": 0.02, "Food Delivery": 0.05, "Fast Food": 0.03, Fuel: 0.04, "Ride Apps": 0.04, "Malls & General POS": 0.05, "Clothing & Fashion": 0.04, "Luxury & Designer": 0.03, "Online Shopping": 0.04, Electronics: 0.03, "Salon & Beauty": 0.03, Streaming: 0.02, "Apps & Cloud": 0.01, "Entertainment & Cinema": 0.04, "Doctor & Clinic": 0.03, Pharmacy: 0.02, "Travel & Flights": 0.04, Hotels: 0.03 };
  switch (p.persona) {
    case "student":
      return { label: "Student", plan: "Student plan", emoji: "🎓", incomeLabel: "Monthly allowance", incomeQuestion: "How much do you get or earn each month (allowance, part-time, stipend)?", tagline: "Stretch every dirham between now and the next top-up.", toneHint: "The user is a student on a tight allowance. Be encouraging, practical, never preachy. Mention student discounts only in general terms.", shares: { ...base, Groceries: 0.18, Restaurants: 0.04, "Food Delivery": 0.07, "Ride Apps": 0.06, "Tuition & Courses": 0.1, "Books & Supplies": 0.03 } };
    case "housewife":
      return { label: "Homemaker", plan: family ? "Family plan" : "Household plan", emoji: "🏡", incomeLabel: "Monthly household budget", incomeQuestion: "How much do you manage each month for the household (from your partner or family)?", tagline: "Run the home budget calmly, with no guesswork.", toneHint: "The user manages a household budget. Be warm, respectful and practical. Focus on groceries, school and household bills.", shares: { ...base, Groceries: 0.22, "Malls & General POS": 0.08, "Kids & School Fees": 0.08, "Baby & Kids Items": 0.05, Pharmacy: 0.03 } };
    case "business":
      return { label: "Self-employed", plan: family ? "Family plan" : "Business plan", emoji: "💼", incomeLabel: "Average monthly income", incomeQuestion: "What is your average monthly income?", tagline: "Keep irregular income steady and your cash buffer healthy.", toneHint: "The user is self-employed with variable income. Stress buffers and keeping personal and business money apart.", shares: base };
    default:
      return { label: "Salaried", plan: family ? "Family plan" : "Salary plan", emoji: "💼", incomeLabel: "Monthly salary", incomeQuestion: "What is your monthly salary (take-home) in AED?", tagline: "Know what is left after rent, before you spend it.", toneHint: "The user is a salaried employee.", shares: base };
  }
}

// ---------- rent ----------
export interface RentFacts {
  annual: number; cheques: number; perCheque: number; monthly: number;
  nextDue: string | null; daysToNext: number | null; estimated: boolean; hasRent: boolean;
}
export function rentFacts(p: Profile, today = todayISO()): RentFacts {
  const annual = Number(p.rent_amount) || 0;
  const cheques = Math.max(1, Math.round(Number(p.rent_cheques) || 1));
  const perCheque = annual / cheques;
  const out: RentFacts = { annual, cheques, perCheque, monthly: annual / 12, nextDue: null, daysToNext: null, estimated: false, hasRent: annual > 0 };
  if (!annual) return out;
  const step = 12 / cheques;
  if (p.rent_next_due && /^\d{4}-\d{2}-\d{2}$/.test(p.rent_next_due)) {
    let d = p.rent_next_due;
    let guard = 0;
    while (daysBetween(today, d) < 0 && guard++ < 24) {
      const dt = new Date(d + "T00:00:00"); dt.setMonth(dt.getMonth() + step); d = todayISO(dt);
    }
    out.nextDue = d;
  } else {
    // No date given: assume cheques fall on the 1st, spaced evenly from January.
    const now = new Date(today + "T00:00:00");
    let due: Date | null = null;
    for (let k = 0; k < cheques; k++) {
      const d = new Date(now.getFullYear(), Math.round(k * step), 1);
      if (d.getTime() > now.getTime()) { due = d; break; }
    }
    if (!due) due = new Date(now.getFullYear() + 1, 0, 1);
    out.nextDue = todayISO(due);
    out.estimated = true;
  }
  out.daysToNext = daysBetween(today, out.nextDue);
  return out;
}

// ---------- the month ----------
const FIXED_CATS = ["Rent", "Rent Cheques", "Remittance", "Transfers", "Credit Card Payments", "Savings", "Investments"];

// Needs vs wants. Medical, transport (rides, taxi, fuel, car), bills, groceries, school and loans are
// must-haves: the app never treats them as spending to cut, and an unexpected one is an emergency.
const MUST_GROUPS = ["Housing", "Bills & Telecom", "Health", "Transport", "Education"];
const MUST_EXTRA = ["Groceries", "Kids & School Fees", "Nanny & Maid", "Baby & Kids Items", "Loan & EMI", "Remittance"];
export const isMustHave = (cat: string): boolean => cat !== "Furniture & Home" && cat !== "Fitness & Sports" && cat !== "Pets" && (MUST_GROUPS.includes(CATEGORY_GROUP[cat] || "") || MUST_EXTRA.includes(cat));

export interface CatTotal { category: string; total: number; planned?: number; over?: number }
export interface MonthFacts {
  month: string; income: number; statedIncome: number; spentTotal: number; variableSpend: number; mustHaveSpend: number; flexibleSpend: number;
  rentMonthly: number; remittance: number; billsMonthly: number; fixed: number;
  cashAfterFixed: number; safeLeft: number; buffer: number; dailySafe: number; daysLeft: number;
  categories: CatTotal[]; topMerchants: { merchant: string; total: number; count: number }[];
  statementIncome: number; txCount: number; hasData: boolean; savingsRate: number;
}

export function activeMonth(txs: Tx[], today = todayISO()): string {
  const cur = today.slice(0, 7);
  if (txs.some(t => monthKey(t.date) === cur)) return cur;
  const months = Array.from(new Set(txs.map(t => monthKey(t.date)).filter(Boolean))).sort();
  return months.length ? months[months.length - 1] : cur;
}

export function monthFacts(p: Profile, txs: Tx[], bills: Bill[] = [], today = todayISO()): MonthFacts {
  const month = activeMonth(txs, today);
  const rows = txs.filter(t => monthKey(t.date) === month);
  const rent = rentFacts(p, today);
  const statedIncome = Number(p.salary_aed) || 0;
  const statementIncome = rows.filter(isIncome).reduce((s, t) => s + Number(t.amount), 0);
  const byCat: Record<string, number> = {};
  const byMerch: Record<string, { total: number; count: number }> = {};
  let spentTotal = 0, variable = 0, must = 0;
  for (const t of rows) {
    const s = spendOf(t);
    if (!s) continue;
    const c = normalizeCategory(t.merchant, t.category);
    byCat[c] = (byCat[c] || 0) + s;
    spentTotal += s;
    if (!FIXED_CATS.includes(c)) { variable += s; if (isMustHave(c)) must += s; }
    const k = String(t.merchant).slice(0, 40);
    byMerch[k] = byMerch[k] || { total: 0, count: 0 };
    byMerch[k].total += s; byMerch[k].count++;
  }
  const remittance = Number(p.remittance_target) || 0;
  const billsMonthly = bills.reduce((s, b) => s + (Number(b.amount) || 0), 0);
  const info = personaInfo(p);
  // Fixed commitments are budgeted monthly: a rent cheque is spread over the months it covers.
  const fixed = rent.monthly + remittance; // bills are reminders; when they hit the statement they count as spending
  // Salary on file plus side income this month (freelance, bonus, family support). With no salary on file, money that came in counts.
  const sideIncome = rows.filter(isSideIncome).reduce((a, t) => a + Number(t.amount), 0);
  // Profile salary is the source of truth. At 0 (or blank) income is unknown, so callers ask for it instead of inventing a number.
  const income = statedIncome > 0 ? statedIncome + sideIncome : 0;
  const cashAfterFixed = income - fixed;
  const safeLeft = cashAfterFixed - variable;
  const buffer = income * 0.1;
  const now = new Date(today + "T00:00:00");
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = month === today.slice(0, 7) ? Math.max(1, last - now.getDate() + 1) : 30;
  const categories: CatTotal[] = Object.entries(byCat).map(([category, total]) => {
    const share = info.shares[category];
    const planned = share ? income * share : undefined;
    return { category, total, planned, over: planned ? total / planned - 1 : undefined };
  }).sort((a, b) => b.total - a.total);
  const topMerchants = Object.entries(byMerch).map(([merchant, v]) => ({ merchant, ...v })).sort((a, b) => b.total - a.total).slice(0, 5);
  return {
    month, income, statedIncome, spentTotal, variableSpend: variable, mustHaveSpend: must, flexibleSpend: Math.max(0, variable - must), rentMonthly: rent.monthly, remittance, billsMonthly, fixed,
    cashAfterFixed, safeLeft, buffer, dailySafe: Math.max(0, (safeLeft - buffer) / daysLeft), daysLeft, categories, topMerchants,
    statementIncome, txCount: rows.length, hasData: rows.length > 0, savingsRate: income > 0 ? Math.max(0, safeLeft) / income : 0
  };
}

// ---------- can I afford this? One function, one answer, everywhere ----------
export type Verdict = "yes" | "tight" | "no" | "unknown";
export interface Afford { verdict: Verdict; amount: number; safeLeft: number; afterPurchase: number; headline: string; detail: string; cheque?: string }

export function canAfford(p: Profile, txs: Tx[], amount: number, bills: Bill[] = [], today = todayISO()): Afford {
  const f = monthFacts(p, txs, bills, today);
  const rent = rentFacts(p, today);
  const after = f.safeLeft - amount;
  let verdict: Verdict;
  if (f.income <= 0) verdict = "unknown";
  else if (after >= f.buffer && amount <= f.safeLeft * 0.5) verdict = "yes";
  else if (after >= 0) verdict = "tight";
  else verdict = "no";
  let cheque: string | undefined;
  if (rent.hasRent && rent.daysToNext !== null && rent.daysToNext <= 45) {
    cheque = `Your next rent cheque of ${aed(rent.perCheque)} is due in ${rent.daysToNext} days${rent.estimated ? " (estimated date)" : ""}. Rent is already counted at ${aed(rent.monthly)} a month.`;
  }
  if (verdict === "unknown") {
    return { verdict, amount, safeLeft: f.safeLeft, afterPurchase: after, headline: "I cannot check this yet", detail: "There is no salary or income on file, so I cannot tell what is left this month. Tell me your monthly income, or add it in Profile, and I will check " + aed(amount) + " properly.", cheque };
  }
  const headline = verdict === "yes" ? `Yes, ${aed(amount)} fits` : verdict === "tight" ? `Tight, but ${aed(amount)} is doable` : `Not this month: ${aed(amount)} is too much`;
  const detail = `After rent (${aed(rent.monthly)}/month) and remittance, you have ${aed(Math.max(0, f.safeLeft))} left this month. After this you would have ${after >= 0 ? aed(after) : "-" + aed(-after)}.`;
  return { verdict, amount, safeLeft: f.safeLeft, afterPurchase: after, headline, detail, cheque };
}

export function extractAmount(text: string): number | null {
  const m = String(text).replace(/,/g, "").match(/(?:aed|dhs?|dirhams?)?\s*(\d+(?:\.\d+)?)\s*(k)?\s*(?:aed|dhs?|dirhams?)?/i);
  if (!m) return null;
  let n = parseFloat(m[1]);
  if (m[2]) n *= 1000;
  return n > 0 && n <= MAX_AMOUNT ? n : null;
}

export function hasAbsurdAmount(text: string): boolean {
  const m = String(text).replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k)?/i);
  if (!m) return false;
  const n = parseFloat(m[1]) * (m[2] ? 1000 : 1);
  return n > MAX_AMOUNT;
}

export interface ProposedTx { merchant: string; amount: number; category: string; date: string; kind: "expense" | "income" }
// Detects "add/log this expense" requests. Returns a proposal only; nothing is ever saved from here.
export function parseProposal(text: string, today = todayISO()): { intent: boolean; proposal?: ProposedTx; problem?: string } {
  const t = String(text);
  const intent = /\b(add|log|record|note down|save|enter|put)\b[^.?!]*\b(expense|spend|spent|purchase|payment|income|salary|transaction|bought|paid)\b|\bi (just )?(spent|paid|bought|received|earned|got paid)\b|\b(add|log|record) (a |an )?[a-z ]{2,20}(expense|income|purchase)\b|\b(update|write|put|add)\b[^.?!]*\b(ledger|records?|books|transactions)\b|\bmark\b[^.?!]*\b(paid|as paid)\b|\b(log|save|record|add) it\b|\bi (just )?(gave|handed|transferred|sent)\b[^.?!]*\d/i.test(t);
  if (!intent) return { intent: false };
  if (hasAbsurdAmount(t)) return { intent: true, problem: "That amount looks wrong. Tell me the real amount in AED." };
  const amt = extractAmount(t);
  if (!amt) return { intent: true, problem: "How much was it, in AED? I need an amount above zero." };
  const kind: "expense" | "income" = /\b(salary|income|received|earned|got paid|freelance|bonus|refund)\b/i.test(t) && !/\b(spent|bought|expense)\b/i.test(t) ? "income" : "expense";
  let merchant = "";
  const at = t.match(/\b(?:at|on|from|to)\s+([A-Za-z][\w&'.-]*(?:\s+[A-Za-z][\w&'.-]*){0,2}?)(?=\s+(?:today|yesterday|for|of|with|aed|dhs?)\b|[.,!?]|$)/i);
  if (at && !/^(aed|dhs?|my|the|a|an)$/i.test(at[1])) merchant = at[1];
  if (!merchant) { const fr = t.match(/\bfor\s+(?:the |a |an |my )?([A-Za-z][\w&'.-]*)/i); if (fr && !/^(me|you|it|that|this|now|today|yesterday|aed|dhs?|dirhams?)$/i.test(fr[1])) merchant = fr[1]; }
  if (!merchant) { const ex = t.match(/\b(?:a|an|my)?\s*([a-z]{3,15})\s+(?:expense|purchase|payment|spend)\b/i); if (ex && !/^(new|an?|the|my|this|that|small|big)$/i.test(ex[1])) merchant = ex[1]; }
  if (!merchant && kind === "income") merchant = /freelance/i.test(t) ? "Freelance" : /salary/i.test(t) ? "Salary" : "Income";
  merchant = merchant.trim();
  if (!merchant) return { intent: true, problem: "What was it for? Give me the merchant or a short label, for example Carrefour or Dinner." };
  merchant = merchant.charAt(0).toUpperCase() + merchant.slice(1);
  const date = /\byesterday\b/i.test(t) ? addDays(today, -1) : today;
  let category = normalizeCategory(merchant, "");
  if (kind === "income") category = /freelance/i.test(t) ? "Freelance & Side Income" : /salary/i.test(t) ? "Salary" : "Other Income";
  else if (/^dinner|lunch|breakfast$/i.test(merchant)) category = "Restaurants";
  return { intent: true, proposal: { merchant, amount: kind === "income" ? amt : -amt, category, date, kind } };
}

// ---------- nudges, bills, goals (all computed, no AI) ----------
export interface Nudge { tone: "warn" | "good" | "info"; text: string }
export function nudges(p: Profile, txs: Tx[], bills: Bill[] = [], today = todayISO()): Nudge[] {
  const f = monthFacts(p, txs, bills, today);
  const rent = rentFacts(p, today);
  const out: Nudge[] = [];
  if (rent.hasRent && rent.daysToNext !== null && rent.daysToNext <= 30) out.push({ tone: "warn", text: `Rent cheque of ${aed(rent.perCheque)} is due in ${rent.daysToNext} days${rent.estimated ? " (date estimated, set it in Profile)" : ""}.` });
  for (const c of f.categories) if (!isMustHave(c.category) && c.over !== undefined && c.over >= 0.2 && c.total > 100) out.push({ tone: "warn", text: `${c.category} is ${Math.round(c.over * 100)}% over plan: ${aed(c.total)} against about ${aed(c.planned || 0)}.` });
  if (f.hasData && f.safeLeft < 0) out.push({ tone: "warn", text: `You are ${aed(-f.safeLeft)} over this month after rent and fixed costs.` });
  else if (f.hasData && f.safeLeft > f.buffer) out.push({ tone: "good", text: `On track: ${aed(f.safeLeft)} left this month, about ${aed(f.dailySafe)} a day.` });
  if (f.statementIncome > 0 && f.statedIncome > 0 && Math.abs(f.statementIncome - f.statedIncome) / f.statedIncome > 0.1) out.push({ tone: "info", text: `Your statement shows ${aed(f.statementIncome)} coming in, but your profile says ${aed(f.statedIncome)}. Update your profile if it changed.` });
  return out.slice(0, 4);
}

export function upcoming(p: Profile, bills: Bill[], today = todayISO(), withinDays = 14): { label: string; amount: number; date: string; days: number }[] {
  const out: { label: string; amount: number; date: string; days: number }[] = [];
  const rent = rentFacts(p, today);
  if (rent.hasRent && rent.nextDue && rent.daysToNext! <= withinDays) out.push({ label: "Rent cheque", amount: rent.perCheque, date: rent.nextDue, days: rent.daysToNext! });
  const now = new Date(today + "T00:00:00");
  for (const b of bills) {
    let d = new Date(now.getFullYear(), now.getMonth(), Math.min(28, b.day));
    if (d.getTime() < now.getTime()) d = new Date(now.getFullYear(), now.getMonth() + 1, Math.min(28, b.day));
    const iso = todayISO(d); const days = daysBetween(today, iso);
    if (days <= withinDays) out.push({ label: b.name, amount: b.amount, date: iso, days });
  }
  return out.sort((a, b) => a.days - b.days);
}

export function habibiScore(p: Profile, txs: Tx[], bills: Bill[] = []): number {
  const f = monthFacts(p, txs, bills);
  if (!f.hasData || f.income <= 0) return 75;
  let s = 60 + Math.min(30, Math.round(f.savingsRate * 100));
  for (const c of f.categories) if (!isMustHave(c.category) && c.over !== undefined && c.over >= 0.2) s -= 4;
  if (f.safeLeft < 0) s -= 15;
  return Math.max(20, Math.min(98, s));
}

// ---------- facts block handed to the AI (the only numbers it may use) ----------
export function factsBlock(p: Profile, txs: Tx[], bills: Bill[], today = todayISO()): string {
  const f = monthFacts(p, txs, bills, today);
  const r = rentFacts(p, today);
  const info = personaInfo(p);
  const L: string[] = [];
  L.push(`Today: ${today}. Currency: AED. User: ${p.full_name || "friend"} (${p.gender || "unspecified"}), ${info.label}, ${info.plan}. Area: ${p.lifestyle_area || "UAE"}. Household size: ${p.household_size || 1}.`);
  L.push(`${info.incomeLabel}: ${aed(f.income)} per month.`);
  if (r.hasRent) L.push(`Rent: ${aed(r.annual)} per YEAR, paid in ${r.cheques} cheque(s) of ${aed(r.perCheque)} each. Monthly rent = ${aed(r.monthly)}. A cheque is NOT one month of rent. Next cheque: ${r.nextDue}${r.estimated ? " (estimated)" : ""}, in ${r.daysToNext} days.`);
  else L.push("Rent: none recorded.");
  L.push(`Remittance target: ${aed(f.remittance)} per month. Bills tracked: ${aed(f.billsMonthly)} per month${bills.length ? " (" + bills.map(b => `${b.name} ${aed(b.amount)} on day ${b.day}`).join(", ") + ")" : ""}.`);
  L.push(`Cash after rent and remittance: ${aed(f.cashAfterFixed)} per month.`);
  if (f.hasData) {
    L.push(`Month ${f.month}: spent ${aed(f.spentTotal)} in total, of which ${aed(f.variableSpend)} is everyday spending (not rent or remittance). Money in per statement: ${aed(f.statementIncome)}.`);
    L.push(`Left to spend this month: ${aed(f.safeLeft)} (about ${aed(f.dailySafe)} a day, keeping a ${aed(f.buffer)} buffer).`);
    L.push(`Must-have spending (needs: medical, transport and rides, fuel, car, bills, fines and penalties, government and bank fees, groceries, school, loans): ${aed(f.mustHaveSpend)}. Flexible spending (wants: cafes, dining, delivery, shopping, streaming, entertainment, travel): ${aed(f.flexibleSpend)}.`);
    L.push("Spending by category: " + (f.categories.map(c => `${c.category} ${aed(c.total)} [${isMustHave(c.category) ? "must-have" : "flexible"}]${!isMustHave(c.category) && c.over !== undefined && c.over >= 0.2 ? ` (${Math.round(c.over * 100)}% over plan)` : ""}`).join("; ") || "none") + ".");
    L.push("Top merchants: " + f.topMerchants.map(m => `${m.merchant} ${aed(m.total)}`).join("; ") + ".");
  } else L.push("No transactions logged yet. If asked about spending, say so and suggest uploading a statement or adding one.");
  return L.join("\n");
}
