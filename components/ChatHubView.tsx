"use client";

import { useState, useRef, useEffect } from "react";
import { AGENTS, UserProfile } from "@/lib/agents";
import { supabase } from "@/lib/supabase";
import { Send, Sparkles, Flame } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

const mdComponents = {
  p: ({ children }: any) => <p className="mb-2 last:mb-0">{children}</p>,
  strong: ({ children }: any) => <strong className="font-bold text-white">{children}</strong>,
  h1: ({ children }: any) => <p className="font-display font-bold text-base gold-text mt-3 mb-1">{children}</p>,
  h2: ({ children }: any) => <p className="font-display font-bold text-base gold-text mt-3 mb-1">{children}</p>,
  h3: ({ children }: any) => <p className="font-display font-bold text-sm gold-text mt-3 mb-1">{children}</p>,
  ul: ({ children }: any) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
  ol: ({ children }: any) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
  table: ({ children }: any) => <div className="overflow-x-auto my-2"><table className="w-full text-xs border-collapse">{children}</table></div>,
  th: ({ children }: any) => <th className="border-b border-white/15 text-left py-1.5 pr-3 font-bold gold-text">{children}</th>,
  td: ({ children }: any) => <td className="border-b border-white/[0.06] py-1.5 pr-3 align-top">{children}</td>,
  code: ({ children }: any) => <code className="bg-white/10 rounded px-1 py-0.5 text-[11px]">{children}</code>,
  blockquote: ({ children }: any) => <div className="border-l-2 border-[#d9b45b]/50 pl-3 my-2 text-zinc-300">{children}</div>,
  hr: () => <div className="border-t border-white/10 my-3" />
};

interface ChatMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
  agent?: keyof typeof AGENTS;
}

export default function ChatHubView({ userProfile, transactions, userId, demoMode }: { userProfile: UserProfile; transactions: any[]; userId: string | null; demoMode: boolean }) {
  const [activeAgent, setActiveAgent] = useState<keyof typeof AGENTS>("ORCHESTRATOR");
  const [savageMode, setSavageMode] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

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

  const handleSendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMsgText = input;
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

  return (
    <div className={`flex flex-col h-[calc(100vh-80px)] transition-colors duration-500 ${savageMode ? "bg-[#120607]" : "bg-[#050505]"}`}>
      {/* Top Bar / Savage Toggle */}
      <div className="px-4 py-3 border-b border-white/[0.07] bg-black/40 backdrop-blur-xl flex justify-between items-center sticky top-0 z-10">
        <div className="flex items-center space-x-2">
          {savageMode ? <Flame className="text-rose-500 h-4 w-4" /> : <Sparkles className="gold-text h-4 w-4" />}
          <span className={`font-display font-bold text-xs uppercase tracking-[0.2em] ${savageMode ? "text-rose-400" : "gold-text"}`}>The Majlis</span>
        </div>
        <button
          onClick={() => setSavageMode(!savageMode)}
          className={`flex items-center space-x-2 px-3 py-1.5 rounded-full border transition ${
            savageMode
              ? "bg-rose-500/15 border-rose-500/40"
              : "glass border-white/10"
          }`}
        >
          <span className={`text-[9px] font-bold tracking-wider ${savageMode ? "text-rose-400" : "text-zinc-500"}`}>SAVAGE MODE</span>
          <span className={`w-8 h-4.5 h-[18px] rounded-full relative transition-colors ${savageMode ? "bg-rose-500" : "bg-zinc-700"}`}>
            <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-all ${savageMode ? "left-[18px]" : "left-[2px]"}`} />
          </span>
        </button>
      </div>

      {/* Specialty Agent Select Bar (Hidden in Savage Mode) */}
      {!savageMode && (
        <div className="flex overflow-x-auto px-3 py-2.5 space-x-2 border-b border-white/[0.06] bg-black/20 no-scrollbar">
          {(Object.keys(AGENTS) as Array<keyof typeof AGENTS>).map(key => (
            <button
              key={key}
              onClick={() => setActiveAgent(key)}
              className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-full text-[11px] font-semibold whitespace-nowrap transition border ${
                activeAgent === key
                  ? "gold-ring"
                  : "glass text-zinc-400 border-white/[0.07] hover:bg-white/[0.07]"
              }`}
            >
              <span>{AGENTS[key].icon}</span>
              <span className={activeAgent === key ? "gold-text" : undefined}>{AGENTS[key].name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Messages Feed Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center mt-24 px-8 fade-up">
            <div className="mx-auto w-16 h-16 rounded-3xl gold-ring glow-gold flex items-center justify-center">
              <img src="/logo.png" alt="Habibi" className="w-9 h-9 rounded-lg" />
            </div>
            <p className="font-display text-lg font-bold gold-text mt-4">Ahlan, Habibi</p>
            <p className="text-xs text-zinc-500 mt-2 leading-relaxed">Ask me anything about your finances. Choose an agent above, or flip the Savage Mode switch to get roasted.</p>
          </div>
        )}
        {messages.map(m => (
          <div key={m.id} className={`flex items-end gap-2 fade-up ${m.sender === "user" ? "flex-row-reverse" : ""}`}>
            {m.sender === "ai" && (
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-sm shrink-0 ${savageMode ? "bg-rose-500/15 border border-rose-500/30" : "gold-ring"}`}>
                {m.agent ? AGENTS[m.agent].icon : "🌴"}
              </div>
            )}
            <div className={`px-4 py-3 rounded-3xl max-w-[80%] text-sm leading-relaxed ${
              m.sender === "user"
                ? "btn-gold rounded-br-lg font-medium"
                : savageMode
                  ? "bg-rose-950/40 text-rose-100 rounded-bl-lg border border-rose-500/20"
                  : "glass text-zinc-100 rounded-bl-lg"
            }`}>
              {m.sender === "user" ? m.text : <Markdown remarkPlugins={[remarkGfm]} components={mdComponents}>{m.text}</Markdown>}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-end gap-2">
            <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-sm ${savageMode ? "bg-rose-500/15 border border-rose-500/30" : "gold-ring"}`}>
              {savageMode ? "🔥" : AGENTS[activeAgent].icon}
            </div>
            <div className="glass px-4 py-3.5 rounded-3xl rounded-bl-lg flex space-x-1.5">
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-400" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-400" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-400" />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Fixed Chat Input Field */}
      <div className="p-4 border-t border-white/[0.07] bg-black/40 backdrop-blur-xl">
        <div className="flex items-center space-x-2">
          <input
            type="text"
            placeholder={savageMode ? "Say something, if you dare..." : "Ask your Habibi Coach..."}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSendMessage()}
            className="flex-1 glass text-white placeholder-zinc-500 rounded-full px-5 py-3.5 text-sm focus:outline-none focus:border-[#d9b45b]/60 transition"
          />
          <button
            onClick={handleSendMessage}
            className={`p-3.5 rounded-full transition ${savageMode ? "bg-rose-600 hover:bg-rose-500 shadow-[0_8px_24px_-8px_rgba(244,63,94,0.6)]" : "btn-gold"}`}
          >
            <Send className={`h-4 w-4 ${savageMode ? "text-white" : "text-[#171207]"}`} />
          </button>
        </div>
      </div>
    </div>
  );
}
