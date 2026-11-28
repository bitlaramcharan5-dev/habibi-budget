"use client";

import { useState } from "react";
import { Upload, Lock, CheckCircle2, ClipboardPaste, Plus, Trash2, Pencil } from "lucide-react";

type PendingFile = {
  name: string;
  ext: string;
  buffer: ArrayBuffer | null;
  text: string | null;
};

export default function LedgerView({ onImportComplete, transactions, onAdd, onDelete, onEdit }: { onImportComplete: (txs: any[]) => void; transactions: any[]; onAdd: (tx: any) => void; onDelete: (index: number) => void; onEdit: (index: number, tx: any) => void }) {
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [mMerchant, setMMerchant] = useState("");
  const [mAmount, setMAmount] = useState("");
  const [mCategory, setMCategory] = useState("Food & Dining");
  const [mDate, setMDate] = useState(new Date().toISOString().slice(0, 10));
  const [fileText, setFileText] = useState("");
  const [fileType, setFileType] = useState("");
  const [pdfPassword, setPdfPassword] = useState("");
  const [isProtected, setIsProtected] = useState(false);
  const [pending, setPending] = useState<PendingFile | null>(null);
  const [pastedSms, setPastedSms] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError("");
    setFileText("");
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    setFileType(ext);

    try {
      if (ext === "pdf") {
        const buffer = await file.arrayBuffer();
        setPending({ name: file.name, ext, buffer, text: null });
        setIsProtected(true); // password box always offered for PDFs; optional
      } else if (ext === "xlsx" || ext === "xls") {
        const buffer = await file.arrayBuffer();
        const XLSX = await import("xlsx");
        const wb = XLSX.read(buffer, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const csv = XLSX.utils.sheet_to_csv(sheet);
        setPending({ name: file.name, ext, buffer: null, text: csv });
        setFileText(csv);
        setIsProtected(false);
      } else {
        const text = await file.text();
        setPending({ name: file.name, ext, buffer: null, text });
        setFileText(text);
        setIsProtected(false);
      }
    } catch (err: any) {
      setError(`Could not read ${file.name}: ${err?.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  const extractPdfText = async (buffer: ArrayBuffer, password: string): Promise<string> => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const doc = await pdfjs.getDocument({ data: buffer, password: password || undefined }).promise;
    let out = "";
    const maxPages = Math.min(doc.numPages, 30);
    for (let p = 1; p <= maxPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      out += content.items.map((it: any) => ("str" in it ? it.str : "")).join(" ") + "\n";
    }
    return out.trim();
  };

  const processFile = async () => {
    setLoading(true);
    setError("");
    try {
      let content = fileText;

      if (pending?.ext === "pdf" && pending.buffer) {
        try {
          content = await extractPdfText(pending.buffer.slice(0), pdfPassword);
        } catch (err: any) {
          const msg = String(err?.message || err);
          if (/password/i.test(msg)) {
            setError(pdfPassword ? "Wrong password for this PDF. Check it and try again." : "This PDF is locked. Enter its password above.");
          } else {
            setError(`Could not open the PDF: ${msg}`);
          }
          setLoading(false);
          return;
        }
        if (content.length < 30) {
          setError("Almost no text came out of this PDF - it is probably a scanned image, which this parser cannot read yet. Export a CSV/Excel statement or paste SMS alerts instead.");
          setLoading(false);
          return;
        }
        setFileText(content);
      }

      if (!content && pastedSms.trim()) {
        content = pastedSms.trim();
        setFileType("sms-text");
      }

      if (!content) {
        setError("Choose a statement file or paste SMS/transaction text first.");
        setLoading(false);
        return;
      }

      const res = await fetch("/api/parse-statement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileContent: content.slice(0, 30000),
          fileType,
          pdfPassword: null // decryption already happened client-side; never sent anywhere
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Extraction failed. Try again.");
      } else if (data.transactions && data.transactions.length > 0) {
        onImportComplete(data.transactions);
      } else {
        setError("The AI found no transactions in that content. Try a different file or paste the raw text.");
      }
    } catch (err: any) {
      setError(`Error processing statement: ${err?.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  const CATEGORIES = ["Food & Dining", "Transport", "Groceries", "Rent", "Shopping", "Entertainment", "Bills", "Remittance", "Other"];

  const saveManual = () => {
    const amt = Number(mAmount);
    if (!mMerchant.trim() || !(amt > 0) || !mDate) return;
    const tx = { merchant: mMerchant.trim(), amount: amt, category: mCategory, date: mDate };
    if (editIndex !== null) {
      onEdit(editIndex, tx);
      setEditIndex(null);
    } else {
      onAdd(tx);
    }
    setMMerchant(""); setMAmount("");
  };

  const startEdit = (i: number) => {
    const t = transactions[i];
    if (!t) return;
    setMMerchant(String(t.merchant || ""));
    setMAmount(String(t.amount ?? ""));
    setMCategory(String(t.category || "Other"));
    setMDate(String(t.date || new Date().toISOString().slice(0, 10)));
    setEditIndex(i);
  };

  const ready = !!pending || !!fileText || !!pastedSms.trim();

  return (
    <div className="p-4 space-y-4 max-w-md mx-auto bg-[#050505] text-white">
      <div>
        <span className="text-[11px] text-zinc-500 uppercase font-semibold tracking-[0.25em]">Al-Daftari</span>
        <h2 className="font-display text-xl font-bold tracking-tight">Import Statement Data</h2>
      </div>
      <p className="text-xs text-zinc-400">
        Drop your monthly statement (.pdf, .csv, .xlsx) or paste SMS alerts below. Files are decrypted and read on your device; only the extracted text goes to the AI.
      </p>

      {/* Manual entry */}
      <div className="glass rounded-3xl p-4 space-y-2.5">
        <div className="flex items-center space-x-2 text-xs text-zinc-400 font-semibold">
          <Plus className="h-4 w-4 gold-text" />
          <span>Add a transaction manually</span>
        </div>
        <input value={mMerchant} onChange={e => setMMerchant(e.target.value)} placeholder="Merchant (e.g., Talabat)"
          className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2 text-xs outline-none focus:border-[#d9b45b]/50" />
        <div className="flex space-x-2">
          <input value={mAmount} onChange={e => setMAmount(e.target.value)} placeholder="Amount AED" type="number"
            className="w-1/2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2 text-xs outline-none focus:border-[#d9b45b]/50" />
          <input value={mDate} onChange={e => setMDate(e.target.value)} type="date"
            className="w-1/2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2 text-xs outline-none focus:border-[#d9b45b]/50" />
        </div>
        <select value={mCategory} onChange={e => setMCategory(e.target.value)}
          className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2 text-xs outline-none focus:border-[#d9b45b]/50 text-zinc-300">
          {CATEGORIES.map(c => <option key={c} value={c} className="bg-zinc-900">{c}</option>)}
        </select>
        <button onClick={saveManual} className="w-full btn-gold py-2.5 rounded-xl text-xs font-bold">{editIndex !== null ? "Save Changes" : "Add Transaction"}</button>
        {editIndex !== null && (
          <button onClick={() => { setEditIndex(null); setMMerchant(""); setMAmount(""); }} className="w-full text-[10px] text-zinc-500 hover:text-zinc-300 transition">Cancel edit</button>
        )}
      </div>

      {/* Transactions list */}
      {transactions.length > 0 && (
        <div className="glass rounded-3xl p-4 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">Your Transactions ({transactions.length})</p>
          <div className="max-h-64 overflow-y-auto space-y-1.5">
            {transactions.map((t, i) => (
              <div key={i} className="flex items-center justify-between bg-white/[0.03] border border-white/[0.06] rounded-xl px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{t.merchant}</p>
                  <p className="text-[10px] text-zinc-500">{t.date} · {t.category}</p>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-xs font-bold gold-text">AED {Number(t.amount).toLocaleString()}</span>
                  <button onClick={() => startEdit(i)} className="text-zinc-600 hover:text-[#e3c572] transition">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => onDelete(i)} className="text-zinc-600 hover:text-rose-400 transition">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glass border-dashed !border-white/[0.15] rounded-3xl p-8 text-center hover:border-[#d9b45b]/60 hover:bg-white/[0.05] transition cursor-pointer relative">
        <input
          type="file"
          accept=".pdf,.csv,.xlsx,.xls,.txt"
          onChange={handleFileChange}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
        <div className="mx-auto w-12 h-12 rounded-2xl gold-ring flex items-center justify-center mb-3">
          <Upload className="h-5 w-5 gold-text" />
        </div>
        <span className="text-xs text-zinc-300 font-medium">
          {pending ? pending.name : "Select PDF, CSV or Excel document"}
        </span>
      </div>

      {isProtected && (
        <div className="glass rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center space-x-2 text-xs text-amber-500 font-semibold">
            <Lock className="h-4 w-4" />
            <span>Document Decryption Check Required</span>
          </div>
          <p className="text-[11px] text-zinc-400">
            If your bank PDF is secured, enter your decryption key below. It is used only on your device to open the file and is never stored or uploaded.
          </p>
          <input
            type="password"
            placeholder="Statement Password"
            value={pdfPassword}
            onChange={(e) => setPdfPassword(e.target.value)}
            className="w-full glass rounded-full px-4 py-2.5 text-xs focus:outline-none focus:border-[#d9b45b]/60 transition"
          />
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center space-x-2 text-xs text-zinc-500 font-semibold">
          <ClipboardPaste className="h-4 w-4" />
          <span>Or paste bank SMS alerts / statement text</span>
        </div>
        <textarea
          value={pastedSms}
          onChange={(e) => setPastedSms(e.target.value)}
          placeholder={"e.g. AED 45.00 spent at %CARIBOU COFFEE DIFC on 12-11-2026...\nAED 320.00 spent at TALABAT on 13-11-2026..."}
          rows={4}
          className="w-full glass rounded-2xl px-4 py-3 text-xs focus:outline-none focus:border-[#d9b45b]/60 placeholder-zinc-600 transition"
        />
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/25 rounded-2xl p-3 text-[11px] text-rose-300">
          {error}
        </div>
      )}

      {ready && (
        <button
          onClick={processFile}
          disabled={loading}
          className="w-full btn-gold py-3.5 rounded-full text-xs font-bold flex items-center justify-center space-x-2"
        >
          {loading ? (
            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Extract with AI Agents</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
