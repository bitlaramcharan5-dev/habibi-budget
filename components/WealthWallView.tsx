"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Target, Receipt, Coins } from "lucide-react";
import { Bill, aed } from "@/lib/finance";
import { Goal, extras } from "@/lib/extras";
import { Progress, EmptyState, Ring } from "@/components/ui";
import { GoalIcon, GOAL_CHOICES } from "./CategoryIcon";



export default function WealthWallView({ goals, bills, onGoals, onBills }: { goals: Goal[]; bills: Bill[]; onGoals: (g: Goal[]) => void; onBills: (b: Bill[]) => void }) {
  const [gName, setGName] = useState(""); const [gTarget, setGTarget] = useState(""); const [gSaved, setGSaved] = useState(""); const [gEmoji, setGEmoji] = useState("target");
  const [bName, setBName] = useState(""); const [bAmount, setBAmount] = useState(""); const [bDay, setBDay] = useState("1");
  const [add, setAdd] = useState<Record<number, string>>({});
  const [goldAed, setGoldAed] = useState<number | null>(null);

  useEffect(() => {
    let off = false;
    fetch("https://api.gold-api.com/price/XAU").then(r => r.json()).then(d => { const usd = Number(d?.price); if (!off && usd > 0) setGoldAed((usd * 3.6725) / 31.1035); }).catch(() => {});
    return () => { off = true; };
  }, []);

  const addGoal = () => {
    const t = Number(gTarget), s = Number(gSaved || 0);
    if (!gName.trim() || !(t > 0)) return;
    onGoals([...goals, { name: gName.trim(), target: t, saved: Math.max(0, s), emoji: gEmoji }]);
    setGName(""); setGTarget(""); setGSaved("");
  };
  const topUp = (i: number) => {
    const v = Number(add[i]); if (!(v > 0)) return;
    onGoals(goals.map((g, k) => k === i ? { ...g, saved: g.saved + v } : g)); setAdd({ ...add, [i]: "" });
  };
  const addBill = () => {
    const a = Number(bAmount), d = Math.min(28, Math.max(1, Number(bDay) || 1));
    if (!bName.trim() || !(a > 0)) return;
    onBills([...bills, { name: bName.trim(), amount: a, day: d }]); setBName(""); setBAmount("");
  };

  return (
    <div className="p-4 space-y-5 max-w-md mx-auto tab-enter">
      <div className="pt-1"><p className="eyebrow">Plan ahead</p><h1 className="font-display text-[28px] font-bold tracking-tight mt-1">Goals and bills</h1></div>

      <div className="space-y-3">
        <div className="flex items-center gap-2"><Target className="h-4 w-4 text-brand-mid" /><p className="font-display text-lg font-bold">Goals</p></div>
        {goals.length === 0 && <EmptyState icon={<Target className="h-8 w-8" strokeWidth={1.5} />} title="No goals yet" body="Pick something you want. We will show your progress and remind you to top it up." />}
        {goals.length > 0 && (
          <div className="card p-2 fade-up">
            <div className="flex justify-between items-baseline px-3 pt-2 pb-1">
              <p className="text-[11px] text-brand-muted">Total saved</p>
              <p className="font-display text-lg font-bold">{aed(goals.reduce((a, g) => a + Number(g.saved || 0), 0))}</p>
            </div>
            <div className="divide-y divide-brand-line">
              {goals.map((g, i) => (
                <div key={i} className="px-2.5 py-3 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <GoalIcon value={g.emoji || "target"} size={18} box={44} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold truncate">{g.name}</p>
                      <p className="text-[11px] text-brand-muted">{aed(g.saved)}/{aed(g.target)}</p>
                    </div>
                    <Ring pct={g.target ? (g.saved / g.target) * 100 : 0} />
                    <button onClick={() => onGoals(goals.filter((_, k) => k !== i))} className="text-brand-muted hover:text-brand-coral shrink-0" aria-label="Delete goal"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="flex gap-2"><input type="number" inputMode="decimal" value={add[i] || ""} onChange={e => setAdd({ ...add, [i]: e.target.value })} placeholder="Add savings, AED" className="flex-1 input-soft rounded-full px-4 py-2.5 text-xs" /><button onClick={() => topUp(i)} className="btn-primary rounded-full px-4 text-xs font-bold">Add</button></div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="card p-4 space-y-2.5">
          <p className="text-xs font-bold">New goal</p>
          <div className="flex gap-1.5 flex-wrap">{GOAL_CHOICES.map(({ key, Icon }) => <button key={key} onClick={() => setGEmoji(key)} className={`w-9 h-9 rounded-full flex items-center justify-center ${gEmoji === key ? "bg-brand-foam ring-2 ring-brand-bright text-brand-bright" : "bg-brand-mist text-brand-muted"}`}><Icon className="h-4 w-4" strokeWidth={1.8} /></button>)}</div>
          <input value={gName} onChange={e => setGName(e.target.value)} placeholder="What for? e.g. Trip home" className="w-full input-soft rounded-2xl px-4 py-3 text-sm" />
          <div className="flex gap-2"><input value={gTarget} onChange={e => setGTarget(e.target.value)} type="number" inputMode="decimal" placeholder="Target AED" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" /><input value={gSaved} onChange={e => setGSaved(e.target.value)} type="number" inputMode="decimal" placeholder="Saved so far" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" /></div>
          <button onClick={addGoal} className="w-full btn-primary rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" />Add goal</button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2"><Receipt className="h-4 w-4 text-brand-gold" /><p className="font-display text-lg font-bold">Bills and subscriptions</p></div>
        {bills.length === 0 && <EmptyState icon={<Receipt className="h-8 w-8" strokeWidth={1.5} />} title="No bills added" body="Add DEWA, mobile, Netflix, your gym. We remind you 3 days before each one." />}
        {bills.length > 0 && (
          <div className="card divide-y divide-brand-line">
            {bills.map((b, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-3"><div><p className="text-[13px] font-bold">{b.name}</p><p className="text-[11px] text-brand-muted">Every month on day {b.day}</p></div><div className="flex items-center gap-3"><span className="text-[13px] font-extrabold">{aed(b.amount)}</span><button onClick={() => onBills(bills.filter((_, k) => k !== i))} className="text-brand-muted hover:text-brand-coral" aria-label="Delete bill"><Trash2 className="h-4 w-4" /></button></div></div>
            ))}
          </div>
        )}
        <div className="card p-4 space-y-2.5">
          <p className="text-xs font-bold">Add a bill</p>
          <input value={bName} onChange={e => setBName(e.target.value)} placeholder="Name, e.g. DEWA or Netflix" className="w-full input-soft rounded-2xl px-4 py-3 text-sm" />
          <div className="flex gap-2"><input value={bAmount} onChange={e => setBAmount(e.target.value)} type="number" inputMode="decimal" placeholder="Amount AED" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" /><input value={bDay} onChange={e => setBDay(e.target.value)} type="number" min={1} max={28} placeholder="Day of month" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" /></div>
          <button onClick={addBill} className="w-full btn-ghost rounded-full py-3 text-xs font-bold flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" />Add bill</button>
        </div>
      </div>

      {goldAed && (
        <div className="card-tint p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-2xl bg-brand-foam flex items-center justify-center"><Coins className="h-5 w-5 text-brand-gold" /></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">Gold, 24K per gram</p><p className="font-display font-extrabold">{aed(goldAed)}</p></div><p className="ml-auto text-[10px] text-brand-muted max-w-[110px] text-right">Live price for reference only. Not advice.</p></div>
      )}
    </div>
  );
}

