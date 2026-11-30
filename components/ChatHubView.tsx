"use client";

import { useState, useRef, useEffect } from "react";
import { AGENTS, UserProfile } from "@/lib/agents";
import { supabase } from "@/lib/supabase";
import { Send, Sparkles, Flame, ArrowUpRight } from "lucide-react";
import AgentsTour from "@/components/AgentsTour";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

const mdComponents = {
  p: ({ children }: any) => <p className="mb-2 last:mb-0">{children}</p>,
  strong: ({ children }: any) => <strong className="font-bold text-brand-ink">{children}</strong>,
  h1: ({ children }: any) => <p className="font-display font-bold text-base text-brand-ink mt-3 mb-1">{children}</p>,
  h2: ({ children }: any) => <p className="font-display font-bold text-base text-brand-ink mt-3 mb-1">{children}</p>,
  h3: ({ children }: any) => <p className="font-display font-bold text-sm text-brand-ink mt-3 mb-1">{children}</p>,
  ul: ({ children }: any) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
  ol: ({ children }: any) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
  table: ({ children }: any) => <div className="overflow-x-auto my-2"><table className="w-full text-xs border-collapse">{children}</table></div>,
  th: ({ children }: any) => <th className="border-b border-brand-line text-left py-1.5 pr-3 font-bold text-brand-ink">{children}</th>,
  td: ({ children }: any) => <td className="border-b border-brand-line/60 py-1.5 pr-3 align-top">{children}</td>,
  code: ({ children }: any) => <code className="bg-brand-foam rounded px-1 py-0.5 text-[11px]">{children}</code>,
  blockquote: ({ children }: any) => <div className="border-l-2 border-brand-mid/50 pl-3 my-2 text-brand-muted">{children}</div>,
  hr: () => <div className="border-t border-brand-line my-3" />
};

interface ChatMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
  agent?: keyof typeof AGENTS;
}

const SUGGESTIONS = [
  "Where did my money go this month?",
  "Roast my spending",
  "Can I afford a 100 AED dinner tonight?",
  "Help me plan my rent cheques"
];

export default function ChatHubView({ userProfile, transactions, userId, demoMode }: { userProfile: UserProfile; transactions: any[]; userId: string | null; demoMode: boolean }) {
  const [activeAgent, setActiveAgent] = useState<keyof typeof AGENTS>("ORCHESTRATOR");
  const [savageMode, setSavageMode] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [showAgentsTour, setShowAgentsTour] = useState(false);

  // First time the chat opens on this device: tour of the 7 helpers
  useEffect(() => {
    try {
      if (!localStorage.getItem("habibi_agents_tour_seen")) setShowAgentsTour(true);
    } catch (e) {}
  }, []);

  const closeAgentsTour = () => {
    try { localStorage.setItem("habibi_agents_tour_seen", "1"); } catch (e) {}
    setShowAgentsTour(false);
  };

  useEffect(() => {
    if (savageMode) {
      setActiveAgent("SAVAGE_HABIBI");
    } else {
      setActiveAgent("ORCHESTRATOR");
    }
  }, [savageMode]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Chat memory: reload past messages (Cleo-style continuity)
  useEffect(() => {
    (async () => {
      try {
        if (demoMode) {
          const raw = localStorage.getItem("habibi_chat");
          if (raw) setMessages(JSON.parse(raw).slice(-50));
          return;
        }
        if (!userId) return;
        const { data } = await supabase.from("chat_messages").select("sender,agent,text").eq("user_id", userId).order("created_at", { ascending: true }).limit(100);
        if (data && data.length) setMessages(data.map((r: any) => ({ id: Math.random().toString(), sender: r.sender, agent: r.agent, text: r.text })));
      } catch (e) { /* table may not exist yet; chat still works */ }
    })();
  }, [userId, demoMode]);

  const persistMessage = (msg: ChatMessage) => {
    try {
      if (demoMode) {
        const raw = localStorage.getItem("habibi_chat");
        const arr = raw ? JSON.parse(raw) : [];
        arr.push(msg);
        localStorage.setItem("habibi_chat", JSON.stringify(arr.slice(-100)));
        return;
      }
      if (!userId) return;
      supabase.from("chat_messages").insert({ user_id: userId, sender: msg.sender, agent: msg.agent || null, text: msg.text }).then(() => {});
    } catch (e) { /* non-fatal */ }
  };

  const sendText = async (rawText: string) => {
    const userMsgText = rawText.trim();
    if (!userMsgText || loading) return;

    const userMsg: ChatMessage = { id: Math.random().toString(), sender: "user", text: userMsgText };
    setMessages(prev => [...prev, userMsg]);
    persistMessage(userMsg);
    setInput("");
    setLoading(true);

    try {
      const chatHistory = messages.map(m => ({
        role: m.sender === "user" ? "user" : "assistant",
        content: m.text
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsgText,
          history: chatHistory,
          activeAgent: savageMode ? "SAVAGE_HABIBI" : activeAgent,
          userProfile,
          transactions: transactions.slice(0, 120)
        })
      });

      const data = await res.json();
      const answeringAgent = savageMode ? "SAVAGE_HABIBI" : activeAgent;
      if (!res.ok || data.error) {
        const errMsg: ChatMessage = { id: Math.random().toString(), sender: "ai", agent: answeringAgent, text: `Wallah something broke: ${data.error || "no reply from the agent"}. Try again in a moment.` };
        setMessages(prev => [...prev, errMsg]);
        persistMessage(errMsg);
      } else if (data.reply) {
        const aiMsg: ChatMessage = { id: Math.random().toString(), sender: "ai", agent: answeringAgent, text: data.reply };
        setMessages(prev => [...prev, aiMsg]);
        persistMessage(aiMsg);

        // Haptic feedback trigger on response
        if (typeof window !== "undefined" && window.navigator.vibrate) {
          window.navigator.vibrate(savageMode ? [150, 50, 150] : 100);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = () => sendText(input);

  return (
    <div className={`flex flex-col h-[calc(100vh-80px)] transition-colors duration-500 ${savageMode ? "bg-[#FDF1F1]" : "bg-brand-mint"}`}>
      {/* Top Bar / Savage Toggle */}
      <div className="px-4 py-3 border-b border-brand-line bg-white/70 backdrop-blur-xl flex justify-between items-center sticky top-0 z-10">
        <div className="flex items-center space-x-2">
          {savageMode ? <Flame className="text-rose-500 h-4 w-4" /> : <Sparkles className="text-brand-mid h-4 w-4" />}
          <span className={`font-display font-bold text-xs uppercase tracking-[0.2em] ${savageMode ? "text-rose-500" : "text-brand-ink"}`}>The Majlis</span>
        </div>
        <button
          onClick={() => setShowAgentsTour(true)}
          className="text-[10px] font-bold tracking-wider text-brand-muted border border-brand-line rounded-full px-2.5 py-1.5 bg-white"
          aria-label="Meet the 7 helpers"
        >
          MEET THE 7
        </button>
        <button
          onClick={() => setSavageMode(!savageMode)}
          className={`flex items-center space-x-2 px-3 py-1.5 rounded-full border transition ${
            savageMode
              ? "bg-rose-50 border-rose-300"
              : "bg-white border-brand-line"
          }`}
        >
          <span className={`text-[9px] font-bold tracking-wider ${savageMode ? "text-rose-500" : "text-brand-muted"}`}>SAVAGE MODE</span>
          <span className={`w-8 h-[18px] rounded-full relative transition-colors ${savageMode ? "bg-rose-500" : "bg-brand-line"}`}>
            <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${savageMode ? "left-[18px]" : "left-[2px]"}`} />
          </span>
        </button>
      </div>

      {/* Specialty Agent Select Bar (Hidden in Savage Mode) */}
      {!savageMode && (
        <div className="flex overflow-x-auto px-3 py-2.5 space-x-2 border-b border-brand-line/70 no-scrollbar">
          {(Object.keys(AGENTS) as Array<keyof typeof AGENTS>).map(key => (
            <button
              key={key}
              onClick={() => setActiveAgent(key)}
              className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-full text-[11px] font-semibold whitespace-nowrap chip ${activeAgent === key ? "chip-active" : ""}`}
            >
              <span>{AGENTS[key].icon}</span>
              <span>{AGENTS[key].name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Messages Feed Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="px-2 pt-6 space-y-5 fade-up">
            {/* Your AI Bestie hero, Mexlo style */}
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="orb w-20 h-20 rounded-full flex items-center justify-center"><img src="/logo.png" alt="Habibi" className="w-11 h-11 rounded-xl" /></div>
              <p className="eyebrow pt-2">On your side, always</p>
              <p className="font-display text-2xl font-bold text-brand-ink">Your AI Bestie</p>
              <p className="text-xs text-brand-muted">English · {savageMode ? "savage mode" : "best friend mode"}</p>
            </div>

            <div className="card p-4 text-[11px] text-brand-muted leading-relaxed">
              Ask about recorded spending, budgets or goals. Money calculations come from code, not guesses. Raw bank statements go to the model only as extracted text.
            </div>

            <div className="space-y-2.5">
              <p className="font-display text-lg font-bold text-brand-ink">What's on your mind?</p>
              <p className="text-[11px] text-brand-muted">We can make sense of your money, one question at a time.</p>
              <div className="space-y-2 pt-1">
                {SUGGESTIONS.map(s => (
                  <button
                    key={s}
                    onClick={() => sendText(s)}
                    className="w-full card px-4 py-3 text-left text-[13px] font-medium text-brand-ink flex items-center justify-between hover:border-brand-ink transition"
                  >
                    <span>{s}</span>
                    <ArrowUpRight className="h-4 w-4 text-brand-muted shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {messages.map(m => (
          <div key={m.id} className={`flex items-end gap-2 fade-up ${m.sender === "user" ? "flex-row-reverse" : ""}`}>
            {m.sender === "ai" && (
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-sm shrink-0 ${savageMode ? "bg-rose-100 border border-rose-300" : "bg-brand-foam border border-brand-line"}`}>
                {m.agent ? AGENTS[m.agent].icon : "🌴"}
              </div>
            )}
            <div className={`px-4 py-3 rounded-3xl max-w-[80%] text-sm leading-relaxed ${
              m.sender === "user"
                ? "bg-brand-ink text-brand-mist rounded-br-lg font-medium"
                : savageMode
                  ? "bg-rose-50 text-rose-900 rounded-bl-lg border border-rose-200"
                  : "card text-brand-ink rounded-bl-lg"
            }`}>
              {m.sender === "user" ? m.text : <Markdown remarkPlugins={[remarkGfm]} components={mdComponents}>{m.text}</Markdown>}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-end gap-2">
            <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-sm ${savageMode ? "bg-rose-100 border border-rose-300" : "bg-brand-foam border border-brand-line"}`}>
              {savageMode ? "🔥" : AGENTS[activeAgent].icon}
            </div>
            <div className="card px-4 py-3.5 rounded-3xl rounded-bl-lg flex space-x-1.5">
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-muted" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-muted" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-muted" />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Fixed Chat Input Field */}
      <div className="p-4 border-t border-brand-line bg-white/70 backdrop-blur-xl space-y-2">
        <div className="flex items-center space-x-2">
          <input
            type="text"
            placeholder={savageMode ? "Say something, if you dare..." : "Message your bestie..."}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSendMessage()}
            className="flex-1 input-soft rounded-full px-5 py-3.5 text-sm"
          />
          <button
            onClick={handleSendMessage}
            className={`p-3.5 rounded-full transition ${savageMode ? "bg-rose-500 hover:bg-rose-600 text-white" : "btn-primary"}`}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <p className="text-[10px] text-brand-muted text-center">AI can make mistakes. Educational guidance, not financial advice.</p>
      </div>
      {showAgentsTour && <AgentsTour onClose={closeAgentsTour} onAsk={(t) => setInput(t)} />}
    </div>
  );
}
