"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import ChatWidget from "../c/[botId]/ChatWidget";

const STEPS = ["Opening your website…", "Reading your services and hours…", "Learning how you talk to customers…", "Writing your assistant…"];

function Try() {
  const params = useSearchParams();
  const [site, setSite] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    const s = params.get("site");
    if (s) { setSite(s); build(s); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!busy) return;
    setStep(0);
    const t = setInterval(() => setStep((n) => Math.min(n + 1, STEPS.length - 1)), 2600);
    return () => clearInterval(t);
  }, [busy]);

  async function build(value) {
    const url = (value ?? site).trim();
    if (!url || busy) return;
    setErr(""); setResult(null); setBusy(true);
    try {
      const res = await fetch("/api/read-site", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const data = await res.json();
      if (!res.ok) setErr(data.error || "Something went wrong. Please try again.");
      else setResult(data);
    } catch { setErr("Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  function keep() {
    try { localStorage.setItem("kd_draft", JSON.stringify(result.assistant)); } catch {}
  }

  return (
    <div className="wrap">
      <header className="nav">
        <a className="brand" href="https://keptdesk.com.au"><i /> Kept<b>Desk</b></a>
        <div className="row"><Link className="btn btn-ghost" href="/login">Sign in</Link></div>
      </header>

      <section className="tryHero">
        <div className="eyebrow">Free · no card needed</div>
        <h1>See your own front desk in a minute.</h1>
        <p className="muted" style={{ maxWidth: 560, margin: "0 auto" }}>
          Type your website. KeptDesk reads it and builds an assistant that answers your customers&apos; questions, day or night, and hands you their details.
        </p>
        <form className="tryForm" onSubmit={(e) => { e.preventDefault(); build(); }}>
          <input value={site} onChange={(e) => setSite(e.target.value)} placeholder="yourbusiness.com.au" aria-label="Your website address" inputMode="url" autoComplete="url" />
          <button className="btn btn-gold" disabled={busy}>{busy ? "Building…" : "Build my assistant →"}</button>
        </form>
        {busy && <p className="muted" style={{ marginTop: 14 }}>{STEPS[step]}</p>}
        {err && <p className="err" style={{ marginTop: 16 }}>{err} <Link className="mark" href="/signup" style={{ textDecoration: "underline" }}>Set it up by hand</Link></p>}
      </section>

      {result && (
        <div className="tryGrid">
          <div className="chatFrame">
            <ChatWidget bot={result.assistant} demo={result.demo} questions={result.questions} paid={false} />
          </div>
          <div>
            <div className="eyebrow">Built from {new URL(result.assistant.website).hostname}</div>
            <h2>This is your assistant, {result.assistant.business_name}.</h2>
            <p className="muted">Ask it something a customer would ask. Then tap &ldquo;Talk to a real person&rdquo; to see how a callback request reaches you.</p>
            <Link className="btn btn-gold" style={{ margin: "8px 0 6px", padding: "14px 22px", fontSize: 15 }} href="/signup?from=try" onClick={keep}>
              Put it on my website, free →
            </Link>
            <p className="muted" style={{ fontSize: 13 }}>Free for 50 chats a month. No card needed. You can change anything it says before it goes live.</p>
            <div className="eyebrow" style={{ marginTop: 22 }}>What it learned from your website</div>
            <div className="learned">{result.assistant.knowledge}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TryPage() {
  return <Suspense fallback={null}><Try /></Suspense>;
}
