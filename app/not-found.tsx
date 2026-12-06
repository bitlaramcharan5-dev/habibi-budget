import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center text-center px-6 gap-4 text-brand-ink">
      <img src="/logo.png" alt="Habibi" className="w-16 h-16 rounded-2xl" />
      <h1 className="font-display text-2xl font-extrabold">This page does not exist</h1>
      <p className="text-sm text-brand-muted max-w-xs">The link may be old or mistyped. Your money is where you left it.</p>
      <Link href="/" className="btn-primary rounded-full px-6 py-3 text-sm font-bold">Back to Habibi</Link>
    </main>
  );
}
