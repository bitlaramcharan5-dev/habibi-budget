"use client";

import { useState } from "react";
import { AGENTS } from "@/lib/agents";
import { LogOut, PlayCircle, ChevronDown, Mail, Wallet, Home, Users, MapPin } from "lucide-react";

export const AGENT_GUIDE: { key: keyof typeof AGENTS; who: string; helps: string; ask: string }[] = [
  {
    key: "ORCHESTRATOR",
    who: "Your main guide. Every message in Majlis lands here first.",
    helps: "Answers quick money questions and hands your question to the right specialist below, so you never have to pick.",
    ask: "Where did my money go this month?"
  },
  {
    key: "SAVAGE_HABIBI",
    who: "The roaster. Turn on Savage mode in Majlis.",
    helps: "Tells you the truth about a spend as a percent of your salary, in English with Arabic slang. Funny first, then it nudges you to save.",
    ask: "Roast my spending"
  },
  {
    key: "ANALYST",
    who: "Reads and sorts your transactions.",
    helps: "Pulls merchant, amount, date and category out of statements and SMS, and spots patterns in your spending.",
    ask: "What was my biggest category last month?"
  },
  {
    key: "COACH",
    who: "Your savings coach.",
    helps: "Counts down to your next rent cheque, compares your last 30 days with your salary and remittance, and gives you one task at a time.",
    ask: "Help me plan my rent cheques"
  },
  {
    key: "SCOUT",
    who: "Your local deal hunter.",
    helps: "Warns you off Marina and Downtown price traps and points to cheaper options like Karama, Deira, Smiles points and Viva.",
    ask: "Where can I eat cheaper than the Marina?"
  },
  {
    key: "SHEIKH",
    who: "Your wealth advisor.",
    helps: "Talks gold, saving goals and dividend ideas, so idle cash starts working for you.",
    ask: "Should I put my savings in gold?"
  },
  {
    key: "ACCOUNTANT",
    who: "Your tax and fees specialist.",
    helps: "Works out 5% VAT, freelancer and trade-license fees, including the AED 500 Knowledge and Innovation fee.",
    ask: "How much VAT is on a 2,000 AED invoice?"
  }
];

export const TOUR_STEPS: { title: string; body: string }[] = [
  {
    title: "Welcome to Habibi Budget",
    body: "A money app built for life in the UAE. You get clear numbers, seven AI helpers and straight talk. Amounts are in AED. This 1 minute tour shows you around."
  },
  {
    title: "Oasis: your overview",
    body: "Oasis is your home screen. See your salary, what you spent, what is left, your next rent cheque and your Habibi score. A short insight at the top changes as your spending changes."
  },
  {
    title: "Ledger: add your spending",
    body: "No bank login needed. Upload a statement (PDF, CSV or Excel, password-protected PDFs work too) or paste a bank SMS. You can also add, edit or delete any transaction by hand. Everything you import feeds the helpers."
  },
  {
    title: "Majlis: chat with your helpers",
    body: "Majlis is the chat. Ask anything about your money and the right helper answers. Tap a helper's name to talk to it directly, or switch on Savage mode for a roast. Your chat is remembered next time."
  },
  {
    title: "Wealth: gold and goals",
    body: "See the live gold price and set saving goals. The Sheikh uses these to give you better ideas."
  },
  {
    title: "Profile: you and this guide",
    body: "Open Profile any time to see your details, meet each helper again, replay this tour, or sign out."
  }
];

function Row({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-brand-line/70 last:border-0">
      <div className="flex items-center space-x-2 text-brand-muted text-xs">
        <Icon className="h-4 w-4" />
        <span>{label}</span>
      </div>
      <span className="text-sm font-semibold text-brand-ink text-right">{value}</span>
    </div>
  );
}

export default function ProfileView({
  profile,
  email,
  demoMode,
  onSignOut,
  onOpenTour
}: {
  profile: any;
  email: string | null;
  demoMode: boolean;
  onSignOut: () => void;
  onOpenTour: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const name = profile.full_name || "Habibi";
  const initial = name.trim().charAt(0).toUpperCase() || "H";
  const cheques = profile.rent_cheques ? `${profile.rent_cheques} cheque${profile.rent_cheques > 1 ? "s" : ""}` : "None";

  return (
    <div className="p-4 space-y-5 max-w-md mx-auto">
      <div className="pt-1 fade-up">
        <p className="eyebrow">Profile</p>
        <h1 className="font-display text-[28px] font-bold tracking-tight text-brand-ink mt-1">Your Majlis</h1>
      </div>

      {/* Identity */}
      <div className="hero-card p-5 flex items-center space-x-4 fade-up fade-up-1">
        <div className="h-14 w-14 rounded-full bg-[#8FDCAE] text-[#0C3B2E] flex items-center justify-center font-display text-2xl font-bold">
          {initial}
        </div>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold truncate">{name}</p>
          <p className="text-xs text-[#BFE3CD] truncate">{demoMode ? "Demo mode (no account)" : email || "Signed in"}</p>
          <span className="inline-block mt-1.5 text-[10px] font-bold tracking-wider px-2.5 py-1 rounded-full bg-white/15">
            {profile.tier} TIER
          </span>
        </div>
      </div>

      {/* Details */}
      <div className="card px-4 py-1 fade-up fade-up-2">
        <Row icon={Wallet} label="Monthly income" value={`AED ${Number(profile.salary_aed || 0).toLocaleString()}`} />
        <Row icon={Home} label="Yearly rent" value={`AED ${Number(profile.rent_amount || 0).toLocaleString()} · ${cheques}`} />
        <Row icon={Users} label="Monthly remittance" value={`AED ${Number(profile.remittance_target || 0).toLocaleString()}`} />
        <Row icon={MapPin} label="Area" value={profile.lifestyle_area || "Not set"} />
        {!demoMode && email && <Row icon={Mail} label="Email" value={email} />}
      </div>

      {/* Tutorial */}
      <button onClick={onOpenTour} className="btn-primary w-full rounded-2xl py-3.5 flex items-center justify-center space-x-2 font-semibold text-sm fade-up fade-up-3">
        <PlayCircle className="h-5 w-5" />
        <span>Take the 1 minute tour</span>
      </button>

      {/* Agents guide */}
      <div className="fade-up fade-up-4">
        <p className="eyebrow mb-1">Meet your 7 helpers</p>
        <p className="text-xs text-brand-muted mb-3">Tap a helper to see who it is and how it helps. You talk to all of them in Majlis.</p>
        <div className="space-y-2.5">
          {AGENT_GUIDE.map(a => {
            const ag = AGENTS[a.key];
            const isOpen = open === a.key;
            return (
              <div key={a.key} className="card overflow-hidden">
                <button onClick={() => setOpen(isOpen ? null : a.key)} className="w-full flex items-center justify-between px-4 py-3.5 text-left">
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">{ag.icon}</span>
                    <div>
                      <p className="font-display font-bold text-sm text-brand-ink">{ag.name}</p>
                      <p className="text-[11px] text-brand-muted">{ag.role}</p>
                    </div>
                  </div>
                  <ChevronDown className={`h-4 w-4 text-brand-muted transition ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 space-y-2 text-[13px] text-brand-ink/80 leading-snug">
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

      {/* Sign out */}
      <button
        onClick={onSignOut}
        className="w-full rounded-2xl py-3.5 border border-rose-200 text-rose-600 bg-white flex items-center justify-center space-x-2 font-semibold text-sm hover:bg-rose-50 transition"
      >
        <LogOut className="h-4 w-4" />
        <span>{demoMode ? "Exit demo" : "Sign out"}</span>
      </button>
      <p className="text-center text-[10px] text-brand-muted pb-4">Habibi Budget · AI guidance, not financial advice</p>
    </div>
  );
}
