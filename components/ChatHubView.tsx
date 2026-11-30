"use client";

import { useState, useRef, useEffect } from "react";
import { AGENTS, AgentKey } from "@/lib/agents";
import AgentsTour from "@/components/AgentsTour";
import { supabase } from "@/lib/supabase";
import { Send, Flame, ArrowUpRight, RotateCcw } from "lucide-react";
import { Profile, Tx, Bill, personaInfo } from "@/lib/finance";
import { extras } from "@/lib/extras";

interface ChatMessage { id: string; sender: "ai" | "user"; text: string; agent?: AgentKey; chips?: string[]; failed?: boolean }

const SUGGESTIONS = ["Where did my money go?", "Can I afford 500 AED?", "When is my next rent cheque?", "Help me save more"];
const uid = () => Math.random().toString(36).slice(2);

export default function ChatHubView({ userProfile, transactions, bills, learned, userId, demoMode }: { userProfile: Profile; transactions: Tx[]; bills: Bill[]; learned: Record<string, string>; userId: string | null; demoMode: boolean }) {
  const [forced, setForced] = useState<"AUTO" | AgentKey>("AUTO");
  const [roast, setRoast] = useState(false);
  const [input, setInput] = useState("");
  const [showAgentsTour, setShowAgentsTour] = useState(false);
  useEffect(() => { try { if (!localStorage.getItem("habibi_agents_tour_seen")) setShowAgentsTour(true); } catch (e) {} }, []);
  const closeAgentsTour = () => { try { localStorage.setItem("habibi_agents_tour_seen", "1"); } catch (e) {} setShowAgentsTour(false); };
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

  const ask = async (text: string, historyBase: ChatMessage[]) => {
    setLoading(true); setSlow(false);
    const t = setTimeout(() => setSlow(true), 6000);
    const history = historyBase.filter(m => !m.failed).map(m => ({ role: m.sender === "user" ? "user" : "assistant", content: m.text }));
    try {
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
        const ai: ChatMessage = { id: uid(), sender: "ai", agent: data.agent, text: data.reply, chips: data.chips };
        setMessages(prev => [...prev, ai]); persist(ai);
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

  const lastAi = [...messages].reverse().find(m => m.sender === "ai");

  return (
    <div className={`flex flex-col h-[calc(100vh-96px)] transition-colors duration-500 ${roast ? "bg-[#FFF0EB]" : ""}`}>
      <div className="px-4 py-3 bg-white/80 backdrop-blur-xl border-b border-brand-line flex justify-between items-center sticky top-0 z-10">
        <div className="flex items-center gap-2.5">
          <div className="orb w-9 h-9 rounded-full flex items-center justify-center"><img src="/logo.png" alt="" className="w-5 h-5 rounded" /></div>
          <div><p className="font-display font-extrabold text-sm leading-none">Habibi</p><p className="text-[10px] text-brand-muted mt-1">{roast ? "Roast mode" : "Your money buddy"}</p></div>
        </div>
        <button onClick={() => setShowAgentsTour(true)} className="text-[10px] font-bold tracking-wider text-brand-muted border border-brand-line rounded-full px-2.5 py-1.5 bg-white" aria-label="Meet the 7 helpers">MEET THE 7</button>
        <button onClick={() => setRoast(!roast)} aria-pressed={roast} className={`flex items-center gap-1.5 px-3 py-2 rounded-full border text-[11px] font-bold ${roast ? "bg-brand-coral text-white border-brand-coral" : "bg-white border-brand-line"}`}>
          <Flame className="h-3.5 w-3.5" />Roast mode
        </button>
      </div>

      {!roast && (
        <div className="flex overflow-x-auto px-3 py-2.5 gap-2 no-scrollbar">
          {(["AUTO", "COACH", "ANALYST", "SCOUT", "SHEIKH", "ACCOUNTANT"] as const).map(k => (
            <button key={k} onClick={() => setForced(k)} className={`chip flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold whitespace-nowrap ${forced === k ? "chip-active" : ""}`}>
              {k === "AUTO" ? "✨ Auto" : `${AGENTS[k].icon} ${AGENTS[k].name}`}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="pt-4 space-y-5 fade-up">
            <div className="text-center space-y-2">
              <div className="orb float w-20 h-20 rounded-full mx-auto flex items-center justify-center"><img src="/logo.png" alt="Habibi" className="w-11 h-11 rounded-xl" /></div>
              <p className="font-display text-2xl font-extrabold">Ask me anything</p>
              <p className="text-xs text-brand-muted px-6">Rent, spending, goals, can I afford it. {info.label === "Student" ? "Student-friendly answers, no lectures." : "Straight answers from your own numbers."}</p>
            </div>
            <div className="space-y-2">
              {SUGGESTIONS.map(s => (
                <button key={s} onClick={() => send(s)} className="w-full card px-4 py-3 text-left text-[13px] font-semibold flex items-center justify-between hover:border-brand-ink">
                  <span>{s}</span><ArrowUpRight className="h-4 w-4 text-brand-muted shrink-0" />
                </button>
              ))}
            </div>
            <p className="text-[10px] text-brand-muted text-center px-6">Numbers are calculated by the app, not guessed by the AI.</p>
          </div>
        )}
        {messages.map(m => (
          <div key={m.id} className={`flex items-end gap-2 fade-up ${m.sender === "user" ? "flex-row-reverse" : ""}`}>
            {m.sender === "ai" && <div className="w-7 h-7 rounded-xl bg-brand-foam border border-brand-line flex items-center justify-center text-sm shrink-0">{m.agent ? AGENTS[m.agent]?.icon : "🌴"}</div>}
            <div className="max-w-[82%]">
              <div className={`px-4 py-3 rounded-3xl text-sm leading-relaxed whitespace-pre-wrap ${m.sender === "user" ? "bg-gradient-to-br from-[#17A86A] to-[#0F8A57] text-white rounded-br-lg font-medium shadow-soft" : roast ? "bg-white border border-[#FFD3C6] rounded-bl-lg" : "card rounded-bl-lg"}`}>{m.text}</div>
              {m.sender === "ai" && m.agent && m.agent !== "ORCHESTRATOR" && !m.failed && <p className="text-[10px] text-brand-muted mt-1 ml-2">via {AGENTS[m.agent].name}</p>}
              {m.failed && <button onClick={retry} className="mt-1.5 ml-1 chip px-3 py-1.5 text-[11px] font-bold flex items-center gap-1"><RotateCcw className="h-3 w-3" />Try again</button>}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-end gap-2">
            <div className="w-7 h-7 rounded-xl bg-brand-foam border border-brand-line flex items-center justify-center text-sm">🌴</div>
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

      <div className="p-3 border-t border-brand-line bg-white/80 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send(input)} placeholder={roast ? "Say something, if you dare" : "Message Habibi"} className="flex-1 input-soft rounded-full px-5 py-3.5 text-sm" aria-label="Message" />
          <button onClick={() => send(input)} disabled={!input.trim() || loading} className={`w-12 h-12 rounded-full flex items-center justify-center ${roast ? "bg-brand-coral text-white" : "btn-primary"}`} aria-label="Send"><Send className="h-4 w-4" /></button>
        </div>
        <p className="text-[10px] text-brand-muted text-center mt-2">AI can make mistakes. Educational guidance, not financial advice.</p>
      </div>
      {showAgentsTour && <AgentsTour onClose={closeAgentsTour} onAsk={(t) => setInput(t)} />}
</div>
  );
}


