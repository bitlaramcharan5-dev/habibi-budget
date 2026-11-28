"use client";

import { UserProfile } from "@/lib/agents";
import { Landmark, TrendingUp, Gem, ShieldPlus } from "lucide-react";

export default function WealthWallView({ userProfile }: { userProfile: UserProfile }) {
  return (
    <div className="p-4 space-y-6 max-w-md mx-auto bg-black text-white min-h-screen">
      <div>
        <span className="text-xs text-zinc-500 uppercase font-bold tracking-widest">Al-Majd</span>
        <h1 className="text-xl font-black">The Wealth Wall</h1>
      </div>

      {/* Gold Tracker Widget */}
      <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Gem className="text-yellow-500 h-5 w-5" />
            <span className="text-xs font-bold text-zinc-400">Dubai Gold Souk Ticker</span>
          </div>
          <span className="text-[10px] bg-yellow-950 text-yellow-400 border border-yellow-800 px-2 py-0.5 rounded-full font-bold">24K Gold</span>
        </div>
        <div className="flex justify-between items-end">
          <div>
            <p className="text-2xl font-black tracking-tight">AED 312.45 <span className="text-xs text-zinc-500">/ gram</span></p>
            <p className="text-[10px] text-zinc-500 mt-1">Updates live via local physical Souk indexation</p>
          </div>
          <div className="bg-emerald-950 px-2.5 py-1 rounded-lg text-xs font-bold text-emerald-400">
            +1.42% Today
          </div>
        </div>
      </div>

      {/* Saving Goals Trackers */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">Active Saving Sprints</h3>
        <div className="bg-zinc-950 border border-zinc-900 p-5 rounded-2xl space-y-3">
          <div className="flex justify-between text-xs">
            <span className="font-bold">Next Flight Home</span>
            <span className="text-zinc-500">AED 1,500 / AED 3,000</span>
          </div>
          <div className="w-full bg-zinc-900 rounded-full h-2">
            <div className="bg-emerald-500 h-2 rounded-full" style={{ width: "50%" }}></div>
          </div>
        </div>
      </div>

      {/* Sheikh Investments Hub */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">Wealth Sheikh Suggestions</h3>
        <div className="bg-zinc-950 border border-zinc-900 p-5 rounded-2xl space-y-4">
          <div className="flex items-start space-x-3">
            <TrendingUp className="text-emerald-500 h-5 w-5 mt-1 shrink-0" />
            <div>
              <p className="text-xs font-bold">Passive Compound Allocations</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Automate small recurring transfers into local assets like Sarwa, or allocate directly into local DFM giants (DEWA, Salik) for quarterly dividend payouts.</p>
            </div>
          </div>
          <div className="flex items-start space-x-3 border-t border-zinc-900 pt-3">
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
