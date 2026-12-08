"use client";

import { useMemo, useState } from "react";
import { Plus, Upload, Bell, Sparkles, CalendarClock, Target, TrendingDown, Wallet, ShieldCheck, AlertTriangle, ChevronRight, Check, Sun, Moon, Receipt} from "lucide-react";
import { Profile, Tx, Bill, monthFacts, rentFacts, canAfford, extractAmount, nudges, upcoming, personaInfo, aed, fmt, CATEGORY_COLOR, isIncome, spendOf, habibiScore, monthLabel } from "@/lib/finance";
import { Goal } from "@/lib/extras";
import { Progress, EmptyState, Ring, Digits } from "@/components/ui";
import CategoryIcon, { GoalIcon } from "./CategoryIcon";

export default function DashboardView({ profile, transactions, bills, goals, unread, onBell, onGoLedger, onGoGoals, onGoChat = () => {}, onOpenTour, showTourCard, onDismissTour, dark = true, onToggleTheme = () => {} }: {
  onGoChat?: () => void;
  dark?: boolean; onToggleTheme?: () => void;
  profile: Profile; transactions: Tx[]; bills: Bill[]; goals: Goal[]; unread: number; onBell: () => void; onGoLedger: () => void; onGoGoals: () => void; onOpenTour: () => void; showTourCard: boolean; onDismissTour: () => void;
}) {
  const f = useMemo(() => monthFacts(profile, transactions, bills), [profile, transactions, bills]);
  const rent = useMemo(() => rentFacts(profile), [profile]);
  const info = personaInfo(profile);
  const tips = useMemo(() => nudges(profile, transactions, bills), [profile, transactions, bills]);
  const soon = useMemo(() => upcoming(profile, bills), [profile, bills]);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<ReturnType<typeof canAfford> | null>(null);
  const firstName = (profile.full_name || "there").split(" ")[0];
  const netFlow = f.income - f.spentTotal;
  const score = habibiScore(profile, transactions, bills);
  const maxCat = Math.max(1, ...f.categories.map(c => Math.max(c.total, c.planned || 0)));
  const monthlySave = Math.max(0, f.safeLeft > 0 ? Math.round(f.safeLeft * 0.3) : 0);

  const check = () => {
    const amt = extractAmount(q);
    if (amt) setRes(canAfford(profile, transactions, amt, bills));
  };

  return (
    <div className="p-4 space-y-5 max-w-md mx-auto tab-enter">
      <div className="flex justify-between items-start pt-1">
        <div className="t-stagger is-shown">
          <p className="eyebrow t-stagger-line">{info.plan}</p>
          <h1 className="font-display text-[28px] font-bold tracking-tight mt-1 t-stagger-line t-stagger-line--2">Hey, {firstName}</h1>
          <p className="text-xs text-brand-muted mt-1 max-w-[230px] t-stagger-line t-stagger-line--3">{info.tagline}</p>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <button onClick={onToggleTheme} aria-pressed={dark} aria-label="Toggle dark mode" className="w-11 h-11 rounded-full btn-ghost flex items-center justify-center">
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button onClick={onBell} className="relative w-11 h-11 rounded-full btn-ghost flex items-center justify-center" aria-label="Notifications">
            <Bell className="h-5 w-5" />
            {unread > 0 && <span key={unread} className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-coral text-white text-[10px] font-bold flex items-center justify-center t-badge-pop">{unread}</span>}
          </button>
        </div>
      </div>

      {showTourCard && (
        <div className="card-tint p-4 flex items-center gap-3 fade-up">
          
          <div className="flex-1"><p className="text-sm font-bold">New here?</p><p className="text-[11px] text-brand-muted">A 1 minute tour shows what each tab does.</p></div>
          <button onClick={onOpenTour} className="btn-primary rounded-full px-3.5 py-2 text-[11px] font-bold">Show me</button>
          <button onClick={onDismissTour} className="text-[11px] text-brand-muted font-semibold px-1">Hide</button>
        </div>
      )}

      {/* Hero: what is left, plus the net flow view */}
      <div className="hero-card p-6 space-y-3 fade-up fade-up-1">
        <div className="flex justify-between items-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/65">Left to spend this month</p>
          <p className="text-[11px] text-white/55">{new Date().toLocaleDateString("en-AE", { month: "short", year: "numeric" })}</p>
        </div>
        {f.income <= 0 ? (
          <div className="space-y-2">
            <h2 className="font-display text-2xl leading-tight font-extrabold tracking-tight">Add your income to see what is left</h2>
            <p className="text-[11px] text-white/70">There is no {info.incomeLabel.toLowerCase()} on file, so I cannot work out what is left to spend. Add it in Profile.</p>
          </div>
        ) : (<>
        <h2 className="font-display text-[44px] leading-none font-extrabold tracking-tight"><span className="text-xl font-bold text-white/70 mr-1.5">AED</span><Digits value={Math.round(f.safeLeft)} /></h2>
        <p className="text-[11px] text-white/70">After rent ({aed(f.rentMonthly)}/month){f.remittance ? " and money sent home" : ""}. {f.safeLeft > 0 ? `About ${aed(f.dailySafe)} a day.` : "You are over for this month."}</p>
        <div className="pt-1">
          <Progress pct={Math.min(100, (f.spentTotal / Math.max(1, f.statedIncome)) * 100)} over={f.spentTotal > f.statedIncome} />
          <div className="flex justify-between text-[10px] text-white/55 mt-1.5"><span>{Math.round((f.spentTotal / Math.max(1, f.statedIncome)) * 100)}% of {info.incomeLabel.toLowerCase()} spent</span><span>{monthLabel(f.month)}</span></div>
        </div>
        </>)}
        <div className="grid grid-cols-3 gap-2 pt-3 mt-1 border-t border-white/15 text-xs">
          <div><p className="text-white/55">{info.incomeLabel.split(" ").pop()}</p><p className="font-bold text-[#30D158]">{aed(f.statedIncome)}</p></div>
          <div><p className="text-white/55">Spent</p><p className="font-bold text-[#0476D0]">{aed(f.spentTotal)}</p></div>
          <div className="text-right"><p className="text-white/55">Net flow</p><p className="font-bold">{netFlow < 0 ? "-" : ""}{aed(Math.abs(netFlow))}</p></div>
        </div>
      </div>

      <button onClick={onGoChat} className="card w-full p-4 flex items-center gap-3.5 text-left fade-up fade-up-2">
        <span className="w-11 h-11 rounded-2xl bg-brand-bright flex items-center justify-center shrink-0"><Sparkles className="h-5 w-5 text-white" /></span>
        <span className="min-w-0"><span className="block text-sm font-bold">Ask anything...</span><span className="block text-[11px] text-brand-muted truncate">Get insights, track spending, and roast my habits</span></span>
        <ChevronRight className="h-4 w-4 text-brand-muted ml-auto shrink-0" />
      </button>

      <div className="grid grid-cols-2 gap-3 fade-up fade-up-2">
        <button onClick={onGoLedger} className="btn-primary rounded-2xl py-3.5 text-xs font-bold flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" />Add transaction</button>
        <button onClick={onGoLedger} className="btn-ghost rounded-2xl py-3.5 text-xs font-bold flex items-center justify-center gap-1.5"><Upload className="h-4 w-4" />Import statement</button>
      </div>

      {/* Can I afford this: same code the chat uses */}
      <div className="card p-4 space-y-3 fade-up fade-up-2">
        <div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-brand-mid" /><p className="text-sm font-bold">Can I afford this?</p></div>
        <div className="flex gap-2">
          <input value={q} onChange={e => { setQ(e.target.value); setRes(null); }} onKeyDown={e => e.key === "Enter" && check()} inputMode="decimal" placeholder="Amount in AED, e.g. 2500" className="flex-1 input-soft rounded-full px-4 py-3 text-sm" />
          <button onClick={check} disabled={!extractAmount(q)} className="btn-primary rounded-full px-5 text-xs font-bold">Check</button>
        </div>
        {res && (
          <div className={`scale-in rounded-2xl p-3.5 text-xs leading-relaxed ${res.verdict === "yes" ? "bg-[rgba(48,209,88,0.14)]" : res.verdict === "tight" ? "bg-[rgba(255,159,10,0.16)]" : "bg-[rgba(4,118,208,0.12)]"}`}>
            <p className="font-bold text-sm flex items-center gap-1.5">{res.verdict === "yes" ? <Check className="h-4 w-4 text-brand-mid" /> : <AlertTriangle className="h-4 w-4 text-brand-coral" />}{res.headline}</p>
            <p className="mt-1 text-brand-ink/80">{res.detail}{res.cheque ? " " + res.cheque : ""}</p>
          </div>
        )}
      </div>

      {/* Nudges */}
      {tips.length > 0 && (
        <div className="space-y-2 fade-up fade-up-3">
          <p className="eyebrow">For you</p>
          {tips.map((n, i) => (
            <div key={i} className={`card p-3.5 flex items-start gap-3 ${n.tone === "warn" ? "!border-[rgba(4,118,208,0.35)]" : ""}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${n.tone === "warn" ? "bg-[rgba(4,118,208,0.12)]" : n.tone === "good" ? "bg-[rgba(48,209,88,0.14)]" : "bg-brand-lilac"}`}>
                {n.tone === "warn" ? <AlertTriangle className="h-4 w-4 text-brand-coral" /> : n.tone === "good" ? <ShieldCheck className="h-4 w-4 text-[#30D158]" /> : <Sparkles className="h-4 w-4 text-[#BF5AF2]" />}
              </div>
              <p className="text-xs leading-snug pt-1.5">{n.text}</p>
            </div>
          ))}
        </div>
      )}

      {/* Rent */}
      <div className="card p-4 fade-up fade-up-3">
        <div className="flex items-center gap-2 mb-3"><CalendarClock className="h-4 w-4 text-brand-gold" /><p className="text-sm font-bold">Rent</p></div>
        {rent.hasRent ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-brand-mist border border-brand-line p-2.5"><p className="text-[10px] text-brand-muted">Per month</p><p className="font-display font-extrabold text-sm">{aed(rent.monthly)}</p></div>
              <div className="rounded-2xl bg-brand-mist border border-brand-line p-2.5"><p className="text-[10px] text-brand-muted">Each cheque</p><p className="font-display font-extrabold text-sm">{aed(rent.perCheque)}</p></div>
              <div className="rounded-2xl bg-brand-peach p-2.5"><p className="text-[10px] text-brand-muted">Next in</p><p className="font-display font-extrabold text-sm">{rent.daysToNext}d</p></div>
            </div>
            <p className="text-[11px] text-brand-muted">{rent.cheques} cheque{rent.cheques > 1 ? "s" : ""} a year for {aed(rent.annual)}. Next due {rent.nextDue}{rent.estimated ? " (estimated, set the date in Profile)" : ""}.</p>
          </div>
        ) : <p className="text-xs text-brand-muted">No rent saved. Add it in Profile if you pay any.</p>}
      </div>

      {/* Real spending picture */}
      <div className="space-y-3 fade-up fade-up-4">
        <div className="flex items-center justify-between"><p className="eyebrow">Where your money went</p>{f.hasData && <span className="text-[10px] font-semibold text-brand-muted">{monthLabel(f.month)}</span>}</div>
        {f.hasData ? (
          <div className="card p-4 space-y-3.5">
            {f.categories.slice(0, 7).map(c => (
              <div key={c.category} className="flex items-center gap-3 py-1">
                <CategoryIcon category={c.category} color={CATEGORY_COLOR[c.category] || "#2C2C2E"} box={36} size={16} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{c.category}</p>
                  <p className="text-[11px] text-brand-muted">{aed(c.total)}</p>
                </div>
                <Ring pct={c.planned ? Math.min(100, (c.total / Math.max(1, c.planned)) * 100) : (c.total / maxCat) * 100} size={40} color={c.over !== undefined && c.over >= 0.2 ? "#0476D0" : "#30D158"} />
              </div>
            ))}
            {f.topMerchants.length > 0 && (
              <div className="pt-2 border-t border-brand-line">
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted mb-2">Top merchants</p>
                <div className="flex flex-wrap gap-1.5">{f.topMerchants.map(m => <span key={m.merchant} className="chip px-2.5 py-1 text-[11px] font-semibold">{m.merchant} · {fmt(m.total)}</span>)}</div>
              </div>
            )}
          </div>
        ) : (
          <EmptyState icon={<Receipt className="h-8 w-8" strokeWidth={1.5} />} title="Nothing to show yet" body="Upload a bank statement or paste a bank SMS and your real spending shows up here, sorted into categories." action={<button onClick={onGoLedger} className="btn-primary rounded-full px-5 py-2.5 text-xs font-bold">Add my first statement</button>} />
        )}
      </div>

      {/* Coming up */}
      {soon.length > 0 && (
        <div className="space-y-2 fade-up">
          <p className="eyebrow">Coming up</p>
          <div className="card divide-y divide-brand-line">
            {soon.map((u, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-3 text-xs"><span className="font-semibold">{u.label}</span><span className="text-brand-muted">{u.days === 0 ? "Today" : u.days === 1 ? "Tomorrow" : `in ${u.days} days`} · <b className="text-brand-ink">{aed(u.amount)}</b></span></div>
            ))}
          </div>
        </div>
      )}

      {/* Goals */}
      <div className="space-y-2 fade-up">
        <div className="flex items-center justify-between"><p className="eyebrow">Goals</p><button onClick={onGoGoals} className="text-[11px] font-bold text-brand-mid flex items-center">Manage<ChevronRight className="h-3.5 w-3.5" /></button></div>
        {goals.length === 0 ? (
          <button onClick={onGoGoals} className="w-full card-tint p-4 flex items-center gap-3 text-left"><Target className="h-6 w-6 text-brand-bright shrink-0" strokeWidth={1.8} /><span><span className="block text-sm font-bold">Set your first goal</span><span className="block text-[11px] text-brand-muted">A trip, a laptop, an emergency fund. We will coach you there.</span></span></button>
        ) : goals.slice(0, 3).map(g => {
          const left = Math.max(0, g.target - g.saved);
          const months = monthlySave > 0 ? Math.ceil(left / monthlySave) : null;
          return (
            <div key={g.name} className="card p-4 space-y-2">
              <div className="flex justify-between text-xs"><span className="font-bold flex items-center gap-1.5"><GoalIcon value={g.emoji || "target"} size={12} box={22} />{g.name}</span><span className="text-brand-muted">{aed(g.saved)} / {aed(g.target)}</span></div>
              <Progress pct={g.target ? (g.saved / g.target) * 100 : 0} />
              <p className="text-[11px] text-brand-muted">{left === 0 ? "Goal reached. Well done." : months ? `Putting aside ${aed(monthlySave)} a month gets you there in about ${months} month${months > 1 ? "s" : ""}.` : "Free up some room this month to start saving toward this."}</p>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between card p-4 fade-up">
        <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-2xl bg-brand-foam flex items-center justify-center"><TrendingDown className="h-5 w-5 text-brand-mid" /></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">Habibi score</p><p className="font-display text-xl font-extrabold">{score}<span className="text-xs text-brand-muted">/100</span></p></div></div>
        <p className="text-[11px] text-brand-muted max-w-[150px] text-right">Based on what is left after rent, and categories over plan.</p>
      </div>
    </div>
  );
}

