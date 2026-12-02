"use client";

import { useState } from "react";
import { TOUR_STEPS } from "@/components/ProfileView";

export default function TourModal({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const step = TOUR_STEPS[i];
  const last = i === TOUR_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="card w-full max-w-md p-6 fade-up">
        <div className="flex items-center justify-between mb-4">
          <p className="eyebrow">Step {i + 1} of {TOUR_STEPS.length}</p>
          <button onClick={onClose} className="text-xs font-semibold text-brand-muted">Skip</button>
        </div>
        <h2 className="font-display text-2xl font-bold text-brand-ink">{step.title}</h2>
        <p className="text-sm text-brand-ink/80 leading-relaxed mt-3 min-h-[96px]">{step.body}</p>
        <div className="flex justify-center space-x-1.5 my-4">
          {TOUR_STEPS.map((_, k) => (
            <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-brand-bright" : "w-1.5 bg-[var(--track)]"}`} />
          ))}
        </div>
        <div className="flex space-x-3">
          {i > 0 && (
            <button onClick={() => setI(i - 1)} className="btn-ghost flex-1 rounded-2xl py-3 text-sm font-semibold">Back</button>
          )}
          <button onClick={() => (last ? onClose() : setI(i + 1))} className="btn-primary flex-1 rounded-2xl py-3 text-sm font-semibold">
            {last ? "Let's go" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

