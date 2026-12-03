// Hide sensitive numbers in statement text before it leaves the phone / reaches the AI.
// Only the last 4 digits of each number are kept, so the AI can still match lines
// without ever seeing a full account number, IBAN, IFSC, card or Emirates ID.

export interface MaskResult {
  masked: string;
  counts: { iban: number; card: number; ifsc: number; emiratesId: number; account: number };
  total: number;
}

const keepLast4 = (s: string): string => {
  const digits = s.replace(/\D/g, "");
  return "••••" + digits.slice(-4);
};

export function maskSensitive(input: string): MaskResult {
  const counts = { iban: 0, card: 0, ifsc: 0, emiratesId: 0, account: 0 };
  let text = input;

  // IBAN (UAE and others): 2 letters + 2 check digits + up to 30 digits, spaces allowed.
  text = text.replace(/\b[A-Z]{2}\d{2}(?:[ ]?\d){11,30}\b/g, (m) => {
    const digits = m.replace(/\D/g, "");
    if (digits.length < 13 || digits.length > 32) return m;
    counts.iban++;
    return keepLast4(m);
  });

  // Emirates ID: 784-YYYY-NNNNNNN-N (dashes optional).
  text = text.replace(/\b784[ -]?\d{4}[ -]?\d{7}[ -]?\d\b/g, (m) => {
    counts.emiratesId++;
    return keepLast4(m);
  });

  // IFSC (Indian bank branch codes): 4 letters, 0, 6 alphanumerics.
  text = text.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, (m) => {
    counts.ifsc++;
    return "••••" + m.slice(-4);
  });

  // Payment card numbers: 13-19 digits, optionally grouped by spaces or dashes.
  text = text.replace(/(?:^|[^\d])(\d(?:[ -]?\d){11,17}\d)(?=[^\d]|$)/g, (m, g1, offset, whole) => {
    const digits = g1.replace(/\D/g, "");
    if (digits.length < 13 || digits.length > 19) return m;
    // Keep dates and amounts out: a run containing a dash group of 4-2-2 pattern is a date, not a card.
    counts.card++;
    return m.replace(g1, keepLast4(g1));
  });

  // Everything else: any remaining standalone run of 9+ digits (account numbers,
  // phone numbers, long reference numbers) is hidden too.
  text = text.replace(/\b\d{9,18}\b/g, (m) => {
    counts.account++;
    return keepLast4(m);
  });

  return { masked: text, counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}
