"use client";

import { useMemo, useState } from "react";
import { Upload, Lock, ClipboardPaste, Plus, Trash2, Pencil, Search, FileText, CheckCircle2, AlertCircle, Sparkles, Palmtree} from "lucide-react";
import MerchantAvatar from "./MerchantAvatar";
import { CATEGORY_DEFS, CATEGORY_EMOJI, CATEGORY_COLOR, CATEGORY_GROUP, normalizeCategory, isIncome, aed } from "@/lib/finance";
import { Sheet, EmptyState } from "@/components/ui";

type PendingFile = { name: string; ext: string; buffer: ArrayBuffer | null; text: string | null };
export interface ImportSummary { added: number; skipped: number; spend: number; income: number; review: number }

const GROUPS = Array.from(new Set(CATEGORY_DEFS.map(c => c.group)));

function CategorySelect({ value, onChange, className = "" }: { value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={className}>
      {GROUPS.map(g => (
        <optgroup key={g} label={g}>
          {CATEGORY_DEFS.filter(c => c.group === g).map(c => <option key={c.name} value={c.name}>{c.emoji} {c.name}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

export default function LedgerView({ onImportComplete, transactions, onAdd, onDelete, onEdit, onRecategorize, lastImport, onGoChat = () => {} }: {
  onImportComplete: (txs: any[]) => ImportSummary | void; transactions: any[]; onAdd: (tx: any) => void; onDelete: (index: number) => void; onEdit: (index: number, tx: any) => void;
  onRecategorize: (index: number, category: string) => void; lastImport: ImportSummary | null; onGoChat?: () => void;
}) {
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [mMerchant, setMMerchant] = useState("");
  const [mAmount, setMAmount] = useState("");
  const [mKind, setMKind] = useState<"spend" | "income">("spend");
  const [mCategory, setMCategory] = useState("");
  const [mDate, setMDate] = useState(new Date().toISOString().slice(0, 10));
  const [fileText, setFileText] = useState("");
  const [fileType, setFileType] = useState("");
  const [pdfPassword, setPdfPassword] = useState("");
  const [isProtected, setIsProtected] = useState(false);
  const [pending, setPending] = useState<PendingFile | null>(null);
  const [pastedSms, setPastedSms] = useState("");
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "review" | "income">("all");
  const [month, setMonth] = useState<string>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [pickIndex, setPickIndex] = useState<number | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true); setStage("Opening your file"); setError(""); setFileText("");
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    setFileType(ext);
    try {
      if (ext === "pdf") {
        const buffer = await file.arrayBuffer();
        setPending({ name: file.name, ext, buffer, text: null });
        setIsProtected(true);
      } else if (ext === "xlsx" || ext === "xls") {
        const buffer = await file.arrayBuffer();
        const XLSX = await import("xlsx");
        const wb = XLSX.read(buffer, { type: "array" });
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
        setPending({ name: file.name, ext, buffer: null, text: csv }); setFileText(csv); setIsProtected(false);
      } else {
        const text = await file.text();
        setPending({ name: file.name, ext, buffer: null, text }); setFileText(text); setIsProtected(false);
      }
    } catch (err: any) {
      setError(`Could not read ${file.name}: ${err?.message || err}`);
    } finally { setLoading(false); setStage(""); }
  };

  const extractPdfText = async (buffer: ArrayBuffer, password: string): Promise<string> => {
    // Older iPhone and Android browsers lack these; pdf.js needs them.
    const P: any = Promise;
    if (typeof P.withResolvers !== "function") P.withResolvers = function () { let resolve: any, reject: any; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
    const A: any = Array.prototype;
    if (typeof A.at !== "function") A.at = function (n: number) { const i = n < 0 ? this.length + n : n; return this[i]; };
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const doc = await pdfjs.getDocument({ data: buffer, password: password || undefined }).promise;
    let out = "";
    for (let p = 1; p <= Math.min(doc.numPages, 30); p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      out += content.items.map((it: any) => ("str" in it ? it.str : "")).join(" ") + "\n";
    }
    return out.trim();
  };

  const callParser = async (content: string, type: string) => {
    let lastMsg = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch("/api/parse-statement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileContent: content.slice(0, 30000), fileType: type, pdfPassword: null }) });
        const data = await res.json().catch(() => ({}));
        if (res.ok) return data;
        lastMsg = data.error || `Server said ${res.status}`;
        if (![502, 503, 504, 429].includes(res.status)) break;
      } catch (e: any) { lastMsg = "Could not reach the server"; }
      setStage(attempt === 0 ? "The server is waking up, one moment" : "Still waking up, trying again");
      await new Promise(r => setTimeout(r, 2500));
    }
    throw new Error(lastMsg || "Extraction failed");
  };

  const processFile = async () => {
    setLoading(true); setError(""); setStage("Reading your statement");
    try {
      let content = fileText;
      if (pending?.ext === "pdf" && pending.buffer) {
        try { content = await extractPdfText(pending.buffer.slice(0), pdfPassword); }
        catch (err: any) {
          const msg = String(err?.message || err);
          setError(/password/i.test(msg) ? (pdfPassword ? "Wrong password for this PDF. Check it and try again." : "This PDF is locked. Enter its password above.") : `Could not open the PDF: ${msg}`);
          return;
        }
        if (content.length < 30) { setError("Almost no text came out of this PDF. It is probably a scanned image, which we cannot read yet. Export a CSV or Excel statement, or paste the SMS alerts instead."); return; }
        setFileText(content);
      }
      let type = fileType;
      if (!content && pastedSms.trim()) { content = pastedSms.trim(); type = "sms-text"; }
      if (!content) { setError("Choose a statement file or paste SMS text first."); return; }
      setStage("Sorting into categories");
      const data = await callParser(content, type);
      if (data.transactions?.length) {
        onImportComplete(data.transactions);
        setPending(null); setFileText(""); setPastedSms(""); setIsProtected(false);
      } else setError("We found no transactions in that. Try a different file or paste the raw text.");
    } catch (err: any) { setError(err?.message || "Something went wrong. Try again."); }
    finally { setLoading(false); setStage(""); }
  };

  const saveManual = () => {
    const amt = Math.abs(Number(mAmount));
    if (!mMerchant.trim() || !(amt > 0) || !mDate) return;
    const cat = mCategory || normalizeCategory(mMerchant.trim(), "");
    const signed = mKind === "income" ? amt : -amt;
    const tx = { merchant: mMerchant.trim(), amount: signed, category: mKind === "income" && cat === "Uncategorized" ? "Other Income" : cat, date: mDate };
    if (editIndex !== null) { onEdit(editIndex, tx); setEditIndex(null); } else onAdd(tx);
    setMMerchant(""); setMAmount(""); setMCategory(""); setShowAdd(false);
  };

  const startEdit = (i: number) => {
    const t = transactions[i]; if (!t) return;
    setMMerchant(String(t.merchant || "")); setMAmount(String(Math.abs(Number(t.amount) || 0)));
    setMKind(isIncome(t) ? "income" : "spend"); setMCategory(String(t.category || "")); setMDate(String(t.date || ""));
    setEditIndex(i); setShowAdd(true);
  };

  const rows = useMemo(() => transactions.map((t, i) => ({ t, i })).filter(({ t }) => {
    if (filter === "review" && t.category !== "Uncategorized") return false;
    if (filter === "income" && !isIncome(t)) return false;
    if (query && !`${t.merchant} ${t.category}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
    if (month !== "all" && !String(t.date).startsWith(month)) return false;
    return true;
  }), [transactions, filter, query, month]);
  const reviewCount = transactions.filter(t => t.category === "Uncategorized").length;
  const monthOpts = useMemo(() => Array.from(new Set(transactions.map(t => String(t.date).slice(0, 7)))).sort().reverse(), [transactions]);
  const catDelta = useMemo(() => {
    const now = new Date();
    const cur = now.toISOString().slice(0, 7);
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prev = prevDate.toISOString().slice(0, 7);
    const sum = (m: string) => transactions.filter(t => String(t.date).startsWith(m) && !isIncome(t)).reduce((acc: Record<string, number>, t) => { const c = t.category || "Uncategorized"; acc[c] = (acc[c] || 0) + Math.abs(Number(t.amount)); return acc; }, {});
    const a = sum(cur), b = sum(prev);
    const out: Record<string, number> = {};
    for (const c of Array.from(new Set([...Object.keys(a), ...Object.keys(b)]))) {
      const base = b[c] || 0;
      out[c] = base > 0 ? ((a[c] || 0) - base) / base * 100 : (a[c] ? 100 : 0);
    }
    return out;
  }, [transactions]);
  const ready = !!pending || !!fileText || !!pastedSms.trim();

  return (
    <div className="p-4 space-y-4 max-w-md mx-auto tab-enter">
      <div className="pt-1">
        <p className="eyebrow">Every dirham, sorted</p>
        <h2 className="font-display text-[28px] font-extrabold tracking-tight mt-1">Analytics</h2>
      </div>

      {lastImport && (
        <div className="card-tint p-4 flex items-start gap-3 scale-in">
          <CheckCircle2 className="h-5 w-5 text-brand-mid shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold text-sm">Imported {lastImport.added} transaction{lastImport.added === 1 ? "" : "s"}</p>
            <p className="text-brand-muted">Spending {aed(lastImport.spend)}, money in {aed(lastImport.income)}.{lastImport.skipped ? ` ${lastImport.skipped} duplicate${lastImport.skipped === 1 ? "" : "s"} skipped.` : ""}{lastImport.review ? ` ${lastImport.review} to review.` : " Everything sorted."}</p>
          </div>
        </div>
      )}

      {/* Import */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold"><FileText className="h-4 w-4 text-brand-mid" />Import a statement</div>
        <div className="relative rounded-2xl border-2 border-dashed border-[#D1D1D6] bg-brand-mist p-6 text-center hover:bg-brand-foam/60 transition cursor-pointer">
          <input type="file" accept=".pdf,application/pdf,.csv,text/csv,.xlsx,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.txt,text/plain" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Choose statement file" data-testid="file-input" />
          <div className="mx-auto w-11 h-11 rounded-2xl bg-brand-foam flex items-center justify-center mb-2"><Upload className="h-5 w-5 text-brand-mid" /></div>
          <p className="text-xs font-semibold">{pending ? pending.name : "Choose a PDF, CSV or Excel file"}</p>
          <p className="text-[10px] text-brand-muted mt-1">Files are opened on your phone. Only the text is sent to the AI.</p>
        </div>
        {isProtected && (
          <div className="rounded-2xl bg-brand-peach p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold"><Lock className="h-3.5 w-3.5" />PDF password (optional)</div>
            <input type="password" placeholder="Only if your PDF is locked" value={pdfPassword} onChange={e => setPdfPassword(e.target.value)} className="w-full input-soft rounded-full px-4 py-2.5 text-xs" />
          </div>
        )}
        <div className="flex items-center gap-2 text-sm font-bold pt-1"><ClipboardPaste className="h-4 w-4 text-brand-mid" />Or paste bank SMS alerts</div>
        <textarea value={pastedSms} onChange={e => setPastedSms(e.target.value)} rows={3} data-testid="sms-input"
          placeholder={"AED 45.00 spent at CARIBOU COFFEE on 12-11-2026\nAED 320.00 spent at TALABAT on 13-11-2026"} className="w-full input-soft rounded-2xl px-4 py-3 text-xs" />
        {error && <div className="flex gap-2 bg-[rgba(4,118,208,0.12)] rounded-2xl p-3 text-[11px] text-[#0476D0]"><AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span></div>}
        {ready && (
          <button onClick={processFile} disabled={loading} data-testid="extract" className="w-full btn-primary py-3.5 rounded-full text-xs font-bold flex items-center justify-center gap-2">
            {loading ? <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />{stage || "Working"}</> : <><CheckCircle2 className="h-4 w-4" />Sort my transactions</>}
          </button>
        )}
        {loading && <div className="space-y-2"><div className="skeleton h-10" /><div className="skeleton h-10 w-4/5" /></div>}
      </div>

      {/* List */}
      <div className="flex items-center justify-between pt-1">
        <p className="font-display text-lg font-bold">Transactions <span className="text-brand-muted text-sm font-semibold">{transactions.length}</span></p>
        <button onClick={() => { setEditIndex(null); setMMerchant(""); setMAmount(""); setMCategory(""); setShowAdd(true); }} className="btn-primary rounded-full px-3.5 py-2 text-[11px] font-bold flex items-center gap-1"><Plus className="h-3.5 w-3.5" />New</button>
      </div>
      {transactions.length > 0 && (
        <>
          <div className="flex items-center gap-2">
            <div className="relative flex-1"><Search className="h-4 w-4 text-brand-muted absolute left-4 top-1/2 -translate-y-1/2" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search transactions..." className="w-full input-soft rounded-full pl-10 pr-4 py-2.5 text-xs" /></div>
            <button onClick={onGoChat} className="chip px-3.5 py-2.5 text-[11px] font-bold flex items-center gap-1.5 shrink-0"><Sparkles className="h-3.5 w-3.5 text-brand-bright" />Ask AI</button>
          </div>
          <div className="flex gap-2 items-center">
            {([["all", "All"], ["review", `To review${reviewCount ? " " + reviewCount : ""}`], ["income", "Money in"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`chip px-3.5 py-1.5 text-[11px] font-semibold ${filter === k ? "chip-active" : ""}`}>{l}</button>
            ))}
            <select value={month} onChange={e => setMonth(e.target.value)} className="chip px-3 py-1.5 text-[11px] font-semibold ml-auto bg-transparent" aria-label="Month">
              <option value="all">All months</option>
              {monthOpts.map(m => <option key={m} value={m}>{new Date(m + "-02").toLocaleDateString("en-AE", { month: "long", year: "numeric" })}</option>)}
            </select>
          </div>
          <div className="card divide-y divide-brand-line overflow-hidden" data-testid="tx-list">
            {rows.length === 0 && <p className="p-5 text-center text-xs text-brand-muted">Nothing matches.</p>}
            {rows.map(({ t, i }) => {
              const inc = isIncome(t);
              return (
                <div key={i} className="flex items-center gap-3 px-3.5 py-3">
                  <button onClick={() => setPickIndex(i)} className="shrink-0" aria-label="Change category"><MerchantAvatar merchant={t.merchant} category={t.category} color={CATEGORY_COLOR[t.category] || "#2C2C2E"} /></button>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold truncate">{t.merchant}</p>
                    <button onClick={() => setPickIndex(i)} className={`text-[11px] ${t.category === "Uncategorized" ? "text-brand-coral font-semibold" : "text-brand-muted"}`}>{t.date} · {t.category}</button>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-[13px] font-bold ${inc ? "text-[#30D158]" : ""}`}>{inc ? "+" : "-"}{aed(Math.abs(Number(t.amount)))}</p>
                    {!inc && (() => { const d = catDelta[t.category || "Uncategorized"] || 0; if (!d) return null; const up = d > 0; return <p className={`text-[10px] font-semibold mt-0.5 ${up ? "text-[#0476D0]" : "text-[#30D158]"}`}>{up ? "+" : ""}{Math.round(d)}%</p>; })()}
                    <div className="flex justify-end gap-2.5 mt-0.5">
                      <button onClick={() => startEdit(i)} className="text-brand-muted hover:text-brand-mid" aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></button>
                      <button onClick={() => onDelete(i)} className="text-brand-muted hover:text-brand-coral" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      {transactions.length === 0 && <EmptyState icon={<Palmtree className="h-8 w-8" strokeWidth={1.5} />} title="No transactions yet" body="Import a statement above, paste a bank SMS, or add one by hand. Habibi sorts everything for you." />}

      {showAdd && (
        <Sheet title={editIndex !== null ? "Edit transaction" : "Add a transaction"} onClose={() => { setShowAdd(false); setEditIndex(null); }}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {(["spend", "income"] as const).map(k => <button key={k} onClick={() => setMKind(k)} className={`chip py-2.5 text-xs font-bold ${mKind === k ? "chip-active" : ""}`}>{k === "spend" ? "Money out" : "Money in"}</button>)}
            </div>
            <input value={mMerchant} onChange={e => setMMerchant(e.target.value)} placeholder="Merchant, e.g. Talabat" className="w-full input-soft rounded-2xl px-4 py-3 text-sm" />
            <div className="flex gap-2">
              <input value={mAmount} onChange={e => setMAmount(e.target.value)} placeholder="Amount AED" type="number" inputMode="decimal" className="w-1/2 input-soft rounded-2xl px-4 py-3 text-sm" />
              <input value={mDate} onChange={e => setMDate(e.target.value)} type="date" className="w-1/2 input-soft rounded-2xl px-3 py-3 text-sm" />
            </div>
            <div>
              <CategorySelect value={mCategory || normalizeCategory(mMerchant, "")} onChange={setMCategory} className="w-full input-soft rounded-2xl px-4 py-3 text-sm" />
              <p className="text-[10px] text-brand-muted mt-1 px-1">We guess from the merchant name. Change it any time and Habibi remembers.</p>
            </div>
            <button onClick={saveManual} className="w-full btn-primary py-3.5 rounded-full text-sm font-bold">{editIndex !== null ? "Save changes" : "Add transaction"}</button>
          </div>
        </Sheet>
      )}

      {pickIndex !== null && transactions[pickIndex] && (
        <Sheet title="Pick a category" onClose={() => setPickIndex(null)}>
          <p className="text-xs text-brand-muted mb-3">{transactions[pickIndex].merchant}. Habibi will remember this for next time.</p>
          <div className="space-y-4">
            {GROUPS.map(g => (
              <div key={g}>
                <p className="eyebrow mb-1.5">{g}</p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_DEFS.filter(c => c.group === g).map(c => (
                    <button key={c.name} onClick={() => { onRecategorize(pickIndex, c.name); setPickIndex(null); }} className={`chip px-3 py-1.5 text-[11px] font-semibold ${transactions[pickIndex].category === c.name ? "chip-active" : ""}`}>{c.emoji} {c.name}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}

