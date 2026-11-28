"use client";

import { useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { demoStore } from "@/lib/storage";

export default function AuthView({ onDemo }: { onDemo: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    setError("");
    const em = email.trim();
    if (!em || !em.includes("@")) { setError("Enter a valid email address."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setLoading(true);
    try {
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({ email: em, password });
        if (err) setError(err.message === "Invalid login credentials" ? "Wrong email or password." : err.message);
      } else {
        const { data, error: err } = await supabase.auth.signUp({ email: em, password });
        if (err) {
          setError(err.message);
        } else if (!data.session) {
          setError("Account created. Ask the admin to enable instant sign-in, or check your email to confirm, then sign in.");
        }
        // when a session exists, onAuthStateChange in page.tsx takes over and onboarding begins
      }
    } catch (e: any) {
      setError(e?.message || "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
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
          <>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full glass rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-[#d9b45b]/60 placeholder-zinc-600 transition"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
              className="w-full glass rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-[#d9b45b]/60 placeholder-zinc-600 transition"
            />
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="w-full btn-gold py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center"
            >
              {loading ? (
                <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
              ) : mode === "signin" ? "Sign In" : "Create Account"}
            </button>
            <button
              onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}
              className="w-full text-[11px] text-zinc-500 hover:text-zinc-300 transition"
            >
              {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
            </button>
          </>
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
