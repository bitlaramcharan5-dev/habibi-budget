"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { demoStore } from "@/lib/storage";
import { extras, Goal, InboxItem } from "@/lib/extras";
import { runReminders } from "@/lib/reminders";
import { Bill, normalizeCategory, isIncome, spendOf } from "@/lib/finance";
import { loadLearned, learnCategory, merchantKey, Learned } from "@/lib/categories";
import AuthView from "@/components/AuthView";
import OnboardingChat from "@/components/OnboardingChat";
import DashboardView from "@/components/DashboardView";
import ChatHubView from "@/components/ChatHubView";
import LedgerView, { ImportSummary } from "@/components/LedgerView";
import WealthWallView from "@/components/WealthWallView";
import ProfileView from "@/components/ProfileView";
import TourModal from "@/components/TourModal";
import { Sheet } from "@/components/ui";
import { Home, MessageCircle, Receipt, Target, UserRound, Bell } from "lucide-react";

type ActiveTab = "home" | "chat" | "ledger" | "goals" | "profile";
const LEGACY_COLS = ["id", "full_name", "salary_aed", "tier", "rent_amount", "rent_cheques", "remittance_target", "lifestyle_area", "habibi_score", "payday_day", "loan_emi"];
const EXTRA_KEY = "habibi_profile_extra";

const cleanTx = (t: any, learned: Learned) => ({
  merchant: String(t.merchant), amount: Number(t.amount), date: String(t.date),
  category: normalizeCategory(String(t.merchant), String(t.category || ""), learned)
});

export default function Home_() {
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [showTour, setShowTour] = useState(false);
  const [tourCard, setTourCard] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [bills, setBills] = useState<Bill[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [learned, setLearned] = useState<Learned>({});
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [showInbox, setShowInbox] = useState(false);
  const [lastImport, setLastImport] = useState<ImportSummary | null>(null);

  const loadExtras = () => { setBills(extras.bills()); setGoals(extras.goals()); setLearned(loadLearned()); setInbox(extras.inbox()); };
  const withExtra = (p: any) => { try { return { ...p, ...JSON.parse(localStorage.getItem(EXTRA_KEY) || "{}") }; } catch { return p; } };

  // Show the splash only on the first load. Android Chrome fires an auth event every time the tab comes back from the file picker; a splash then would unmount the Ledger and lose the picked file.
  const everLoaded = useRef(false);
  const lastUid = useRef<string | null>(null);
  const fetchData = useCallback(async () => {
    if (!everLoaded.current) { setLoading(true); everLoaded.current = true; }
    loadExtras();
    const loadDemo = () => { setDemoMode(true); setProfile(demoStore.loadProfile()); setTransactions(demoStore.loadTransactions()); };
    if (!isSupabaseConfigured) {
      if (demoStore.isDemo()) loadDemo(); else setNeedsAuth(true);
      setLoading(false); return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { lastUid.current = null; if (demoStore.isDemo()) loadDemo(); else setNeedsAuth(true); setLoading(false); return; }
    lastUid.current = user.id; setNeedsAuth(false); setUserId(user.id); setEmail(user.email || null);
    const { data: prof } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    if (prof) {
      setProfile(withExtra(prof));
      const { data: txs } = await supabase.from("transactions").select("*").eq("user_id", user.id).order("date", { ascending: false });
      if (txs) setTransactions(txs);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    try { setTourCard(!localStorage.getItem("habibi_tour_seen")); } catch {}
    if (typeof window !== "undefined" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  useEffect(() => {
    fetchData();
    if (isSupabaseConfigured) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") return;
        if (event === "SIGNED_IN" && session?.user?.id && session.user.id === lastUid.current) return;
        fetchData();
      });
      return () => subscription.unsubscribe();
    }
  }, [fetchData]);

  // Reminders: check on open, when profile/bills/goals change, and when the app comes back to the foreground.
  useEffect(() => {
    if (!profile) return;
    const go = async () => { const n = await runReminders(profile, transactions, bills, goals); if (n) setInbox(extras.inbox()); };
    go();
    const onVis = () => { if (document.visibilityState === "visible") go(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [profile, transactions, bills, goals]);

  const closeTour = () => { try { localStorage.setItem("habibi_tour_seen", "1"); } catch {} setShowTour(false); setTourCard(false); };

  const persistProfile = async (profileData: any) => {
    const extra: any = {}; const legacy: any = {};
    for (const k of Object.keys(profileData)) (LEGACY_COLS.includes(k) ? legacy : extra)[k] = profileData[k];
    if (demoMode) { demoStore.saveProfile(profileData); setProfile(profileData); return; }
    try { localStorage.setItem(EXTRA_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(EXTRA_KEY) || "{}"), ...extra })); } catch {}
    const { data: { user } } = await supabase.auth.getUser();
    if (user) { const row = { id: user.id, ...legacy }; await supabase.from("profiles").upsert(row); setProfile({ ...row, ...extra }); }
  };
  const handleProfileComplete = (p: any) => persistProfile(p);
  const handleProfileUpdate = (patch: any) => persistProfile({ ...profile, ...patch });

  const saveTxs = (next: any[]) => { if (demoMode) demoStore.saveTransactions(next); setTransactions(next); };

  const handleImportComplete = (newTxs: any[]): ImportSummary => {
    const clean = newTxs.filter(t => t && t.merchant && typeof t.amount === "number" && t.date).map(t => cleanTx(t, learned));
    const seen = new Set(transactions.map(t => `${t.merchant}|${Number(t.amount)}|${t.date}`));
    const fresh = clean.filter(t => { const k = `${t.merchant}|${t.amount}|${t.date}`; if (seen.has(k)) return false; seen.add(k); return true; });
    const summary: ImportSummary = {
      added: fresh.length, skipped: clean.length - fresh.length,
      spend: fresh.reduce((s, t) => s + spendOf(t), 0), income: fresh.filter(isIncome).reduce((s, t) => s + t.amount, 0),
      review: fresh.filter(t => t.category === "Uncategorized").length
    };
    if (demoMode) { const merged = [...fresh, ...transactions]; demoStore.saveTransactions(merged); setTransactions(merged); }
    else if (userId && fresh.length) {
      const rows = fresh.map(t => ({ ...t, user_id: userId }));
      supabase.from("transactions").insert(rows).then(() => {});
      setTransactions(prev => [...rows, ...prev]);
    } else setTransactions(prev => [...fresh, ...prev]);
    setLastImport(summary);
    return summary;
  };

  const handleAdd = async (tx: any) => {
    const clean = cleanTx(tx, learned);
    clean.category = tx.category || clean.category;
    if (demoMode) saveTxs([clean, ...transactions]);
    else if (userId) { const { data } = await supabase.from("transactions").insert({ ...clean, user_id: userId }).select(); if (data && data[0]) setTransactions(prev => [data[0], ...prev]); }
    else setTransactions(prev => [clean, ...prev]);
    if (tx.category) setLearned(learnCategory(tx.merchant, tx.category));
  };

  const handleEdit = async (index: number, tx: any) => {
    const prev = transactions[index];
    const clean = { merchant: String(tx.merchant), amount: Number(tx.amount), category: String(tx.category || "Uncategorized"), date: String(tx.date) };
    const next = transactions.map((t, i) => (i === index ? { ...t, ...clean } : t));
    if (prev && prev.category !== clean.category) setLearned(learnCategory(clean.merchant, clean.category));
    if (demoMode) saveTxs(next); else { if (prev?.id) await supabase.from("transactions").update(clean).eq("id", prev.id); setTransactions(next); }
  };

  // Changing a category teaches Habibi: every matching merchant follows, now and on future imports.
  const handleRecategorize = async (index: number, category: string) => {
    const tx = transactions[index]; if (!tx) return;
    const l = learnCategory(tx.merchant, category); setLearned(l);
    const key = merchantKey(tx.merchant);
    const next = transactions.map(t => (t === tx || (key && merchantKey(t.merchant) === key) ? { ...t, category } : t));
    if (demoMode) saveTxs(next);
    else { setTransactions(next); next.forEach((t, i) => { if (t.id && t.category !== transactions[i].category) supabase.from("transactions").update({ category }).eq("id", t.id).then(() => {}); }); }
  };

  const handleDelete = async (index: number) => {
    const tx = transactions[index]; const next = transactions.filter((_, i) => i !== index);
    if (demoMode) saveTxs(next); else { if (tx?.id) await supabase.from("transactions").delete().eq("id", tx.id); setTransactions(next); }
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured) await supabase.auth.signOut();
    demoStore.clearDemo(); extras.clearAll();
    try { ["habibi_chat", "habibi_cat_rules", EXTRA_KEY, "habibi_tour_seen", "habibi_insight"].forEach(k => localStorage.removeItem(k)); } catch {}
    setDemoMode(false); setProfile(null); setTransactions([]); setUserId(null); setEmail(null); setBills([]); setGoals([]); setInbox([]); setLastImport(null);
    setActiveTab("home"); setNeedsAuth(true);
  };

  const openInbox = () => {
    setShowInbox(true);
    const read = extras.inbox().map(i => ({ ...i, read: true })); extras.saveInbox(read); setInbox(read);
  };
  const unread = inbox.filter(i => !i.read).length;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center space-y-3"><div className="orb float w-16 h-16 rounded-full mx-auto flex items-center justify-center"><img src="/logo.png" alt="" className="w-9 h-9 rounded-lg" /></div><p className="text-xs text-brand-muted font-semibold">Getting your money ready</p></div>
      </div>
    );
  }
  if (needsAuth && !demoMode) return <AuthView onDemo={() => { setNeedsAuth(false); setDemoMode(true); }} />;
  if (!profile) return <OnboardingChat onComplete={handleProfileComplete} />;

  const tabs: { id: ActiveTab; label: string; Icon: any }[] = [
    { id: "home", label: "Home", Icon: Home }, { id: "chat", label: "Chat", Icon: MessageCircle }, { id: "ledger", label: "Ledger", Icon: Receipt },
    { id: "goals", label: "Goals", Icon: Target }, { id: "profile", label: "Profile", Icon: UserRound }
  ];

  return (
    <div className="flex flex-col min-h-screen text-brand-ink max-w-md mx-auto">
      {demoMode && <div className="bg-brand-peach text-[#7A4B1E] text-[10px] font-bold tracking-[0.12em] uppercase text-center py-1.5 px-3">Demo mode · saved on this device only</div>}
      <div className="flex-1 overflow-y-auto pb-28" key={activeTab}>
        {activeTab === "home" && <DashboardView profile={profile} transactions={transactions} bills={bills} goals={goals} unread={unread} onBell={openInbox} onGoLedger={() => setActiveTab("ledger")} onGoGoals={() => setActiveTab("goals")} onOpenTour={() => setShowTour(true)} showTourCard={tourCard} onDismissTour={closeTour} />}
        {activeTab === "chat" && <ChatHubView userProfile={profile} transactions={transactions} bills={bills} learned={learned} userId={userId} demoMode={demoMode} />}
        {activeTab === "ledger" && <LedgerView onImportComplete={handleImportComplete} transactions={transactions} onAdd={handleAdd} onDelete={handleDelete} onEdit={handleEdit} onRecategorize={handleRecategorize} lastImport={lastImport} />}
        {activeTab === "goals" && <WealthWallView goals={goals} bills={bills} onGoals={g => { setGoals(g); extras.saveGoals(g); }} onBills={b => { setBills(b); extras.saveBills(b); }} />}
        {activeTab === "profile" && <ProfileView profile={profile} email={email} demoMode={demoMode} onSignOut={handleSignOut} onOpenTour={() => setShowTour(true)} onUpdate={handleProfileUpdate} />}
      </div>

      <nav className="fixed left-0 right-0 max-w-md mx-auto z-50 px-4" style={{ bottom: "calc(12px + var(--safe-bottom))" }} aria-label="Main">
        <div className="nav-pill rounded-[28px] px-2 py-2 flex justify-between">
          {tabs.map(({ id, label, Icon }) => {
            const on = activeTab === id;
            return (
              <button key={id} onClick={() => setActiveTab(id)} aria-current={on ? "page" : undefined} className={`flex-1 flex flex-col items-center gap-0.5 py-2 rounded-2xl ${on ? "bg-brand-ink text-white" : "text-[#8A9A8F]"}`}>
                <Icon className="h-5 w-5" /><span className="text-[10px] font-bold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {showInbox && (
        <Sheet title="Notifications" onClose={() => setShowInbox(false)}>
          {inbox.length === 0 ? <p className="text-sm text-brand-muted py-6 text-center">All quiet. Rent, bill and goal reminders show up here.</p> : (
            <div className="space-y-2">{inbox.map(i => (
              <div key={i.id} className="card p-3.5"><p className="text-[13px] font-bold">{i.title}</p><p className="text-xs text-brand-muted mt-0.5">{i.body}</p><p className="text-[10px] text-[#B5AA95] mt-1">{new Date(i.at).toLocaleDateString("en-AE", { day: "numeric", month: "short" })}</p></div>
            ))}</div>
          )}
          <button onClick={() => { setShowInbox(false); setActiveTab("profile"); }} className="btn-ghost w-full rounded-full py-3 text-xs font-bold mt-4">Reminder settings</button>
        </Sheet>
      )}
      {showTour && <TourModal onClose={closeTour} />}
    </div>
  );
}

