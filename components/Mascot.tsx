// Habibi's AI buddy: a glossy blue blob inspired by the "Hush" Behance reference Ram liked.
// Pure SVG so it stays crisp at any size and needs no image assets.
export default function Mascot({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-label="Habibi AI buddy" role="img">
      <defs>
        <radialGradient id="mb-body" cx="36%" cy="24%" r="85%">
          <stop offset="0%" stopColor="#9CC7FF" />
          <stop offset="45%" stopColor="#4A9BFF" />
          <stop offset="100%" stopColor="#0A66E0" />
        </radialGradient>
        <linearGradient id="mb-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7EB6FF" />
          <stop offset="100%" stopColor="#2F7FF0" />
        </linearGradient>
        <filter id="mb-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      {/* floor glow */}
      <ellipse cx="50" cy="90" rx="26" ry="6" fill="#0A84FF" opacity="0.25" filter="url(#mb-soft)" />
      {/* arms */}
      <ellipse cx="16" cy="58" rx="5.5" ry="9" fill="url(#mb-body)" transform="rotate(18 16 58)" />
      <ellipse cx="84" cy="58" rx="5.5" ry="9" fill="url(#mb-body)" transform="rotate(-18 84 58)" />
      {/* body */}
      <path d="M50 14 C74 14 84 37 84 55 C84 74 70 88 50 88 C30 88 16 74 16 55 C16 37 26 14 50 14 Z" fill="url(#mb-body)" />
      {/* gloss */}
      <ellipse cx="37" cy="33" rx="13" ry="8" fill="#FFFFFF" opacity="0.38" filter="url(#mb-soft)" transform="rotate(-18 37 33)" />
      {/* leaf antenna */}
      <path d="M50 15 C51 7 58 2 66 4 C65 11 59 16 50 15 Z" fill="url(#mb-leaf)" />
      {/* eyes */}
      <rect x="39" y="44" width="6.5" height="11" rx="3.25" fill="#FFFFFF" />
      <rect x="55" y="44" width="6.5" height="11" rx="3.25" fill="#FFFFFF" />
      {/* feet */}
      <rect x="36" y="86" width="11" height="6" rx="3" fill="#0A66E0" />
      <rect x="53" y="86" width="11" height="6" rx="3" fill="#0A66E0" />
    </svg>
  );
}
