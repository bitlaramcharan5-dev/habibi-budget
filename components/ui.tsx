"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export function CountUp({ value, prefix = "", duration = 700 }: { value: number; prefix?: string; duration?: number }) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now(); const a = from.current; const b = value;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      setV(a + (b - a) * e);
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  const n = Math.round(v);
  return <>{prefix}{n < 0 ? "-" : ""}{Math.abs(n).toLocaleString("en-US")}</>;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative sheet w-full max-w-md bg-white text-[#111111] rounded-t-[24px] max-h-[86vh] overflow-y-auto p-5 pb-8 shadow-lift">
        <div className="w-10 h-1.5 rounded-full bg-[#D1D1D6] mx-auto mb-4" />
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full btn-ghost flex items-center justify-center" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Progress({ pct, color = "var(--accent)", over = false }: { pct: number; color?: string; over?: boolean }) {
  const w = Math.max(2, Math.min(100, pct));
  return (
    <div className="h-2 rounded-full bg-[var(--track)] overflow-hidden">
      <div className="h-2 rounded-full bar-grow" style={{ width: `${w}%`, background: over ? "#0476D0" : color }} />
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="card-tint p-6 text-center space-y-2 fade-up">
      <div className="float flex justify-center text-brand-muted">{icon}</div>
      <p className="font-display text-lg font-extrabold">{title}</p>
      <p className="text-xs text-brand-muted leading-relaxed">{body}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}


export function Ring({ pct, size = 44, stroke = 4, color = "#30D158", track = "var(--track)" }: { pct: number; size?: number; stroke?: number; color?: string; track?: string }) {
  const p = Math.max(0, Math.min(100, pct));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} />
      </svg>
      <span className="absolute text-[10px] font-bold" style={{ color }}>{Math.round(p)}%</span>
    </span>
  );
}
