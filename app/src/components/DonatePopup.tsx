import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { IOS_APP, giftsOn, giveOnWebsite, startPayment } from "../lib/pay";
import { gaveRecently } from "../lib/giving";
import { useAuth } from "../lib/auth";

// A pop-up asking people to support BCIL Foundation. Kept rare on purpose:
// - only on the Home screen, once when the app is opened (never in a live session, chat or form)
// - at most once a week; "Not now" or closing it waits two weeks
// - not for anyone who has given in the last three months
// - not in a member's first week
const WEEK = 7 * 24 * 3600e3;
const SHOWN = "bcil.donate-pop.shown";
const SNOOZE = "bcil.donate-pop.snooze";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return "1"; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage off */ } };
const since = (k: string) => Date.now() - Number(get(k) || 0);
let checkedThisRun = false;   // looked at once each time the app is opened

export default function DonatePopup() {
  const { isStaff, session } = useAuth();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(50);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const user = session?.user;

  useEffect(() => {
    if (checkedThisRun || pathname !== "/" || !user) return;
    if (!get("bcil.toured")) return;                                  // the welcome tour comes first
    checkedThisRun = true;
    if (Date.now() - Date.parse(user.created_at) < WEEK) return;     // first week: no asking
    if (since(SHOWN) < WEEK || since(SNOOZE) < 2 * WEEK) return;
    let off = false;
    const t = setTimeout(async () => {
      if (await gaveRecently(user.id) || off) return;
      set(SHOWN, String(Date.now()));
      setMsg(""); setOpen(true);
    }, 1500);
    return () => { off = true; clearTimeout(t); };
  }, [pathname, user]);

  const close = () => { set(SNOOZE, String(Date.now())); setOpen(false); };

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc);
  }, [open]);

  if (!open) return null;
  const canPay = giftsOn(isStaff);   // never in the iPhone app: Apple wants donations made on the website
  async function give() {
    setBusy(true); setMsg("");
    try { await startPayment({ kind: "donation", amount_cedis: amount, purpose: "Where it's needed most" }); setMsg("Finish on the Paystack page. Thank you!"); }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(false); }
  }
  const other = () => { setOpen(false); nav("/donate"); };
  return (<>
    <div className="sheet-back" onClick={close} />
    <div className="sheet donatepop" role="dialog" aria-modal="true" aria-labelledby="donatepop-title">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <span className="donatepop-ico" aria-hidden="true">💛</span>
        <button className="linkbtn" aria-label="Close" onClick={close} style={{ fontSize: "1.3rem" }}>✕</button>
      </div>
      <b id="donatepop-title" className="donatepop-title">Support BCIL Foundation</b>
      <p className="muted" style={{ margin: 0 }}>Help students through Finding Campus Balance, mentorship, Campus Sync and more. 100% goes to BCIL Foundation.</p>
      {canPay ? <>
        <div className="donatepop-amts">
          {[20, 50, 100].map((a) => <button key={a} className={`btn ${amount === a ? "primary" : "ghost"}`} aria-pressed={amount === a} onClick={() => setAmount(a)}>GH₵ {a}</button>)}
          <button className="btn ghost" onClick={other}>Other amount</button>
        </div>
        <button className="btn primary donatepop-give" disabled={busy} onClick={give}>{busy ? "Opening Paystack…" : `Give GH₵ ${amount}`}</button>
      </> : IOS_APP ? <button className="btn primary donatepop-give" onClick={() => { setOpen(false); giveOnWebsite(); }}>Donate on our website</button>
        : <button className="btn primary donatepop-give" onClick={other}>Ways to give</button>}
      {msg && <small className="muted" style={{ textAlign: "center" }}>{msg}</small>}
      <button className="linkbtn" style={{ alignSelf: "center", fontSize: ".95rem" }} onClick={close}>Not now</button>
    </div>
  </>);
}
