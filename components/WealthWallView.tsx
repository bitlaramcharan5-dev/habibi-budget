"use client";

import { useEffect, useState } from "react";
import { UserProfile } from "@/lib/agents";
import { TrendingUp, Gem, ShieldPlus, Plus, Trash2 } from "lucide-react";

type Sprint = { name: string; target: number; saved: number };
const SPRINTS_KEY = "habibi_sprints";

function loadSprints(): Sprint[] {
  try {
    const raw = window.localStorage.getItem(SPRINTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export default function WealthWallView({ userProfile }: { userProfile: UserProfile }) {
  const [goldAed, setGoldAed] = useState<number | null>(null);
  const [goldLive, setGoldLive] = useState(false);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    setSprints(loadSprints());
    let cancelled = false;
    fetch("https://api.gold-api.com/price/XAU")
      .then(r => r.json())
      .then(d => {
        if (cancelled) return;
        const usdOz = Number(d?.price);
        if (usdOz > 0) {
          setGoldAed((usdOz * 3.6725) / 31.1035); // USD/oz -> AED/gram, 24K
          setGoldLive(true);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const persist = (list: Sprint[]) => {
    setSprints(list);
    window.localStorage.setItem(SPRINTS_KEY, JSON.stringify(list));
  };

  const addSprint = () => {
    const t = Number(target), s = Number(saved || 0);
    if (!name.trim() || !(t > 0)) return;
    persist([...sprints, { name: name.trim(), target: t, saved: Math.max(0, s) }]);
    setName(""); setTarget(""); setSaved("");
  };

  return (
    <div className="p-4 space-y-5 max-w-md mx-auto bg-[#050505] text-white min-h-screen">
      <div className="fade-up">
        <span className="text-[11px] text-zinc-500 uppercase font-semibold tracking-[0.25em]">Al-Majd</span>
        <h1 className="font-display text-2xl font-bold tracking-tight">The Wealth Wall</h1>
      </div>

      {/* Gold Tracker Widget */}
      <div className="gold-ring glow-gold rounded-[28px] p-5 space-y-4 fade-up fade-up-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Gem className="text-yellow-500 h-5 w-5" />
            <span className="text-xs font-bold text-zinc-400">Dubai Gold Souk Ticker</span>
          </div>
          <span className="text-[10px] glass gold-text px-2.5 py-1 rounded-full font-bold">24K Gold</span>
        </div>
        <div className="flex justify-between items-end">
          <div>
            <p className="font-display text-3xl font-bold tracking-tight gold-text">
              AED {goldAed ? goldAed.toFixed(2) : "312.45"} <span className="text-xs text-zinc-500">/ gram</span>
            </p>
            <p className="text-[10px] text-zinc-500 mt-1">
              {goldLive ? "Live spot price (XAU/USD) converted to AED per gram" : "Offline estimate - live price unavailable"}
            </p>
          </div>
          {goldLive && (
            <div className="bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-xl text-xs font-bold text-emerald-400">
              LIVE
            </div>
          )}
        </div>
      </div>

      {/* Saving Goals Trackers */}
      <div className="space-y-3">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">Active Saving Sprints</h3>
        {sprints.length === 0 && (
          <p className="text-[11px] text-zinc-500">No sprints yet. Add your first goal below.</p>
        )}
        {sprints.map((sp, i) => {
          const pct = Math.min(100, sp.target > 0 ? (sp.saved / sp.target) * 100 : 0);
          return (
            <div key={i} className="glass p-5 rounded-3xl space-y-3">
              <div className="flex justify-between text-xs items-center">
                <span className="font-bold">{sp.name}</span>
                <span className="text-zinc-500 flex items-center space-x-2">
                  <span>AED {sp.saved.toLocaleString()} / AED {sp.target.toLocaleString()}</span>
                  <button onClick={() => persist(sprints.filter((_, j) => j !== i))} className="text-zinc-600 hover:text-rose-400 transition">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
              <div className="w-full bg-white/[0.06] rounded-full h-1.5">
                <div className="h-1.5 rounded-full bg-gradient-to-r from-[#f3dd9d] via-[#d9b45b] to-[#a9822f]" style={{ width: `${pct}%` }}></div>
              </div>
              <div className="flex space-x-2">
                {[100, 500].map(amt => (
                  <button
                    key={amt}
                    onClick={() => persist(sprints.map((x, j) => j === i ? { ...x, saved: Math.min(x.target, x.saved + amt) } : x))}
                    className="text-[10px] glass px-2.5 py-1 rounded-full font-bold text-zinc-300 hover:bg-white/[0.07] transition"
                  >
                    + AED {amt}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <div className="glass p-4 rounded-3xl space-y-2">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Goal name (e.g., Next Flight Home)"
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2 text-xs outline-none focus:border-[#d9b45b]/50" />
          <div className="flex space-x-2">
            <input value={target} onChange={e => setTarget(e.target.value)} placeholder="Target AED" type="number"
              className="w-1/2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2 text-xs outline-none focus:border-[#d9b45b]/50" />
            <input value={saved} onChange={e => setSaved(e.target.value)} placeholder="Saved so far" type="number"
              className="w-1/2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2 text-xs outline-none focus:border-[#d9b45b]/50" />
          </div>
          <button onClick={addSprint} className="w-full btn-gold py-2 rounded-xl text-xs font-bold flex items-center justify-center space-x-1">
            <Plus className="h-3.5 w-3.5" /><span>Add Sprint</span>
          </button>
        </div>
      </div>

      {/* Sheikh Investments Hub */}
      <div className="space-y-3">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">Wealth Sheikh Suggestions</h3>
        <div className="glass p-5 rounded-3xl space-y-4">
          <div className="flex items-start space-x-3">
            <TrendingUp className="text-emerald-500 h-5 w-5 mt-1 shrink-0" />
            <div>
              <p className="text-xs font-bold">Passive Compound Allocations</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Automate small recurring transfers into local assets like Sarwa, or allocate directly into local DFM giants (DEWA, Salik) for quarterly dividend payouts.</p>
            </div>
          </div>
          <div className="flex items-start space-x-3 border-t border-white/[0.07] pt-3">
            <ShieldPlus className="text-emerald-500 h-5 w-5 mt-1 shrink-0" />
            <div>
              <p className="text-xs font-bold">Inshallah Emergency Buffer</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Your monthly goal is to lock away AED {((userProfile?.salary_aed || 15000) * 0.15).toLocaleString()} to build a bulletproof 3-month safety margin.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
