// Per-user persistence for goals, bills and budgets. Stored in the signed-in user's own
// Supabase auth profile (user_metadata), so it follows the account across devices and
// survives sign-out or cleared site data. No database table or setting changes needed.
import { supabase, isSupabaseConfigured } from "./supabase";
import type { Goal, Budget } from "./extras";
import type { Bill } from "./finance";

export interface CloudData { goals?: Goal[]; bills?: Bill[]; budgets?: Budget[]; budgetsNext?: Budget[]; budgetMonth?: string; chats?: import("./extras").ChatConvo[] }
const KEY = "habibi_data";

export const readCloud = (user: any): CloudData => (user?.user_metadata?.[KEY] as CloudData) || {};

export async function writeCloud(patch: CloudData): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { error } = await supabase.auth.updateUser({ data: { [KEY]: { ...readCloud(user), ...patch } } });
    return !error;
  } catch { return false; }
}
