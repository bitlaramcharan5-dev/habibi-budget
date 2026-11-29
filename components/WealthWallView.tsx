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
    <div className="p-4 space-y-5 max-w-md mx-auto">
      <div className="fade-up pt-1">
        <p className="eyebrow">Al-Majd</p>
        <h1 className="font-display text-[26px] font-bold tracking-tight text-brand-ink mt-1">The Wealth Wall</h1>
      </div>

      {/* Gold Tracker Widget */}
      <div className="hero-card p-5 space-y-4 fade-up fade-up-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Gem className="text-brand-gold h-5 w-5" />
            <span className="text-xs font-bold text-white/70">Dubai Gold Souk Ticker</span>
          </div>
          <span className="text-[10px] bg-white/10 text-brand-gold px-2.5 py-1 rounded-full font-bold">24K Gold</span>
        </div>
        <div className="flex justify-between items-end">
          <div>
            <p className="font-display text-3xl font-bold tracking-tight text-brand-gold">
              AED {goldAed ? goldAed.toFixed(2) : "312.45"} <span className="text-xs text-white/50">/ gram</span>
            </p>
            <p className="text-[10px] text-white/50 mt-1">
              {goldLive ? "Live spot price (XAU/USD) converted to AED per gram" : "Offline estimate - live price unavailable"}
            </p>
          </div>
          {goldLive && (
            <div className="bg-[#8FDCAE]/15 border border-[#8FDCAE]/30 px-2.5 py-1 rounded-xl text-xs font-bold text-[#8FDCAE]">
              LIVE
            </div>
          )}
        </div>
      </div>

      {/* Saving Goals Trackers */}
      <div className="space-y-3">
        <p className="eyebrow">Active saving sprints</p>
        {sprints.length === 0 && (
          <p className="text-[11px] text-brand-muted">No sprints yet. Add your first goal below.</p>
        )}
        {sprints.map((sp, i) => {
          const pct = Math.min(100, sp.target > 0 ? (sp.saved / sp.target) * 100 : 0);
          return (
            <div key={i} className="card p-5 space-y-3">
              <div className="flex justify-between text-xs items-center">
                <span className="font-bold text-brand-ink">{sp.name}</span>
                <span className="text-brand-muted flex items-center space-x-2">
                  <span>AED {sp.saved.toLocaleString()} / AED {sp.target.toLocaleString()}</span>
                  <button onClick={() => persist(sprints.filter((_, j) => j !== i))} className="text-brand-muted hover:text-rose-500 transition">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
              <div className="w-full bg-brand-foam rounded-full h-1.5">
                <div className="h-1.5 rounded-full bg-gradient-to-r from-brand-bright to-brand-mid" style={{ width: `${pct}%` }}></div>
              </div>
              <div className="flex space-x-2">
                {[100, 500].map(amt => (
                  <button
                    key={amt}
                    onClick={() => persist(sprints.map((x, j) => j === i ? { ...x, saved: Math.min(x.target, x.saved + amt) } : x))}
                    className="text-[10px] chip px-2.5 py-1 font-bold"
                  >
                    + AED {amt}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <div className="card p-4 space-y-2">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Goal name (e.g., Next Flight Home)"
            className="w-full input-soft rounded-xl px-3 py-2 text-xs" />
          <div className="flex space-x-2">
            <input value={target} onChange={e => setTarget(e.target.value)} placeholder="Target AED" type="number"
              className="w-1/2 input-soft rounded-xl px-3 py-2 text-xs" />
            <input value={saved} onChange={e => setSaved(e.target.value)} placeholder="Saved so far" type="number"
              className="w-1/2 input-soft rounded-xl px-3 py-2 text-xs" />
          </div>
          <button onClick={addSprint} className="w-full btn-primary py-2 rounded-full text-xs font-bold flex items-center justify-center space-x-1">
            <Plus className="h-3.5 w-3.5" /><span>Add Sprint</span>
          </button>
        </div>
      </div>

      {/* Sheikh Investments Hub */}
      <div className="space-y-3">
        <p className="eyebrow">Wealth Sheikh suggestions</p>
        <div className="card p-5 space-y-4">
          <div className="flex items-start space-x-3">
            <TrendingUp className="text-brand-mid h-5 w-5 mt-1 shrink-0" />
            <div>
              <p className="text-xs font-bold text-brand-ink">Passive Compound Allocations</p>
              <p className="text-[11px] text-brand-muted mt-0.5">Automate small recurring transfers into local assets like Sarwa, or allocate directly into local DFM giants (DEWA, Salik) for quarterly dividend payouts.</p>
            </div>
          </div>
          <div className="flex items-start space-x-3 border-t border-brand-line pt-3">
            <ShieldPlus className="text-brand-mid h-5 w-5 mt-1 shrink-0" />
            <div>
              <p className="text-xs font-bold text-brand-ink">Inshallah Emergency Buffer</p>
              <p className="text-[11px] text-brand-muted mt-0.5">Your monthly goal is to lock away AED {((userProfile?.salary_aed || 15000) * 0.15).toLocaleString()} to build a bulletproof 3-month safety margin.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
