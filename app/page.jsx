import Link from "next/link";

// The client area's front door, as published, plus the free "try it" path.
export default function Home() {
  return (
    <div className="authWrap">
      <div className="authCard" style={{ textAlign: "center" }}>
        <div className="brand" style={{ justifyContent: "center", marginBottom: 26 }}><i /> Kept<b>Desk</b></div>
        <div className="eyebrow">Client area</div>
        <h1 style={{ fontSize: 25, marginBottom: 10 }}>Your front desk, ready when you are.</h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: 26 }}>
          Sign in to manage your assistant, update what it knows and see every enquiry it has captured.
        </p>
        <Link className="btn btn-solid" style={{ width: "100%", marginBottom: 10 }} href="/login">Sign in</Link>
        <Link className="btn btn-line" style={{ width: "100%", marginBottom: 10 }} href="/signup">Create an account</Link>
        <Link className="btn btn-gold" style={{ width: "100%" }} href="/try">Try it on your website, free</Link>
        <p className="alt" style={{ marginTop: 24 }}>New to KeptDesk? <a href="https://keptdesk.com.au">See what it does →</a></p>
      </div>
    </div>
  );
}
