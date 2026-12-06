"use client";
import React from "react";

import { useState, useEffect } from "react";
import { AGENTS } from "@/lib/agents";
import { LogOut, PlayCircle, Mail, Wallet, Home, Users, MapPin, Pencil, Bell, BellRing, Briefcase, GraduationCap, Rocket, ChevronDown, Palmtree, Flame, Timer, BarChart3, Compass, Crown, Scale, Trash2, ShieldCheck} from "lucide-react";
import { supabase } from "@/lib/supabase";

const PERSONA_ICON: Record<string, React.ComponentType<any>> = { Salaried: Briefcase, Student: GraduationCap, Homemaker: Home, "Self-employed": Rocket };
import { personaInfo, aed, rentFacts } from "@/lib/finance";
import { extras, NotifPrefs } from "@/lib/extras";
import { notificationSupport, askPermission, testNotification } from "@/lib/reminders";
import { Sheet } from "@/components/ui";

export const AGENT_GUIDE: { key: keyof typeof AGENTS; who: string; helps: string; ask: string }[] = [
  { key: "ORCHESTRATOR", who: "Your main buddy.", helps: "Answers quick money questions and quietly brings in the right specialist.", ask: "Where did my money go?" },
  { key: "SAVAGE_HABIBI", who: "The roaster. Switch on Roast mode in Chat.", helps: "Teases your spending habits with a smile, using your real numbers. Fun, never mean.", ask: "Roast my spending" },
  { key: "COACH", who: "Savings coach.", helps: "One small task at a time, based on your numbers.", ask: "Help me save more" },
  { key: "ANALYST", who: "Spending analyst.", helps: "Explains your categories and top merchants.", ask: "What was my biggest category?" },
  { key: "SCOUT", who: "Everyday savings.", helps: "General ways to spend less on a category.", ask: "How can I spend less on delivery?" },
  { key: "SHEIKH", who: "Saving habits guide.", helps: "Emergency funds and goal-based saving. Education only.", ask: "How big should my emergency fund be?" },
  { key: "ACCOUNTANT", who: "VAT basics.", helps: "5% VAT maths on amounts you give.", ask: "How much VAT is on 2,000 AED?" }
];

export const AGENT_ICON: Record<string, any> = {
  ORCHESTRATOR: Palmtree, SAVAGE_HABIBI: Flame, COACH: Timer, ANALYST: BarChart3, SCOUT: Compass, SHEIKH: Crown, ACCOUNTANT: Scale
};

export const TOUR_STEPS: { title: string; body: string }[] = [
  { title: "Welcome to Habibi Budget", body: "A money app built for life in the UAE. Everything is in AED, and every number is worked out by the app, so it always adds up." },
  { title: "Home: what is left", body: "See what is left to spend after rent, your categories against plan, bills coming up and your goals." },
  { title: "Chat: ask Habibi", body: "Ask anything: can I afford this, where did my money go, when is rent due. The same answer shows up everywhere." },
  { title: "Ledger: add your spending", body: "Upload a statement (PDF, CSV or Excel) or paste a bank SMS. Everything is sorted into categories, and you can change any of them. Habibi remembers your corrections." },
  { title: "Goals: bills and savings", body: "Add bills and subscriptions for reminders, and set goals with progress bars." },
  { title: "Profile: reminders", body: "Choose which reminders you want: rent cheques, bills, subscriptions, goals and nudges." }
];

function Row({ icon: Icon, label, value }: {
  icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-brand-line/70 last:border-0 gap-3">
      <div className="flex items-center gap-2 text-brand-muted text-xs shrink-0"><Icon className="h-4 w-4" /><span>{label}</span></div>
      <span className="text-[13px] font-semibold text-right">{value}</span>
    </div>
  );
}

function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub: string }) {
  return (
    <button onClick={() => onChange(!on)} role="switch" aria-checked={on} className="w-full flex items-center justify-between py-3 text-left gap-3">
      <span><span className="block text-[13px] font-bold">{label}</span><span className="block text-[11px] text-brand-muted">{sub}</span></span>
      <span className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${on ? "bg-brand-mid" : "bg-[var(--track)]"}`}><span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} /></span>
    </button>
  );
}

export default function ProfileView({ profile, email, demoMode, onSignOut, onOpenTour, onUpdate, dark = true, onToggleTheme = () => {} }: {
  profile: any; email: string | null; demoMode: boolean; onSignOut: () => void; onOpenTour: () => void; onUpdate: (patch: any) => void; dark?: boolean; onToggleTheme?: () => void;
}) {
  const [edit, setEdit] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [prefs, setPrefs] = useState<NotifPrefs>(extras.prefs());
  const [perm, setPerm] = useState<string>("default");
  const [f, setF] = useState<any>({});
  const info = personaInfo(profile);
  const rent = rentFacts(profile);
  const name = profile.full_name || "Habibi";

  useEffect(() => { setPerm(notificationSupport()); }, []);
  const setPref = (k: keyof NotifPrefs, v: boolean) => { const n = { ...prefs, [k]: v }; setPrefs(n); extras.savePrefs(n); };
  const enable = async () => { const p = await askPermission(); setPerm(p); if (p === "granted") testNotification(); };
  const openEdit = () => { setF({ salary_aed: profile.salary_aed, rent_amount: profile.rent_amount, rent_cheques: profile.rent_cheques || 1, rent_next_due: profile.rent_next_due || "", remittance_target: profile.remittance_target || 0, lifestyle_area: profile.lifestyle_area || "", household_size: profile.household_size || 1, persona: profile.persona || "salaried" }); setEdit(true); };
  const save = () => {
    onUpdate({ salary_aed: Number(f.salary_aed) || 0, rent_amount: Number(f.rent_amount) || 0, rent_cheques: Number(f.rent_cheques) || 1, rent_next_due: f.rent_next_due || undefined, remittance_target: Number(f.remittance_target) || 0, lifestyle_area: f.lifestyle_area, household_size: Number(f.household_size) || 1, persona: f.persona });
    setEdit(false);
  };
  const doDelete = async () => {
    setDeleting(true); setDeleteError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/delete-account", { method: "POST", headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {} });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setDeleteError(data.error || "Could not delete right now. Try again later."); return; }
      try { localStorage.clear(); } catch {}
      onSignOut();
    } catch {
      setDeleteError("Could not reach the server. Try again later.");
    } finally {
      setDeleting(false);
    }
  };
  const inp = "w-full input-soft rounded-2xl px-4 py-3 text-sm";

  return (
    <div className="p-4 space-y-5 max-w-md mx-auto tab-enter">
      <div className="pt-1"><p className="eyebrow">You</p><h1 className="font-display text-[28px] font-bold tracking-tight mt-1">Profile</h1></div>

      <div className="hero-card p-5 flex items-center gap-4 fade-up">
        <div className="h-14 w-14 rounded-full bg-brand-bright text-white flex items-center justify-center font-display text-2xl font-extrabold">{name.trim().charAt(0).toUpperCase()}</div>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold truncate">{name}</p>
          <p className="text-xs text-white/70 truncate">{demoMode ? "Demo mode, data stays on this device" : email || "Signed in"}</p>
          <span className="inline-flex items-center gap-1.5 mt-1.5 text-[10px] font-bold tracking-wider px-2.5 py-1 rounded-full bg-white/15">{(() => { const I = PERSONA_ICON[info.label] || Briefcase; return <I className="h-3 w-3" strokeWidth={2} />; })()}{info.plan.toUpperCase()}</span>
        </div>
      </div>

      <div className="card px-4 py-1 fade-up fade-up-1">
        <Row icon={Wallet} label={info.incomeLabel} value={aed(Number(profile.salary_aed || 0))} />
        <Row icon={Home} label="Rent" value={rent.hasRent ? `${aed(rent.annual)}/yr · ${rent.cheques} cheque${rent.cheques > 1 ? "s" : ""} of ${aed(rent.perCheque)}` : "None"} />
        {rent.hasRent && <Row icon={Home} label="Next cheque" value={`${rent.nextDue}${rent.estimated ? " (estimated)" : ""}`} />}
        <Row icon={Users} label="Household" value={`${profile.household_size || 1} ${(profile.household_size || 1) > 1 ? "people" : "person"}`} />
        <Row icon={Users} label="Sent home" value={`${aed(Number(profile.remittance_target || 0))}/month`} />
        <Row icon={MapPin} label="Area" value={profile.lifestyle_area || "Not set"} />
        {!demoMode && email && <Row icon={Mail} label="Email" value={email} />}
        <button onClick={openEdit} className="w-full my-2.5 btn-ghost rounded-2xl py-2.5 text-xs font-bold flex items-center justify-center gap-1.5"><Pencil className="h-3.5 w-3.5" />Edit my details</button>
      </div>

      <div className="card p-4 fade-up fade-up-2" id="reminders">
        <div className="flex items-center gap-2 mb-1"><Bell className="h-4 w-4 text-brand-mid" /><p className="text-sm font-bold">Reminders</p></div>
        <p className="text-[11px] text-brand-muted mb-1">Pick what you want to hear about.</p>
        <div className="divide-y divide-brand-line">
          <Toggle on={!dark} onChange={() => onToggleTheme()} label="Light mode" sub="Switch between light and dark anytime" />
          <Toggle on={prefs.rent} onChange={v => setPref("rent", v)} label="Rent cheques" sub="7, 3 and 1 days before, and on the day" />
          <Toggle on={prefs.bills} onChange={v => setPref("bills", v)} label="Bills" sub="3 days before a bill is due" />
          <Toggle on={prefs.subscriptions} onChange={v => setPref("subscriptions", v)} label="Subscriptions" sub="Before a subscription renews" />
          <Toggle on={prefs.goals} onChange={v => setPref("goals", v)} label="Goals" sub="A monthly top-up nudge, and when you hit one" />
          <Toggle on={prefs.nudges} onChange={v => setPref("nudges", v)} label="Spending nudges" sub="At most once a week, only when a category runs over" />
        </div>
        <div className="mt-3 rounded-2xl bg-brand-mist border border-brand-line p-3 space-y-2">
          <p className="text-[11px] text-brand-muted leading-relaxed">
            {perm === "granted" ? "Phone notifications are on. Reminders appear when you open the app." : perm === "denied" ? "Phone notifications are blocked in your browser settings. Reminders still show in the app bell." : perm === "unsupported" ? "This browser cannot show phone notifications. Reminders still show in the app bell. On iPhone, add Habibi to your Home Screen first." : "Turn on phone notifications to get these as alerts. On iPhone, add Habibi to your Home Screen first (Share, then Add to Home Screen)."}
          </p>
          {perm !== "granted" && perm !== "unsupported" && perm !== "denied" && <button onClick={enable} className="btn-primary w-full rounded-full py-2.5 text-xs font-bold flex items-center justify-center gap-1.5"><BellRing className="h-4 w-4" />Turn on phone notifications</button>}
          {perm === "granted" && <button onClick={() => testNotification()} className="btn-ghost w-full rounded-full py-2.5 text-xs font-bold">Send a test notification</button>}
        </div>
      </div>

      <button onClick={onOpenTour} className="btn-ghost w-full rounded-2xl py-3.5 flex items-center justify-center gap-2 font-bold text-sm"><PlayCircle className="h-5 w-5" />Take the 1 minute tour</button>

      {/* Agents guide */}
      <div className="fade-up fade-up-4">
        <p className="eyebrow mb-1">Meet your 7 helpers</p>
        <p className="text-xs text-brand-muted mb-3">Tap a helper to see who it is and how it helps. You talk to all of them in Chat.</p>
        <div className="space-y-2.5">
          {AGENT_GUIDE.map(a => {
            const ag = AGENTS[a.key];
            const isOpen = open === a.key;
            const AgentIcon = AGENT_ICON[a.key] || Palmtree;
            return (
              <div key={a.key} className="card overflow-hidden">
                <button onClick={() => setOpen(isOpen ? null : a.key)} className="w-full flex items-center justify-between px-4 py-3.5 text-left">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-brand-foam flex items-center justify-center shrink-0"><AgentIcon className="h-4 w-4 text-brand-bright" strokeWidth={1.8} /></span>
                    <div>
                      <p className="font-display font-bold text-sm">{ag.name}</p>
                      <p className="text-[11px] text-brand-muted">{ag.role}</p>
                    </div>
                  </div>
                  <ChevronDown className={`h-4 w-4 text-brand-muted transition ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 space-y-2 text-[13px] text-brand-muted leading-snug">
                    <p><span className="font-semibold text-brand-ink">Who: </span>{a.who}</p>
                    <p><span className="font-semibold text-brand-ink">How it helps: </span>{a.helps}</p>
                    <p><span className="font-semibold text-brand-ink">Try asking: </span>&ldquo;{a.ask}&rdquo;</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {!demoMode && (
        <div className="card px-4 py-3.5 flex items-start gap-3">
          <span className="w-9 h-9 rounded-full bg-brand-foam flex items-center justify-center shrink-0"><ShieldCheck className="h-4 w-4 text-brand-bright" strokeWidth={1.8} /></span>
          <div>
            <p className="font-display font-bold text-sm">Quantum-safe storage</p>
            <p className="text-[12px] text-brand-muted leading-snug mt-0.5">Your saved goals, bills, budgets, chats and transactions are encrypted with AES-256 and ML-KEM-768 (a post-quantum standard), so they stay protected even against future quantum computers. Statement PDFs are never stored.</p>
          </div>
        </div>
      )}

      <button onClick={onSignOut} className="w-full rounded-2xl py-3.5 border border-transparent text-[#0476D0] bg-[rgba(4,118,208,0.10)] flex items-center justify-center gap-2 font-bold text-sm hover:bg-[rgba(4,118,208,0.18)]">
        <LogOut className="h-4 w-4" /><span>{demoMode ? "Exit demo and clear data" : "Sign out"}</span>
      </button>
      {!demoMode && (
        <div className="fade-up fade-up-5">
          <button onClick={() => setConfirmDelete(true)} className="w-full rounded-2xl py-3.5 border border-[#D00404]/30 text-[#D00404] bg-[rgba(208,4,4,0.06)] flex items-center justify-center gap-2 font-bold text-sm hover:bg-[rgba(208,4,4,0.12)]">
            <Trash2 className="h-4 w-4" />Delete my account and data
          </button>
          <p className="text-center text-[10px] text-brand-muted mt-1.5">Removes your sign-in and everything saved with it. This cannot be undone.</p>
        </div>
      )}

      <p className="text-center text-[10px] text-brand-muted pb-4">Habibi Budget · AI guidance, not financial advice</p>

      {confirmDelete && (
        <Sheet title="Delete everything?" onClose={() => { if (!deleting) setConfirmDelete(false); }}>
          <div className="space-y-3">
            <p className="text-[13px] text-brand-muted leading-snug">Your Habibi account and everything saved with it (profile, goals, bills, budgets and chats) will be permanently deleted, and transactions stored on this device will be cleared. This cannot be undone.</p>
            {deleteError && <p className="text-[12px] font-semibold text-[#D00404]">{deleteError}</p>}
            <button onClick={doDelete} disabled={deleting} className="w-full rounded-full py-3.5 text-sm font-bold bg-[#D00404] text-white disabled:opacity-60">{deleting ? "Deleting…" : "Yes, delete everything"}</button>
            <button onClick={() => setConfirmDelete(false)} disabled={deleting} className="btn-ghost w-full rounded-full py-3 text-xs font-bold">Keep my account</button>
          </div>
        </Sheet>
      )}

      {edit && (
        <Sheet title="Edit my details" onClose={() => setEdit(false)}>
          <div className="space-y-3">
            <label className="block text-[11px] font-bold text-brand-muted">{info.incomeLabel} (AED)<input type="number" className={inp + " mt-1"} value={f.salary_aed} onChange={e => setF({ ...f, salary_aed: e.target.value })} /></label>
            <label className="block text-[11px] font-bold text-brand-muted">Yearly rent (AED, the full year)<input type="number" className={inp + " mt-1"} value={f.rent_amount} onChange={e => setF({ ...f, rent_amount: e.target.value })} /></label>
            <div className="flex gap-2">
              <label className="block w-1/2 text-[11px] font-bold text-brand-muted">Cheques<select className={inp + " mt-1"} value={f.rent_cheques} onChange={e => setF({ ...f, rent_cheques: e.target.value })}>{[1, 2, 3, 4, 6, 12].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
              <label className="block w-1/2 text-[11px] font-bold text-brand-muted">Next cheque date<input type="date" className={inp + " mt-1"} value={f.rent_next_due} onChange={e => setF({ ...f, rent_next_due: e.target.value })} /></label>
            </div>
            <label className="block text-[11px] font-bold text-brand-muted">Sent home each month (AED)<input type="number" className={inp + " mt-1"} value={f.remittance_target} onChange={e => setF({ ...f, remittance_target: e.target.value })} /></label>
            <div className="flex gap-2">
              <label className="block w-1/2 text-[11px] font-bold text-brand-muted">I am<select className={inp + " mt-1"} value={f.persona} onChange={e => setF({ ...f, persona: e.target.value })}><option value="salaried">Salaried</option><option value="student">Student</option><option value="housewife">Homemaker</option><option value="business">Self-employed</option></select></label>
              <label className="block w-1/2 text-[11px] font-bold text-brand-muted">People in household<select className={inp + " mt-1"} value={f.household_size} onChange={e => setF({ ...f, household_size: e.target.value })}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
            </div>
            <label className="block text-[11px] font-bold text-brand-muted">Area<input className={inp + " mt-1"} value={f.lifestyle_area} onChange={e => setF({ ...f, lifestyle_area: e.target.value })} /></label>
            <button onClick={save} className="btn-primary w-full rounded-full py-3.5 text-sm font-bold">Save</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
