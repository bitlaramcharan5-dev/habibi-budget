"use client";

import { TrendingUp, Award, Hourglass, AlertTriangle, ShieldCheck } from "lucide-react";

interface Profile {
  full_name: string;
  salary_aed: number;
  tier: string;
  habibi_score: number;
  rent_amount: number;
  rent_cheques?: number;
}

// Signed-amount tolerant: credits are positive rows in a money-in category;
// everything else counts as spend by absolute value either way.
const CREDIT_CATEGORY = /salary|income|refund|deposit|credited/i;
const isCredit = (t: any) => Number(t.amount) > 0 && CREDIT_CATEGORY.test(String(t.category || ""));

function nextRent(rentAmount: number, cheques?: number): { main: string; sub: string } {
  if (!rentAmount) return { main: "Not set", sub: "Add housing in onboarding" };
  const n = cheques && cheques > 0 ? cheques : 1;
  const step = 12 / n;
  const now = new Date();
  let due: Date | null = null;
  for (let k = 0; k < n; k++) {
    const d = new Date(now.getFullYear(), k * step, 1);
    if (d.getTime() > now.getTime()) { due = d; break; }
  }
  if (!due) due = new Date(now.getFullYear() + 1, 0, 1);
  const days = Math.ceil((due.getTime() - now.getTime()) / 86400000);
  const per = Math.round(rentAmount / n).toLocaleString();
  const dateStr = due.toLocaleDateString("en-AE", { day: "numeric", month: "short" });
  return { main: `${days}d`, sub: `${dateStr} · AED ${per} cheque` };
}

export default function DashboardView({ profile, transactions }: { profile: Profile; transactions: any[] }) {
  const totalSpend = transactions.reduce((acc, t) => acc + (isCredit(t) ? 0 : Math.abs(Number(t.amount) || 0)), 0);
  const creditTotal = transactions.reduce((acc, t) => acc + (isCredit(t) ? Number(t.amount) : 0), 0);
  const netFlow = profile.salary_aed + creditTotal - totalSpend;
  const rent = nextRent(profile.rent_amount, profile.rent_cheques);

  return (
    <div className="p-4 space-y-5 bg-[#050505] text-white max-w-md mx-auto min-h-screen">
      <div className="flex justify-between items-center fade-up">
        <div>
          <span className="text-[11px] text-zinc-500 uppercase tracking-[0.25em] font-semibold">Salam,</span>
          <h1 className="font-display text-2xl font-bold tracking-tight">{profile.full_name}</h1>
        </div>
        <span className="glass gold-text text-[10px] px-3 py-1.5 rounded-full font-bold tracking-wider">
          {profile.tier} TIER
        </span>
      </div>

      <div className="gold-ring glow-gold p-6 rounded-[28px] space-y-2 relative overflow-hidden fade-up fade-up-1">
        <div className="absolute top-0 right-0 p-4 opacity-[0.06]">
          <TrendingUp className="w-24 h-24" />
        </div>
        <p className="text-zinc-500 text-[11px] font-semibold uppercase tracking-[0.2em]">Net Cash Balance</p>
        <h2 className="font-display text-[42px] leading-none font-bold tracking-tight gold-text">
          AED {netFlow.toLocaleString()}
        </h2>
        <div className="flex justify-between pt-4 mt-2 border-t border-white/[0.07] text-xs">
          <div>
            <p className="text-zinc-500">Income</p>
            <p className="font-bold text-emerald-400">AED {profile.salary_aed.toLocaleString()}</p>
          </div>
          <div className="text-right">
            <p className="text-zinc-500">Spend Logs</p>
            <p className="font-bold text-rose-400">AED {totalSpend.toLocaleString()}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 fade-up fade-up-2">
        <div className="glass p-4 rounded-3xl flex items-center space-x-3">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <Award className="text-emerald-400 h-[18px] w-[18px]" />
          </div>
          <div>
            <p className="text-[9px] text-zinc-500 uppercase font-semibold tracking-wider">Habibi Score</p>
            <p className="font-display text-lg font-bold">{profile.habibi_score}<span className="text-zinc-600 text-xs">/100</span></p>
          </div>
        </div>
        <div className="glass p-4 rounded-3xl flex items-center space-x-3">
          <div className="w-9 h-9 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
            <Hourglass className="text-amber-400 h-[18px] w-[18px]" />
          </div>
          <div>
            <p className="text-[9px] text-zinc-500 uppercase font-semibold tracking-wider">Next Rent</p>
            <p className="font-display text-lg font-bold">{rent.main}</p>
            <p className="text-[9px] text-zinc-500">{rent.sub}</p>
          </div>
        </div>
      </div>

      <div className="space-y-3 fade-up fade-up-3">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">Auto Stress Indicators</h3>
        <div className="glass p-4 rounded-3xl flex items-center space-x-3">
          {netFlow < profile.salary_aed * 0.2 ? (
            <>
              <div className="w-9 h-9 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="text-rose-400 h-[18px] w-[18px]" />
              </div>
              <p className="text-xs text-rose-300">Urgent: Net balance critical! Savage Habibi Mode enabled automatically.</p>
            </>
          ) : (
            <>
              <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <ShieldCheck className="text-emerald-400 h-[18px] w-[18px]" />
              </div>
              <p className="text-xs text-zinc-400">Secure: Cash reserves are within standard thresholds. Mashallah!</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
