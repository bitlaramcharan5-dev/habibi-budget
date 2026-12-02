"use client";
import React from "react";

import { useState, useRef, useEffect } from "react";
import { AGENTS, AgentKey } from "@/lib/agents";
import { supabase } from "@/lib/supabase";
import { Send, Flame, Check, X as XIcon, ArrowUpRight, RotateCcw, Sparkles, Palmtree, BarChart3, Timer, Compass, Crown, Scale} from "lucide-react";

const AGENT_ICON: Record<string, React.ComponentType<any>> = { ORCHESTRATOR: Palmtree, SAVAGE_HABIBI: Flame, ANALYST: BarChart3, COACH: Timer, SCOUT: Compass, SHEIKH: Crown, ACCOUNTANT: Scale };
import { Profile, Tx, Bill, personaInfo, spendOf, isIncome, parseProposal, canAfford, ProposedTx, aed2, prettyDate } from "@/lib/finance";
import { extras } from "@/lib/extras";
import Mascot from "./Mascot";
import AgentsTour from "./AgentsTour";

interface ChatMessage { id: string; sender: "ai" | "user"; text: string; agent?: AgentKey; chips?: string[]; failed?: boolean; proposal?: ProposedTx; pstatus?: "pending" | "added" | "cancelled" }

const SUGGESTIONS = ["Where did my money go?", "Can I afford 500 AED?", "When is my next rent cheque?", "Help me save more"];
const uid = () => Math.random().toString(36).slice(2);

export default function ChatHubView({ userProfile, transactions, bills, learned, userId, demoMode, onAdd, onAddGoal, onAddBill }: { onAdd?: (tx: any) => void | Promise<void>; onAddGoal?: (g: { name: string; target: number; saved: number }) => void; onAddBill?: (b: { name: string; amount: number; day: number }) => void; userProfile: Profile; transactions: Tx[]; bills: Bill[]; learned: Record<string, string>; userId: string | null; demoMode: boolean }) {
  const [forced, setForced] = useState<"AUTO" | AgentKey>("AUTO");
  const [roast, setRoast] = useState(false);
  const [showAgentsTour, setShowAgentsTour] = useState(false);
  useEffect(() => { try { if (!localStorage.getItem("habibi_agents_tour_seen_v2")) setShowAgentsTour(true); } catch (e) {} }, []);
  const closeAgentsTour = () => { try { localStorage.setItem("habibi_agents_tour_seen_v2", "1"); } catch (e) {} setShowAgentsTour(false); };
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const info = personaInfo(userProfile);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  useEffect(() => {
    (async () => {
      try {
        if (demoMode) { const raw = localStorage.getItem("habibi_chat"); if (raw) setMessages(JSON.parse(raw).slice(-50)); return; }
        if (!userId) return;
        const { data } = await supabase.from("chat_messages").select("sender,agent,text").eq("user_id", userId).order("created_at", { ascending: true }).limit(100);
        if (data && data.length) setMessages(data.map((r: any) => ({ id: uid(), sender: r.sender, agent: r.agent, text: r.text })));
      } catch (e) {}
    })();
  }, [userId, demoMode]);

  const persist = (msg: ChatMessage) => {
    if (msg.failed) return;
    try {
      if (demoMode) {
        const arr = JSON.parse(localStorage.getItem("habibi_chat") || "[]"); arr.push({ ...msg, chips: undefined });
        localStorage.setItem("habibi_chat", JSON.stringify(arr.slice(-100))); return;
      }
      if (!userId) return;
      supabase.from("chat_messages").insert({ user_id: userId, sender: msg.sender, agent: msg.agent || null, text: msg.text }).then(() => {});
    } catch (e) {}
  };

  const aed0 = (n: number) => `AED ${Math.round(Math.abs(n)).toLocaleString()}`;
  // Offline demo answers: roast-toned when Roast mode is on, straight buddy answers otherwise.
  const demoReply = (q: string, roastMode: boolean) => {
    const now = new Date(); const m = now.getMonth(), y = now.getFullYear();
    const monthTx = transactions.filter(t => { const d = new Date(t.date); return d.getMonth() === m && d.getFullYear() === y; });
    const spent = monthTx.reduce((s, t) => s + spendOf(t), 0);
    const byCat: Record<string, number> = {};
    for (const t of monthTx) { if (!isIncome(t)) byCat[t.category] = (byCat[t.category] || 0) + Math.abs(Number(t.amount) || 0); }
    const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
    const topLine = top ? `${top[0]} is your biggest spend at ${aed0(top[1])}` : "no spends yet";
    const qq = q.toLowerCase();
    if (roastMode) {
      if (top) return `You dropped ${aed0(top[1])} on ${top[0]} this month. Bold. Your wallet just filed a complaint. Total damage so far: ${aed0(spent)}.`;
      return "Nothing to roast yet. Add a transaction and I'll bring the heat.";
    }
    if (/afford/.test(qq)) {
      const amt = Number((qq.match(/(\d[\d,]*)/) || [])[1]?.replace(/,/g, "")) || 0;
      if (amt > 0 && amt <= 10000000) { const a = canAfford(userProfile, transactions, amt, bills); return `${a.headline}. ${a.detail}`; }
      return amt > 0
        ? `You've spent ${aed0(spent)} so far this month. Whether ${aed0(amt)} fits depends on your rent buffer - the "Can I afford this?" check on Home gives the exact verdict.`
        : "Tell me the amount and I'll check it against your numbers.";
    }
    if (/rent|cheque/.test(qq)) return `Your rent is ${aed0(Number(userProfile.rent_amount) || 0)} a year, split into ${userProfile.rent_cheques || 1} cheque(s)${userProfile.rent_next_due ? `, next one due ${userProfile.rent_next_due}` : ""}. I keep it aside before anything else.`;
    if (/save/.test(qq)) return top ? `${top[0]} is eating the most (${aed0(top[1])}). Trim that and route it to a goal on the Goals screen.` : "Add a few transactions and I'll spot where to trim.";
    return `This month you've spent ${aed0(spent)}. ${topLine}. Ask me about rent, affording something, or saving more.`;
  };

  const ask = async (text: string, historyBase: ChatMessage[]) => {
    setLoading(true); setSlow(false);
    const t = setTimeout(() => setSlow(true), 6000);
    try {
      if (demoMode) {
        await new Promise(r => setTimeout(r, 900));
        const pr = parseProposal(text);
        if (pr.intent) {
          const list = pr.proposals && pr.proposals.length > 1 ? pr.proposals : pr.proposal ? [pr.proposal] : [];
          const made: ChatMessage[] = list.length
            ? list.map((p, i) => ({ id: uid(), sender: "ai" as const, text: i === 0 ? "Nothing is saved yet. Check the details below and tap Confirm to add it." : "", proposal: p, pstatus: "pending" as const }))
            : [{ id: uid(), sender: "ai" as const, text: pr.problem || "Tell me the amount and the merchant." }];
          setMessages(prev => [...prev, ...made]); made.forEach(persist);
          return;
        }
        const ai: ChatMessage = { id: uid(), sender: "ai", agent: roast ? "SAVAGE_HABIBI" : undefined, text: demoReply(text, roast) };
        setMessages(prev => [...prev, ai]); persist(ai);
        if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(40);
        return;
      }
      const history = historyBase.filter(m => !m.failed).map(m => ({ role: m.sender === "user" ? "user" : "assistant", content: m.text }));
      let data: any = null, ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        try {
          const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: text, history, activeAgent: roast ? "SAVAGE_HABIBI" : forced, userProfile, transactions: transactions.slice(0, 300), bills, learned, goals: extras.goals() }) });
          data = await res.json().catch(() => ({}));
          ok = res.ok && !!data.reply;
          if (!ok && ![502, 503, 504].includes(res.status)) break;
        } catch (e) { data = { error: "Could not reach the server." }; }
        if (!ok) await new Promise(r => setTimeout(r, 2500));
      }
      if (ok) {
        const extra: ProposedTx[] = Array.isArray(data.proposals) ? data.proposals.slice(1) : [];
        const ai: ChatMessage = { id: uid(), sender: "ai", agent: data.agent, text: data.reply, chips: data.chips, proposal: data.proposal || undefined, pstatus: data.proposal ? "pending" : undefined };
        const more: ChatMessage[] = extra.map(p => ({ id: uid(), sender: "ai" as const, text: "", proposal: p, pstatus: "pending" as const }));
        setMessages(prev => [...prev, ai, ...more]); persist(ai);
        if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(40);
      } else {
        setMessages(prev => [...prev, { id: uid(), sender: "ai", text: "I could not get an answer just now. The server may be waking up.", failed: true }]);
      }
    } finally { clearTimeout(t); setLoading(false); setSlow(false); }
  };

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || loading) return;
    const userMsg: ChatMessage = { id: uid(), sender: "user", text };
    const base = [...messages.map(m => ({ ...m, chips: undefined })), userMsg];
    setMessages(prev => [...prev.map(m => ({ ...m, chips: undefined })), userMsg]); persist(userMsg); setInput("");
    ask(text, messages);
  };

  const retry = () => {
    const lastUser = [...messages].reverse().find(m => m.sender === "user");
    if (!lastUser) return;
    const trimmed = messages.filter(m => !m.failed);
    setMessages(trimmed);
    ask(lastUser.text, trimmed.slice(0, trimmed.lastIndexOf(lastUser)));
  };

  const confirmProposal = async (id: string) => {
    const msg = messages.find(m => m.id === id);
    if (!msg?.proposal || msg.pstatus !== "pending") return;
    const p = msg.proposal;
    setMessages(prev => prev.map(m => m.id === id ? { ...m, pstatus: "added" } : m));
    let done = "";
    try {
      if (p.kind === "goal") { if (onAddGoal) { onAddGoal({ name: p.merchant, target: Math.abs(p.amount), saved: 0 }); done = `Added the goal ${p.merchant}, ${aed2(p.amount)}, to your Goals tab.`; } }
      else if (p.kind === "bill") { if (onAddBill) { onAddBill({ name: p.merchant, amount: Math.abs(p.amount), day: p.billDay || 1 }); done = `Reminder set: ${p.merchant} on day ${p.billDay || 1} of each month. You can see it in the Goals tab.`; } }
      else if (onAdd) { await onAdd({ merchant: p.merchant, amount: p.amount, category: p.category, date: p.date }); done = `Added ${p.merchant}, ${aed2(p.amount)}, to your ledger.`; }
    } catch (e) { done = ""; }
    if (!done) { setMessages(prev => prev.map(m => m.id === id ? { ...m, pstatus: "pending" } : m)); return; }
    const ai: ChatMessage = { id: uid(), sender: "ai", text: done };
    setMessages(prev => [...prev, ai]); persist(ai);
  };
  const cancelProposal = (id: string) => setMessages(prev => prev.map(m => m.id === id ? { ...m, pstatus: "cancelled" } : m));

  const lastAi = [...messages].reverse().find(m => m.sender === "ai");

  return (
    <div className={`flex flex-col h-[calc(100vh-96px)] transition-colors duration-500 ${roast ? "bg-[rgba(4,118,208,0.08)]" : ""}`}>
      <div className="px-4 py-3 bg-[var(--nav)] backdrop-blur-xl border-b border-brand-line flex justify-between items-center sticky top-0 z-10">
        <div className="flex items-center gap-2.5">
          <Mascot size={38} />
          <div><p className="font-display font-extrabold text-sm leading-none">Habibi</p><p className="text-[10px] text-brand-muted mt-1">{roast ? "Roast mode" : "Your money buddy"}</p></div>
        </div>
      </div>

      <div className="flex flex-wrap px-3 py-2.5 gap-2">
        {(["AUTO", "COACH", "ANALYST", "SCOUT", "SHEIKH", "ACCOUNTANT"] as const).map(k => (
          <button key={k} onClick={() => setForced(k)} className={`chip flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold whitespace-nowrap ${forced === k && !roast ? "chip-active" : ""}`}>
            {k === "AUTO" ? <Sparkles className="h-3.5 w-3.5" /> : (() => { const I = AGENT_ICON[k]; return <I className="h-3.5 w-3.5" />; })()}
            {k === "AUTO" ? "Auto" : AGENTS[k].name}
          </button>
        ))}
        <button onClick={() => setRoast(!roast)} aria-pressed={roast} className={`chip flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold whitespace-nowrap ${roast ? "chip-active" : ""}`}>
          <Flame className="h-3.5 w-3.5" />Roast mode
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="pt-4 space-y-5 fade-up">
            <div className="text-center space-y-2">
              <div className="float mx-auto w-fit"><Mascot size={96} /></div>
              <p className="font-display text-2xl font-extrabold">Ask me anything</p>
              <p className="text-xs text-brand-muted px-6">Rent, spending, goals, can I afford it. {info.label === "Student" ? "Student-friendly answers, no lectures." : "Straight answers from your own numbers."}</p>
            </div>
            <div className="space-y-2">
              {SUGGESTIONS.map(s => (
                <button key={s} onClick={() => send(s)} className="w-full card px-4 py-3 text-left text-[13px] font-semibold flex items-center justify-between hover:border-[#0A84FF]">
                  <span>{s}</span><ArrowUpRight className="h-4 w-4 text-brand-muted shrink-0" />
                </button>
              ))}
            </div>
            <p className="text-[10px] text-brand-muted text-center px-6">Numbers are calculated by the app, not guessed by the AI.</p>
          </div>
        )}
        {messages.map(m => (
          <div key={m.id} className={`flex items-end gap-2 fade-up ${m.sender === "user" ? "flex-row-reverse" : ""}`}>
            {m.sender === "ai" && <div className="shrink-0"><Mascot size={28} /></div>}
            <div className={m.proposal ? "w-[82%] max-w-[22rem]" : "max-w-[82%]"}>
              {m.text && <div className={`px-4 py-3 rounded-3xl text-sm leading-relaxed whitespace-pre-wrap ${m.sender === "user" ? "bg-brand-bright text-white rounded-br-lg font-medium" : roast ? "bg-[var(--card)] border border-[rgba(4,118,208,0.45)] rounded-bl-lg" : "card rounded-bl-lg"}`}>{m.text}</div>}
              {m.proposal && (
                <div className="card rounded-2xl mt-2 p-4 space-y-3 w-full" data-testid="confirm-card">
                  <p className="text-[10px] uppercase tracking-wide text-brand-muted font-semibold">{m.proposal.kind === "income" ? "Proposed income" : m.proposal.kind === "goal" ? "Proposed goal" : m.proposal.kind === "bill" ? "Proposed reminder" : "Proposed expense"}</p>
                  <div className="flex items-baseline justify-between gap-3"><p className="font-display font-extrabold text-base">{m.proposal.merchant}</p><p className="font-display font-extrabold text-base">{m.proposal.kind === "goal" ? "" : m.proposal.kind === "bill" ? "" : m.proposal.kind === "income" ? "+" : "-"}{m.proposal.kind === "bill" && !m.proposal.amount ? "Amount not set" : aed2(m.proposal.amount)}</p></div>
                  <p className="text-[11px] text-brand-muted">{m.proposal.kind === "goal" ? "Savings goal, target amount" : m.proposal.kind === "bill" ? `Due on day ${m.proposal.billDay} of each month` : `${m.proposal.category} - ${prettyDate(m.proposal.date)}`}</p>
                  {m.proposal.note && <p className="text-[11px] text-brand-muted">{m.proposal.note}</p>}
                  {m.pstatus === "pending" ? (
                    <div className="flex gap-2">
                      <button onClick={() => confirmProposal(m.id)} className="btn-primary flex-1 rounded-full py-2.5 text-xs font-bold flex items-center justify-center gap-1.5"><Check className="h-3.5 w-3.5" />Confirm</button>
                      <button onClick={() => cancelProposal(m.id)} className="chip flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5"><XIcon className="h-3.5 w-3.5" />Cancel</button>
                    </div>
                  ) : <p className="text-[11px] font-semibold text-brand-muted">{m.pstatus === "added" ? (m.proposal.kind === "goal" ? "Added to your goals" : m.proposal.kind === "bill" ? "Reminder set" : "Added to your ledger") : "Cancelled, nothing saved"}</p>}
                </div>
              )}
              {m.sender === "ai" && m.agent && m.agent !== "ORCHESTRATOR" && !m.failed && <p className="text-[10px] text-brand-muted mt-1 ml-2">via {AGENTS[m.agent].name}</p>}
              {m.failed && <button onClick={retry} className="mt-1.5 ml-1 chip px-3 py-1.5 text-[11px] font-bold flex items-center gap-1"><RotateCcw className="h-3 w-3" />Try again</button>}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-end gap-2">
            <div className="shrink-0"><Mascot size={28} /></div>
            <div>
              <div className="card px-4 py-3.5 rounded-3xl rounded-bl-lg flex gap-1.5"><span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-muted" /><span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-muted" /><span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-muted" /></div>
              {slow && <p className="text-[10px] text-brand-muted mt-1 ml-2">Waking the server up, this can take a few seconds</p>}
            </div>
          </div>
        )}
        {!loading && lastAi?.chips && messages[messages.length - 1]?.id === lastAi.id && (
          <div className="flex flex-wrap gap-2 pl-9 pt-1">{lastAi.chips.map(c => <button key={c} onClick={() => send(c)} className="chip px-3.5 py-2 text-[11px] font-semibold scale-in">{c}</button>)}</div>
        )}
        <div ref={endRef} />
      </div>

      <div className="p-3 border-t border-brand-line bg-[var(--nav)] backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <Sparkles className="h-4 w-4 text-brand-bright absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send(input)} placeholder={roast ? "Ask, if you dare" : "Ask anything..."} className="w-full input-soft rounded-full pl-11 pr-5 py-3.5 text-sm" aria-label="Message" />
          </div>
          <button onClick={() => send(input)} disabled={!input.trim() || loading} className={`w-12 h-12 rounded-full flex items-center justify-center btn-primary`} aria-label="Send"><Send className="h-4 w-4" /></button>
        </div>
        <p className="text-[10px] text-brand-muted text-center mt-2">AI can make mistakes. Educational guidance, not financial advice.</p>
      </div>
      {showAgentsTour && <AgentsTour onClose={closeAgentsTour} onAsk={(t) => setInput(t)} />}
    </div>
  );
}

