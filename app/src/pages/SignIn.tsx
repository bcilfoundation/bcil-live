import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { signInWithGoogle, signInWithApple } from "../lib/google";
import { passkeySupported } from "../lib/passkey";
import { savedAccounts, switchTo } from "../lib/accounts";
import Avatar from "../components/Avatar";
import GetApp from "../components/GetApp";

// Turn on once the Google provider is switched on in Supabase
const GOOGLE_READY = true;
// Switch on once the Apple provider is set up in Supabase (needs the approved Apple Developer account).
const APPLE_READY = false;
const SHOW_APPLE = APPLE_READY && Capacitor.getPlatform() !== "android";
// Apple requires Sign in with Apple wherever Google sign-in is offered, so Google stays off in the iPhone app until Apple sign-in is ready.
const SHOW_GOOGLE = GOOGLE_READY && (APPLE_READY || Capacitor.getPlatform() !== "ios");

// Sign in / create an account with email and password (works in any country).
// New accounts confirm their email with a 6-digit code; forgotten passwords are reset with a code too.
type Step = "signin" | "signup" | "confirm" | "forgot" | "reset" | "code" | "code-verify";

export default function SignIn() {
  const [step, setStep] = useState<Step>("signin");
  const [withEmail, setWithEmail] = useState(false);   // first screen: big photo, mantra and two buttons (like GTF Live)
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const [fp, setFp] = useState(false);
  const [saved, setSaved] = useState(savedAccounts());
  useEffect(() => { passkeySupported().then(setFp); }, []);
  const go = (s: Step) => { setStep(s); setError(""); setInfo(""); setCode(""); };
  const validEmail = () => /^\S+@\S+\.\S+$/.test(email.trim());
  async function task(fn: () => Promise<void>) {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(friendly((e as Error).message)); } finally { setBusy(false); }
  }

  const signIn = (e: React.FormEvent) => { e.preventDefault(); task(async () => {
    if (!validEmail()) throw new Error("Enter a valid email address.");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
  }); };

  const signUp = (e: React.FormEvent) => { e.preventDefault(); task(async () => {
    if (name.trim().length < 2) throw new Error("Enter your full name.");
    if (!validEmail()) throw new Error("Enter a valid email address.");
    if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password,
      options: { data: { full_name: name.trim() }, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
    });
    if (error) throw error;
    if (data.user && data.user.identities?.length === 0) throw new Error("An account with this email already exists. Sign in instead, or reset your password.");
    if (!data.session) { setStep("confirm"); setInfo(`We sent a 6-digit code to ${email.trim()}. Enter it to finish creating your account.`); }
  }); };

  const confirm = (e: React.FormEvent) => { e.preventDefault(); task(async () => {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "signup" });
    if (error) throw new Error("That code did not work. Check the email, or tap “Send a new code”.");
  }); };

  const resendConfirm = () => task(async () => {
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim() });
    if (error) throw error;
    setInfo("A new code is on its way. Check your inbox and spam folder.");
  });

  const sendReset = (e: React.FormEvent) => { e.preventDefault(); task(async () => {
    if (!validEmail()) throw new Error("Enter the email address you signed up with.");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + import.meta.env.BASE_URL });
    if (error) throw error;
    setStep("reset"); setPassword(""); setInfo(`We sent a 6-digit code to ${email.trim()}. Enter it with your new password.`);
  }); };

  const doReset = (e: React.FormEvent) => { e.preventDefault(); task(async () => {
    if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "recovery" });
    if (error) throw new Error("That code did not work. Check the email, or request a new code.");
    const { error: e2 } = await supabase.auth.updateUser({ password });
    if (e2) throw e2;
  }); };

  const sendCode = (e: React.FormEvent) => { e.preventDefault(); task(async () => {
    if (!validEmail()) throw new Error("Enter a valid email address.");
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
    if (error) throw error;
    setStep("code-verify"); setInfo(`We sent a 6-digit code to ${email.trim()}.`);
  }); };

  const verifyCode = (e: React.FormEvent) => { e.preventDefault(); task(async () => {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) throw new Error("That code did not work. Check the email and try again.");
  }); };

  const emailField = <label className="field">Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" placeholder="you@example.com" /></label>;
  const passwordField = (label: string, auto: string) => (
    <label className="field">{label}
      <span className="pwrow">
        <input value={password} onChange={(e) => setPassword(e.target.value)} type={show ? "text" : "password"} autoComplete={auto} minLength={auto === "new-password" ? 8 : undefined} />
        <button type="button" className="linkbtn" onClick={() => setShow((s) => !s)}>{show ? "Hide" : "Show"}</button>
      </span>
    </label>
  );
  const codeField = <label className="field">6-digit code<input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} inputMode="numeric" autoComplete="one-time-code" maxLength={8} placeholder="123456" /></label>;

  const photo = <div className="welcome-photo" aria-hidden="true" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}fcb/hero.jpg)` }} />;
  const logo = <div className="welcome-logo"><img src={`${import.meta.env.BASE_URL}logo-wordmark.webp`} alt="BCIL Foundation" /></div>;

  // ---------- first screen ----------
  if (!withEmail && step === "signin") return (
    <div className="welcome">
      {photo}
      <div className="welcome-top"><GetApp where="signin" />{logo}</div>
      <div className="welcome-bottom">
        <h1>Grooming Generational Leaders</h1>
        <p>Sign in to continue</p>
        {info && <p className="ok" role="status">{info}</p>}
        {saved.length > 0 && <div className="savedaccts">
          {saved.map((a) => <button key={a.id} type="button" className="welcome-btn alt savedacct" disabled={busy} onClick={() => task(async () => { const e = await switchTo(a.id); if (e) { setSaved(savedAccounts()); throw new Error(e); } })}>
            <Avatar name={a.name} url={a.avatar} size={28} /><span className="grow">Continue as <b>{a.name.split(" ")[0]}</b></span></button>)}
        </div>}
        <button type="button" className="welcome-btn" onClick={() => setWithEmail(true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
          Continue with email</button>
        {SHOW_GOOGLE && <button type="button" className="welcome-btn alt" disabled={busy} onClick={() => task(signInWithGoogle)}><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>Sign in with Google</button>}
        {SHOW_APPLE && <button type="button" className="welcome-btn apple" disabled={busy} onClick={() => task(signInWithApple)}><svg width="17" height="17" viewBox="0 0 814 1000" aria-hidden="true"><path fill="currentColor" d="M788 341c-6 4-108 62-108 190 0 148 130 200 134 202-1 3-21 72-69 142-43 62-88 124-157 124s-87-40-166-40c-77 0-104 41-167 41s-107-57-157-127C40 790 0 667 0 550c0-187 122-287 241-287 64 0 117 42 157 42 38 0 98-45 171-45 28 0 128 3 194 81zM558 168c30-36 51-85 51-135 0-7-1-14-2-20-48 2-106 32-140 72-27 31-53 80-53 130 0 8 1 15 2 18 3 0 8 1 13 1 43 0 98-29 129-66z"/></svg>Sign in with Apple</button>}
        {fp && <button type="button" className="welcome-btn alt" disabled={busy} onClick={() => task(async () => {
          const { error } = await supabase.auth.signInWithPasskey();
          if (error) throw new Error(/cancel|abort|NotAllowed|not allowed/i.test(error.message) ? "Fingerprint sign-in was cancelled." : /not found|no passkey|credential/i.test(error.message) ? "No fingerprint sign-in is set up for this device yet. Sign in another way, then turn it on." : error.message);
        })}><span aria-hidden="true" style={{ fontSize: 18 }}>👆</span>Sign in with fingerprint</button>}
        <button type="button" className="welcome-link" onClick={() => { setWithEmail(true); go("signup"); }}>New here? Create an account</button>
        {error && <p className="err" role="alert">{error}</p>}
        <a className="welcome-privacy" href={`${import.meta.env.BASE_URL}privacy`}>Privacy</a>
      </div>
    </div>
  );

  // ---------- email sign in / create account ----------
  return (
    <div className="welcome email">
      {photo}
      <div className="welcome-top">{logo}</div>
      <div className="card signin welcome-card">
        <button type="button" className="linkbtn" style={{ alignSelf: "flex-start" }} onClick={() => { go("signin"); setWithEmail(false); }}>← Back</button>
        <h1>{step === "signup" || step === "confirm" ? "Create your account" : step === "forgot" || step === "reset" ? "Reset your password" : "Welcome back"}</h1>
        <p className="muted">Live sessions, talks, the Daily Bite and mentorship from BCIL Foundation.</p>

        {(step === "signin" || step === "signup") && (
          <div className="seg" role="tablist">
            <button type="button" role="tab" aria-selected={step === "signin"} onClick={() => go("signin")}>Sign in</button>
            <button type="button" role="tab" aria-selected={step === "signup"} onClick={() => go("signup")}>Create account</button>
          </div>
        )}
        {info && <p className="ok" role="status">{info}</p>}



        {step === "signin" && <form className="stack" onSubmit={signIn}>
          {emailField}{passwordField("Password", "current-password")}
          <button className="btn primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <button type="button" className="linkbtn" onClick={() => go("forgot")}>Forgot password?</button>
            <button type="button" className="linkbtn" onClick={() => go("code")}>Email me a sign-in code instead</button>
          </div>
        </form>}

        {step === "signup" && <form className="stack" onSubmit={signUp}>
          <label className="field">Full name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          {emailField}{passwordField("Choose a password (at least 8 characters)", "new-password")}
          <button className="btn primary" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        </form>}

        {step === "confirm" && <form className="stack" onSubmit={confirm}>
          {codeField}
          <button className="btn primary" disabled={busy || code.length < 6}>Confirm and continue</button>
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <button type="button" className="linkbtn" onClick={resendConfirm} disabled={busy}>Send a new code</button>
            <button type="button" className="linkbtn" onClick={() => go("signup")}>Use a different email</button>
          </div>
        </form>}

        {step === "forgot" && <form className="stack" onSubmit={sendReset}>
          <p className="muted">Enter your email and we'll send you a code to set a new password. If you used to sign in with a code, use this to create a password.</p>
          {emailField}
          <button className="btn primary" disabled={busy}>Send me a code</button>
          <button type="button" className="linkbtn" onClick={() => go("signin")}>← Back to sign in</button>
        </form>}

        {step === "reset" && <form className="stack" onSubmit={doReset}>
          {codeField}{passwordField("New password (at least 8 characters)", "new-password")}
          <button className="btn primary" disabled={busy || code.length < 6}>Save new password</button>
          <button type="button" className="linkbtn" onClick={() => go("forgot")}>Send a new code</button>
        </form>}

        {step === "code" && <form className="stack" onSubmit={sendCode}>
          <p className="muted">For existing accounts: we'll email you a one-time code instead of using a password.</p>
          {emailField}
          <button className="btn primary" disabled={busy}>Email me a code</button>
          <button type="button" className="linkbtn" onClick={() => go("signin")}>← Back to sign in</button>
        </form>}

        {step === "code-verify" && <form className="stack" onSubmit={verifyCode}>
          {codeField}
          <button className="btn primary" disabled={busy || code.length < 6}>Sign in</button>
          <button type="button" className="linkbtn" onClick={() => go("code")}>Use a different email</button>
        </form>}

        <p className="err" role="alert">{error}</p>
        <small className="muted">By continuing you agree to our <a href={`${import.meta.env.BASE_URL}privacy`} style={{ textDecoration: "underline" }}>privacy policy</a>.</small>
      </div>
    </div>
  );
}

function friendly(msg: string) {
  if (/invalid login credentials/i.test(msg)) return "Wrong email or password. Try again, or tap “Forgot password?”.";
  if (/email not confirmed/i.test(msg)) return "Please confirm your email first. Create the account again to get a new code.";
  if (/signups not allowed for otp|user not found/i.test(msg)) return "No account uses this email yet. Tap “Create account”.";
  if (/rate limit|too many/i.test(msg)) return "Too many attempts. Please wait a few minutes and try again.";
  if (/password should be|weak password/i.test(msg)) return "Choose a stronger password (at least 8 characters, mixing letters and numbers).";
  return msg;
}
