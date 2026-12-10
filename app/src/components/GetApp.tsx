import { useState } from "react";
import { isNative } from "../lib/native";

const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
export const isAndroid = /Android/i.test(ua);
export const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && typeof document !== "undefined" && "ontouchend" in document);
const standalone = typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
export const APK = `${import.meta.env.BASE_URL}bcil-live.apk`;
export const PLAY_URL = "https://play.google.com/store/apps/details?id=org.bcilfoundation.live";

// For people using the website on a phone: Android → get the app on Google Play; iPhone → add to Home Screen.
export default function GetApp({ where = "app" }: { where?: "app" | "signin" }) {
  const key = "bcil.getapp.hide";
  const [hidden, setHidden] = useState(() => { try { return Number(localStorage.getItem(key) || 0) > Date.now(); } catch { return false; } });
  if (isNative || standalone || hidden || !(isAndroid || isIOS)) return null;
  const hide = () => { try { localStorage.setItem(key, String(Date.now() + 14 * 864e5)); } catch { /* ignore */ } setHidden(true); };
  return (
    <div className={`getapp ${where}`} role="note">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
      {isAndroid ? <>
        <div className="grow"><b>Get the BCIL Foundation app</b><small>Free on Google Play · notifications, live sessions in the background</small></div>
        <a className="btn primary sm" href={PLAY_URL} target="_blank" rel="noopener">Get it</a>
      </> : <>
        <div className="grow"><b>Add BCIL Foundation to your Home Screen</b><small>Tap <span aria-label="Share">⬆︎ Share</span> at the bottom of Safari, then <b>Add to Home Screen</b></small></div>
      </>}
      <button className="linkbtn" onClick={hide} aria-label="Hide">✕</button>
    </div>
  );
}
