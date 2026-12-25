import { useEffect, useRef, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { Backdrop } from "../../components/Backdrop";
import { InstallHint } from "../../components/InstallHint";
import { useNavyBody } from "../../components/useNavyBody";
import { supabase } from "../../lib/supabase";
import { useAuth } from "./AuthProvider";

const RESEND_SECONDS = 45;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignIn() {
  useNavyBody();
  const { loading, user, isAdmin } = useAuth();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), [step]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!loading && user) return <Navigate to={isAdmin ? "/admin" : "/plan"} replace />;

  async function sendCode() {
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      setErr("Enter a valid email address, like name@example.com.");
      return false;
    }
    setBusy(true);
    setErr("");
    setDetail("");
    // shouldCreateUser: false means only emails I have added can receive a code.
    const { error } = await supabase.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: false } });
    setBusy(false);
    if (error) {
      console.error("Sign-in code request failed:", error);
      const status = error.status ?? 0;
      setDetail(`${status || "no reply"}: ${error.message}`);
      if (status === 429) setErr("Too many tries. Wait a minute, then try again.");
      else if (status >= 500) setErr("We could not send the email right now. Try again in a few minutes. If it keeps failing, message TVO.");
      else setErr("We could not send a code to that email. Check the spelling. If you are sure it is right, message TVO.");
      return false;
    }
    setEmail(clean);
    setCooldown(RESEND_SECONDS);
    return true;
  }

  async function onEmail(e: FormEvent) {
    e.preventDefault();
    if (await sendCode()) {
      setCode("");
      setStep("code");
    }
  }

  async function onCode(e: FormEvent) {
    e.preventDefault();
    const token = code.replace(/\s/g, "");
    if (!/^\d{6,10}$/.test(token)) {
      setErr("Enter the digits from your email.");
      return;
    }
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    setBusy(false);
    if (error) setErr("That code did not work. It may have expired. Check it, or send a new one.");
    // On success the auth listener updates the session and this page redirects.
  }

  return (
    <main className="screen">
      <Backdrop variant="dim" />
      <h2>{step === "email" ? "Sign in" : "Check your email"}</h2>
      {step === "email" ? (
        <form className="signcard" onSubmit={onEmail} noValidate>
          <label className="lab" htmlFor="em" style={{ marginTop: 0 }}>
            Your email
            <span className="hint">Use the email I invited. I will send you a one-time code.</span>
          </label>
          <input ref={inputRef} id="em" className="in" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <p className="err" role="alert">{err}</p>
          {detail && <p className="hint" style={{ marginBottom: 10 }}>Technical detail: {detail}</p>}
          <button className="btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send me a code"}</button>
        </form>
      ) : (
        <form className="signcard" onSubmit={onCode} noValidate>
          <label className="lab" htmlFor="cd" style={{ marginTop: 0 }}>
            Enter your code
            <span className="hint">I sent a code to {email}. It can take a minute to arrive. Check spam too.</span>
          </label>
          <input ref={inputRef} id="cd" className="in code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value)} />
          <p className="err" role="alert">{err}</p>
          <button className="btn" type="submit" disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
          <div className="row center" style={{ marginTop: 8 }}>
            <button className="lnk" type="button" disabled={cooldown > 0 || busy} onClick={() => void sendCode()}>
              {cooldown > 0 ? `Send a new code in ${cooldown}s` : "Send a new code"}
            </button>
            <button className="lnk" type="button" onClick={() => { setStep("email"); setErr(""); }}>Use a different email</button>
          </div>
        </form>
      )}
      <InstallHint dark />
    </main>
  );
}
