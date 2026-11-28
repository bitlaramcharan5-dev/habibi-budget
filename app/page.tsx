"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { demoStore } from "@/lib/storage";
import AuthView from "@/components/AuthView";
import OnboardingChat from "@/components/OnboardingChat";
import DashboardView from "@/components/DashboardView";
import ChatHubView from "@/components/ChatHubView";
import LedgerView from "@/components/LedgerView";
import WealthWallView from "@/components/WealthWallView";
import { LayoutDashboard, MessageSquareCode, Receipt, Landmark, LogOut } from "lucide-react";

type ActiveTab = "oasis" | "majlis" | "ledger" | "wealth";

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [insight, setInsight] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<ActiveTab>("oasis");

  const fetchData = useCallback(async () => {
    setLoading(true);
    if (!isSupabaseConfigured) {
      if (demoStore.isDemo()) {
        setDemoMode(true);
        setProfile(demoStore.loadProfile());
        setTransactions(demoStore.loadTransactions());
      } else {
        setNeedsAuth(true);
      }
      setLoading(false);
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (demoStore.isDemo()) {
        setDemoMode(true);
        setProfile(demoStore.loadProfile());
        setTransactions(demoStore.loadTransactions());
      } else {
        setNeedsAuth(true);
      }
      setLoading(false);
      return;
    }
    setNeedsAuth(false);
    setUserId(user.id);
    const { data: prof } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    if (prof) {
      setProfile(prof);
      const { data: txs } = await supabase.from("transactions").select("*").eq("user_id", user.id).order("date", { ascending: false });
      if (txs) setTransactions(txs);
    }
    setLoading(false);
  }, []);

  // Cleo-style spending insight banner, refreshed when transactions change
  useEffect(() => {
    if (!profile || transactions.length === 0) return;
    const total = transactions.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const key = `${transactions.length}-${Math.round(total)}`;
    try {
      const cached = JSON.parse(localStorage.getItem("habibi_insight") || "null");
      if (cached && cached.key === key) { setInsight(cached.text); return; }
    } catch (e) {}
    (async () => {
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: "In ONE sentence (max 20 words), give me one sharp insight about my recent spending. Just the insight, no greeting, no preamble.",
            history: [],
            activeAgent: "ANALYST",
            userProfile: profile,
            transactions: transactions.slice(0, 120)
          })
        });
        const data = await res.json();
        if (data.reply) {
          const text = data.reply.replace(/^[-*\s]+/, "").trim();
          setInsight(text);
          localStorage.setItem("habibi_insight", JSON.stringify({ key, text }));
        }
      } catch (e) {}
    })();
  }, [profile, transactions]);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    fetchData();
    if (isSupabaseConfigured) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(() => fetchData());
      return () => subscription.unsubscribe();
    }
  }, [fetchData]);

  const handleProfileComplete = async (profileData: any) => {
    if (demoMode) {
      demoStore.saveProfile(profileData);
      setProfile(profileData);
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const row = { id: user.id, ...profileData };
      await supabase.from("profiles").upsert(row);
      setProfile(row);
    }
  };

  const handleImportComplete = async (newTxs: any[]) => {
    const clean = newTxs
      .filter(t => t && t.merchant && typeof t.amount === "number" && t.date)
      .map(t => ({ merchant: String(t.merchant), amount: t.amount, category: String(t.category || "Other"), date: String(t.date) }));
    if (demoMode) {
      const merged = [...clean, ...transactions];
      demoStore.saveTransactions(merged);
      setTransactions(merged);
    } else if (userId && clean.length) {
      const rows = clean.map(t => ({ ...t, user_id: userId }));
      await supabase.from("transactions").insert(rows);
      setTransactions(prev => [...rows, ...prev]);
    } else {
      setTransactions(prev => [...clean, ...prev]);
    }
    setActiveTab("oasis");
  };

  const handleAddTransaction = async (tx: any) => {
    const clean = { merchant: String(tx.merchant), amount: tx.amount, category: String(tx.category || "Other"), date: String(tx.date) };
    if (demoMode) {
      const merged = [clean, ...transactions];
      demoStore.saveTransactions(merged);
      setTransactions(merged);
    } else if (userId) {
      const { data } = await supabase.from("transactions").insert({ ...clean, user_id: userId }).select();
      if (data && data[0]) setTransactions(prev => [data[0], ...prev]);
    } else {
      setTransactions(prev => [clean, ...prev]);
    }
  };

  const handleEditTransaction = async (index: number, tx: any) => {
    const clean = { merchant: String(tx.merchant), amount: tx.amount, category: String(tx.category || "Other"), date: String(tx.date) };
    const prev = transactions[index];
    const next = transactions.map((t, i) => (i === index ? { ...t, ...clean } : t));
    if (demoMode) {
      demoStore.saveTransactions(next);
      setTransactions(next);
    } else if (prev && prev.id) {
      await supabase.from("transactions").update(clean).eq("id", prev.id);
      setTransactions(next);
    } else {
      setTransactions(next);
    }
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    demoStore.clearDemo();
    setDemoMode(false);
    setProfile(null);
    setTransactions([]);
    setUserId(null);
    setNeedsAuth(true);
  };

  const handleDeleteTransaction = async (index: number) => {
    const tx = transactions[index];
    const next = transactions.filter((_, i) => i !== index);
    if (demoMode) {
      demoStore.saveTransactions(next);
      setTransactions(next);
    } else if (tx && tx.id) {
      await supabase.from("transactions").delete().eq("id", tx.id);
      setTransactions(next);
    } else {
      setTransactions(next);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-black items-center justify-center text-white">
        <span className="animate-spin h-6 w-6 border-2 border-emerald-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (needsAuth && !demoMode) {
    return <AuthView onDemo={() => { setNeedsAuth(false); setDemoMode(true); }} />;
  }

  // Reroute to onboarding if no profile data exists yet
  if (!profile) {
    return <OnboardingChat onComplete={handleProfileComplete} />;
  }

  return (
    <div className="flex flex-col h-screen bg-[#050505] text-white justify-between max-w-md mx-auto">
      {/* Scrollable View Area */}
      <div className="flex-1 overflow-y-auto pb-20">
        {activeTab === "oasis" && (
          <>
            {insight && (
              <div className="mx-4 mt-3 px-4 py-3 rounded-2xl glass border border-white/[0.08] flex items-start space-x-2">
                <span className="gold-text text-sm">✦</span>
                <p className="text-[12px] text-zinc-300 leading-snug"><span className="gold-text font-semibold">Insight: </span>{insight}</p>
              </div>
            )}
            <DashboardView profile={profile} transactions={transactions} />
          </>
        )}
        {activeTab === "majlis" && <ChatHubView userProfile={profile} transactions={transactions} userId={userId} demoMode={demoMode} />}
        {activeTab === "ledger" && <LedgerView onImportComplete={handleImportComplete} transactions={transactions} onAdd={handleAddTransaction} onDelete={handleDeleteTransaction} onEdit={handleEditTransaction} />}
        {activeTab === "wealth" && <WealthWallView userProfile={profile} />}
      </div>

      {/* OLED Minimalist Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-black/60 backdrop-blur-xl border-t border-white/[0.08] py-3 px-6 flex justify-between items-center z-50">
        <button
          onClick={() => setActiveTab("oasis")}
          className={`flex flex-col items-center space-y-1 ${activeTab === "oasis" ? "text-[#e3c572]" : "text-zinc-600"}`}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span className="text-[10px] font-bold uppercase">Oasis</span>
        </button>

        <button
          onClick={() => setActiveTab("majlis")}
          className={`flex flex-col items-center space-y-1 ${activeTab === "majlis" ? "text-[#e3c572]" : "text-zinc-600"}`}
        >
          <MessageSquareCode className="h-5 w-5" />
          <span className="text-[10px] font-bold uppercase">Majlis</span>
        </button>

        <button
          onClick={() => setActiveTab("ledger")}
          className={`flex flex-col items-center space-y-1 ${activeTab === "ledger" ? "text-[#e3c572]" : "text-zinc-600"}`}
        >
          <Receipt className="h-5 w-5" />
          <span className="text-[10px] font-bold uppercase">Ledger</span>
        </button>

        <button
          onClick={() => setActiveTab("wealth")}
          className={`flex flex-col items-center space-y-1 ${activeTab === "wealth" ? "text-[#e3c572]" : "text-zinc-600"}`}
        >
          <Landmark className="h-5 w-5" />
          <span className="text-[10px] font-bold uppercase">Wealth</span>
        </button>

        <button
          onClick={handleSignOut}
          className="flex flex-col items-center space-y-1 text-zinc-600 hover:text-rose-400 transition"
        >
          <LogOut className="h-5 w-5" />
          <span className="text-[10px] font-bold uppercase">Sign out</span>
        </button>
      </nav>
    </div>
  );
}
