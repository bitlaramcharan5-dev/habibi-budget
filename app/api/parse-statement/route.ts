import { NextRequest, NextResponse } from "next/server";
import { Groq } from "groq-sdk";

function getGroq(): Groq {
  return new Groq({ apiKey: process.env.GROQ_API_KEY });
}

// Verified live on this key 2026-11-28 (llama3-8b-8192 from the blueprint is decommissioned).
const PRIMARY_MODEL = process.env.GROQ_PARSE_MODEL || "qwen/qwen3.8-27b";
const FALLBACK_MODEL = process.env.GROQ_PARSE_MODEL_FALLBACK || "openai/gpt-oss-120b";

function extractJsonArray(text: string): any[] {
  // Tolerate models that wrap output in markdown fences or add prose.
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fence ? fence[1] : text).trim();
  const start = candidate.indexOf("[");
  const end = candidate.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) throw new Error("No JSON array found in model output");
  const parsed = JSON.parse(candidate.slice(start, end + 1));
  if (!Array.isArray(parsed)) throw new Error("Model output is not an array");
  return parsed;
}

export async function POST(req: NextRequest) {
  try {
    const { fileContent, fileType, pdfPassword } = await req.json();

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: "GROQ_API_KEY is not configured on the server." }, { status: 500 });
    }
    if (!fileContent || typeof fileContent !== "string") {
      return NextResponse.json({ error: "fileContent is required." }, { status: 400 });
    }

    const prompt = `
      You are an expert UAE bank statement interpreter.
      Analyze the parsed transactional content from a ${fileType} file.
      ${pdfPassword ? "Note: This content has been successfully decrypted using the provided file access key." : ""}

      Extract and return a raw JSON array containing transactions with these exact keys:
      "merchant" (string), "amount" (signed number in AED: money LEAVING the account - purchases, debits, fees - is NEGATIVE; money COMING IN - salary credits, deposits, refunds - is POSITIVE), "category" (e.g., 'Salik', 'Talabat', 'DEWA', 'Rent', 'Remittance', 'BNPL', 'Groceries', 'Luxury'; use 'Salary' for salary/income credits), and "date" (YYYY-MM-DD).
      Do not output markdown code blocks, do not output any surrounding text. Return ONLY the valid JSON array.
    `;

    const messages: any[] = [
      { role: "system", content: prompt },
      { role: "user", content: fileContent }
    ];

    let outputText = "";
    try {
      const completion = await getGroq().chat.completions.create({ model: PRIMARY_MODEL, messages, temperature: 0.1 });
      outputText = completion.choices[0]?.message?.content?.trim() || "";
    } catch (primaryErr: any) {
      console.warn(`Primary model ${PRIMARY_MODEL} failed (${primaryErr?.message}); retrying with ${FALLBACK_MODEL}`);
      const completion = await getGroq().chat.completions.create({ model: FALLBACK_MODEL, messages, temperature: 0.1 });
      outputText = completion.choices[0]?.message?.content?.trim() || "";
    }

    let transactions: any[];
    try {
      transactions = extractJsonArray(outputText || "[]");
    } catch (parseErr: any) {
      return NextResponse.json({ error: `Could not read transactions from the AI output: ${parseErr.message}` }, { status: 502 });
    }

    return NextResponse.json({ transactions });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
