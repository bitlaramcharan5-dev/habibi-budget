"use client";

import { useState, useEffect, useRef } from "react";
import { Coins, Landmark, Users, CreditCard, MapPin } from "lucide-react";

interface Message {
  id: string;
  sender: "ai" | "user";
  text: string;
}

const ONBOARDING_STEPS = [
  { key: "full_name", question: "Ahlan! Let's get started. What should I call you, Habibi?", placeholder: "e.g., Ali", type: "text", icon: Users },
  { key: "salary_aed", question: "Mashallah! What is your total monthly salary or income in AED?", placeholder: "e.g., 18000", type: "number", icon: Coins },
  { key: "rent_amount", question: "What are your annual housing expenses in AED? (Enter 0 if none/provided)", placeholder: "e.g., 75000", type: "number", icon: Landmark },
  { key: "rent_cheques", question: "How many cheques do you pay your rent in?", placeholder: "Select option", type: "select", options: ["1 Cheque", "2 Cheques", "4 Cheques", "6 Cheques", "Monthly (12)"], icon: CreditCard },
  { key: "remittance_target", question: "Do you send monthly remittances home? If yes, how much (AED)? (Enter 0 if none)", placeholder: "e.g., 2500", type: "number", icon: Users },
  { key: "lifestyle_area", question: "Which neighborhood do you reside in?", placeholder: "e.g., Marina, JVC, Deira", type: "text", icon: MapPin }
];

function parseCheques(raw: string): number {
  if (/monthly/i.test(raw)) return 12;
  const m = raw.match(/\d+/);
  return m ? parseInt(m[0], 10) : 4;
}

export default function OnboardingChat({ onComplete }: { onComplete: (profile: any) => void | Promise<void> }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [saving, setSaving] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages([{ id: "init", sender: "ai", text: ONBOARDING_STEPS[0].question }]);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleNext = async (valueOverride?: string) => {
    const activeVal = valueOverride || inputValue;
    if (!activeVal.trim() || saving) return;

    const currentKey = ONBOARDING_STEPS[step].key;
    const updatedAnswers = { ...answers, [currentKey]: activeVal };
    setAnswers(updatedAnswers);

    setMessages(prev => [...prev, { id: Math.random().toString(), sender: "user", text: activeVal }]);
    setInputValue("");

    if (step < ONBOARDING_STEPS.length - 1) {
      const nextStep = step + 1;
      setStep(nextStep);
      setTimeout(() => {
        setMessages(prev => [...prev, { id: Math.random().toString(), sender: "ai", text: ONBOARDING_STEPS[nextStep].question }]);
      }, 500);
    } else {
      setSaving(true);
      await saveProfile(updatedAnswers);
    }
  };

  const saveProfile = async (finalData: Record<string, any>) => {
    const salary = parseFloat(finalData.salary_aed) || 0;
    const tier = salary < 8000 ? "HUSTLER" : salary > 40000 ? "HIGH_ROLLER" : "PROFESSIONAL";

    await onComplete({
      full_name: finalData.full_name,
      salary_aed: salary,
      tier,
      rent_amount: parseFloat(finalData.rent_amount) || 0,
      rent_cheques: parseCheques(finalData.rent_cheques || ""),
      remittance_target: parseFloat(finalData.remittance_target) || 0,
      lifestyle_area: finalData.lifestyle_area,
      habibi_score: 80
    });
  };

  const current = ONBOARDING_STEPS[step];

  return (
    <div className="flex flex-col h-screen bg-[#050505] text-white p-4 justify-between max-w-md mx-auto">
      <div className="pb-3 space-y-2.5">
        <div className="flex justify-between text-xs">
          <span className="font-display font-bold gold-text uppercase tracking-[0.2em]">Habibi Onboarding</span>
          <span className="text-zinc-500">{step + 1} / {ONBOARDING_STEPS.length}</span>
        </div>
        <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
          <div className="h-1 rounded-full bg-gradient-to-r from-[#f3dd9d] via-[#d9b45b] to-[#a9822f] transition-all duration-500" style={{ width: `${((step + 1) / ONBOARDING_STEPS.length) * 100}%` }} />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-4 space-y-4">
        {messages.map(m => (
          <div key={m.id} className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`px-4 py-3 rounded-3xl max-w-[85%] text-sm leading-relaxed fade-up ${m.sender === "user" ? "btn-gold rounded-br-lg font-medium" : "glass rounded-bl-lg"}`}>
              {m.text}
            </div>
          </div>
        ))}
        {saving && (
          <div className="flex justify-start">
            <div className="glass px-4 py-3.5 rounded-3xl rounded-bl-lg flex space-x-1.5">
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-400" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-400" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-zinc-400" />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="pt-2">
        {current.type === "select" && current.options ? (
          <div className="grid grid-cols-2 gap-2">
            {current.options.map(opt => (
              <button key={opt} onClick={() => handleNext(opt)} className="glass py-3 rounded-2xl text-sm font-medium hover:bg-white/[0.08] hover:border-[#d9b45b]/50 transition">
                {opt}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center space-x-2">
            <input
              type={current.type}
              placeholder={current.placeholder}
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleNext()}
              className="flex-1 glass rounded-full px-5 py-3.5 text-sm focus:outline-none focus:border-[#d9b45b]/60 text-white transition"
            />
            <button onClick={() => handleNext()} className="btn-gold px-6 py-3.5 rounded-full text-sm font-bold">Go</button>
          </div>
        )}
      </div>
    </div>
  );
}
