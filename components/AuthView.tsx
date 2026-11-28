"use client";

import { useState } from "react";
import { signInWithGoogle, isSupabaseConfigured } from "@/lib/supabase";
import { demoStore } from "@/lib/storage";

export default function AuthView({ onDemo }: { onDemo: () => void }) {
  const [error, setError] = useState("");

  const handleGoogle = async () => {
    const err = await signInWithGoogle();
    if (err) setError(err.message);
  };

  return (
    <div className="flex flex-col h-screen bg-[#050505] text-white items-center justify-center p-6 max-w-md mx-auto relative overflow-hidden">
      {/* ambient glow */}
      <div className="absolute inset-0 palm-glow pointer-events-none" />

      <div className="text-center space-y-3 fade-up relative">
        <div className="mx-auto w-20 h-20 rounded-3xl gold-ring glow-gold flex items-center justify-center">
          <img src="/logo.png" alt="Habibi Budget" className="w-12 h-12 rounded-xl" />
        </div>
        <h1 className="font-display text-4xl font-bold tracking-tight shimmer-text pt-2">Habibi Budget</h1>
        <p className="text-xs text-zinc-400 tracking-wide">Track spending. Get roasted. Build wealth. Yalla.</p>
      </div>

      <div className="w-full space-y-3 fade-up fade-up-2 relative mt-10">
        {isSupabaseConfigured ? (
          <button
            onClick={handleGoogle}
            className="w-full btn-gold py-3.5 rounded-2xl text-sm font-bold"
          >
            Continue with Google
          </button>
        ) : (
          <>
            <div className="glass rounded-2xl p-3.5 text-[11px] text-amber-200/90">
              Supabase is not configured on this deployment, so accounts are off. You can still try the full app in demo mode - data stays on this device only.
            </div>
            <button
              onClick={() => { demoStore.enableDemo(); onDemo(); }}
              className="w-full btn-gold py-3.5 rounded-2xl text-sm font-bold"
            >
              Try Demo Mode
            </button>
          </>
        )}

        {isSupabaseConfigured && (
          <button
            onClick={() => { demoStore.enableDemo(); onDemo(); }}
            className="w-full glass py-3 rounded-2xl text-xs font-semibold text-zinc-300 hover:bg-white/[0.07] transition"
          >
            or try demo mode first
          </button>
        )}

        {error && <p className="text-xs text-rose-400 text-center">{error}</p>}
      </div>

      <p className="absolute bottom-6 text-[10px] text-zinc-600 tracking-[0.3em] uppercase fade-up fade-up-3">Dubai · UAE</p>
    </div>
  );
}
