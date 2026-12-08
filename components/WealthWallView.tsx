"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Target, Receipt, Coins, Sparkles, X, Check, Wand2, Copy, ChevronRight } from "lucide-react";
import { Bill, Tx, Profile, aed, CATEGORY_DEFS } from "@/lib/finance";
import { Goal, Budget } from "@/lib/extras";
import { categoryMonths, spentIn, averageSpend, roundLimit, monthAfter, monthLabel, currentBudgetMonth } from "@/lib/budget";
import { Ring, EmptyState, Tabs, ConfettiBurst, toast } from "@/components/ui";
import CategoryIcon, { GoalIcon, GOAL_CHOICES } from "./CategoryIcon";

const ACCENT = "#0476D0";
const WARN = "#FF9F0A";
const INCOME_NAMES = new Set(["Salary", "Freelance & Side Income", "Bonus", "Refunds & Cashback", "Family Support Received", "Other Income"]);
const GROUPS = Array.from(new Set(CATEGORY_DEFS.filter(c => !INCOME_NAMES.has(c.name)).map(c => c.group)));
type Tab = "goals" | "budget" | "next";

function GoalAvatar({ icon, size = 52 }: { icon: string; size?: number }) {
  return (
    <span className="relative rounded-full shrink-0 flex items-center justify-center" style={{ width: size, height: size, background: "radial-gradient(circle at 30% 25%, rgba(4,118,208,0.40), rgba(4,118,208,0.10) 70%)", boxShadow: "inset 0 0 0 1px rgba(4,118,208,0.35)" }}>
      <GoalIcon value={icon} size={size * 0.42} box={size * 0.72} />
    </span>
  );
}

function CategorySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className="w-full input-soft rounded-2xl px-4 py-3 text-sm">
      {GROUPS.map(g => (
        <optgroup key={g} label={g}>{CATEGORY_DEFS.filter(c => c.group === g && !INCOME_NAMES.has(c.name)).map(c => <option key={c.name} value={c.name}>{c.name}</option>)}</optgroup>
      ))}
    </select>
  );
}

export default function WealthWallView({ goals, bills, budgets, budgetsNext, transactions, profile, onGoals, onBills, onBudgets, onBudgetsNext, onGoChat = () => {} }: {
  goals: Goal[]; bills: Bill[]; budgets: Budget[]; budgetsNext: Budget[]; transactions: Tx[]; profile: Profile;
  onGoals: (g: Goal[]) => void; onBills: (b: Bill[]) => void; onBudgets: (b: Budget[]) => void; onBudgetsNext: (b: Budget[]) => void; onGoChat?: () => void;
}) {
  const [tab, setTab] = useState<Tab>("goals");
  const [showNew, setShowNew] = useState(false);
  const [gName, setGName] = useState(""); const [gTarget, setGTarget] = useState(""); const [gSaved, setGSaved] = useState(""); const [gEmoji, setGEmoji] = useState("target");
  const [bName, setBName] = useState(""); const [bAmount, setBAmount] = useState(""); const [bDay, setBDay] = useState("1");
  const [add, setAdd] = useState<Record<number, string>>({});
  const [open, setOpen] = useState<number | null>(null);
  const [goldAed, setGoldAed] = useState<number | null>(null);
  const [bCat, setBCat] = useState("Groceries"); const [bLimit, setBLimit] = useState("");
  const [nCat, setNCat] = useState("Groceries"); const [nLimit, setNLimit] = useState("");

  useEffect(() => {
    let off = false;
    fetch("https://api.gold-api.com/price/XAU").then(r => r.json()).then(d => { const usd = Number(d?.price); if (!off && usd > 0) setGoldAed((usd * 3.6725) / 31.1035); }).catch(() => {});
    return () => { off = true; };
  }, []);

  const cm = useMemo(() => categoryMonths(transactions), [transactions]);
  const month = currentBudgetMonth(transactions);
  const next = monthAfter(month);
  const { avg, months: nMonths } = useMemo(() => averageSpend(cm), [cm]);
  const totalSaved = goals.reduce((a, g) => a + Number(g.saved || 0), 0);

  const addGoal = () => {
    const t = Number(gTarget), s = Number(gSaved || 0);
    if (!gName.trim() || !(t > 0)) return;
    onGoals([...goals.map(g => ({ ...g, target: Number(g.target) || 0, saved: Number(g.saved) || 0 })), { name: gName.trim(), target: t, saved: Math.max(0, s), emoji: gEmoji }]);
    toast("Goal added");
    setGName(""); setGTarget(""); setGSaved(""); setShowNew(false);
  };
  const [celebrate, setCelebrate] = useState<number | null>(null);
  const topUp = (i: number) => {
    const v = Math.round(Number(add[i]) * 100) / 100;
    if (!(v > 0) || v > 10000000) return;
    // Coerce: a saved value stored as text would otherwise concatenate instead of add.
    const g0 = goals[i];
    const was = g0 ? (Number(g0.saved) || 0) : 0;
    const target = g0 ? (Number(g0.target) || 0) : 0;
    onGoals(goals.map((g, k) => k === i ? { ...g, target: Number(g.target) || 0, saved: Math.round(((Number(g.saved) || 0) + v) * 100) / 100 } : g));
    setAdd({ ...add, [i]: "" });
    if (g0 && target > 0 && was < target && was + v >= target) {
      setCelebrate(i);
      toast(`Goal reached: ${g0.name}`);
      setTimeout(() => setCelebrate(null), 1400);
    } else toast("Savings added");
  };
  const addBill = () => {
    const a = Number(bAmount), d = Math.min(28, Math.max(1, Number(bDay) || 1));
    if (!bName.trim() || !(a > 0)) return;
    onBills([...bills, { name: bName.trim(), amount: a, day: d }]); toast("Bill reminder added"); setBName(""); setBAmount("");
  };

  // ----- budgets -----
  const upsert = (list: Budget[], category: string, limit: number) => list.some(b => b.category === category) ? list.map(b => b.category === category ? { ...b, limit } : b) : [...list, { category, limit }];
  const addBudget = () => { const l = Number(bLimit); if (!(l > 0)) return; onBudgets(upsert(budgets, bCat, l)); toast("Budget saved"); setBLimit(""); };
  const addNext = () => { const l = Number(nLimit); if (!(l > 0)) return; onBudgetsNext(upsert(budgetsNext, nCat, l)); toast("Plan saved"); setNLimit(""); };
  const suggest = () => {
    const rows = Object.entries(cm[month] || {}).filter(([c]) => !["Rent", "Rent Cheques", "Remittance", "Transfers", "Credit Card Payments", "Savings", "Investments", "Uncategorized"].includes(c)).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (!rows.length) return;
    let out = [...budgets];
    for (const [c, v] of rows) if (!out.some(b => b.category === c)) out.push({ category: c, limit: roundLimit(v * 1.05) });
    onBudgets(out);
  };
  const suggestNext = () => {
    const rows = Object.entries(avg).filter(([c]) => !["Rent", "Rent Cheques", "Remittance", "Transfers", "Credit Card Payments", "Savings", "Investments", "Uncategorized"].includes(c)).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (!rows.length) return;
    onBudgetsNext(rows.map(([c, v]) => ({ category: c, limit: roundLimit(v * 1.05) })));
  };
  const copyToNext = () => onBudgetsNext(budgets.map(b => ({ ...b })));

  const totBudget = budgets.reduce((a, b) => a + b.limit, 0);
  const totSpent = budgets.reduce((a, b) => a + spentIn(cm, month, b.category), 0);
  // Everything actually spent this month, including categories with no budget yet (fuel, etc.).
  const INTERNAL = ["Rent", "Rent Cheques", "Remittance", "Transfers", "Credit Card Payments", "Savings", "Investments"];
  const monthSpend = Object.entries(cm[month] || {}).filter(([c]) => !INTERNAL.includes(c));
  const allSpent = monthSpend.reduce((a, [, v]) => a + v, 0);
  const unbudgeted = monthSpend.filter(([c]) => !budgets.some(b => b.category === c)).sort((a, b) => b[1] - a[1]);
  const unbudgetedSpent = unbudgeted.reduce((a, [, v]) => a + v, 0);
  const totNext = budgetsNext.reduce((a, b) => a + b.limit, 0);
  const income = Number(profile?.salary_aed) || 0;
  const pctOf = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
  const ringColor = (p: number) => (p >= 90 ? WARN : ACCENT);



  const newGoalForm = (
    <div className="card p-4 space-y-2.5 fade-up">
      <div className="flex items-center justify-between"><p className="text-xs font-bold">New goal</p><button onClick={() => setShowNew(false)} aria-label="Close" className="text-brand-muted"><X className="h-4 w-4" /></button></div>
      <div className="flex gap-1.5 flex-wrap">{GOAL_CHOICES.map(({ key, Icon }) => <button key={key} onClick={() => setGEmoji(key)} aria-label={key} className={`w-9 h-9 rounded-full flex items-center justify-center ${gEmoji === key ? "bg-brand-foam ring-2 ring-brand-bright text-brand-bright" : "bg-brand-mist text-brand-muted"}`}><Icon className="h-4 w-4" strokeWidth={1.8} /></button>)}</div>
      <input value={gName} onChange={e => setGName(e.target.value)} placeholder="What for? e.g. Trip home" className="w-full input-soft rounded-2xl px-4 py-3 text-sm" />
      <div className="flex gap-2"><input value={gTarget} onChange={e => setGTarget(e.target.value)} type="number" inputMode="decimal" placeholder="Target AED" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" /><input value={gSaved} onChange={e => setGSaved(e.target.value)} type="number" inputMode="decimal" placeholder="Saved so far" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" /></div>
      <button onClick={addGoal} className="w-full btn-primary rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" />Add goal</button>
    </div>
  );

  const BudgetRow = ({ b, list, onChange, spent, spentLabel }: { b: Budget; list: Budget[]; onChange: (l: Budget[]) => void; spent: number; spentLabel?: string }) => {
    const p = pctOf(spent, b.limit);
    const [edit, setEdit] = useState(false); const [val, setVal] = useState(String(b.limit));
    return (
      <div className="card p-3.5 fade-up">
        <div className="flex items-center gap-3">
          <CategoryIcon category={b.category} color={ACCENT} size={20} box={46} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold truncate">{b.category}</p>
            <p className="text-[12px] text-brand-muted">{aed(spent)}/{aed(b.limit)}{spentLabel ? ` ${spentLabel}` : ""}{spent > b.limit ? ` (${aed(spent - b.limit)} over)` : ""}</p>
          </div>
          <Ring pct={p} size={46} stroke={4} color={ringColor(p)} />
          <button onClick={() => setEdit(e => !e)} aria-label="Edit limit" className="text-brand-muted"><ChevronRight className={`h-4 w-4 transition-transform ${edit ? "rotate-90" : ""}`} /></button>
        </div>
        {edit && (
          <div className="flex gap-2 mt-3 t-panel-in">
            <input type="number" inputMode="decimal" value={val} onChange={e => setVal(e.target.value)} className="flex-1 input-soft rounded-full px-4 py-2.5 text-xs" aria-label="Limit AED" />
            <button onClick={() => { const l = Number(val); if (l > 0) { onChange(list.map(x => x.category === b.category ? { ...x, limit: l } : x)); setEdit(false); } }} className="btn-primary rounded-full px-4 text-xs font-bold flex items-center gap-1"><Check className="h-3.5 w-3.5" />Save</button>
            <button onClick={() => onChange(list.filter(x => x.category !== b.category))} aria-label="Remove budget" className="btn-ghost rounded-full px-3"><Trash2 className="h-4 w-4" /></button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 space-y-4 max-w-md mx-auto lg:max-w-none tab-enter">
      {/* Header */}
      <div className="flex items-center gap-2 pt-1">
        <h1 className="font-display text-[26px] font-bold tracking-tight flex-1">{tab === "goals" ? "Goals" : tab === "budget" ? "Smart Budget" : "Next month"}</h1>
        <button onClick={() => { setTab("goals"); setShowNew(true); }} aria-label="Add a goal" className="w-11 h-11 rounded-full btn-ghost flex items-center justify-center"><Plus className="h-5 w-5" strokeWidth={1.6} /></button>
        <button onClick={onGoChat} aria-label="Ask Habibi" className="w-11 h-11 rounded-full btn-primary flex items-center justify-center"><Sparkles className="h-5 w-5" strokeWidth={1.6} /></button>
      </div>

      {/* Tab switcher */}
      <Tabs<Tab> options={[{ id: "goals", label: "Goals" }, { id: "budget", label: "Smart Budget" }, { id: "next", label: "Next month" }]} value={tab} onChange={setTab} />

      {tab === "goals" && (
        <div className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0 lg:items-start">
          <div className="space-y-3">
            <div className="hero-card p-5 flex items-center justify-between fade-up">
              <div><p className="text-[13px] text-white/70">Total saved</p><p className="font-display text-[30px] font-bold leading-tight mt-0.5">{aed(totalSaved)}</p></div>
              <span className="rounded-2xl px-4 py-2.5 text-[13px] font-bold" style={{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.18)" }}>{goals.length === 1 ? "1 goal" : `${goals.length} goals`}</span>
            </div>
            {showNew && newGoalForm}
            {goals.length === 0 && !showNew && <EmptyState icon={<Target className="h-8 w-8" strokeWidth={1.5} />} title="No goals yet" body="Pick something you want. We will show your progress and remind you to top it up." action={<button onClick={() => setShowNew(true)} className="btn-primary rounded-full px-5 py-2.5 text-xs font-bold">Add a goal</button>} />}
            {goals.map((g, i) => {
              const p = g.target ? (g.saved / g.target) * 100 : 0;
              return (
                <div key={i} className="card p-3.5 fade-up relative">
                  {celebrate === i && <ConfettiBurst />}
                  <button onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center gap-3 text-left" aria-expanded={open === i}>
                    <GoalAvatar icon={g.emoji || "target"} />
                    <span className="min-w-0 flex-1"><span className="block text-[16px] font-bold truncate">{g.name}</span><span className="block text-[13px] text-brand-muted">{aed(g.saved)}/{aed(g.target)}</span></span>
                    <Ring pct={p} size={48} stroke={4} color={ACCENT} />
                  </button>
                  {open === i && (
                    <div className="flex gap-2 mt-3 t-panel-in">
                      <input type="number" inputMode="decimal" value={add[i] || ""} onChange={e => setAdd({ ...add, [i]: e.target.value })} placeholder="Add savings, AED" className="flex-1 input-soft rounded-full px-4 py-2.5 text-xs" />
                      <button onClick={() => topUp(i)} className="btn-primary rounded-full px-4 text-xs font-bold">Add</button>
                      <button onClick={() => { onGoals(goals.filter((_, k) => k !== i)); setOpen(null); }} className="btn-ghost rounded-full px-3" aria-label="Delete goal"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 pt-1"><Receipt className="h-4 w-4 text-brand-gold" /><p className="font-display text-lg font-bold">Bills and subscriptions</p></div>
            {bills.length === 0 && <EmptyState icon={<Receipt className="h-8 w-8" strokeWidth={1.5} />} title="No bills added" body="Add DEWA, mobile, Netflix, your gym. We remind you 3 days before each one." />}
            {bills.length > 0 && (
              <div className="card divide-y divide-brand-line">
                {bills.map((b, i) => (
                  <div key={i} className="flex items-center justify-between px-4 py-3"><div><p className="text-[13px] font-bold">{b.name}</p><p className="text-[11px] text-brand-muted">Every month on day {b.day}</p></div><div className="flex items-center gap-3"><span className="text-[13px] font-extrabold">{aed(b.amount)}</span><button onClick={() => onBills(bills.filter((_, k) => k !== i))} className="text-brand-muted hover:text-brand-bright" aria-label="Delete bill"><Trash2 className="h-4 w-4" /></button></div></div>
                ))}
              </div>
            )}
            <div className="card p-4 space-y-2.5">
              <p className="text-xs font-bold">Add a bill</p>
              <input value={bName} onChange={e => setBName(e.target.value)} placeholder="Name, e.g. DEWA or Netflix" className="w-full input-soft rounded-2xl px-4 py-3 text-sm" />
              <div className="flex gap-2"><input value={bAmount} onChange={e => setBAmount(e.target.value)} type="number" inputMode="decimal" placeholder="Amount AED" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" /><input value={bDay} onChange={e => setBDay(e.target.value)} type="number" min={1} max={28} placeholder="Day of month" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" /></div>
              <button onClick={addBill} className="w-full btn-ghost rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" />Add bill</button>
            </div>
            {goldAed && (
              <div className="card-tint p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-2xl bg-brand-foam flex items-center justify-center"><Coins className="h-5 w-5 text-brand-gold" /></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">Gold, 24K per gram</p><p className="font-display font-extrabold">{aed(goldAed)}</p></div><p className="ml-auto text-[10px] text-brand-muted max-w-[110px] text-right">Live price for reference only. Not advice.</p></div>
            )}
          </div>
        </div>
      )}

      {tab === "budget" && (
        <div className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0 lg:items-start">
          <div className="space-y-3">
            <div className="hero-card p-5 flex items-center justify-between fade-up">
              <div><p className="text-[13px] text-white/70">Spent in {monthLabel(month)}</p><p className="font-display text-[30px] font-bold leading-tight mt-0.5">{aed(allSpent)}</p><p className="text-[12px] text-white/60 mt-0.5">{aed(totSpent)} of {aed(totBudget)} budgeted{unbudgetedSpent > 0 ? `, ${aed(unbudgetedSpent)} outside budgets` : ""}</p></div>
              <Ring pct={pctOf(totSpent, totBudget)} size={64} stroke={5} color="#FFFFFF" track="rgba(255,255,255,0.18)" />
            </div>
            {budgets.length === 0 && <EmptyState icon={<Target className="h-8 w-8" strokeWidth={1.5} />} title="No budgets yet" body={transactions.length ? "Set a limit per category. Spending fills in from your real transactions." : "Add transactions or import a statement, then set a limit per category."} action={transactions.length ? <button onClick={suggest} className="btn-primary rounded-full px-5 py-2.5 text-xs font-bold flex items-center gap-1.5 mx-auto"><Wand2 className="h-4 w-4" />Suggest from my spending</button> : undefined} />}
            {budgets.map(b => <BudgetRow key={b.category} b={b} list={budgets} onChange={onBudgets} spent={spentIn(cm, month, b.category)} />)}
            {unbudgeted.length > 0 && (
              <div className="card p-4 space-y-2 fade-up">
                <p className="text-xs font-bold">Spending without a budget</p>
                <p className="text-[11px] text-brand-muted">These categories had real spending this month but no limit yet.</p>
                {unbudgeted.map(([c, v]) => (
                  <div key={c} className="flex items-center gap-3 rounded-2xl bg-brand-mist px-3.5 py-2.5">
                    <div className="flex-1 min-w-0"><p className="text-[13px] font-semibold truncate">{c}</p><p className="text-[11px] text-brand-muted">{aed(v)} spent this month</p></div>
                    <button onClick={() => onBudgets(upsert(budgets, c, roundLimit(v * 1.05)))} className="btn-ghost rounded-full px-3.5 py-1.5 text-[11px] font-bold shrink-0">Add budget</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card p-4 space-y-2.5">
            <p className="text-xs font-bold">Add a category budget</p>
            <CategorySelect value={bCat} onChange={setBCat} />
            <input value={bLimit} onChange={e => setBLimit(e.target.value)} type="number" inputMode="decimal" placeholder="Monthly limit AED" className="w-full input-soft rounded-2xl px-4 py-3 text-sm" />
            <button onClick={addBudget} className="w-full btn-primary rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" />Save budget</button>
            {transactions.length > 0 && budgets.length > 0 && <button onClick={suggest} className="w-full btn-ghost rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Wand2 className="h-4 w-4" />Add suggestions from my spending</button>}
            <p className="text-[11px] text-brand-muted">Rings turn amber at 90% of the limit. Tap a card's arrow to change or remove it.</p>
          </div>
        </div>
      )}

      {tab === "next" && (
        <div className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0 lg:items-start">
          <div className="space-y-3">
            <div className="hero-card p-5 fade-up">
              <p className="text-[13px] text-white/70">Plan for {monthLabel(next)}</p>
              <p className="font-display text-[30px] font-bold leading-tight mt-0.5">{aed(totNext)}</p>
              <p className="text-[12px] text-white/60 mt-0.5">{income > 0 ? `${Math.round(pctOf(totNext, income))}% of your ${aed(income)} monthly income` : "planned across categories"}</p>
            </div>
            {budgetsNext.length === 0 && <EmptyState icon={<Target className="h-8 w-8" strokeWidth={1.5} />} title="Nothing planned yet" body="Start from this month's limits, or let Habibi suggest limits from your average spending." action={<div className="flex gap-2 justify-center flex-wrap">{budgets.length > 0 && <button onClick={copyToNext} className="btn-primary rounded-full px-4 py-2.5 text-xs font-bold flex items-center gap-1.5"><Copy className="h-4 w-4" />Copy this month</button>}{transactions.length > 0 && <button onClick={suggestNext} className="btn-ghost rounded-full px-4 py-2.5 text-xs font-bold flex items-center gap-1.5"><Wand2 className="h-4 w-4" />Suggest</button>}</div>} />}
            {budgetsNext.map(b => <BudgetRow key={b.category} b={b} list={budgetsNext} onChange={onBudgetsNext} spent={Math.round(avg[b.category] || 0)} spentLabel="expected" />)}
          </div>
          <div className="card p-4 space-y-2.5">
            <p className="text-xs font-bold">Plan a category for {monthLabel(next)}</p>
            <CategorySelect value={nCat} onChange={setNCat} />
            <input value={nLimit} onChange={e => setNLimit(e.target.value)} type="number" inputMode="decimal" placeholder="Limit AED" className="w-full input-soft rounded-2xl px-4 py-3 text-sm" />
            <button onClick={addNext} className="w-full btn-primary rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" />Save plan</button>
            {budgets.length > 0 && <button onClick={copyToNext} className="w-full btn-ghost rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Copy className="h-4 w-4" />Copy this month's limits</button>}
            {transactions.length > 0 && <button onClick={suggestNext} className="w-full btn-ghost rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Wand2 className="h-4 w-4" />Suggest from my average</button>}
            <p className="text-[11px] text-brand-muted">Expected spend is your average per month over {nMonths || 0} month{nMonths === 1 ? "" : "s"} of real transactions. This plan becomes your Smart Budget when {monthLabel(next)} starts.</p>
          </div>
        </div>
      )}
    </div>
  );
}
