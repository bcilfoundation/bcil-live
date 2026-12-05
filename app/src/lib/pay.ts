// Giving to BCIL Foundation through Paystack (Mobile Money or card). All money goes to BCIL Foundation.
import { supabase } from "./supabase";
import { Capacitor } from "@capacitor/core";
import { isNative } from "./native";

// Switch on once Paystack has approved BCIL Foundation's account and the give + paystack-webhook functions have the secret key
export const PAYMENTS_ENABLED = true;
// While Paystack is in test mode, only admins and moderators see paid gifts and Give (fake money, for testing)
export const PAYMENTS_TEST_FOR_STAFF = true;
export const paymentsOn = (isStaff: boolean) => PAYMENTS_ENABLED || (PAYMENTS_TEST_FOR_STAFF && isStaff);
// In the iPhone app, Apple only allows donations to a nonprofit through Safari (or Apple Pay), so donations
// and paid live gifts are given on the website there. Programme and event fees stay in the app (real-world services).
export const IOS_APP = Capacitor.getPlatform() === "ios";
export const giftsOn = (isStaff: boolean) => paymentsOn(isStaff) && !IOS_APP;
export async function giveOnWebsite() {
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url: "https://live.bcilfoundation.org/donate?from=ios", presentationStyle: "fullscreen" });
}
export const TEST_NOTE = "Test mode: no real money is taken. Use Paystack's test card or test Mobile Money.";

// Live gift prices in Ghana cedis (keep in step with supabase/functions/give/index.ts)
export const PAID_GIFTS = [
  { code: "rose", emoji: "🌹", name: "Rose", cedis: 2 },
  { code: "star", emoji: "⭐", name: "Star", cedis: 5 },
  { code: "gift", emoji: "🎁", name: "Gift", cedis: 10 },
  { code: "trophy", emoji: "🏆", name: "Trophy", cedis: 20 },
  { code: "crown", emoji: "👑", name: "Crown", cedis: 50 },
] as const;

export type PayRequest =
  | { kind: "live_gift"; gift_code: string; session_id: string }
  | { kind: "donation"; amount_cedis: number; purpose: string; anonymous?: boolean }
  | { kind: "form_fee"; response_id: number };

/**
 * Start a payment and open Paystack's secure page. Call it straight from a tap: on phones a new
 * window can only be opened during the tap, so we open it first and fill in the address after.
 */
export async function startPayment(req: PayRequest): Promise<void> {
  const win = !isNative ? window.open("", "_blank") : null;
  try {
    const { data, error } = await supabase.functions.invoke("give", { body: req });
    if (error) {
      const detail = await (error as { context?: Response }).context?.json?.().catch(() => null);
      throw new Error(detail?.error ?? "Payment could not start. Please try again.");
    }
    if (data?.error) throw new Error(data.error);
    if (isNative) {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url: data.url });
    } else if (win) {
      win.location.href = data.url;
    } else {
      window.location.href = data.url;     // pop-ups blocked: go to Paystack in this tab
    }
  } catch (e) {
    win?.close();
    throw e;
  }
}
