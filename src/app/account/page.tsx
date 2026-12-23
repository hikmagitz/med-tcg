"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { deleteAccount, googleReady, rename, returnError, sendReset, setPassword, signIn, signInWithGoogle, signOut, signUp, useAccount } from "@/lib/account";

type Mode = "in" | "up" | "forgot";
const TITLE: Record<Mode, string> = { in: "Sign in", up: "Create an account", forgot: "Reset your password" };

/** Runs one request at a time and keeps its error for the page. */
function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (job: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await job(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, error, run, clear: () => setError("") };
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function NameForm({ name, first, onDone }: { name: string; first: boolean; onDone: () => void }) {
  const [value, setValue] = useState(first ? "" : name);
  const { busy, error, run } = useTask();
  return (
    <form className="account-form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await rename(value.trim()); onDone(); }); }}>
      <label className="field">Player name
        <input value={value} onChange={(e) => setValue(e.target.value)} required minLength={2} maxLength={20} autoComplete="nickname" aria-describedby="name-help" />
        <small id="name-help">Your opponents see this, so you may prefer a nickname.</small>
      </label>
      {error && <p className="warn" role="alert">{error}</p>}
      <div className="row"><button className="primary" disabled={busy || value.trim().length < 2}>Save the name</button>{!first && <button type="button" onClick={onDone}>Cancel</button>}</div>
    </form>
  );
}

/** Given to players who arrive through Google, until they choose a name. */
const UNNAMED = "Player";

function Enter() {
  const [mode, setMode] = useState<Mode>("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPass] = useState("");
  const [sent, setSent] = useState("");
  const { busy, error, run, clear } = useTask();
  const [google, setGoogle] = useState(false);
  useEffect(() => { void googleReady().then(setGoogle); }, []);
  const go = (m: Mode) => { setMode(m); clear(); };

  if (sent) {
    return (
      <>
        <h1>Check your email</h1>
        <p>We sent a link to <b>{email}</b>. {sent}</p>
        <p className="count">Nothing there after a few minutes? Look in your spam folder.</p>
        <button onClick={() => { setSent(""); go("in"); }}>Back to sign in</button>
      </>
    );
  }
  return (
    <>
      <h1>{TITLE[mode]}</h1>
      <p>{mode === "up" ? "An account keeps your cards, decks and credits on every device and lets you play against other people." : mode === "in" ? "Welcome back. Your cards and decks are waiting." : "Enter your email and we will send you a link to choose a new password."}</p>
      {returnError && !error && <p className="warn" role="alert">{returnError}</p>}
      {google && mode !== "forgot" && (
        <>
          <button type="button" className="google" disabled={busy} onClick={() => void run(signInWithGoogle)}><GoogleMark />Continue with Google</button>
          <p className="or">or use your email</p>
        </>
      )}
      <form className="account-form" onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          const to = email.trim();
          if (mode === "in") await signIn(to, password);
          else if (mode === "forgot") { await sendReset(to); setSent("Open it to choose a new password."); }
          else if (await signUp(name.trim(), to, password)) setSent("Open it to confirm your address and start playing.");
        });
      }}>
        {mode === "up" && (
          <label className="field">Player name
            <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={20} autoComplete="nickname" aria-describedby="name-help" />
            <small id="name-help">Your opponents see this, so you may prefer a nickname.</small>
          </label>
        )}
        <label className="field">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        {mode !== "forgot" && (
          <label className="field">Password
            <input type="password" value={password} onChange={(e) => setPass(e.target.value)} required minLength={mode === "up" ? 8 : undefined} autoComplete={mode === "up" ? "new-password" : "current-password"} aria-describedby={mode === "up" ? "pass-help" : undefined} />
            {mode === "up" && <small id="pass-help">At least 8 characters.</small>}
          </label>
        )}
        {error && <p className="warn" role="alert">{error}</p>}
        <button className="primary big" disabled={busy}>{busy ? "One moment" : mode === "forgot" ? "Send the link" : TITLE[mode]}</button>
      </form>
      <div className="row">
        {mode !== "in" && <button onClick={() => go("in")}>I have an account</button>}
        {mode !== "up" && <button onClick={() => go("up")}>Create an account</button>}
        {mode === "in" && <button onClick={() => go("forgot")}>I forgot my password</button>}
      </div>
    </>
  );
}

export default function AccountPage() {
  const account = useAccount();
  const [password, setPass] = useState("");
  const [naming, setNaming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const { busy, error, run } = useTask();

  if (account.status === "loading") return <div className="account"><h1>Account</h1><p role="status">One moment.</p></div>;
  if (account.status === "guest") return <div className="account"><Enter /></div>;
  if (account.recovering) {
    return (
      <div className="account">
        <h1>Choose a new password</h1>
        <form className="account-form" onSubmit={(e) => { e.preventDefault(); void run(() => setPassword(password)); }}>
          <label className="field">New password<input type="password" value={password} onChange={(e) => setPass(e.target.value)} required minLength={8} autoComplete="new-password" /><small>At least 8 characters.</small></label>
          {error && <p className="warn" role="alert">{error}</p>}
          <button className="primary big" disabled={busy}>Save the password</button>
        </form>
      </div>
    );
  }
  if (account.name === UNNAMED) {
    return <div className="account"><h1>Choose your player name</h1><p>You are signed in as {account.email}.</p><NameForm name="" first onDone={() => {}} /></div>;
  }
  return (
    <div className="account">
      <h1>{account.name}</h1>
      {naming && <NameForm name={account.name} first={false} onDone={() => setNaming(false)} />}
      <p>Signed in as {account.email}. {account.synced ? "Your progress is saved to your account." : "Saving your progress."}</p>
      <p>Against other players: {account.wins} won, {account.losses} lost.</p>
      <div className="row">
        <Link href="/play/" className="button primary">Play a duel</Link>
        {!naming && <button onClick={() => setNaming(true)}>Change my name</button>}
        <button disabled={busy} onClick={() => void run(signOut)}>Sign out</button>
      </div>
      {error && <p className="warn" role="alert">{error}</p>}
      <button className="danger" onClick={() => setRemoving(true)}>Delete my account</button>
      {removing && (
        <Dialog label="Delete your account" onClose={() => setRemoving(false)}>
          <h2>Delete your account?</h2>
          <p>Your cards, decks, credits and record are erased for good. This cannot be undone.</p>
          {error && <p className="warn" role="alert">{error}</p>}
          <div className="row">
            <button className="primary" onClick={() => setRemoving(false)}>Keep my account</button>
            <button disabled={busy} onClick={() => void run(async () => { await deleteAccount(); setRemoving(false); })}>Delete it</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
