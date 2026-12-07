import { supabase } from "./supabase";

// Has this person given to BCIL Foundation in the last 3 months? (paid online, or recorded under My donations)
// Used to stop asking people who have just given. Remembered on the device for a day so we don't ask the server every time.
const KEY = "bcil.gave-recently";
const DAY = 24 * 3600e3;
export async function gaveRecently(userId: string): Promise<boolean> {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || "null");
    if (c && c.u === userId && Date.now() - c.at < DAY) return c.yes;
  } catch { /* ignore */ }
  const since = new Date(Date.now() - 90 * DAY).toISOString();
  const { data } = await supabase.from("gifts").select("id").eq("user_id", userId)
    .in("status", ["paid", "recorded"]).neq("kind", "live_gift").gte("created_at", since).limit(1);
  const yes = !!data?.length;
  try { localStorage.setItem(KEY, JSON.stringify({ u: userId, at: Date.now(), yes })); } catch { /* storage off */ }
  return yes;
}
