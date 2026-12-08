"use client";
import React from "react";

import { useState, useMemo } from "react";
import { ArrowLeft, ArrowRight, Check, User, Users, Home, Receipt, CalendarDays, Briefcase, GraduationCap, Rocket, Target} from "lucide-react";

const OB_ICON: Record<string, React.ComponentType<any>> = { user: User, users: Users, home: Home, receipt: Receipt, calendar: CalendarDays, briefcase: Briefcase, grad: GraduationCap, rocket: Rocket };
const PERSONA_ICON: Record<string, React.ComponentType<any>> = { Salaried: Briefcase, Student: GraduationCap, Homemaker: Home, "Self-employed": Rocket };
import { personaInfo, Persona } from "@/lib/finance";

type Answers = Record<string, any>;
type Step = { key: string; title: string; sub?: string; kind: "welcome" | "text" | "number" | "cards" | "date" | "summary"; placeholder?: string; options?: { value: any; label: string; icon?: string; hint?: string }[]; optional?: boolean; suffix?: string };

const AREAS = ["Marina", "JVC", "Deira", "Business Bay", "Al Nahda", "Mirdif", "Karama", "Downtown"];

function buildSteps(a: Answers): Step[] {
  const p = personaInfo({ persona: a.persona as Persona, household_size: a.household_size });
  const first = (a.full_name || "").split(" ")[0];
  const steps: Step[] = [
    { key: "welcome", kind: "welcome", title: "Welcome to Habibi Budget", sub: "Your money friend for life in the UAE. A few quick questions and your plan is ready." },
    { key: "full_name", kind: "text", title: "What should we call you?", sub: "Just a first name is perfect.", placeholder: "Your name" },
    { key: "gender", kind: "cards", title: `Nice to meet you${first ? ", " + first : ""}!`, sub: "How should we talk to you?", options: [{ value: "female", label: "Female", icon: "user" }, { value: "male", label: "Male", icon: "user" }, { value: "other", label: "Prefer not to say", icon: "users" }] },
    { key: "persona", kind: "cards", title: "What describes you best?", sub: "We shape your plan, tips and tone around this.", options: [
      { value: "salaried", label: "Salaried", icon: "briefcase", hint: "Monthly salary" },
      { value: "student", label: "Student", icon: "grad", hint: "Allowance or part-time" },
      { value: "housewife", label: "Homemaker", icon: "home", hint: "Run the household budget" },
      { value: "business", label: "Self-employed", icon: "rocket", hint: "Irregular income" }] }
  ];
  if (a.persona !== "student") steps.push({ key: "household_size", kind: "cards", title: "Who is this budget for?", sub: "Family plans track groceries, school and shared costs.", options: [{ value: 1, label: "Just me", icon: "user" }, { value: 2, label: "Two of us", icon: "users" }, { value: 3, label: "Three", icon: "users" }, { value: 4, label: "Four", icon: "users" }, { value: 5, label: "Five or more", icon: "home" }] });
  steps.push({ key: "salary_aed", kind: "number", title: p.incomeQuestion, sub: "In AED. Rough is fine, you can change it later.", placeholder: "e.g. 12000", suffix: "AED" });
  steps.push({ key: "rent_amount", kind: "number", title: "What is your total rent for the year?", sub: a.persona === "student" ? "Enter 0 if you live with family or your housing is covered." : "The full yearly amount, not one cheque. Enter 0 if none.", placeholder: "e.g. 72000", suffix: "AED / year" });
  if (Number(a.rent_amount) > 0) {
    steps.push({ key: "rent_cheques", kind: "cards", title: "How many cheques do you pay it in?", sub: "We work out the monthly share for you.", options: [{ value: 1, label: "1 cheque", icon: "receipt" }, { value: 2, label: "2 cheques", icon: "receipt" }, { value: 4, label: "4 cheques", icon: "receipt" }, { value: 6, label: "6 cheques", icon: "receipt" }, { value: 12, label: "Monthly", icon: "calendar" }] });
    steps.push({ key: "rent_next_due", kind: "date", title: "When is your next rent cheque due?", sub: "We will remind you and count it in what you can spend. Skip if you are not sure.", optional: true });
  }
  steps.push({ key: "remittance_target", kind: "number", title: "Do you send money home each month?", sub: "Enter the amount in AED, or 0 if not.", placeholder: "e.g. 1500", suffix: "AED / month" });
  steps.push({ key: "lifestyle_area", kind: "text", title: "Which area do you live in?", sub: "Helps us keep tips relevant.", placeholder: "e.g. JVC, Deira, Sharjah" });
  steps.push({ key: "summary", kind: "summary", title: "Your plan is ready" });
  return steps;
}

export default function OnboardingChat({ onComplete }: { onComplete: (profile: any) => void | Promise<void> }) {
  const [i, setI] = useState(0);
  const [a, setA] = useState<Answers>({});
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [shakeN, setShakeN] = useState(0);
  const steps = useMemo(() => buildSteps(a), [a]);
  const step = steps[Math.min(i, steps.length - 1)];
  const info = personaInfo({ persona: a.persona, household_size: a.household_size });

  const valid = () => {
    if (step.kind === "text") return text.trim().length > 0;
    if (step.kind === "number") return text.trim() !== "" && Number(text) >= 0 && !isNaN(Number(text));
    if (step.kind === "date") return step.optional || !!text;
    return true;
  };
  const advance = (patch?: Answers) => {
    const next = { ...a, ...patch };
    setA(next);
    setText("");
    setDir("fwd");
    setI(n => n + 1);
  };
  const submitInput = () => {
    if (!valid()) { setTried(true); setShakeN(n => n + 1); return; }
    setTried(false);
    if (step.kind === "number") advance({ [step.key]: Number(text) });
    else if (step.kind === "date") advance({ [step.key]: text || undefined });
    else advance({ [step.key]: text.trim() });
  };
  const back = () => {
    if (i === 0) return;
    setDir("back");
    const prev = steps[i - 1];
    setText(prev.kind === "text" || prev.kind === "number" || prev.kind === "date" ? String(a[prev.key] ?? "") : "");
    setI(i - 1);
  };
  const finish = async () => {
    setSaving(true);
    const salary = Number(a.salary_aed) || 0;
    const persona = (a.persona || "salaried") as Persona;
    const tier = salary < 8000 ? "HUSTLER" : salary > 40000 ? "HIGH_ROLLER" : "PROFESSIONAL";
    await onComplete({
      full_name: a.full_name, gender: a.gender || "other", persona, household_size: persona === "student" ? 1 : a.household_size || 1,
      salary_aed: salary, tier, rent_amount: Number(a.rent_amount) || 0, rent_cheques: Number(a.rent_cheques) || 1,
      rent_next_due: a.rent_next_due || undefined, remittance_target: Number(a.remittance_target) || 0,
      lifestyle_area: a.lifestyle_area || "UAE", habibi_score: 80
    });
  };

  const total = steps.length - 1;
  const pct = Math.min(100, (i / total) * 100);

  return (
    <div className="min-h-screen max-w-md mx-auto flex flex-col px-5 pt-6 pb-8 text-brand-ink">
      {step.kind !== "welcome" && (
        <div className="space-y-3 fade-up">
          <div className="flex items-center justify-between">
            <button onClick={back} className="w-9 h-9 rounded-full btn-ghost flex items-center justify-center" aria-label="Back"><ArrowLeft className="h-4 w-4" /></button>
            <span className="text-[11px] font-semibold text-brand-muted tracking-wide">Step {Math.min(i, total)}</span>
            <span className="w-9" />
          </div>
          <div className="h-1.5 rounded-full bg-[var(--track)] overflow-hidden"><div className="h-1.5 rounded-full bg-brand-bright transition-all duration-500" style={{ width: `${pct}%` }} /></div>
        </div>
      )}

      <div key={`${step.key}-${i}`} className={`flex-1 flex flex-col justify-center ${dir === "fwd" ? "t-page-fwd" : "t-page-back"} py-6`}>
        {step.kind === "welcome" && (
          <div className="text-center space-y-5">
            <div className="orb float w-28 h-28 rounded-full mx-auto flex items-center justify-center"><img src="/logo.png" alt="Habibi" className="w-16 h-16 rounded-2xl" /></div>
            <div className="t-stagger is-shown space-y-5">
              <h1 className="font-display text-[32px] leading-tight font-extrabold t-stagger-line">{step.title}</h1>
              <p className="text-sm text-brand-muted leading-relaxed px-4 t-stagger-line t-stagger-line--2">{step.sub}</p>
            </div>
            <div className="flex justify-center gap-2 text-[11px] font-semibold text-brand-ink/70 pt-1">
              <span className="chip px-3 py-1.5 flex items-center gap-1.5"><Home className="h-3 w-3" strokeWidth={1.8} />Rent cheques</span><span className="chip px-3 py-1.5 flex items-center gap-1.5"><Receipt className="h-3 w-3" strokeWidth={1.8} />Statements</span><span className="chip px-3 py-1.5 flex items-center gap-1.5"><Target className="h-3 w-3" strokeWidth={1.8} />Goals</span>
            </div>
          </div>
        )}

        {step.kind !== "welcome" && step.kind !== "summary" && (
          <div className="space-y-5">
            <div className="space-y-2">
              <h1 className="font-display text-[26px] leading-tight font-extrabold">{step.title}</h1>
              {step.sub && <p className="text-sm text-brand-muted leading-relaxed">{step.sub}</p>}
            </div>
            {step.kind === "cards" && (
              <div className={step.options!.length > 4 ? "grid grid-cols-2 gap-3" : "space-y-3"}>
                {step.options!.map(o => (
                  <button key={String(o.value)} onClick={() => advance({ [step.key]: o.value })} className={`opt w-full px-4 py-3.5 flex items-center gap-3 ${a[step.key] === o.value ? "opt-on" : ""}`}>
                    <span className="text-brand-bright">{(() => { const I = OB_ICON[o.icon || "user"]; return <I className="h-6 w-6" strokeWidth={1.8} />; })()}</span>
                    <span><span className="block text-[15px] font-bold">{o.label}</span>{o.hint && <span className="block text-[11px] text-brand-muted">{o.hint}</span>}</span>
                  </button>
                ))}
              </div>
            )}
            {(step.kind === "text" || step.kind === "number" || step.kind === "date") && (
              <div className="space-y-3">
                <div className={`relative t-shake ${tried && !valid() ? "is-shaking" : ""}`} key={`shake-${shakeN}`}>
                  <input autoFocus type={step.kind === "number" ? "number" : step.kind === "date" ? "date" : "text"} inputMode={step.kind === "number" ? "decimal" : undefined}
                    value={text} placeholder={step.placeholder} onChange={e => { setText(e.target.value); setTried(false); }} onKeyDown={e => e.key === "Enter" && submitInput()}
                    className="w-full input-soft rounded-2xl px-5 py-4 text-lg font-semibold pr-24" />
                  {step.suffix && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-bold text-brand-muted">{step.suffix}</span>}
                </div>
                {step.key === "lifestyle_area" && (
                  <div className="flex flex-wrap gap-2">{AREAS.map(x => <button key={x} onClick={() => setText(x)} className="chip px-3 py-1.5 text-xs font-semibold">{x}</button>)}</div>
                )}
                {tried && !valid() && <p role="alert" className="text-xs font-semibold text-[#c0392b] t-error-msg">{step.kind === "text" ? "Please type an answer to continue." : step.kind === "number" ? (text.trim() !== "" && Number(text) < 0 ? "Please enter 0 or a positive amount." : "Please enter an amount in AED (0 if none).") : "Please pick a date, or skip."}</p>}
                <button onClick={submitInput} className="w-full btn-primary rounded-2xl py-4 text-sm font-bold flex items-center justify-center gap-2">
                  {step.optional && !text ? "Skip for now" : "Continue"} <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {step.kind === "summary" && (
          <div className="space-y-5 text-center">
            <div className="scale-in w-20 h-20 rounded-full bg-brand-foam mx-auto flex items-center justify-center text-brand-bright">{(() => { const I = PERSONA_ICON[info.label] || Briefcase; return <I className="h-9 w-9" strokeWidth={1.6} />; })()}</div>
            <h1 className="font-display text-[28px] font-extrabold leading-tight">{a.full_name ? `${String(a.full_name).split(" ")[0]}, your ` : "Your "}{info.plan.toLowerCase()} is ready</h1>
            <p className="text-sm text-brand-muted">{info.tagline}</p>
            <div className="card p-4 text-left space-y-2 text-sm">
              <Row k={info.incomeLabel} v={`AED ${Number(a.salary_aed || 0).toLocaleString()}`} />
              {Number(a.rent_amount) > 0 && <Row k="Rent" v={`AED ${Number(a.rent_amount).toLocaleString()} / year · AED ${Math.round(Number(a.rent_amount) / 12).toLocaleString()} / month`} />}
              {Number(a.rent_amount) > 0 && <Row k="Each cheque" v={`AED ${Math.round(Number(a.rent_amount) / (Number(a.rent_cheques) || 1)).toLocaleString()}`} />}
              {Number(a.remittance_target) > 0 && <Row k="Sent home" v={`AED ${Number(a.remittance_target).toLocaleString()} / month`} />}
            </div>
          </div>
        )}
      </div>

      {step.kind === "welcome" && <button onClick={() => advance()} className="w-full btn-primary rounded-2xl py-4 text-sm font-bold flex items-center justify-center gap-2">Let's set you up <ArrowRight className="h-4 w-4" /></button>}
      {step.kind === "summary" && (
        <button onClick={finish} disabled={saving} className="w-full btn-primary rounded-2xl py-4 text-sm font-bold flex items-center justify-center gap-2">
          {saving ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> : <><Check className="h-4 w-4" /> Open my dashboard</>}
        </button>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4"><span className="text-brand-muted">{k}</span><span className="font-bold text-right">{v}</span></div>;
}
