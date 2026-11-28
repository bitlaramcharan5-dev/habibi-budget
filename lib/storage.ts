// Demo-mode persistence (localStorage) used when Supabase env vars are absent.
const PROFILE_KEY = "habibi_profile";
const TXS_KEY = "habibi_transactions";
const DEMO_KEY = "habibi_demo";

export const demoStore = {
  isDemo(): boolean {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(DEMO_KEY) === "1";
  },
  enableDemo() {
    window.localStorage.setItem(DEMO_KEY, "1");
  },
  clearDemo() {
    window.localStorage.removeItem(DEMO_KEY);
    window.localStorage.removeItem(PROFILE_KEY);
    window.localStorage.removeItem(TXS_KEY);
  },
  loadProfile(): any | null {
    try {
      const raw = window.localStorage.getItem(PROFILE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  saveProfile(profile: any) {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  },
  loadTransactions(): any[] {
    try {
      const raw = window.localStorage.getItem(TXS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  },
  saveTransactions(txs: any[]) {
    window.localStorage.setItem(TXS_KEY, JSON.stringify(txs.slice(0, 2000)));
  }
};
