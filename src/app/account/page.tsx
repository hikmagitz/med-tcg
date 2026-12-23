"use client";
import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { badLink, deleteAccount, sendReset, setPassword, signIn, signOut, signUp, useAccount } from "@/lib/account";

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

function Enter() {
  const [mode, setMode] = useState<Mode>("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPass] = useState("");
  const [sent, setSent] = useState("");
  const { busy, error, run, clear } = useTask();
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
      {badLink && <p className="warn" role="alert">That email link has expired or was already used. Try to sign in, or ask for a new link with "I forgot my password".</p>}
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
  return (
    <div className="account">
      <h1>{account.name}</h1>
      <p>Signed in as {account.email}. {account.synced ? "Your progress is saved to your account." : "Saving your progress."}</p>
      <p>Against other players: {account.wins} won, {account.losses} lost.</p>
      <div className="row">
        <Link href="/play/" className="button primary">Play a duel</Link>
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
