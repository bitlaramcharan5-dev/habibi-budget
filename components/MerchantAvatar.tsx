"use client";

const BRANDS: [RegExp, string, string][] = [
  [/talabat/i, "#FF5A00", "t"],
  [/careem/i, "#4CB748", "C"],
  [/carrefour/i, "#004E9E", "C"],
  [/noon/i, "#FEEE00", "n"],
  [/dewa/i, "#0072BC", "D"],
  [/etisalat|e&/i, "#6E1E32", "e&"],
  [/netflix/i, "#E50914", "N"],
  [/starbucks/i, "#00704A", "S"],
  [/adnoc/i, "#005EB8", "A"],
  [/spotify/i, "#1DB954", "S"],
  [/amazon/i, "#FF9900", "a"],
  [/caribou/i, "#6F4E37", "C"],
  [/uber/i, "#000000", "U"],
  [/namshi/i, "#3E1F47", "N"],
  [/ikea/i, "#0058A3", "I"],
  [/lulu/i, "#00A651", "L"],
  [/du$/i, "#722ED1", "d"],
  [/salik/i, "#0E7C61", "S"],
  [/empire|cinema|vox/i, "#8E44AD", "V"],
  [/gym|fitness/i, "#E67E22", "F"],
];

export default function MerchantAvatar({ merchant, category, size = 40, color = "#2C2C2E" }: { merchant: string; category?: string; size?: number; color?: string }) {
  const hit = BRANDS.find(([re]) => re.test(merchant));
  const bg = hit ? hit[1] : color;
  const dark = hit && hit[1] === "#FEEE00";
  const letter = hit ? hit[2] : (merchant.trim().charAt(0).toUpperCase() || "?");
  return (
    <span className="rounded-full flex items-center justify-center shrink-0 font-bold"
      style={{ width: size, height: size, background: bg, color: dark ? "#1C1C1E" : "#FFFFFF", fontSize: size * 0.42, lineHeight: 1 }}
      aria-hidden="true">{letter}</span>
  );
}
