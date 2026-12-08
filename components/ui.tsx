"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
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

/* ---------------- transitions.dev powered primitives ---------------- */

// Streaming text: words resolve one by one through a soft cross-blur,
// like the reply condensing into place. Only fresh AI messages animate.
export function StreamText({ text, animate = true, gap = 40 }: { text: string; animate?: boolean; gap?: number }) {
  const tokens = useMemo(() => text.split(/(\s+)/), [text]);
  const words = useMemo(() => tokens.filter(t => t.trim().length > 0), [tokens]);
  const [shown, setShown] = useState(animate ? 0 : words.length);
  useEffect(() => {
    if (!animate) { setShown(words.length); return; }
    setShown(0);
    if (!words.length) return;
    let i = 0;
    const tm = setInterval(() => {
      i += 1;
      setShown(i);
      if (i >= words.length) clearInterval(tm);
    }, gap);
    return () => clearInterval(tm);
  }, [text, animate, words.length, gap]);
  let w = -1;
  return (
    <>
      {tokens.map((tok, k) => {
        if (tok.trim().length === 0) return <React.Fragment key={k}>{tok}</React.Fragment>;
        w += 1;
        return <span key={k} className={`t-stream-w ${w < shown ? "is-in" : ""}`}>{tok}</span>;
      })}
    </>
  );
}

// Thinking states: a shimmering status line that swaps with a rise + blur.
// Pass `text` for a controlled line (e.g. the live import stage) or
// `states` to auto-cycle while work runs.
export function Thinking({ text, states, className = "" }: { text?: string; states?: string[]; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!states || states.length < 2) return;
    const tm = setInterval(() => setI(n => (n + 1) % states.length), 1900);
    return () => clearInterval(tm);
  }, [states]);
  const line = text || (states && states.length ? states[Math.min(i, states.length - 1)] : "") || "Working";
  const longest = useMemo(() => {
    const all = states && states.length ? states : [line];
    return all.reduce((a, b) => (b.length > a.length ? b : a), line);
  }, [states, line]);
  return (
    <span className={`t-think ${className}`} role="status" aria-live="polite">
      <span className="t-think-sizer" aria-hidden="true">{longest}</span>
      <span key={line} className="t-think-text" data-text={line}>{line}</span>
    </span>
  );
}

// Success check: fades in, rotates upright, bobs, and draws its stroke.
export function SuccessCheck({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`t-success-check ${className}`} data-state="in" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M20 6 9 17l-5-5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

// Number pop-in: each character re-enters with a bounce + blur, last two
// digits staggered. Replays whenever the value changes.
export function Digits({ value, prefix = "" }: { value: number; prefix?: string }) {
  const s = `${prefix}${value < 0 ? "-" : ""}${Math.abs(Math.round(value)).toLocaleString("en-US")}`;
  const chars = s.split("");
  const n = chars.length;
  const [anim, setAnim] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; setAnim(true); return; }
    setAnim(false);
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setAnim(true)));
    return () => cancelAnimationFrame(raf);
  }, [s]);
  return (
    <span className={`t-digit-group ${anim ? "is-animating" : ""}`} aria-label={s}>
      {chars.map((c, k) => (
        <span key={`${s}-${k}`} className="t-digit" data-stagger={k >= n - 2 ? String(k - (n - 3)) : undefined} aria-hidden="true">{c}</span>
      ))}
    </span>
  );
}

// Tabs sliding: a pill glides to the active tab (measured, not guessed).
export function Tabs<T extends string>({ options, value, onChange, className = "" }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; className?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  useEffect(() => {
    const el = btnRefs.current[value];
    if (!el) return;
    const measure = () => setPill({ left: el.offsetLeft, width: el.offsetWidth });
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && bar.current) ro.observe(bar.current);
    window.addEventListener("resize", measure);
    return () => { ro?.disconnect(); window.removeEventListener("resize", measure); };
  }, [value, options]);
  return (
    <div ref={bar} className={`t-tabs card ${className}`} role="tablist">
      {pill && <span className="t-tabs-pill" style={{ transform: `translateX(${pill.left}px)`, width: pill.width }} />}
      {options.map(o => (
        <button key={o.id} ref={el => { btnRefs.current[o.id] = el; }} role="tab" aria-selected={value === o.id} onClick={() => onChange(o.id)} className="t-tab">{o.label}</button>
      ))}
    </div>
  );
}

// Toasts: fire toast("Goal added") from anywhere; ToastHost paints them
// rising in with fade + blur + scale, and they dismiss themselves.
type ToastItem = { id: number; text: string; open: boolean };
let toastId = 0;
export function toast(text: string) {
  try { window.dispatchEvent(new CustomEvent("habibi-toast", { detail: text })); } catch {}
}
export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const text = String((e as CustomEvent).detail || "");
      if (!text) return;
      const id = ++toastId;
      setItems(prev => [...prev.slice(-2), { id, text, open: false }]);
      requestAnimationFrame(() => requestAnimationFrame(() => setItems(prev => prev.map(t => (t.id === id ? { ...t, open: true } : t)))));
      setTimeout(() => setItems(prev => prev.map(t => (t.id === id ? { ...t, open: false } : t))), 2400);
      setTimeout(() => setItems(prev => prev.filter(t => t.id !== id)), 2700);
    };
    window.addEventListener("habibi-toast", on);
    return () => window.removeEventListener("habibi-toast", on);
  }, []);
  return (
    <div className="t-toast-host" aria-live="polite">
      {items.map(t => (
        <div key={t.id} className={`t-toast ${t.open ? "is-open" : ""}`}>
          <div className="t-toast-bubble"><SuccessCheck size={13} className="text-brand-bright" />{t.text}</div>
        </div>
      ))}
    </div>
  );
}

// Confetti burst: our own lightweight celebration when a goal hits 100%.
export function ConfettiBurst() {
  return <span className="t-confetti" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</span>;
}
