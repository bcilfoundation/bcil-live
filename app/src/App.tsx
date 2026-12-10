import { signOutHere } from "./lib/accounts";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import AddToStatusSheet from "./components/AddToStatus";
import DonatePopup from "./components/DonatePopup";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import Privacy from "./pages/Privacy";
import DeleteAccountInfo from "./pages/DeleteAccountInfo";
import ChildSafety from "./pages/ChildSafety";
import Thanks from "./pages/Thanks";
import { useAuth } from "./lib/auth";
import { isNative } from "./lib/native";
import Icon from "./components/Icon";
import { LiveProvider, useLive } from "./lib/LiveContext";
import TopBar from "./components/TopBar";
import UpdateBanner from "./components/UpdateBanner";
import GetApp, { PLAY_URL, isAndroid, isIOS } from "./components/GetApp";
import { startNativePush } from "./lib/push";
import SignIn from "./pages/SignIn";
import Home from "./pages/Home";
import Chat from "./pages/Chat";
import Forms from "./pages/Forms";
import Give, { MOMO } from "./pages/Give";
import Library from "./pages/Library";
import Quotes from "./pages/Quotes";
import Friends from "./pages/Friends";
import Settings from "./pages/Settings";
import MyGiving from "./pages/MyGiving";
import Groups, { GroupPage, JoinWithLink } from "./pages/Groups";
// Live (audio library) and Admin load only when opened, to keep the app light on mobile data
const Live = lazy(() => import("./pages/Live"));
const Admin = lazy(() => import("./pages/Admin"));
const Reading = lazy(() => import("./pages/Reading"));
const Event = lazy(() => import("./pages/Event"));
const Events = lazy(() => import("./pages/Events"));
const CheckIn = lazy(() => import("./pages/CheckIn"));
const Shop = lazy(() => import("./pages/Shop"));
const Team = lazy(() => import("./pages/Team"));
const Mentorship = lazy(() => import("./pages/Mentorship"));
const Photos = lazy(() => import("./pages/Photos"));
const Plan = lazy(() => import("./pages/Plan"));
const Meet = lazy(() => import("./pages/Meet"));
const Doc = lazy(() => import("./pages/Doc"));
import NewsletterSwitch from "./components/NewsletterSwitch";
import FingerprintSetting from "./components/FingerprintSetting";
import Tour, { startTour } from "./components/Tour";
const Search = lazy(() => import("./pages/Search"));
const Register = lazy(() => import("./pages/Register"));
const TicketPage = lazy(() => import("./pages/Register").then((m) => ({ default: m.TicketPage })));
const CertificateCheck = lazy(() => import("./pages/Register").then((m) => ({ default: m.CertificateCheck })));

import { paymentsOn } from "./lib/pay";

// The laptop sidebar mirrors the phone: the bottom tabs first, then what's in More.
// Library covers the Reading room and Bookshop; Groups covers Messages, Campus Sync and Friends.
const NAV = ([
  ["/", "Home"], ["/live", "Live"], ["/library", "Library"], ["/chat", "Chats"], ["/donate", "Donate"],
] as const);
// the main tabs: every other page gets a back button in the top bar
const TOP_LEVEL = new Set(["/", "/live", "/library", "/chat", "/donate", "/more"]);

const NAV_MORE = ([
  ["/about", "About us"], ["/events", "Programmes"], ["/mentorship", "Mentorship"], ["/meet", "Meet Solomon"], ["/forms?form=join-campus-sync", "Join us"], ["/forms?form=fcb27-volunteer", "Volunteer for FCB 27"],
] as const);
const MORE_ICONS: Record<string, string> = { "/about": "star", "/events": "calendar", "/mentorship": "userplus", "/meet": "calendar", "/forms?form=join-campus-sync": "userplus", "/forms?form=fcb27-volunteer": "users" };
const sideActive = (to: string, path: string, search: string) =>
  to === "/" ? path === "/"
  : to === "/library" ? /^\/(library|reading|shop|photos)/.test(path)
  : to === "/chat" ? /^\/(groups|chat|campus|friends|join)/.test(path)
  : to.startsWith("/forms?") ? path === "/forms" && search === to.slice(6)
  : path.startsWith(to);

const ICONS: Record<string, string> = { "/events": "calendar", "/": "home", "/live": "live", "/library": "library", "/reading": "book", "/quotes": "quote", "/chat": "chat", "/groups": "users", "/campus": "pin", "/friends": "userplus", "/forms": "form", "/donate": "gift", "/admin": "shield", "/shop": "cart", "/about": "star" };

export default function App() {
  const { session, loading, isStaff, viewAsMember, setViewAsMember, profile } = useAuth();
  const go = useNavigate();
  // unread messages: the green number on the Chats tab (TopBar keeps it up to date)
  const [unreadChats, setUnreadChats] = useState(() => (window as unknown as { bcilUnread?: number }).bcilUnread ?? 0);
  useEffect(() => { const f = (e: Event) => setUnreadChats((e as CustomEvent<number>).detail || 0); window.addEventListener("bcil-unread", f); return () => window.removeEventListener("bcil-unread", f); }, []);
  // Android app: notifications (asks once), and taps on a notification open the right page
  useEffect(() => { if (session) startNativePush(session.user.id, (url) => go(url.replace(/^https?:\/\/[^/]+/, ""))); }, [session?.user.id]);
  const { pathname, search } = useLocation();
  // a shared link (e.g. /plan) still lands on its page after signing in or creating an account
  useEffect(() => {
    if (loading) return;
    try {
      if (!session) { if (pathname !== "/" && !/^\/(privacy|child-safety|delete-account|register|t|c|thanks)(\/|$)/.test(pathname)) localStorage.setItem("bcil.after", pathname + search); }
      else { const after = localStorage.getItem("bcil.after"); if (after) { localStorage.removeItem("bcil.after"); if (after !== pathname + search) go(after, { replace: true }); } }
    } catch { /* ignore */ }
  }, [session?.user.id, loading]);
  const nav = NAV.filter(([to]) => to !== "/donate" || paymentsOn(isStaff) || !!MOMO);
  // the privacy policy is public, so the app stores and visitors can read it without signing in
  if (pathname === "/privacy") return <main className="public"><Privacy /></main>;
  if (pathname === "/child-safety") return <main className="public"><ChildSafety /></main>;
  // public page for app-store account deletion; signed-in members go straight to the delete screen
  if (pathname === "/delete-account") return session ? <Navigate to="/settings/delete" replace /> : <main className="public"><DeleteAccountInfo /></main>;
  // registration and tickets are public: people register for programmes with or without an account
  const reg = pathname.match(/^\/register\/([\w-]+)\/?$/), tk = pathname.match(/^\/t\/([0-9a-f-]{36})\/?$/i);
  if (reg) return <main className="public"><Suspense fallback={<p className="muted">Loading…</p>}><Register slug={reg[1]} /></Suspense></main>;
  if (tk) return <main className="public"><Suspense fallback={<p className="muted">Loading…</p>}><TicketPage ticket={tk[1]} /></Suspense></main>;
  const cert = pathname.match(/^\/c\/([0-9a-f-]{36})\/?$/i);
  if (cert) return <main className="public"><Suspense fallback={<p className="muted">Loading…</p>}><CertificateCheck ticket={cert[1]} /></Suspense></main>;
  if (pathname === "/thanks") return <main className="public"><Thanks /></main>;
  if (loading) return <div className="center muted">Loading…</div>;
  if (!session) return <>{pathname.startsWith("/plan") && <div className="signin-note">📝 <b>Plan 2027</b> is part of BCIL Foundation mentorship. Sign in or create a free account to write your plan.</div>}<SignIn /></>;

  // ticket scanners (event-day volunteers) only see the ticket scanner
  if (profile?.role === "scanner") return (
    <div className="scanonly">
      <header className="top"><span className="org"><img className="toplogo" src={`${import.meta.env.BASE_URL}logo-wordmark.webp`} alt="" />BCIL Foundation</span><span className="sp" />
        <button className="btn ghost sm" onClick={() => signOutHere()}>Sign out</button></header>
      <main><Suspense fallback={<div className="center muted">Loading…</div>}><CheckIn /></Suspense></main>
    </div>
  );
  return (
    <LiveProvider>
    <div className="shell">
      <aside className="side">
        <div className="brand"><img src={`${import.meta.env.BASE_URL}logo-wordmark.webp`} alt="BCIL Foundation" /></div>
        <nav className="menu">
          {nav.map(([to, label]) => <NavLink key={to} to={to} className={() => (sideActive(to, pathname, search) ? "active" : "")}><Icon name={ICONS[to]} size={20} />{label}{to === "/chat" && unreadChats > 0 && <span className="wa-count onside">{unreadChats > 99 ? "99+" : unreadChats}</span>}</NavLink>)}
          <hr className="menusep" />
          {NAV_MORE.map(([to, label]) => <NavLink key={to} to={to} className={() => (sideActive(to, pathname, search) ? "active" : "")}><Icon name={MORE_ICONS[to]} size={20} />{label}</NavLink>)}
          {isStaff && <NavLink to="/admin"><Icon name="shield" size={20} />Admin</NavLink>}
        </nav>
      </aside>
      <div className="app">
        {viewAsMember && <div className="viewasbar" role="status">👁 You're viewing BCIL Foundation as a member. Staff buttons are hidden.
          <button onClick={() => setViewAsMember(false)}>Back to admin view</button></div>}
        <header className="top">
          {(!TOP_LEVEL.has(pathname) || (!!search && pathname !== "/chat")) && <button className="topback" aria-label="Back" onClick={() => ((window.history.state?.idx ?? 0) > 0 ? go(-1) : go("/"))}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></button>}
          <span className="org"><img className="toplogo" src={`${import.meta.env.BASE_URL}logo-wordmark.webp`} alt="" />BCIL Foundation</span>
          <span className="sp" />
          <TopBar />
        </header>
        <UpdateBanner />
        <AddToStatusSheet />
        <DonatePopup />
        <GetApp />
        <main className={pathname === "/live" ? "inroom" : ""}>
          <Suspense fallback={<div className="center muted">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/live" element={<Live />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/campus" element={<Groups campus />} />
            <Route path="/groups/:id" element={<GroupPage />} />
            <Route path="/join/:code" element={<JoinWithLink />} />
            <Route path="/friends" element={<Friends />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/settings/:section" element={<Settings />} />
            <Route path="/giving" element={<MyGiving />} />
            <Route path="/forms" element={<Forms />} />
            <Route path="/donate" element={<Give />} />
            <Route path="/give" element={<Navigate to="/donate" replace />} />
            <Route path="/library" element={<Library />} />
            <Route path="/reading" element={<Reading />} />
            <Route path="/fcb" element={<Navigate to="/events/fcb2027" replace />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/:slug" element={<Event />} />
            <Route path="/checkin" element={<CheckIn />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/about" element={<Team />} />
            <Route path="/mentorship" element={<Mentorship />} />
            <Route path="/photos" element={<Photos />} />
            <Route path="/plan" element={<Plan />} />
            <Route path="/meet" element={<Meet />} />
            <Route path="/doc/:id" element={<Doc />} />
            <Route path="/team" element={<Navigate to="/about" replace />} />
            <Route path="/search" element={<Search />} />
            <Route path="/quotes" element={<Quotes />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/more" element={
              <section className="view"><h1>More</h1>
                <div className="list morelist">
                  <NavLink to="/about"><Icon name="star" size={22} />About us</NavLink>
                  <NavLink to="/events"><Icon name="calendar" size={22} />Programmes</NavLink>
                  <NavLink to="/mentorship"><Icon name="userplus" size={22} /><span className="grow">Mentorship<small className="muted">Plan 2027, find a mentor or become one</small></span></NavLink>
                  <NavLink to="/meet"><Icon name="calendar" size={22} /><span className="grow">Meet Solomon<small className="muted">Ask for a meeting with our founder</small></span></NavLink>
                  <NavLink to="/forms?form=join-campus-sync"><Icon name="userplus" size={22} /><span className="grow">Join us<small className="muted">Become a member through Campus Sync</small></span></NavLink>
                  <NavLink to="/forms?form=fcb27-volunteer"><Icon name="users" size={22} /><span className="grow">Volunteer for FCB 27<small className="muted">Serve at Finding Campus Balance 2027</small></span></NavLink>
                </div>
                <div className="list morelist">
                  <NavLink to="/reading"><Icon name="book" size={22} />Reading room</NavLink>
                  <NavLink to="/shop"><Icon name="cart" size={22} />Bookshop</NavLink>
                  {isStaff && <NavLink to="/admin"><Icon name="shield" size={22} />Admin</NavLink>}
                </div>
                <NewsletterSwitch />
                <FingerprintSetting />
                <button className="btn ghost" onClick={startTour}>🧭 Take the tour</button>
                {!isNative && isAndroid && <a className="btn primary" href={PLAY_URL} target="_blank" rel="noopener">Get it on Google Play</a>}
                {!isNative && isIOS && <p className="muted small">On iPhone: tap ⬆︎ Share in Safari, then <b>Add to Home Screen</b> to install BCIL Foundation.</p>}
                {!isNative && !isAndroid && !isIOS && <p className="muted small">Android: search "BCIL Foundation" on Google Play. iPhone: open live.bcilfoundation.org in Safari and add it to your Home Screen.</p>}
                <p className="app-version">BCIL Foundation · version {__APP_VERSION__}</p></section>} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
          </Suspense>
        </main>
      </div>
      <MiniPlayer />
      <Tour />
      <nav className="tabbar">
        {([["/", "Home", "home"], ["/live", "Live", "live"], ["/library", "Library", "library"], ["/chat", "Chats", "chat"], ["/donate", "Donate", "gift"], ["/more", "More", "more"]] as const).map(([to, label, icon]) =>
          <NavLink key={to} to={to} end={to === "/"}
            className={({ isActive }) => (isActive || (to === "/chat" && /^\/(groups|campus|friends|join)/.test(pathname)) || (to === "/library" && /^\/(reading|shop)/.test(pathname)) ? "active" : "")}>
            <span className="tabico"><Icon name={icon} size={24} />{to === "/chat" && unreadChats > 0 && <span className="wa-count tab">{unreadChats > 99 ? "99+" : unreadChats}</span>}</span><span>{label}</span></NavLink>)}
      </nav>
    </div>
    </LiveProvider>
  );
}

// Small bar above the tabs while a live session is on, so people keep listening anywhere in the app.
// It can shrink to a small round bubble that you drag out of the way (it shrinks by itself in chats).
const CHAT_PATH = /^\/(chat|groups\/)/;
function MiniPlayer() {
  const L = useLive();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const inChat = CHAT_PATH.test(pathname);
  const [small, setSmall] = useState(() => { try { return localStorage.getItem("bcil.mp.small") === "1"; } catch { return false; } });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => { try { return JSON.parse(localStorage.getItem("bcil.mp.pos") || "null"); } catch { return null; } });
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);
  useEffect(() => { try { localStorage.setItem("bcil.mp.small", small ? "1" : "0"); } catch { /* private mode */ } }, [small]);
  if (!L.live || pathname === "/live") return null;
  const amHost = L.live.host_id === L.me;
  const status = L.joined ? (L.speaker ? (amHost ? "You're hosting" : "You're on stage") : L.needTap ? "Tap 🔊 to hear" : "Listening live") : "BCIL Foundation is live now";

  if (small || inChat) {
    const clamp = (x: number, y: number) => ({ x: Math.max(6, Math.min(window.innerWidth - 62, x)), y: Math.max(60, Math.min(window.innerHeight - 140, y)) });
    const here = pos ? clamp(pos.x, pos.y) : null;
    return (
      <button className="mp-bubble" aria-label={`${L.live.title}, ${status}. Tap to open, drag to move.`}
        style={here ? { left: here.x, top: here.y, right: "auto", bottom: "auto" } : undefined}
        onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const n = clamp(e.clientX - d.dx, e.clientY - d.dy);
          if (!d.moved && here && Math.abs(n.x - here.x) + Math.abs(n.y - here.y) < 6) return; d.moved = true; setPos(n); }}
        onPointerUp={() => { const d = drag.current; drag.current = null;
          if (d?.moved) { try { localStorage.setItem("bcil.mp.pos", JSON.stringify(pos)); } catch { /* ignore */ } return; }
          if (inChat) nav("/live"); else setSmall(false); }}>
        <span className="mp-dot" aria-hidden="true" />
        <span className="mp-ico" aria-hidden="true">{L.joined && L.speaker ? (L.muted ? "🔇" : "🎙") : "🎧"}</span>
      </button>
    );
  }
  return (
    <div className="miniplayer" role="region" aria-label="Live session">
      <button className="mp-main" onClick={() => nav("/live")}>
        <span className="mp-dot" aria-hidden="true" />
        <span className="mp-text"><b>{L.live.title}</b><small>{status}</small></span>
      </button>
      {L.joined && L.needTap && <button className="mp-btn" onClick={L.tapToHear} aria-label="Tap to hear">🔊</button>}
      {L.joined && L.speaker && <button className="mp-btn" onClick={L.toggleMute} aria-label={L.muted ? "Unmute" : "Mute"}>{L.muted ? "🔇" : "🎙"}</button>}
      {!L.joined && <button className="mp-btn join" onClick={() => (L.live?.kind === "video" ? nav("/live") : L.join())}>Join</button>}
      {L.joined && !amHost && <button className="mp-btn" onClick={L.leaveRoom} aria-label="Leave">✕</button>}
      <button className="mp-btn" onClick={() => setSmall(true)} aria-label="Shrink to a small bubble">⌄</button>
    </div>
  );
}
