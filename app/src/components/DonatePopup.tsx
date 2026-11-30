import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { paymentsOn, startPayment } from "../lib/pay";
import { useAuth } from "../lib/auth";

// A pop-up asking people to support BCIL Foundation.
// It shows when someone opens the app, and the first time each day they go to one of the main places below.
const PLACES: Record<string, string> = {
  "/": "home", "/chat": "chats", "/live": "live", "/library": "library", "/events": "events", "/groups": "groups",
  "/reading": "reading", "/quotes": "daily bite", "/friends": "friends", "/campus": "campus", "/mentorship": "mentorship",
};
const today = () => new Date().toISOString().slice(0, 10);
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return "1"; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage off */ } };
const placeOf = (path: string) => PLACES[path] ? path : null;
let openedThisRun = false;   // the app-opening pop-up, once each time the app is opened

export default function DonatePopup() {
  const { isStaff } = useAuth();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(50);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!get("bcil.toured")) return;                 // the welcome tour comes first for brand-new members
    if (/^\/(donate|give|admin|checkin|signin|register|t|c|thanks)(\/|$)/.test(pathname)) return;
    const place = placeOf(pathname);
    const key = place ? `bcil.donate-pop.${place}` : null;
    const due = !openedThisRun || (key && get(key) !== today());
    if (!due) return;
    const t = setTimeout(() => {
      openedThisRun = true;
      if (key) set(key, today());
      setMsg(""); setOpen(true);
    }, 1200);
    return () => clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc);
  }, [open]);

  if (!open) return null;
  const canPay = paymentsOn(isStaff);
  async function give() {
    setBusy(true); setMsg("");
    try { await startPayment({ kind: "donation", amount_cedis: amount, purpose: "Where it's needed most" }); setMsg("Finish on the Paystack page. Thank you!"); }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(false); }
  }
  const other = () => { setOpen(false); nav("/donate"); };
  return (<>
    <div className="sheet-back" onClick={() => setOpen(false)} />
    <div className="sheet donatepop" role="dialog" aria-modal="true" aria-labelledby="donatepop-title">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <span className="donatepop-ico" aria-hidden="true">💛</span>
        <button className="linkbtn" aria-label="Close" onClick={() => setOpen(false)} style={{ fontSize: "1.3rem" }}>✕</button>
      </div>
      <b id="donatepop-title" className="donatepop-title">Support BCIL Foundation</b>
      <p className="muted" style={{ margin: 0 }}>Help students through Finding Campus Balance, mentorship, Campus Sync and more. 100% goes to BCIL Foundation.</p>
      {canPay ? <>
        <div className="donatepop-amts">
          {[20, 50, 100].map((a) => <button key={a} className={`btn ${amount === a ? "primary" : "ghost"}`} aria-pressed={amount === a} onClick={() => setAmount(a)}>GH₵ {a}</button>)}
          <button className="btn ghost" onClick={other}>Other amount</button>
        </div>
        <button className="btn primary donatepop-give" disabled={busy} onClick={give}>{busy ? "Opening Paystack…" : `Give GH₵ ${amount}`}</button>
      </> : <button className="btn primary donatepop-give" onClick={other}>Ways to give</button>}
      {msg && <small className="muted" style={{ textAlign: "center" }}>{msg}</small>}
      <button className="linkbtn" style={{ alignSelf: "center", fontSize: ".95rem" }} onClick={() => setOpen(false)}>Not now</button>
    </div>
  </>);
}
