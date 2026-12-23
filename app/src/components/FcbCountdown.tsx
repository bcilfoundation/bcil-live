import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

// Finding Campus Balance 2027: Saturday 23 January 2027, 8:00 AM GMT (Ghana time)
export const FCB27_START = new Date("2027-01-23T08:00:00Z");
const FCB27_END = new Date("2027-01-23T17:00:00Z");
const SHARE_URL = "https://live.bcilfoundation.org/fcb";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60) };
}

// Days left to FCB 2027 (0 on the day itself), for labels elsewhere in the app
export function fcbDaysLeft(now = new Date()) {
  return Math.max(0, Math.ceil((FCB27_START.getTime() - now.getTime()) / 86400000));
}

export default function FcbCountdown() {
  const [now, setNow] = useState(() => new Date());
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  if (now >= FCB27_END) return null;
  const live = now >= FCB27_START;
  const { d, h, m } = parts(FCB27_START.getTime() - now.getTime());

  const share = async () => {
    const text = live
      ? "Finding Campus Balance 2027 is happening now at Auditorium 900, UCC, and online in the BCIL Foundation app."
      : `${d} days to Finding Campus Balance 2027 · Saturday 23 January, Auditorium 900, UCC, and online in the BCIL Foundation app. Register here:`;
    try {
      if (navigator.share) { await navigator.share({ title: "Finding Campus Balance 2027", text, url: SHARE_URL }); return; }
    } catch { return; }
    try { await navigator.clipboard.writeText(`${text} ${SHARE_URL}`); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* ignore */ }
  };

  return (
    <article className="fcbcd" aria-label="Countdown to Finding Campus Balance 2027">
      <span className="fcbcd-eyebrow">{live ? "Happening now" : "Countdown"}</span>
      <b className="fcbcd-title">Finding Campus Balance 2027</b>
      <span className="fcbcd-sub">Saturday 23 January · 8:00 AM · Auditorium 900, University of Cape Coast, and online in the app</span>
      {!live && (
        <div className="fcbcd-clock" role="timer" aria-label={`${d} days, ${h} hours and ${m} minutes to go`}>
          <div><b>{d}</b><span>{d === 1 ? "day" : "days"}</span></div>
          <div><b>{String(h).padStart(2, "0")}</b><span>hours</span></div>
          <div><b>{String(m).padStart(2, "0")}</b><span>minutes</span></div>
        </div>
      )}
      <div className="fcbcd-actions">
        <Link className="fcbcd-reg" to={live ? "/live" : "/register/fcb27-registration"}>{live ? "Join online" : "Register now"}</Link>
        <button className="fcbcd-share" onClick={share}>{copied ? "Link copied" : "Share"}</button>
      </div>
    </article>
  );
}
