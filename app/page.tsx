"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { demoStore } from "@/lib/storage";
import { extras, Goal, InboxItem, Budget } from "@/lib/extras";
import { readCloud, writeCloud } from "@/lib/cloud";
import { fetchTxs, insertTxs, updateTx, deleteTx, encryptExistingTxs } from "@/lib/txCloud";
import { rollBudgets } from "@/lib/budget";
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
import { Sheet, ToastHost, Thinking, toast } from "@/components/ui";
import { Home, MessageCircle, Target, UserRound, Bell, Sun, Moon, BarChart3} from "lucide-react";


const DEMO_TXS = [
  { id: "t1", merchant: "Salary — ACME LLC", amount: 12000, category: "Salary", date: "2026-12-01" },
  { id: "t2", merchant: "Carrefour Marina Mall", amount: -186.40, category: "Groceries", date: "2026-12-02" },
  { id: "t3", merchant: "Talabat", amount: -64.00, category: "Food Delivery", date: "2026-12-01" },
  { id: "t4", merchant: "Careem", amount: -38.50, category: "Ride Apps", date: "2026-12-01" },
  { id: "t5", merchant: "DEWA", amount: -412.00, category: "DEWA (Electricity & Water)", date: "2026-11-28" },
  { id: "t6", merchant: "Noon.com", amount: -229.00, category: "Online Shopping", date: "2026-11-27" },
  { id: "t7", merchant: "Starbucks", amount: -24.00, category: "Cafes & Coffee", date: "2026-11-26" },
  { id: "t8", merchant: "Etisalat", amount: -299.00, category: "Mobile", date: "2026-11-25" },
  { id: "t9", merchant: "Netflix", amount: -56.00, category: "Streaming", date: "2026-11-24" },
  { id: "t10", merchant: "Adnoc Station", amount: -150.00, category: "Fuel", date: "2026-11-22" },
  { id: "t11", merchant: "Mum — remittance", amount: -1500.00, category: "Remittance", date: "2026-11-20" }
];
const DEMO_GOALS = [
  { name: "Emergency fund", target: 20000, saved: 6500, emoji: "🛟" },
  { name: "India trip", target: 4000, saved: 1400, emoji: "✈️" }
];
const DEMO_BILLS = [
  { name: "DEWA", amount: 412, day: 5 },
  { name: "Etisalat", amount: 299, day: 12 },
  { name: "Netflix", amount: 56, day: 18 }
];

type ActiveTab = "home" | "chat" | "ledger" | "goals" | "profile";
const LEGACY_COLS = ["id", "full_name", "salary_aed", "tier", "rent_amount", "rent_cheques", "remittance_target", "lifestyle_area", "habibi_score", "payday_day", "loan_emi"];
const EXTRA_KEY = "habibi_profile_extra";
// Unique key attached to every new transaction before it is saved, so a retried
// save hits the server's de-dup instead of inserting the same row twice.
const newClientId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
// Removes everything this app keeps on the device except the theme, so the next account starts clean.
const wipeLocal = () => {
  try {
    const drop: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("habibi_") && k !== "habibi_theme") drop.push(k); }
    drop.forEach(k => localStorage.removeItem(k));
  } catch {}
};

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
  const [dark, setDark] = useState(true);
  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("habibi_theme") : null;
    const isDark = saved ? saved === "dark" : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);
  const toggleTheme = () => {
    setDark(d => {
      const next = !d;
      document.documentElement.classList.toggle("dark", next);
      try { localStorage.setItem("habibi_theme", next ? "dark" : "light"); } catch {}
      return next;
    });
  };
  const [bills, setBills] = useState<Bill[]>([]);

  // Demo mode: persist the demo flag and seed sample content once when stores are empty,
  // so a fresh demo visitor sees a lived-in app (goals, bills, transactions) instead of blank screens.
  useEffect(() => {
    if (!demoMode) return;
    try {
      demoStore.enableDemo();
      if (localStorage.getItem("habibi_demo_seeded") === "1") return;
      localStorage.setItem("habibi_demo_seeded", "1");
    } catch {}
    if (demoStore.loadTransactions().length === 0) { demoStore.saveTransactions(DEMO_TXS); setTransactions(DEMO_TXS); }
    if (extras.goals().length === 0) { extras.saveGoals(DEMO_GOALS); setGoals(DEMO_GOALS); }
    if (extras.bills().length === 0) { extras.saveBills(DEMO_BILLS); setBills(DEMO_BILLS); }
  }, [demoMode]);

  const [goals, setGoals] = useState<Goal[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [budgetsNext, setBudgetsNext] = useState<Budget[]>([]);
  const [learned, setLearned] = useState<Learned>({});
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [showInbox, setShowInbox] = useState(false);
  const [lastImport, setLastImport] = useState<ImportSummary | null>(null);
  // Show the splash only on the first load. Android Chrome fires an auth event every time the tab comes back from the file picker; a splash then would unmount the Ledger and lose the picked file.
  const everLoaded = useRef(false);
  const lastUid = useRef<string | null>(null);

  const loadExtras = () => { setBills(extras.bills()); setGoals(extras.goals()); setBudgets(extras.budgets()); setBudgetsNext(extras.budgetsNext()); setLearned(loadLearned()); setInbox(extras.inbox()); };
  const withExtra = (p: any) => { try { return { ...p, ...JSON.parse(localStorage.getItem(EXTRA_KEY) || "{}") }; } catch { return p; } };

  const fetchData = useCallback(async () => {
    if (!everLoaded.current) { setLoading(true); everLoaded.current = true; }
    loadExtras();
    const loadDemo = () => { setDemoMode(true); setProfile(demoStore.loadProfile()); setTransactions(demoStore.loadTransactions()); };
    if (!isSupabaseConfigured) {
      if (demoStore.isDemo()) demoStore.clearDemo(); setNeedsAuth(true);
      setLoading(false); return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { lastUid.current = null; if (demoStore.isDemo()) demoStore.clearDemo(); setNeedsAuth(true); setLoading(false); return; }
    // A different account on the same browser must never see the previous user's local data.
    try {
      const owner = localStorage.getItem("habibi_owner");
      if (owner && owner !== user.id) { wipeLocal(); extras.clearAll(); setBills([]); setGoals([]); setBudgets([]); setBudgetsNext([]); setInbox([]); setTransactions([]); }
      localStorage.setItem("habibi_owner", user.id);
    } catch {}
    lastUid.current = user.id; setNeedsAuth(false); setUserId(user.id); setEmail(user.email || null);
    // Goals, bills and budgets follow the account. Use the saved copy when there is one;
    // otherwise move what this device already holds up to the account (one-time migration).
    {
      const cloud = await readCloud(user); const up: any = {};
      const pick = <T,>(key: "goals" | "bills" | "budgets" | "budgetsNext" | "chats", local: T[], save: (v: T[]) => void, set?: (v: T[]) => void) => {
        const c = (cloud as any)[key];
        if (Array.isArray(c)) { save(c); if (set) set(c); } else if (local.length) up[key] = local;
      };
      pick<import("@/lib/extras").ChatConvo>("chats", extras.chats(), extras.saveChats);
      pick<Goal>("goals", extras.goals(), extras.saveGoals, setGoals);
      pick<Bill>("bills", extras.bills(), extras.saveBills, setBills);
      pick<Budget>("budgets", extras.budgets(), extras.saveBudgets, setBudgets);
      pick<Budget>("budgetsNext", extras.budgetsNext(), extras.saveBudgetsNext, setBudgetsNext);
      const stored = cloud.budgetMonth || extras.budgetMonth();
      const roll = rollBudgets(Array.isArray(cloud.budgets) ? cloud.budgets : extras.budgets(), Array.isArray(cloud.budgetsNext) ? cloud.budgetsNext : extras.budgetsNext(), stored);
      if (roll.changed) {
        extras.saveBudgets(roll.budgets); extras.saveBudgetsNext(roll.next); extras.saveBudgetMonth(roll.month);
        setBudgets(roll.budgets); setBudgetsNext(roll.next);
        up.budgets = roll.budgets; up.budgetsNext = roll.next; up.budgetMonth = roll.month;
      }
      if (Object.keys(up).length) writeCloud(up);
    }
    const { data: prof } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    if (prof) {
      setProfile(withExtra(prof));
      let encTxs: any[] | null = null;
      try { encTxs = await fetchTxs(); } catch { encTxs = undefined as any; }
      if (encTxs) { setTransactions(encTxs); encryptExistingTxs(); }
      else if (encTxs === null) {
        const { data: txs } = await supabase.from("transactions").select("*").eq("user_id", user.id).order("date", { ascending: false });
        if (txs) setTransactions(txs);
      }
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
        if (event === "USER_UPDATED" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") return;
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

  const handleImportComplete = async (newTxs: any[]): Promise<ImportSummary> => {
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
      // client_id makes saving idempotent: a retry of this same batch can never duplicate rows.
      const keyed = fresh.map(t => ({ ...t, client_id: newClientId() }));
      try {
        const inserted = await insertTxs(keyed);
        if (inserted) setTransactions(prev => [...inserted, ...prev]);
        else {
          const rows = keyed.map(({ client_id, ...t }) => ({ ...t, user_id: userId }));
          supabase.from("transactions").insert(rows).then(() => {});
          setTransactions(prev => [...rows, ...prev]);
        }
      } catch (e: any) {
        setTransactions(prev => [...keyed, ...prev]);
        toast(e?.message || "Could not save securely. The import is on this device but not saved to your account yet.");
      }
    } else setTransactions(prev => [...fresh, ...prev]);
    setLastImport(summary);
    if (summary.added > 0) toast(`Imported ${summary.added} transaction${summary.added === 1 ? "" : "s"}`);
    else toast("Nothing new in that statement");
    return summary;
  };

  const handleAdd = async (tx: any) => {
    const a0 = Math.abs(Number(tx?.amount));
    if (!(a0 > 0) || a0 > 10000000) return;
    const clean = cleanTx(tx, learned);
    clean.category = tx.category || clean.category;
    if (demoMode) saveTxs([clean, ...transactions]);
    else if (userId) {
      const keyed = { ...clean, client_id: newClientId() };
      try {
        const inserted = await insertTxs([keyed]);
        if (inserted && inserted[0]) setTransactions(prev => [inserted[0], ...prev]);
        else { const { client_id, ...row } = keyed; const { data } = await supabase.from("transactions").insert({ ...row, user_id: userId }).select(); if (data && data[0]) setTransactions(prev => [data[0], ...prev]); }
      } catch (e: any) {
        toast(e?.message || "Could not save securely. Try again in a moment.");
      }
    }
    else setTransactions(prev => [clean, ...prev]);
    if (tx.category) setLearned(learnCategory(tx.merchant, tx.category));
  };

  const handleEdit = async (index: number, tx: any) => {
    const prev = transactions[index];
    const clean = { merchant: String(tx.merchant), amount: Number(tx.amount), category: String(tx.category || "Uncategorized"), date: String(tx.date) };
    const next = transactions.map((t, i) => (i === index ? { ...t, ...clean } : t));
    if (prev && prev.category !== clean.category) setLearned(learnCategory(clean.merchant, clean.category));
    if (demoMode) saveTxs(next); else {
      if (prev?.id) {
        try {
          const ok = await updateTx(prev.id, clean);
          if (ok === null) await supabase.from("transactions").update(clean).eq("id", prev.id);
        } catch (e: any) { toast(e?.message || "Could not save that change securely. Try again in a moment."); }
      }
      setTransactions(next);
    }
  };

  // Changing a category teaches Habibi: every matching merchant follows, now and on future imports.
  const handleRecategorize = async (index: number, category: string) => {
    const tx = transactions[index]; if (!tx) return;
    const l = learnCategory(tx.merchant, category); setLearned(l);
    const key = merchantKey(tx.merchant);
    const next = transactions.map(t => (t === tx || (key && merchantKey(t.merchant) === key) ? { ...t, category } : t));
    if (demoMode) saveTxs(next);
    else { setTransactions(next); next.forEach((t, i) => { if (t.id && t.category !== transactions[i].category) updateTx(t.id, { category }).then(ok => { if (ok === null) supabase.from("transactions").update({ category }).eq("id", t.id).then(() => {}); }).catch(() => toast("Could not save that change securely. Try again in a moment.")); }); }
  };

  const handleDelete = async (index: number) => {
    const tx = transactions[index]; const next = transactions.filter((_, i) => i !== index);
    if (demoMode) saveTxs(next); else {
      if (tx?.id) {
        try {
          const ok = await deleteTx(tx.id);
          if (ok === null) await supabase.from("transactions").delete().eq("id", tx.id);
        } catch (e: any) { toast(e?.message || "Could not delete securely. Try again in a moment."); }
      }
      setTransactions(next);
    }
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured) await supabase.auth.signOut();
    demoStore.clearDemo(); extras.clearAll();
    wipeLocal();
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
      <div className="min-h-screen max-w-md mx-auto p-4 space-y-4 pt-8">
        <div className="flex items-center gap-3">
          <div className="orb float w-11 h-11 rounded-full flex items-center justify-center shrink-0"><img src="/logo.png" alt="" className="w-6 h-6 rounded-md" /></div>
          <Thinking className="text-xs font-semibold" states={["Getting your money ready", "Opening your ledger", "Polishing the glass"]} />
        </div>
        <div className="skeleton h-44 !rounded-[20px]" />
        <div className="grid grid-cols-2 gap-3"><div className="skeleton h-12" /><div className="skeleton h-12" /></div>
        <div className="skeleton h-24" />
        <div className="skeleton h-24" />
      </div>
    );
  }
  if (needsAuth && !demoMode) return <AuthView onDemo={() => { demoStore.enableDemo(); const p = demoStore.loadProfile(); if (p) { setProfile(p); setTransactions(demoStore.loadTransactions()); } setNeedsAuth(false); setDemoMode(true); }} />;
  if (!profile) return <OnboardingChat onComplete={handleProfileComplete} />;

  const tabs: { id: ActiveTab; label: string; Icon: any }[] = [
    { id: "home", label: "Home", Icon: Home }, { id: "chat", label: "Chat", Icon: MessageCircle }, { id: "ledger", label: "Analytics", Icon: BarChart3 },
    { id: "goals", label: "Goals", Icon: Target }, { id: "profile", label: "Profile", Icon: UserRound }
  ];

  return (
    <div className="min-h-screen text-brand-ink lg:pl-[248px]">
      {/* Desktop sidebar (PC layout) */}
      <aside className="hidden lg:flex flex-col fixed left-0 top-0 bottom-0 w-[248px] bg-[var(--card)] border-r border-brand-line p-5 z-40">
        <div className="flex items-center gap-2.5 px-2 pb-6">
          <div className="orb w-9 h-9 rounded-full shrink-0" />
          <div><p className="font-display font-extrabold text-base leading-none">Habibi</p><p className="text-[10px] text-brand-muted mt-1">UAE money buddy</p></div>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {tabs.map(({ id, label, Icon }) => {
            const on = activeTab === id;
            return (
              <button key={id} onClick={() => setActiveTab(id)} aria-current={on ? "page" : undefined} className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold ${on ? "bg-brand-bright text-white" : "text-brand-muted hover:bg-brand-foam"}`}>
                <Icon className="h-5 w-5" />{label}
              </button>
            );
          })}
        </nav>
        <button onClick={toggleTheme} aria-pressed={dark} className="mt-auto mb-3 flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-brand-muted hover:bg-brand-foam">
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}{dark ? "Light mode" : "Dark mode"}
        </button>
        <p className="text-[10px] text-brand-muted px-2">English · UAE · AED</p>
      </aside>

      <div className="flex flex-col min-h-screen max-w-md mx-auto lg:max-w-3xl lg:w-full lg:px-6">
      {demoMode && <div className="bg-[rgba(255,159,10,0.16)] text-[#FF9F0A] text-[10px] font-bold tracking-[0.12em] uppercase text-center py-1.5 px-3">Demo mode · saved on this device only</div>}
      <div className="flex-1 overflow-y-auto pb-28 lg:pb-10" key={activeTab}>
        {activeTab === "home" && <DashboardView profile={profile} transactions={transactions} bills={bills} goals={goals} unread={unread} onBell={openInbox} onGoLedger={() => setActiveTab("ledger")} onGoGoals={() => setActiveTab("goals")} onGoChat={() => setActiveTab("chat")} onOpenTour={() => setShowTour(true)} showTourCard={tourCard} onDismissTour={closeTour} dark={dark} onToggleTheme={toggleTheme} />}
        {activeTab === "chat" && <ChatHubView onAdd={handleAdd} onAddGoal={g => { const n = [...goals, g]; setGoals(n); extras.saveGoals(n); if (!demoMode) writeCloud({ goals: n }); }} onAddBill={b => { const n = [...bills, b]; setBills(n); extras.saveBills(n); if (!demoMode) writeCloud({ bills: n }); }} userProfile={profile} transactions={transactions} bills={bills} learned={learned} userId={userId} demoMode={demoMode} />}
        {activeTab === "ledger" && <LedgerView onImportComplete={handleImportComplete} transactions={transactions} onAdd={handleAdd} onDelete={handleDelete} onEdit={handleEdit} onRecategorize={handleRecategorize} lastImport={lastImport} onGoChat={() => setActiveTab("chat")} />}
        {activeTab === "goals" && <WealthWallView goals={goals} bills={bills} budgets={budgets} budgetsNext={budgetsNext} transactions={transactions} profile={profile} onGoChat={() => setActiveTab("chat")}
          onGoals={g => { setGoals(g); extras.saveGoals(g); if (!demoMode) writeCloud({ goals: g }); }}
          onBills={b => { setBills(b); extras.saveBills(b); if (!demoMode) writeCloud({ bills: b }); }}
          onBudgets={b => { setBudgets(b); extras.saveBudgets(b); if (!demoMode) writeCloud({ budgets: b }); }}
          onBudgetsNext={b => { setBudgetsNext(b); extras.saveBudgetsNext(b); if (!demoMode) writeCloud({ budgetsNext: b }); }} />}
        {activeTab === "profile" && <ProfileView profile={profile} email={email} demoMode={demoMode} onSignOut={handleSignOut} onOpenTour={() => setShowTour(true)} onUpdate={handleProfileUpdate} dark={dark} onToggleTheme={toggleTheme} />}
      </div>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto z-50 lg:hidden" aria-label="Main">
        <div className="nav-pill border-x-0 border-b-0 px-2 pt-2 flex justify-between" style={{ paddingBottom: "calc(10px + var(--safe-bottom))" }}>
          {tabs.map(({ id, label, Icon }) => {
            const on = activeTab === id;
            return (
              <button key={id} onClick={() => setActiveTab(id)} aria-current={on ? "page" : undefined} className={`flex-1 flex flex-col items-center gap-1 py-1.5 ${on ? "text-brand-bright" : "text-brand-muted"}`}>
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
              <div key={i.id} className="card p-3.5"><p className="text-[13px] font-bold">{i.title}</p><p className="text-xs text-brand-muted mt-0.5">{i.body}</p><p className="text-[10px] text-[#636366] mt-1">{new Date(i.at).toLocaleDateString("en-AE", { day: "numeric", month: "short" })}</p></div>
            ))}</div>
          )}
          <button onClick={() => { setShowInbox(false); setActiveTab("profile"); }} className="btn-ghost w-full rounded-full py-3 text-xs font-bold mt-4">Reminder settings</button>
        </Sheet>
      )}
      {showTour && <TourModal onClose={closeTour} />}
      <ToastHost />
    </div>
  );
    }
