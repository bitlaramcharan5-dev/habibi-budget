"use client";

import { TrendingUp, Award, Hourglass, AlertTriangle, ShieldCheck, Plus, Upload } from "lucide-react";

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

export default function DashboardView({ profile, transactions, onGoLedger }: { profile: Profile; transactions: any[]; onGoLedger?: () => void }) {
  const totalSpend = transactions.reduce((acc, t) => acc + (isCredit(t) ? 0 : Math.abs(Number(t.amount) || 0)), 0);
  const creditTotal = transactions.reduce((acc, t) => acc + (isCredit(t) ? Number(t.amount) : 0), 0);
  const netFlow = profile.salary_aed + creditTotal - totalSpend;
  const rent = nextRent(profile.rent_amount, profile.rent_cheques);
  const firstName = (profile.full_name || "Habibi").split(" ")[0];

  return (
    <div className="p-4 space-y-5 max-w-md mx-auto">
      {/* Header, Mexlo style */}
      <div className="flex justify-between items-start fade-up pt-1">
        <div>
          <p className="eyebrow">Your money, a little clearer</p>
          <h1 className="font-display text-[28px] font-bold tracking-tight text-brand-ink mt-1">Hey, {firstName}</h1>
          <p className="text-xs text-brand-muted mt-1">Small steps today. More barakah tomorrow.</p>
        </div>
        <span className="chip text-[10px] px-3 py-1.5 font-bold tracking-wider mt-2">
          {profile.tier} TIER
        </span>
      </div>

      {/* Dark green hero card */}
      <div className="hero-card p-6 space-y-2 relative overflow-hidden fade-up fade-up-1">
        <div className="absolute top-0 right-0 p-4 opacity-[0.08]">
          <TrendingUp className="w-24 h-24" />
        </div>
        <div className="flex justify-between items-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">Net Cash Balance</p>
          <p className="text-[11px] text-white/40">{new Date().toLocaleDateString("en-AE", { month: "short", year: "numeric" })}</p>
        </div>
        <h2 className="font-display text-[42px] leading-none font-bold tracking-tight">
          AED {netFlow.toLocaleString()}
        </h2>
        <p className="text-[11px] text-white/50">Income minus spending. Not your bank balance.</p>
        <div className="flex justify-between pt-4 mt-2 border-t border-white/15 text-xs">
          <div>
            <p className="text-white/50">Recorded income</p>
            <p className="font-bold text-[#8FDCAE]">AED {profile.salary_aed.toLocaleString()}</p>
          </div>
          <div className="text-right">
            <p className="text-white/50">Recorded spending</p>
            <p className="font-bold text-[#FFB4B4]">AED {totalSpend.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3 fade-up fade-up-2">
        <button onClick={onGoLedger} className="btn-primary rounded-2xl py-3 text-xs font-bold flex items-center justify-center space-x-1.5">
          <Plus className="h-4 w-4" />
          <span>Add transaction</span>
        </button>
        <button onClick={onGoLedger} className="btn-ghost rounded-2xl py-3 text-xs font-bold flex items-center justify-center space-x-1.5">
          <Upload className="h-4 w-4" />
          <span>Import statement</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 fade-up fade-up-2">
        <div className="card p-4 flex items-center space-x-3">
          <div className="w-9 h-9 rounded-2xl bg-brand-foam flex items-center justify-center shrink-0">
            <Award className="text-brand-mid h-[18px] w-[18px]" />
          </div>
          <div>
            <p className="text-[9px] text-brand-muted uppercase font-semibold tracking-wider">Habibi Score</p>
            <p className="font-display text-lg font-bold text-brand-ink">{profile.habibi_score}<span className="text-brand-muted text-xs">/100</span></p>
          </div>
        </div>
        <div className="card p-4 flex items-center space-x-3">
          <div className="w-9 h-9 rounded-2xl bg-brand-foam flex items-center justify-center shrink-0">
            <Hourglass className="text-brand-gold h-[18px] w-[18px]" />
          </div>
          <div>
            <p className="text-[9px] text-brand-muted uppercase font-semibold tracking-wider">Next Rent</p>
            <p className="font-display text-lg font-bold text-brand-ink">{rent.main}</p>
            <p className="text-[9px] text-brand-muted">{rent.sub}</p>
          </div>
        </div>
      </div>

      <div className="space-y-3 fade-up fade-up-3">
        <p className="eyebrow">Auto stress indicators</p>
        <div className="card p-4 flex items-center space-x-3">
          {netFlow < profile.salary_aed * 0.2 ? (
            <>
              <div className="w-9 h-9 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="text-rose-500 h-[18px] w-[18px]" />
              </div>
              <p className="text-xs text-rose-600">Urgent: Net balance critical! Savage Habibi Mode enabled automatically.</p>
            </>
          ) : (
            <>
              <div className="w-9 h-9 rounded-2xl bg-brand-foam flex items-center justify-center shrink-0">
                <ShieldCheck className="text-brand-mid h-[18px] w-[18px]" />
              </div>
              <p className="text-xs text-brand-muted">Secure: Cash reserves are within standard thresholds. Mashallah!</p>
            </>
          )}
        </div>
      </div>

      {/* Meet your money bestie card */}
      <div className="card p-5 flex items-center justify-between fade-up fade-up-4">
        <div className="space-y-1.5">
          <p className="eyebrow">Meet your money bestie</p>
          <p className="font-display text-lg font-bold text-brand-ink leading-snug">No judgment.<br />Just a better plan.</p>
          <p className="text-[11px] text-brand-muted leading-relaxed">Ask anything. Get answers grounded in your records.</p>
        </div>
        <div className="flex flex-col items-center space-y-2 shrink-0">
          <div className="orb w-16 h-16 rounded-full flex items-center justify-center"><img src="/logo.png" alt="Habibi" className="w-9 h-9 rounded-lg" /></div>
        </div>
      </div>
    </div>
  );
}
