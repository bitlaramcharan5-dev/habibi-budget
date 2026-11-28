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
    <div className="p-4 space-y-6 bg-black text-white max-w-md mx-auto min-h-screen">
      <div className="flex justify-between items-center">
        <div>
          <span className="text-xs text-zinc-500 uppercase tracking-widest font-bold">Salam,</span>
          <h1 className="text-xl font-black">{profile.full_name}</h1>
        </div>
        <span className="bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] px-3 py-1 rounded-full font-bold">
          {profile.tier} TIER
        </span>
      </div>

      <div className="bg-zinc-950 border border-zinc-900 p-6 rounded-3xl space-y-2 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-5">
          <TrendingUp className="w-24 h-24" />
        </div>
        <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider">Net Cash Balance</p>
        <h2 className="text-4xl font-black tracking-tight text-white">
          AED {netFlow.toLocaleString()}
        </h2>
        <div className="flex justify-between pt-4 border-t border-zinc-900 text-xs">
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

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-zinc-950 border border-zinc-900 p-4 rounded-2xl flex items-center space-x-3">
          <Award className="text-emerald-500 h-6 w-6 shrink-0" />
          <div>
            <p className="text-[10px] text-zinc-500 uppercase font-semibold">Habibi Score</p>
            <p className="text-lg font-bold">{profile.habibi_score}/100</p>
          </div>
        </div>
        <div className="bg-zinc-950 border border-zinc-900 p-4 rounded-2xl flex items-center space-x-3">
          <Hourglass className="text-amber-500 h-6 w-6 shrink-0" />
          <div>
            <p className="text-[10px] text-zinc-500 uppercase font-semibold">Next Rent</p>
            <p className="text-lg font-bold">{rent.main}</p>
            <p className="text-[10px] text-zinc-500">{rent.sub}</p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-500">Auto Stress Indicators</h3>
        <div className="bg-zinc-950 border border-zinc-900 p-4 rounded-2xl flex items-center space-x-3">
          {netFlow < profile.salary_aed * 0.2 ? (
            <>
              <AlertTriangle className="text-rose-500 h-6 w-6" />
              <p className="text-xs text-rose-300">Urgent: Net balance critical! Savage Habibi Mode enabled automatically.</p>
            </>
          ) : (
            <>
              <ShieldCheck className="text-emerald-500 h-6 w-6" />
              <p className="text-xs text-zinc-400">Secure: Cash reserves are within standard thresholds. Mashallah!</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
