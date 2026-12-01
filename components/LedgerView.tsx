"use client";

import { useEffect, useMemo, useState } from "react";
import { Upload, Lock, ClipboardPaste, Plus, Trash2, Pencil, Search, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { CATEGORY_DEFS, CATEGORY_EMOJI, CATEGORY_GROUP, normalizeCategory, isIncome, aed } from "@/lib/finance";
import { Sheet, EmptyState } from "@/components/ui";

type PendingFile = { name: string; ext: string; buffer: ArrayBuffer | null; text: string | null };
export interface ImportSummary { added: number; skipped: number; spend: number; income: number; review: number }

const BUILD = process.env.NEXT_PUBLIC_BUILD || "dev";
const BUILT = process.env.NEXT_PUBLIC_BUILD_TIME || "";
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

export default function LedgerView({ onImportComplete, transactions, onAdd, onDelete, onEdit, onRecategorize, lastImport }: {
  onImportComplete: (txs: any[]) => ImportSummary | void; transactions: any[]; onAdd: (tx: any) => void; onDelete: (index: number) => void; onEdit: (index: number, tx: any) => void;
  onRecategorize: (index: number, category: string) => void; lastImport: ImportSummary | null;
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
  const [pastedStmt, setPastedStmt] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const dbg = (m: string) => {
    const t = new Date().toTimeString().slice(0, 8);
    try { console.log("[habibi picker]", m); } catch {}
    setLog(prev => [...prev.slice(-7), `${t} ${m}`]);
  };
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const inApp = /FBAN|FBAV|Instagram|WhatsApp|Snapchat|Telegram|GSA\/|; wv\)|Line\/|MicroMessenger|TikTok/i.test(ua);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    dbg(`Page build ${BUILD}`);
    dbg(`Browser: ${ua.replace(/^Mozilla\/5\.0 /, "").slice(0, 90)}`);
    const onErr = (ev: ErrorEvent) => dbg(`Page error: ${ev.message}`);
    const onRej = (ev: PromiseRejectionEvent) => dbg(`Page error: ${String((ev.reason && ev.reason.message) || ev.reason)}`);
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onRej);
    // Is this the newest version? Also wakes the server.
    fetch("/api/version?t=" + Date.now(), { cache: "no-store" }).then(r => r.json()).then(d => {
      if (d?.build && BUILD !== "dev" && d.build !== BUILD) {
        setStale(true);
        dbg(`This page is old (${BUILD}), newest is ${d.build}`);
        let tried = false;
        try { tried = sessionStorage.getItem("habibi_reloaded") === d.build; sessionStorage.setItem("habibi_reloaded", d.build); } catch {}
        if (!tried) hardReload();
      } else dbg("Server reachable, page is the newest version");
    }).catch(() => dbg("Could not reach the server yet (it may be waking up)"));
    return () => { window.removeEventListener("error", onErr); window.removeEventListener("unhandledrejection", onRej); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hardReload = async () => {
    try {
      const regs = await navigator.serviceWorker?.getRegistrations?.();
      if (regs) for (const r of regs) await r.unregister();
      if (typeof caches !== "undefined") for (const k of await caches.keys()) await caches.delete(k);
    } catch {}
    window.location.reload();
  };
  const copyLink = async () => { try { await navigator.clipboard.writeText(window.location.href); dbg("Link copied. Paste it into Chrome."); } catch { dbg("Could not copy. Long-press the address and copy it."); } };
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "review" | "income">("all");
  const [showAdd, setShowAdd] = useState(false);
  const [pickIndex, setPickIndex] = useState<number | null>(null);

  const armPickerWatch = () => {
    dbg("Tapped the file button");
    (window as any).__habibiGotFile = false;
    const onFocus = () => {
      window.removeEventListener("focus", onFocus);
      dbg("Back from the picker");
      setTimeout(() => {
        if (!(window as any).__habibiGotFile) dbg("No file reached the page after the picker closed");
        if (!(window as any).__habibiGotFile) setError("No file came through from your phone's picker. If you did pick one, try the basic picker below, save the PDF to Downloads first, or open this page in Chrome instead of an in-app browser.");
      }, 1800);
    };
    window.addEventListener("focus", onFocus);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    try { (window as any).__habibiChange = ((window as any).__habibiChange || 0) + 1; } catch {}
    (window as any).__habibiGotFile = true;
    dbg(`Picker returned ${inputEl.files?.length || 0} file(s)`);
    if (file) dbg(`${file.name} | ${file.type || "no type"} | ${file.size} bytes`);
    if (!file) { setError("The picker returned no file. Try the basic picker below."); return; }
    setLoading(true); setStage("Opening your file"); setError(""); setFileText("");
    let ext = (file.name.split(".").pop() || "").toLowerCase();
    try {
      const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
      const sig = String.fromCharCode(...Array.from(head.slice(0, 5)));
      if (sig === "%PDF-" || file.type === "application/pdf") ext = "pdf";
      else if (head[0] === 0x50 && head[1] === 0x4b) ext = "xlsx";
      else if (head[0] === 0xd0 && head[1] === 0xcf) ext = "xls";
    } catch {}
    setFileType(ext);
    dbg(`Reading it as: ${ext || "unknown"}`);
    let autoRun: (() => Promise<void>) | null = null;
    try {
      if (ext === "pdf") {
        const buffer = await file.arrayBuffer();
        const pf0: PendingFile = { name: file.name, ext, buffer, text: null };
        setPending(pf0);
        setIsProtected(true);
        dbg(`File read into memory: ${buffer.byteLength} bytes`);
        autoRun = () => processFile(pf0, "pdf", "");
      } else if (ext === "xlsx" || ext === "xls") {
        const buffer = await file.arrayBuffer();
        const XLSX = await import("xlsx");
        const wb = XLSX.read(buffer, { type: "array" });
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
        const pf1: PendingFile = { name: file.name, ext, buffer: null, text: csv };
        setPending(pf1); setFileText(csv); setIsProtected(false);
        dbg(`Spreadsheet read: ${csv.length} characters`);
        autoRun = () => processFile(pf1, ext, csv);
      } else if (!["csv", "txt", "tsv"].includes(ext) && !/^text\//.test(file.type || "")) {
        setError(`This file type (${ext || file.type || "unknown"}) is not supported. Choose a PDF, CSV or Excel statement.`);
      } else {
        const text = await file.text();
        const pf2: PendingFile = { name: file.name, ext, buffer: null, text };
        setPending(pf2); setFileText(text); setIsProtected(false);
        dbg(`Text file read: ${text.length} characters`);
        autoRun = () => processFile(pf2, ext, text);
      }
    } catch (err: any) {
      dbg(`Could not read the file: ${err?.message || err}`);
      setError(`Could not read ${file.name}: ${err?.message || err}`);
    } finally { setLoading(false); setStage(""); try { inputEl.value = ""; } catch {} }
    if (autoRun) await autoRun();
  };

  const extractPdfText = async (buffer: ArrayBuffer, password: string): Promise<string> => {
    // Older iPhone and Android browsers lack these; pdf.js needs them.
    const P: any = Promise;
    if (typeof P.withResolvers !== "function") P.withResolvers = function () { let resolve: any, reject: any; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
    const A: any = Array.prototype;
    if (typeof A.at !== "function") A.at = function (n: number) { const i = n < 0 ? this.length + n : n; return this[i]; };
    dbg("Loading the PDF reader");
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    dbg("PDF reader loaded");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const doc = await pdfjs.getDocument({ data: buffer, password: password || undefined }).promise;
    let out = "";
    let cols: { name: string; cx: number }[] = [];
    let prevBal: number | null = null;
    for (let p = 1; p <= Math.min(doc.numPages, 30); p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const its: any[] = (content.items as any[]).filter((it: any) => "str" in it && String(it.str).trim() !== "").map((it: any) => ({ s: String(it.str).trim(), x: it.transform[4], y: it.transform[5], w: it.width || 0 }));
      its.sort((a, b) => (Math.abs(a.y - b.y) > 3 ? b.y - a.y : a.x - b.x));
      const rows: any[][] = [];
      for (const it of its) {
        const last = rows[rows.length - 1];
        if (last && Math.abs(last[0].y - it.y) <= 3) last.push(it); else rows.push([it]);
      }
      for (const r of rows) r.sort((a: any, b: any) => a.x - b.x);
      const colWord = /(debits?|withdrawals?|credits?|deposits?|balance|paid out|paid in|money out|money in)/gi;

import { useEffect, useMemo, useState } from "react";
import { Upload, Lock, ClipboardPaste, Plus, Trash2, Pencil, Search, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { CATEGORY_DEFS, CATEGORY_EMOJI, CATEGORY_GROUP, normalizeCategory, isIncome, aed } from "@/lib/finance";
import { Sheet, EmptyState } from "@/components/ui";

type PendingFile = { name: string; ext: string; buffer: ArrayBuffer | null; text: string | null };
export interface ImportSummary { added: number; skipped: number; spend: number; income: number; review: number }

const BUILD = process.env.NEXT_PUBLIC_BUILD || "dev";
const BUILT = process.env.NEXT_PUBLIC_BUILD_TIME || "";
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

export default function LedgerView({ onImportComplete, transactions, onAdd, onDelete, onEdit, onRecategorize, lastImport }: {
  onImportComplete: (txs: any[]) => ImportSummary | void; transactions: any[]; onAdd: (tx: any) => void; onDelete: (index: number) => void; onEdit: (index: number, tx: any) => void;
  onRecategorize: (index: number, category: string) => void; lastImport: ImportSummary | null;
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
  const [pastedStmt, setPastedStmt] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const dbg = (m: string) => {
    const t = new Date().toTimeString().slice(0, 8);
    try { console.log("[habibi picker]", m); } catch {}
    setLog(prev => [...prev.slice(-7), `${t} ${m}`]);
  };
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const inApp = /FBAN|FBAV|Instagram|WhatsApp|Snapchat|Telegram|GSA\/|; wv\)|Line\/|MicroMessenger|TikTok/i.test(ua);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    dbg(`Page build ${BUILD}`);
    dbg(`Browser: ${ua.replace(/^Mozilla\/5\.0 /, "").slice(0, 90)}`);
    const onErr = (ev: ErrorEvent) => dbg(`Page error: ${ev.message}`);
    const onRej = (ev: PromiseRejectionEvent) => dbg(`Page error: ${String((ev.reason && ev.reason.message) || ev.reason)}`);
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onRej);
    // Is this the newest version? Also wakes the server.
    fetch("/api/version?t=" + Date.now(), { cache: "no-store" }).then(r => r.json()).then(d => {
      if (d?.build && BUILD !== "dev" && d.build !== BUILD) {
        setStale(true);
        dbg(`This page is old (${BUILD}), newest is ${d.build}`);
        let tried = false;
        try { tried = sessionStorage.getItem("habibi_reloaded") === d.build; sessionStorage.setItem("habibi_reloaded", d.build); } catch {}
        if (!tried) hardReload();
      } else dbg("Server reachable, page is the newest version");
    }).catch(() => dbg("Could not reach the server yet (it may be waking up)"));
    return () => { window.removeEventListener("error", onErr); window.removeEventListener("unhandledrejection", onRej); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hardReload = async () => {
    try {
      const regs = await navigator.serviceWorker?.getRegistrations?.();
      if (regs) for (const r of regs) await r.unregister();
      if (typeof caches !== "undefined") for (const k of await caches.keys()) await caches.delete(k);
    } catch {}
    window.location.reload();
  };
  const copyLink = async () => { try { await navigator.clipboard.writeText(window.location.href); dbg("Link copied. Paste it into Chrome."); } catch { dbg("Could not copy. Long-press the address and copy it."); } };
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "review" | "income">("all");
  const [showAdd, setShowAdd] = useState(false);
  const [pickIndex, setPickIndex] = useState<number | null>(null);

  const armPickerWatch = () => {
    dbg("Tapped the file button");
    (window as any).__habibiGotFile = false;
    const onFocus = () => {
      window.removeEventListener("focus", onFocus);
      dbg("Back from the picker");
      setTimeout(() => {
        if (!(window as any).__habibiGotFile) dbg("No file reached the page after the picker closed");
        if (!(window as any).__habibiGotFile) setError("No file came through from your phone's picker. If you did pick one, try the basic picker below, save the PDF to Downloads first, or open this page in Chrome instead of an in-app browser.");
      }, 1800);
    };
    window.addEventListener("focus", onFocus);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    try { (window as any).__habibiChange = ((window as any).__habibiChange || 0) + 1; } catch {}
    (window as any).__habibiGotFile = true;
    dbg(`Picker returned ${inputEl.files?.length || 0} file(s)`);
    if (file) dbg(`${file.name} | ${file.type || "no type"} | ${file.size} bytes`);
    if (!file) { setError("The picker returned no file. Try the basic picker below."); return; }
    setLoading(true); setStage("Opening your file"); setError(""); setFileText("");
    let ext = (file.name.split(".").pop() || "").toLowerCase();
    try {
      const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
      const sig = String.fromCharCode(...Array.from(head.slice(0, 5)));
      if (sig === "%PDF-" || file.type === "application/pdf") ext = "pdf";
      else if (head[0] === 0x50 && head[1] === 0x4b) ext = "xlsx";
      else if (head[0] === 0xd0 && head[1] === 0xcf) ext = "xls";
    } catch {}
    setFileType(ext);
    dbg(`Reading it as: ${ext || "unknown"}`);
    let autoRun: (() => Promise<void>) | null = null;
    try {
      if (ext === "pdf") {
        const buffer = await file.arrayBuffer();
        const pf0: PendingFile = { name: file.name, ext, buffer, text: null };
        setPending(pf0);
        setIsProtected(true);
        dbg(`File read into memory: ${buffer.byteLength} bytes`);
        autoRun = () => processFile(pf0, "pdf", "");
      } else if (ext === "xlsx" || ext === "xls") {
        const buffer = await file.arrayBuffer();
        const XLSX = await import("xlsx");
        const wb = XLSX.read(buffer, { type: "array" });
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
        const pf1: PendingFile = { name: file.name, ext, buffer: null, text: csv };
        setPending(pf1); setFileText(csv); setIsProtected(false);
        dbg(`Spreadsheet read: ${csv.length} characters`);
        autoRun = () => processFile(pf1, ext, csv);
      } else if (!["csv", "txt", "tsv"].includes(ext) && !/^text\//.test(file.type || "")) {
        setError(`This file type (${ext || file.type || "unknown"}) is not supported. Choose a PDF, CSV or Excel statement.`);
      } else {
        const text = await file.text();
        const pf2: PendingFile = { name: file.name, ext, buffer: null, text };
        setPending(pf2); setFileText(text); setIsProtected(false);
        dbg(`Text file read: ${text.length} characters`);
        autoRun = () => processFile(pf2, ext, text);
      }
    } catch (err: any) {
      dbg(`Could not read the file: ${err?.message || err}`);
      setError(`Could not read ${file.name}: ${err?.message || err}`);
    } finally { setLoading(false); setStage(""); try { inputEl.value = ""; } catch {} }
    if (autoRun) await autoRun();
  };

  const extractPdfText = async (buffer: ArrayBuffer, password: string): Promise<string> => {
    // Older iPhone and Android browsers lack these; pdf.js needs them.
    const P: any = Promise;
    if (typeof P.withResolvers !== "function") P.withResolvers = function () { let resolve: any, reject: any; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
    const A: any = Array.prototype;
    if (typeof A.at !== "function") A.at = function (n: number) { const i = n < 0 ? this.length + n : n; return this[i]; };
    dbg("Loading the PDF reader");
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    dbg("PDF reader loaded");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const doc = await pdfjs.getDocument({ data: buffer, password: password || undefined }).promise;
    let out = "";
    let cols: { name: string; cx: number }[] = [];
    let prevBal: number | null = null;
    for (let p = 1; p <= Math.min(doc.numPages, 30); p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const its: any[] = (content.items as any[]).filter((it: any) => "str" in it && String(it.str).trim() !== "").map((it: any) => ({ s: String(it.str).trim(), x: it.transform[4], y: it.transform[5], w: it.width || 0 }));
      its.sort((a, b) => (Math.abs(a.y - b.y) > 3 ? b.y - a.y : a.x - b.x));
      const rows: any[][] = [];
      for (const it of its) {
        const last = rows[rows.length - 1];
        if (last && Math.abs(last[0].y - it.y) <= 3) last.push(it); else rows.push([it]);
      }
      for (const r of rows) r.sort((a: any, b: any) => a.x - b.x);
      const colWord = /(debits?|withdrawals?|credits?|deposits?|balance|paid out|paid in|money out|money in)/gi;
      const headCols = (r: any[]) => {
        const found: { name: string; cx: number }[] = [];
        for (const it of r) {
          const s: string = it.s;
          if (s.length > 40) continue;
          let m: RegExpExecArray | null;
          colWord.lastIndex = 0;
          while ((m = colWord.exec(s)) !== null) {
            const frac = (m.index + m[0].length / 2) / Math.max(s.length, 1);
            found.push({ name: m[0], cx: it.x + it.w * frac });
          }
        }
        return found;
      };
      for (const r of rows) {
        const h = headCols(r);
        if (h.length >= 2) cols = h;
      }
      for (const r of rows) {
        const isHead = headCols(r).length >= 2;
        const moneyRe = /^-?\(?[\d,]+\.\d{1,2}\)?(\s?(cr|dr))?$/i;
        const val = (s: string) => parseFloat(s.replace(/[^0-9.]/g, ""));
        const nums = isHead ? [] : r.filter((it: any) => moneyRe.test(it.s));
        const rowText = r.map((it: any) => it.s).join(" ");
        const deltaTag = new Map<any, string>();
        if (nums.length === 1 && /opening|brought forward|b\/f|previous balance|balance forward/i.test(rowText)) {
          prevBal = val(nums[0].s);
        } else if (nums.length >= 2) {
          const bal = val(nums[nums.length - 1].s);
          if (prevBal !== null) {
            const delta = bal - prevBal;
            for (const cand of nums.slice(0, -1)) {
              if (Math.abs(Math.abs(delta) - val(cand.s)) < 0.015) { deltaTag.set(cand, delta > 0 ? "Credit" : "Debit"); break; }
            }
          }
          deltaTag.set(nums[nums.length - 1], "Balance");
          prevBal = bal;
        }
        const parts = r.map((it: any) => {
          if (deltaTag.has(it)) return `${it.s} [${deltaTag.get(it)}]`;
          if (!isHead && cols.length >= 2 && moneyRe.test(it.s)) {
            const cx = it.x + it.w / 2;
            let best = cols[0];
            for (const c of cols) if (Math.abs(c.cx - cx) < Math.abs(best.cx - cx)) best = c;
            return `${it.s} [${best.name}]`;
          }
          return it.s;
        });
        out += parts.join("  ") + "\n";
      }
    }
    return out.trim();
  };

  const callParser = async (content: string, type: string) => {
    let lastMsg = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 150000);
        const res = await fetch("/api/parse-statement", { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileContent: content.slice(0, 30000), fileType: type, pdfPassword: null }) });
        clearTimeout(tm); dbg(`Sorter answered: HTTP ${res.status}`);
        const data = await res.json().catch(() => ({}));
        if (res.ok) return data;
        lastMsg = data.error || `Server said ${res.status}`;
        if (![502, 503, 504, 429].includes(res.status)) break;
      } catch (e: any) { lastMsg = e?.name === "AbortError" ? "The server took too long (over 2 minutes)" : "Could not reach the server"; dbg(`Sorter call failed: ${lastMsg}`); }
      setStage(attempt === 0 ? "The server is waking up, one moment" : "Still waking up, trying again");
      await new Promise(r => setTimeout(r, 2500));
    }
    throw new Error(lastMsg || "Extraction failed");
  };

  const processFile = async (pf: PendingFile | null = pending, ft: string = fileType, txt: string = fileText) => {
    setLoading(true); setError(""); setStage("Reading your statement");
    try {
      let content = txt;
      if (pf?.ext === "pdf" && pf.buffer) {
        dbg("Reading the PDF text");
        try { content = await extractPdfText(pf.buffer.slice(0), pdfPassword); }
        catch (err: any) {
          const msg = String(err?.message || err); dbg(`PDF read failed: ${msg}`);
          setError(/password/i.test(msg) ? (pdfPassword ? "Wrong password for this PDF. Check it and try again." : "This PDF is locked. Enter its password above.") : `Could not open the PDF: ${msg}`);
          return;
        }
        if (content.length < 30) { setError("Almost no text came out of this PDF. It is probably a scanned image, which we cannot read yet. Export a CSV or Excel statement, or paste the SMS alerts instead."); return; }
        setFileText(content); dbg(`PDF text read: ${content.length} characters`);
      }
      let type = ft;
      if (!content && pastedStmt.trim()) { content = pastedStmt.trim(); type = "pasted-statement"; }
      if (!content && pastedSms.trim()) { content = pastedSms.trim(); type = "sms-text"; }
      if (!content) { setError("Choose a statement file or paste SMS text first."); return; }
      setStage("Sorting into categories");
      dbg(`Sending ${content.length} characters to the AI sorter`);
      const data = await callParser(content, type);
      dbg(`Sorter returned ${data.transactions?.length || 0} transactions`);
      if (data.transactions?.length) {
        onImportComplete(data.transactions);
        setPending(null); setFileText(""); setPastedSms(""); setPastedStmt(""); setIsProtected(false);
      } else setError("We found no transactions in that. Try a different file or paste the raw text.");
    } catch (err: any) { dbg(`Error: ${err?.message || err}`); setError(err?.message || "Something went wrong. Try again."); }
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
  }), [transactions, filter, query]);
  const reviewCount = transactions.filter(t => t.category === "Uncategorized").length;
  const ready = !!pending || !!fileText || !!pastedSms.trim() || !!pastedStmt.trim();

  return (
    <div className="p-4 space-y-4 max-w-md mx-auto tab-enter">
      <div className="pt-1">
        <p className="eyebrow">Every dirham, sorted</p>
        <h2 className="font-display text-[28px] font-extrabold tracking-tight mt-1">Ledger</h2>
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
        <div className="flex items-center gap-2 text-sm font-bold"><FileText className="h-4 w-4 text-brand-mid" />Import a statement<span className="ml-auto text-[9px] font-normal text-brand-muted" data-testid="build-stamp">Build {BUILD}{BUILT ? " · " + new Date(BUILT).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) + " IST" : ""}</span></div>
        {stale && <button type="button" onClick={hardReload} className="w-full rounded-2xl bg-[#FFF3CD] p-3 text-[11px] font-bold text-[#7A5B00]">A newer version is ready. Tap to refresh.</button>}
        {inApp && (
          <div className="rounded-2xl bg-[#FFF3CD] p-3 text-[11px] text-[#7A5B00] space-y-2">
            <p className="font-bold">You are inside an app's built-in browser. File picking often does not work here.</p>
            <p>Open this page in Chrome or Safari, or use the paste box below.</p>
            <button type="button" onClick={copyLink} className="rounded-full bg-white px-3 py-1.5 font-bold">Copy link to open in Chrome</button>
          </div>
        )}
        <div className="rounded-2xl border-2 border-dashed border-[#DCCBAA] bg-brand-mist p-4 space-y-2">
          <label htmlFor="stmt-file" className="flex items-center gap-2 text-xs font-bold"><Upload className="h-4 w-4 text-brand-mid" />{pending ? `Selected: ${pending.name}` : "1. Choose a PDF, CSV or Excel file"}</label>
          <input id="stmt-file" type="file" onChange={handleFileChange} onClick={armPickerWatch} aria-label="Choose statement file" data-testid="file-input"
            className="block w-full text-xs file:mr-3 file:rounded-full file:border-0 file:bg-[#1E5E46] file:px-4 file:py-2.5 file:text-xs file:font-bold file:text-white" />
          <p className="text-[10px] text-brand-muted">Files are opened on your phone. Only the text is sent to the AI. Tip: save the PDF to Downloads first.</p>
        </div>
        <div className="rounded-2xl bg-brand-mist p-3 space-y-2">
          <label htmlFor="stmt-text" className="flex items-center gap-2 text-xs font-bold"><ClipboardPaste className="h-4 w-4 text-brand-mid" />2. Or paste your statement text</label>
          <textarea id="stmt-text" value={pastedStmt} onChange={e => setPastedStmt(e.target.value)} rows={4} data-testid="stmt-text-input"
            placeholder={"Open the statement, select all, copy, paste here.\n01 Nov  TALABAT DUBAI  85.00  1,915.00"} className="w-full input-soft rounded-2xl px-4 py-3 text-xs" />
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
        {error && <div className="flex gap-2 bg-[#FFE3DD] rounded-2xl p-3 text-[11px] text-[#9B2C1C]"><AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span></div>}
        {ready && (
          <button onClick={() => processFile()} disabled={loading} data-testid="extract" className="w-full btn-primary py-3.5 rounded-full text-xs font-bold flex items-center justify-center gap-2">
            {loading ? <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />{stage || "Working"}</> : <><CheckCircle2 className="h-4 w-4" />Sort my transactions</>}
          </button>
        )}
        {loading && <div className="space-y-2"><div className="skeleton h-10" /><div className="skeleton h-10 w-4/5" /></div>}
      </div>

      {/* List */}
      <div className="flex items-center justify-between pt-1">
        <p className="font-display text-lg font-extrabold">Transactions <span className="text-brand-muted text-sm font-semibold">{transactions.length}</span></p>
        <button onClick={() => { setEditIndex(null); setMMerchant(""); setMAmount(""); setMCategory(""); setShowAdd(true); }} className="btn-primary rounded-full px-3.5 py-2 text-[11px] font-bold flex items-center gap-1"><Plus className="h-3.5 w-3.5" />Add</button>
      </div>
      {transactions.length > 0 && (
        <>
          <div className="relative"><Search className="h-4 w-4 text-brand-muted absolute left-4 top-1/2 -translate-y-1/2" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search merchant or category" className="w-full input-soft rounded-full pl-10 pr-4 py-2.5 text-xs" /></div>
          <div className="flex gap-2">
            {([["all", "All"], ["review", `To review${reviewCount ? " " + reviewCount : ""}`], ["income", "Money in"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`chip px-3.5 py-1.5 text-[11px] font-semibold ${filter === k ? "chip-active" : ""}`}>{l}</button>
            ))}
          </div>
          <div className="card divide-y divide-brand-line overflow-hidden" data-testid="tx-list">
            {rows.length === 0 && <p className="p-5 text-center text-xs text-brand-muted">Nothing matches.</p>}
            {rows.map(({ t, i }) => {
              const inc = isIncome(t);
              return (
                <div key={i} className="flex items-center gap-3 px-3.5 py-3">
                  <button onClick={() => setPickIndex(i)} className="w-10 h-10 rounded-2xl bg-brand-foam flex items-center justify-center text-lg shrink-0" aria-label="Change category">{CATEGORY_EMOJI[t.category] || "📦"}</button>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold truncate">{t.merchant}</p>
                    <button onClick={() => setPickIndex(i)} className={`text-[11px] ${t.category === "Uncategorized" ? "text-brand-coral font-semibold" : "text-brand-muted"}`}>{t.date} · {t.category}</button>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-[13px] font-extrabold ${inc ? "text-brand-mid" : ""}`}>{inc ? "+" : "-"}{aed(Math.abs(Number(t.amount)))}</p>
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
      {transactions.length === 0 && <EmptyState emoji="🌴" title="No transactions yet" body="Import a statement above, paste a bank SMS, or add one by hand. Habibi sorts everything for you." />}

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


