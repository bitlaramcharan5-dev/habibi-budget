"use client";

import { useState } from "react";
import { AGENTS } from "@/lib/agents";
import { AGENT_GUIDE, AGENT_ICON } from "@/components/ProfileView";
import { Palmtree } from "lucide-react";

export default function AgentsTour({ onClose, onAsk }: { onClose: () => void; onAsk: (text: string) => void }) {
  const [i, setI] = useState(0);
  const total = AGENT_GUIDE.length;
  const g = AGENT_GUIDE[i];
  const a = AGENTS[g.key];
  const last = i === total - 1;

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="card w-full max-w-md p-6 fade-up">
        <div className="flex items-center justify-between mb-4">
          <p className="eyebrow">Meet your helpers {i + 1} of {total}</p>
          <button onClick={onClose} className="text-xs font-semibold text-brand-muted">Skip</button>
        </div>
        <div className="flex items-center gap-3">
          {(() => { const I = AGENT_ICON[g.key] || Palmtree; return <span className="w-12 h-12 rounded-2xl bg-brand-foam flex items-center justify-center shrink-0"><I className="h-6 w-6 text-brand-bright" strokeWidth={1.8} /></span>; })()}
          <h2 className="font-display text-2xl font-bold text-brand-ink">{a.name}</h2>
        </div>
        <p className="text-sm font-semibold text-brand-ink mt-3">{g.who}</p>
        <p className="text-sm text-brand-ink/80 leading-relaxed mt-2 min-h-[72px]">{g.helps}</p>
        <button
          onClick={() => { onAsk(g.ask); onClose(); }}
          className="mt-2 w-full text-left rounded-2xl border border-brand-line bg-brand-foam px-3 py-2 text-xs text-brand-ink"
        >
          <span className="font-semibold">Try asking: </span>{g.ask}
        </button>
        <div className="flex justify-center space-x-1.5 my-4">
          {AGENT_GUIDE.map((_, k) => (
            <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-brand-bright" : "w-1.5 bg-[var(--track)]"}`} />
          ))}
        </div>
        <div className="flex space-x-3">
          {i > 0 && (
            <button onClick={() => setI(i - 1)} className="btn-ghost flex-1 rounded-2xl py-3 text-sm font-semibold">Back</button>
          )}
          <button onClick={() => (last ? onClose() : setI(i + 1))} className="btn-primary flex-1 rounded-2xl py-3 text-sm font-semibold">
            {last ? "Start chatting" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

