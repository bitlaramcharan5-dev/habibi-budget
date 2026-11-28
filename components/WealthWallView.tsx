"use client";

import { UserProfile } from "@/lib/agents";
import { Landmark, TrendingUp, Gem, ShieldPlus } from "lucide-react";

export default function WealthWallView({ userProfile }: { userProfile: UserProfile }) {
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
            <p className="font-display text-3xl font-bold tracking-tight gold-text">AED 312.45 <span className="text-xs text-zinc-500">/ gram</span></p>
            <p className="text-[10px] text-zinc-500 mt-1">Updates live via local physical Souk indexation</p>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-xl text-xs font-bold text-emerald-400">
            +1.42% Today
          </div>
        </div>
      </div>

      {/* Saving Goals Trackers */}
      <div className="space-y-3">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">Active Saving Sprints</h3>
        <div className="glass p-5 rounded-3xl space-y-3">
          <div className="flex justify-between text-xs">
            <span className="font-bold">Next Flight Home</span>
            <span className="text-zinc-500">AED 1,500 / AED 3,000</span>
          </div>
          <div className="w-full bg-white/[0.06] rounded-full h-1.5">
            <div className="h-1.5 rounded-full bg-gradient-to-r from-[#f3dd9d] via-[#d9b45b] to-[#a9822f]" style={{ width: "50%" }}></div>
          </div>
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
