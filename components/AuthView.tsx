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
    <div className="flex flex-col h-screen bg-black text-white items-center justify-center p-6 max-w-md mx-auto space-y-6">
      <div className="text-center space-y-2">
        <p className="text-5xl">🌴</p>
        <h1 className="text-2xl font-black tracking-tight">Habibi Budget</h1>
        <p className="text-xs text-zinc-500">Track spending. Get roasted. Build wealth. Yalla.</p>
      </div>

      {isSupabaseConfigured ? (
        <button
          onClick={handleGoogle}
          className="w-full bg-emerald-600 hover:bg-emerald-500 py-3 rounded-xl text-sm font-bold transition"
        >
          Continue with Google
        </button>
      ) : (
        <div className="w-full space-y-3">
          <div className="bg-amber-950/40 border border-amber-900 rounded-xl p-3 text-[11px] text-amber-300">
            Supabase is not configured on this deployment, so accounts are off. You can still try the full app in demo mode - data stays on this device only.
          </div>
          <button
            onClick={() => { demoStore.enableDemo(); onDemo(); }}
            className="w-full bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 py-3 rounded-xl text-sm font-bold transition"
          >
            Try Demo Mode
          </button>
        </div>
      )}

      {isSupabaseConfigured && (
        <button
          onClick={() => { demoStore.enableDemo(); onDemo(); }}
          className="text-[11px] text-zinc-500 underline underline-offset-2"
        >
          or try demo mode first
        </button>
      )}

      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
