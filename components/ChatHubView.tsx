"use client";
import React from "react";

import { useState, useRef, useEffect } from "react";
import { AGENTS, AgentKey } from "@/lib/agents";
import { supabase } from "@/lib/supabase";
import { Send, Flame, Check, X as XIcon, ArrowUpRight, RotateCcw, Sparkles, Palmtree, BarChart3, Timer, Compass, Crown, Scale, SquarePen, History, Pencil, Trash2, MessageSquare} from "lucide-react";

const AGENT_ICON: Record<string, React.ComponentType<any>> = { ORCHESTRATOR: Palmtree, SAVAGE_HABIBI: Flame, ANALYST: BarChart3, COACH: Timer, SCOUT: Compass, SHEIKH: Crown, ACCOUNTANT: Scale };
import { Profile, Tx, Bill, personaInfo, spendOf, isIncome, parseProposal, canAfford, ProposedTx, aed2, prettyDate, monthLabel } from "@/lib/finance";
import { CATEGORY_COLOR } from "@/lib/categories";
import { extras, ChatConvo } from "@/lib/extras";
import { writeCloud } from "@/lib/cloud";
import Mascot from "./Mascot";
import { StreamText, Thinking, SuccessCheck, toast } from "./ui";
import AgentsTour from "./AgentsTour";

interface ChartData { type: "pie"; title: string; data: { label: string; value: number; color: string }[] }
interface TableData { title: string; columns: string[]; rows: string[][] }
interface ChatMessage { id: string; sender: "ai" | "user"; text: string; agent?: AgentKey; chips?: string[]; failed?: boolean; proposal?: ProposedTx; pstatus?: "pending" | "added" | "cancelled"; chart?: ChartData; table?: TableData }

// Code computes the numbers; this only draws them.
function PieCard({ chart }: { chart: ChartData }) {
  const total = chart.data.reduce((s, d) => s + d.value, 0) || 1;
  let acc = 0;
  return (
    <div className="card rounded-2xl mt-2 p-4 w-full" data-testid="chart-card">
      <p className="text-[10px] uppercase tracking-wide text-brand-muted font-semibold">{chart.title}</p>
      <div className="flex items-center gap-4 mt-3">
        <svg viewBox="0 0 42 42" className="w-28 h-28 shrink-0" role="img" aria-label={chart.title}>
          <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--mist, #EEF3F8)" strokeWidth="7" />
          {chart.data.map((d, i) => {
            const pct = (d.value / total) * 100;
            const off = 25 - acc; acc += pct;
            return <circle key={i} cx="21" cy="21" r="15.9155" fill="none" stroke={d.color} strokeWidth="7" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={off} />;
          })}
        </svg>
        <div className="flex-1 min-w-0 space-y-1.5">
          {chart.data.map((d, i) => (
            <div key={i} className="flex items-center gap-2 text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
              <span className="flex-1 truncate font-medium">{d.label}</span>
              <span className="font-semibold">{aed2(d.value)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TableCard({ table }: { table: TableData }) {
  return (
    <div className="card rounded-2xl mt-2 p-4 w-full overflow-x-auto" data-testid="table-card">
      <p className="text-[10px] uppercase tracking-wide text-brand-muted font-semibold">{table.title}</p>
      <table className="w-full mt-2 text-[11px]">
        <thead><tr>{table.columns.map((c, i) => <th key={i} className="text-left text-brand-muted font-semibold pb-1.5 pr-3 whitespace-nowrap">{c}</th>)}</tr></thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i} className="border-t border-brand-line">{r.map((cell, j) => <td key={j} className={`py-1.5 pr-3 whitespace-nowrap ${j === r.length - 1 ? "font-semibold" : ""}`}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SUGGESTIONS = ["Where did my money go?", "Can I afford 500 AED?", "When is my next rent cheque?", "Help me save more"];
const uid = () => Math.random().toString(36).slice(2);
const MAX_SAVED_CHATS = 15;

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
  const [freshId, setFreshId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const info = personaInfo(userProfile);

  // Saved conversations: a ChatGPT-style list. Stored on the device, and on the
  // account (user metadata) when signed in, so they follow the user across devices.
  const [convos, setConvos] = useState<ChatConvo[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const booted = useRef(false);

  const persistConvos = (list: ChatConvo[]) => {
    const trimmed = list.slice(0, MAX_SAVED_CHATS);
    extras.saveChats(trimmed);
    if (!demoMode) writeCloud({ chats: trimmed });
    return trimmed;
  };

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  // First load: read saved conversations; move any old single-history store into one "Earlier chat".
  useEffect(() => {
    if (booted.current) return; booted.current = true;
    (async () => {
      let list = extras.chats().filter(c => c && c.id && Array.isArray(c.messages));
      if (!list.length) {
        let old: { sender: "ai" | "user"; agent?: string; text: string }[] = [];
        try {
          if (demoMode) {
            const raw = localStorage.getItem("habibi_chat");
            if (raw) old = (JSON.parse(raw) || []).filter((m: any) => m && m.text).map((m: any) => ({ sender: m.sender, agent: m.agent, text: m.text }));
          } else if (userId) {
            const { data } = await supabase.from("chat_messages").select("sender,agent,text").eq("user_id", userId).order("created_at", { ascending: true }).limit(100);
            if (data && data.length) old = data.map((r: any) => ({ sender: r.sender, agent: r.agent || undefined, text: r.text }));
          }
        } catch (e) {}
        if (old.length) {
          list = [{ id: uid(), title: "Earlier chat", at: Date.now(), messages: old.slice(-100) }];
          persistConvos(list);
        }
      }
      setConvos(list);
      if (list.length) {
        const latest = list[0];
        setActiveId(latest.id);
        setFreshId(null);
        setMessages(latest.messages.map(m => ({ ...m, id: uid(), agent: m.agent as AgentKey | undefined })));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, demoMode]);

  // Mirror the on-screen messages into the active conversation and save it.
  useEffect(() => {
    if (!activeId || !messages.length) return;
    const stored = messages.filter(m => !m.failed && m.text).slice(-100).map(m => ({ sender: m.sender, agent: m.agent, text: m.text }));
    setConvos(prev => {
      if (!prev.some(c => c.id === activeId)) return prev;
      const next = prev.map(c => c.id === activeId ? { ...c, messages: stored, at: Date.now() } : c);
      persistConvos(next);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, activeId]);

  const startNewChat = () => { setRoast(false); setForced("AUTO"); setActiveId(null); setMessages([]); setShowHistory(false); setRenameId(null); };

  const ensureConvo = (firstText: string): string => {
    if (activeId) return activeId;
    const id = uid();
    const title = firstText.trim().replace(/\s+/g, " ").slice(0, 42) || "New chat";
    setConvos(prev => persistConvos([{ id, title, at: Date.now(), messages: [] }, ...prev]));
    setActiveId(id);
    return id;
  };

  const openConvo = (id: string) => {
    const c = convos.find(x => x.id === id);
    if (!c) return;
    setActiveId(id);
    setFreshId(null);
    setMessages(c.messages.map(m => ({ ...m, id: uid(), agent: m.agent as AgentKey | undefined })));
    setShowHistory(false); setRenameId(null);
  };

  const saveRename = () => {
    const t = renameText.trim().slice(0, 60);
    if (renameId && t) setConvos(prev => persistConvos(prev.map(c => c.id === renameId ? { ...c, title: t } : c)));
    setRenameId(null);
  };

  const deleteConvo = (id: string) => {
    setConvos(prev => persistConvos(prev.filter(c => c.id !== id)));
    if (activeId === id) startNewChat();
  };

  const aed0 = (n: number) => `AED ${Math.round(Math.abs(n)).toLocaleString()}`;
  // Append AI messages and stream only the first fresh one; history opens still.
  const pushAi = (...msgs: ChatMessage[]) => { if (msgs.length) setFreshId(msgs[0].id); setMessages(prev => [...prev, ...msgs]); };

  // Chart/table answers computed locally (used offline in demo; live answers come from the server).
  const computePie = (): ChartData | null => {
    const now = new Date(); const m = now.getMonth(), y = now.getFullYear();
    const byCat: Record<string, number> = {};
    for (const t of transactions) { const d = new Date(t.date); if (d.getMonth() !== m || d.getFullYear() !== y || isIncome(t)) continue; byCat[t.category] = (byCat[t.category] || 0) + Math.abs(Number(t.amount) || 0); }
    const rows = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    if (!rows.length) return null;
    const top = rows.slice(0, 7);
    const rest = rows.slice(7).reduce((s, [, v]) => s + v, 0);
    const data = top.map(([label, value]) => ({ label, value: Math.round(value * 100) / 100, color: CATEGORY_COLOR[label] || "#0476D0" }));
    if (rest > 0) data.push({ label: "Everything else", value: Math.round(rest * 100) / 100, color: "#9BA7B4" });
    return { type: "pie", title: `Spending in ${monthLabel(`${y}-${String(m + 1).padStart(2, "0")}`)}`, data };
  };
  const computeTable = (): TableData | null => {
    const recent = [...transactions].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 10);
    if (!recent.length) return null;
    return { title: "Recent transactions", columns: ["Date", "Merchant", "Category", "Amount"], rows: recent.map(t => [prettyDate(t.date), String(t.merchant).slice(0, 24), t.category, `${isIncome(t) ? "+" : "-"}${aed2(Math.abs(Number(t.amount) || 0))}`]) };
  };
  const chartIntent = (q: string): "pie" | "txtable" | null => {
    const s = q.toLowerCase();
    if (/pie|chart|graph|donut|visuali|breakdown/.test(s) && !/afford/.test(s)) return "pie";
    if (/\btable\b/.test(s) || /(list|show)( me)?( my)?( recent)? (transactions|expenses|spending|purchases)/.test(s)) return "txtable";
    return null;
  };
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
        const ci = chartIntent(text);
        if (ci === "pie") {
          const chart = computePie();
          const total = chart ? chart.data.reduce((s, d) => s + d.value, 0) : 0;
          const top = chart?.data[0];
          pushAi({ id: uid(), sender: "ai", agent: "ANALYST", chart: chart || undefined, text: chart ? `Here is where your ${aed0(total)} went this month. ${top ? `${top.label} is the biggest slice at ${aed0(top.value)}.` : ""}` : "There is no spending recorded this month yet, so there is nothing to chart." });
          return;
        }
        if (ci === "txtable") {
          const table = computeTable();
          pushAi({ id: uid(), sender: "ai", agent: "ANALYST", table: table || undefined, text: table ? `Your ${table.rows.length} most recent transactions.` : "There are no transactions yet, so there is nothing to list." });
          return;
        }
        const pr = parseProposal(text);
        if (pr.intent) {
          const list = pr.proposals && pr.proposals.length > 1 ? pr.proposals : pr.proposal ? [pr.proposal] : [];
          const made: ChatMessage[] = list.length
            ? list.map((p, i) => ({ id: uid(), sender: "ai" as const, text: i === 0 ? "Nothing is saved yet. Check the details below and tap Confirm to add it." : "", proposal: p, pstatus: "pending" as const }))
            : [{ id: uid(), sender: "ai" as const, text: pr.problem || "Tell me the amount and the merchant." }];
          pushAi(...made);
          return;
        }
        const ai: ChatMessage = { id: uid(), sender: "ai", agent: roast ? "SAVAGE_HABIBI" : undefined, text: demoReply(text, roast) };
        pushAi(ai);
        if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(40);
        return;
      }
      const history = historyBase.filter(m => !m.failed).map(m => ({ role: m.sender === "user" ? "user" : "assistant", content: m.text }));
      let data: any = null, ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        try {
          const tok = (await supabase.auth.getSession()).data.session?.access_token || "";
          const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
            body: JSON.stringify({ message: text, history, activeAgent: roast ? "SAVAGE_HABIBI" : forced, userProfile, transactions: transactions.slice(0, 300), bills, learned, goals: extras.goals(), chatMemory: buildChatMemory() }) });
          data = await res.json().catch(() => ({}));
          ok = res.ok && !!data.reply;
          if (!ok && ![502, 503, 504].includes(res.status)) break;
        } catch (e) { data = { error: "Could not reach the server." }; }
        if (!ok) await new Promise(r => setTimeout(r, 2500));
      }
      if (ok) {
        const extra: ProposedTx[] = Array.isArray(data.proposals) ? data.proposals.slice(1) : [];
        const ai: ChatMessage = { id: uid(), sender: "ai", agent: data.agent, text: data.reply, chips: data.chips, proposal: data.proposal || undefined, pstatus: data.proposal ? "pending" : undefined, chart: data.chart || undefined, table: data.table || undefined };
        const more: ChatMessage[] = extra.map(p => ({ id: uid(), sender: "ai" as const, text: "", proposal: p, pstatus: "pending" as const }));
        pushAi(ai, ...more);
        if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(40);
      } else {
        pushAi({ id: uid(), sender: "ai", text: "I could not get an answer just now. The server may be waking up.", failed: true });
      }
    } finally { clearTimeout(t); setLoading(false); setSlow(false); }
  };

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || loading) return;
    ensureConvo(text);
    const userMsg: ChatMessage = { id: uid(), sender: "user", text };
    setMessages(prev => [...prev.map(m => ({ ...m, chips: undefined })), userMsg]); setInput("");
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
    toast(p.kind === "goal" ? "Goal added" : p.kind === "bill" ? "Reminder set" : "Added to your ledger");
    pushAi({ id: uid(), sender: "ai", text: done });
  };
  const cancelProposal = (id: string) => setMessages(prev => prev.map(m => m.id === id ? { ...m, pstatus: "cancelled" } : m));

  // A compact digest of the user's other saved chats, so answers can use context from them.
  const buildChatMemory = (): string => {
    const others = convos.filter(c => c.id !== activeId).slice(0, 4);
    const lines: string[] = [];
    for (const c of others) {
      const bits = c.messages.filter(m => m.sender === "user").slice(-3).map(m => m.text.replace(/\s+/g, " ").slice(0, 90));
      if (bits.length) lines.push(`Chat "${c.title.slice(0, 40)}": ${bits.join(" | ")}`);
    }
    return lines.join("\n").slice(0, 1500);
  };

  const lastAi = [...messages].reverse().find(m => m.sender === "ai");

  // ChatGPT-style list: New chat on top, then saved conversations with rename and delete.
  const historyPanel = (
    <div className="flex flex-col h-full">
      <button onClick={startNewChat} className="btn-primary rounded-full px-4 py-3 text-xs font-bold flex items-center justify-center gap-1.5 mx-1 mt-1">
        <SquarePen className="h-4 w-4" />New chat
      </button>
      <p className="eyebrow px-3 pt-4 pb-1.5">Recents</p>
      <div className="flex-1 overflow-y-auto px-1 pb-3 space-y-1">
        {convos.length === 0 && <p className="text-[11px] text-brand-muted px-3 py-4">No saved chats yet. Your conversations are saved here automatically.</p>}
        {convos.map(c => (
          <div key={c.id} className={`group rounded-2xl px-3 py-2.5 flex items-center gap-2 ${c.id === activeId ? "bg-brand-foam" : "hover:bg-brand-foam/60"}`}>
            {renameId === c.id ? (
              <div className="flex-1 flex items-center gap-1.5">
                <input autoFocus value={renameText} onChange={e => setRenameText(e.target.value)} onKeyDown={e => { if (e.key === "Enter") saveRename(); if (e.key === "Escape") setRenameId(null); }} className="flex-1 input-soft rounded-full px-3 py-1.5 text-xs" aria-label="Chat name" />
                <button onClick={saveRename} aria-label="Save name" className="text-brand-bright"><Check className="h-4 w-4" /></button>
                <button onClick={() => setRenameId(null)} aria-label="Cancel rename" className="text-brand-muted"><XIcon className="h-4 w-4" /></button>
              </div>
            ) : (<>
              <button onClick={() => openConvo(c.id)} className="flex-1 min-w-0 text-left">
                <span className="block text-[12px] font-semibold truncate">{c.title}</span>
                <span className="block text-[10px] text-brand-muted">{new Date(c.at).toLocaleDateString("en-AE", { day: "numeric", month: "short" })} · {c.messages.length} message{c.messages.length === 1 ? "" : "s"}</span>
              </button>
              <button onClick={() => { setRenameId(c.id); setRenameText(c.title); }} aria-label="Rename chat" className="text-brand-muted hover:text-brand-bright shrink-0"><Pencil className="h-3.5 w-3.5" /></button>
              <button onClick={() => deleteConvo(c.id)} aria-label="Delete chat" className="text-brand-muted hover:text-brand-coral shrink-0"><Trash2 className="h-3.5 w-3.5" /></button>
            </>)}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-96px)]">
      {/* Desktop: ChatGPT-style left sidebar */}
      <aside className="hidden lg:flex flex-col w-[240px] shrink-0 border-r border-brand-line bg-[var(--card)] p-3" aria-label="Chat history">
        {historyPanel}
      </aside>

      {/* Mobile: slide-out drawer */}
      {showHistory && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-label="Chat history">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowHistory(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[280px] bg-[var(--card)] border-r border-brand-line p-3 shadow-xl t-drawer-in">
            <div className="flex items-center justify-between px-1 pb-2">
              <p className="font-display font-extrabold text-sm flex items-center gap-1.5"><MessageSquare className="h-4 w-4 text-brand-bright" />Chats</p>
              <button onClick={() => setShowHistory(false)} aria-label="Close history" className="w-9 h-9 rounded-full btn-ghost flex items-center justify-center"><XIcon className="h-4 w-4" /></button>
            </div>
            {historyPanel}
          </div>
        </div>
      )}

      <div className={`flex-1 flex flex-col min-w-0 transition-colors duration-500 ${roast ? "bg-[rgba(4,118,208,0.08)]" : ""}`}>
      <div className="px-4 py-3 bg-[var(--nav)] backdrop-blur-xl border-b border-brand-line flex justify-between items-center sticky top-0 z-10">
        <div className="flex items-center gap-2.5">
          <button onClick={() => setShowHistory(true)} aria-label="Open chat history" className="lg:hidden w-9 h-9 rounded-full btn-ghost flex items-center justify-center -ml-1"><History className="h-4 w-4" /></button>
          <Mascot size={38} />
          <div><p className="font-display font-extrabold text-sm leading-none">Habibi</p><p className="text-[10px] text-brand-muted mt-1">{roast ? "Roast mode" : "Your money buddy"}</p></div>
        </div>
        <button onClick={startNewChat} aria-label="New chat" className="lg:hidden w-9 h-9 rounded-full btn-ghost flex items-center justify-center"><SquarePen className="h-4 w-4" /></button>
      </div>

      <div className="flex flex-wrap px-3 py-2.5 gap-2">
        {(["AUTO", "COACH", "ANALYST", "SCOUT", "SHEIKH", "ACCOUNTANT"] as const).map(k => (
          <button key={k} onClick={() => { setRoast(false); setForced(k); }} className={`chip flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold whitespace-nowrap ${forced === k && !roast ? "chip-active" : ""}`}>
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
            <div className={(m.proposal || m.chart || m.table) ? "w-[85%] max-w-[24rem]" : "max-w-[82%]"}>
              {m.text && <div className={`px-4 py-3 rounded-3xl text-sm leading-relaxed whitespace-pre-wrap ${m.sender === "user" ? "bg-brand-bright text-white rounded-br-lg font-medium" : roast ? "bg-[var(--card)] border border-[rgba(4,118,208,0.45)] rounded-bl-lg" : "card rounded-bl-lg"}`}>{m.sender === "ai" && m.id === freshId && !m.failed ? <StreamText text={m.text} /> : m.text}</div>}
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
                  ) : m.pstatus === "added" ? (
                    <p className="text-[11px] font-semibold text-brand-mid flex items-center gap-1.5"><SuccessCheck size={14} />{m.proposal.kind === "goal" ? "Added to your goals" : m.proposal.kind === "bill" ? "Reminder set" : "Added to your ledger"}</p>
                  ) : <p className="text-[11px] font-semibold text-brand-muted">Cancelled, nothing saved</p>}
                </div>
              )}
              {m.chart && <PieCard chart={m.chart} />}
              {m.table && <TableCard table={m.table} />}
              {m.sender === "ai" && m.agent && m.agent !== "ORCHESTRATOR" && !m.failed && <p className="text-[10px] text-brand-muted mt-1 ml-2">via {AGENTS[m.agent].name}</p>}
              {m.failed && <button onClick={retry} className="mt-1.5 ml-1 chip px-3 py-1.5 text-[11px] font-bold flex items-center gap-1"><RotateCcw className="h-3 w-3" />Try again</button>}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-end gap-2">
            <div className="shrink-0"><Mascot size={28} /></div>
            <div>
              <div className="card px-4 py-3 rounded-3xl rounded-bl-lg">
                <Thinking className="text-[12px] font-semibold" states={slow
                  ? ["Waking the server up", "Almost there", "Still with you"]
                  : roast
                    ? ["Savage Habibi is loading the roast", "Sharpening the knives", "Reading your spending out loud"]
                    : forced !== "AUTO"
                      ? [`${AGENTS[forced].name} is thinking`, "Crunching your numbers", "Checking your budgets"]
                      : ["Habibi is thinking", "Crunching your numbers", "Checking your budgets"]} />
              </div>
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
    </div>
  );
}
