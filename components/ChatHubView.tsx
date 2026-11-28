"use client";

import { useState, useRef, useEffect } from "react";
import { AGENTS, UserProfile } from "@/lib/agents";
import { Send, Sparkles } from "lucide-react";

interface ChatMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
}

export default function ChatHubView({ userProfile }: { userProfile: UserProfile }) {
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

  const handleSendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMsgText = input;
    const userMsg: ChatMessage = { id: Math.random().toString(), sender: "user", text: userMsgText };
    setMessages(prev => [...prev, userMsg]);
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
          userProfile
        })
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setMessages(prev => [...prev, { id: Math.random().toString(), sender: "ai", text: `Wallah something broke: ${data.error || "no reply from the agent"}. Try again in a moment.` }]);
      } else if (data.reply) {
        setMessages(prev => [...prev, { id: Math.random().toString(), sender: "ai", text: data.reply }]);
        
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
    <div className={`flex flex-col h-[calc(100vh-80px)] transition-all duration-300 ${savageMode ? "bg-stone-950" : "bg-black"}`}>
      {/* Top Bar / Savage Toggle */}
      <div className="p-4 border-b border-zinc-900 bg-zinc-950 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Sparkles className={savageMode ? "text-rose-500" : "text-emerald-500"} />
          <span className="font-bold text-xs uppercase tracking-wider">The Majlis</span>
        </div>
        <div className="flex items-center space-x-2 bg-zinc-900 px-3 py-1.5 rounded-full border border-zinc-800">
          <span className="text-[10px] font-bold text-rose-500">SAVAGE MODE</span>
          <input 
            type="checkbox" 
            checked={savageMode} 
            onChange={() => setSavageMode(!savageMode)} 
            className="w-4 h-4 accent-rose-500 cursor-pointer"
          />
        </div>
      </div>

      {/* Specialty Agent Select Bar (Hidden in Savage Mode) */}
      {!savageMode && (
        <div className="flex overflow-x-auto p-3 space-x-2 border-b border-zinc-900 bg-black no-scrollbar">
          {(Object.keys(AGENTS) as Array<keyof typeof AGENTS>).map(key => (
            <button
              key={key}
              onClick={() => setActiveAgent(key)}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition border ${
                activeAgent === key 
                  ? "bg-emerald-950 text-emerald-400 border-emerald-800" 
                  : "bg-zinc-900 text-zinc-400 border-zinc-800"
              }`}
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
          <div className="text-center text-zinc-600 mt-20 px-8">
            <p className="text-xl">🌴</p>
            <p className="text-xs mt-2 italic">Ask me anything about your finances, Habibi! Choose an agent or flip the "Savage Mode" switch to get roasted.</p>
          </div>
        )}
        {messages.map(m => (
          <div key={m.id} className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`p-4 rounded-2xl max-w-[85%] text-sm leading-relaxed ${
              m.sender === "user" 
                ? "bg-zinc-900 text-white rounded-tr-none border border-zinc-800" 
                : savageMode 
                  ? "bg-rose-950/40 text-rose-200 rounded-tl-none border border-rose-900/50" 
                  : "bg-emerald-950/30 text-emerald-200 rounded-tl-none border border-emerald-900/30"
            }`}>
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-zinc-900 p-4 rounded-2xl rounded-tl-none text-xs text-zinc-500 animate-pulse">
              Habibi is thinking...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Fixed Chat Input Field */}
      <div className="p-4 border-t border-zinc-900 bg-zinc-950">
        <div className="flex items-center space-x-2">
          <input
            type="text"
            placeholder={savageMode ? "Say something, if you dare..." : "Ask your Habibi Coach..."}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSendMessage()}
            className="flex-1 bg-zinc-900 text-white placeholder-zinc-500 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
          />
          <button 
            onClick={handleSendMessage} 
            className={`p-3 rounded-xl transition ${savageMode ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-600 hover:bg-emerald-500"}`}
          >
            <Send className="h-4 w-4 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}
