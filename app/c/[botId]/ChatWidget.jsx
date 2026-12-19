"use client";
import { useEffect, useRef, useState } from "react";

// The KeptDesk chat window. Visitors choose a quick answer from the assistant or
// to talk to a real person (a callback form), and can jump to WhatsApp, Messenger,
// Instagram, a text or a call. Also used, with `demo`, on the "try it" page.
export default function ChatWidget({ bot, paid = true, limited = false, demo = null, questions = [], api = "" }) {
  const colour = /^#[0-9a-f]{6}$/i.test(bot.colour || "") ? bot.colour : "#0e1b2c";
  const [mode, setMode] = useState(limited ? "person" : "start"); // start | chat | person | sent
  const [messages, setMessages] = useState([{ role: "assistant", content: bot.greeting || "Hi! How can I help you today?" }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [convId, setConvId] = useState(null);
  const [form, setForm] = useState({ name: "", contact: "", about: "", best_time: "", website: "" });
  const [err, setErr] = useState("");
  const [sentName, setSentName] = useState("");
  const [inFrame, setInFrame] = useState(false);
  const ref = useRef(null);

  useEffect(() => { setInFrame(window.parent !== window); }, []);
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [messages, busy, mode]);

  async function send(text) {
    const content = (text ?? input).trim();
    if (!content || busy) return;
    setInput(""); setMode("chat");
    const next = [...messages, { role: "user", content }];
    setMessages(next); setBusy(true);
    try {
      const res = await fetch(api + "/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(demo ? { demo, messages: next } : { botId: bot.id, convId, messages: next }),
      });
      const data = await res.json();
      if (data.limited) { setMode("person"); setForm((f) => ({ ...f, about: content })); return; }
      if (data.convId) setConvId(data.convId);
      setMessages([...next, { role: "assistant", content: data.reply || data.error || "Sorry, could you say that another way?" }]);
    } catch {
      setMessages([...next, { role: "assistant", content: "I'm having trouble connecting. Tap “Talk to a real person” and leave your number, and the team will call you back." }]);
    } finally { setBusy(false); }
  }

  async function sendLead() {
    setErr("");
    if (form.contact.trim().length < 5) { setErr("Please add a phone number or email."); return; }
    setBusy(true);
    try {
      const about = form.about.trim() || messages.filter((m) => m.role === "user").map((m) => m.content).join(" · ");
      const res = await fetch(api + "/api/lead", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, about, ...(demo ? { demo: true } : { botId: bot.id, convId }) }),
      });
      const data = await res.json();
      if (!res.ok) { setErr(data.error || "That didn't send. Please try again."); return; }
      setSentName(form.name.trim().split(" ")[0]); setMode("sent");
    } catch { setErr("That didn't send. Please try again."); }
    finally { setBusy(false); }
  }

  function close() { if (inFrame) window.parent.postMessage({ keptdesk: "close" }, "*"); }

  const links = contactLinks(bot);
  const S = styles(colour);

  return (
    <div style={S.shell}>
      <div style={S.head}>
        <div style={S.avatar}>{(bot.name || "A")[0]}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{bot.business_name}</div>
          <div style={{ fontSize: 12, opacity: .85 }}><span style={S.dot} />{bot.name || "Assistant"} replies instantly, day or night</div>
        </div>
        {inFrame && <button aria-label="Close chat" onClick={close} style={S.x}>✕</button>}
      </div>

      <div ref={ref} style={S.body}>
        {mode !== "person" && mode !== "sent" && messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div style={m.role === "user" ? S.userBubble : S.botBubble}>{m.content}</div>
          </div>
        ))}
        {busy && mode === "chat" && <div style={S.botBubble}><span style={S.typing}>•••</span></div>}

        {mode === "start" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
            <button style={S.choice} onClick={() => setMode("chat")}>
              <b>Get a quick answer</b><span style={S.choiceSub}>Ask anything. {bot.name || "Our assistant"} answers straight away.</span>
            </button>
            <button style={S.choice} onClick={() => setMode("person")}>
              <b>Talk to a real person</b><span style={S.choiceSub}>Leave your details and the team will get back to you.</span>
            </button>
            {questions.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                {questions.map((q) => <button key={q} style={S.chip} onClick={() => send(q)}>{q}</button>)}
              </div>
            )}
          </div>
        )}

        {mode === "person" && (
          <div style={S.card}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>{limited ? `Leave your details for ${bot.business_name}` : "Talk to a real person"}</div>
            <div style={{ fontSize: 13, color: "#61706d", marginBottom: 10 }}>The team will contact you at the time that suits you.</div>
            <input style={S.field} placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
            <input style={S.field} placeholder="Phone or email" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} autoComplete="tel" />
            <input style={S.field} placeholder="Best time to reach you (e.g. after 12 today)" value={form.best_time} onChange={(e) => setForm({ ...form, best_time: e.target.value })} />
            <textarea style={{ ...S.field, minHeight: 64, resize: "vertical" }} placeholder="What can they help you with?" value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} />
            <input tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
            {err && <div style={{ color: "#b23c2b", fontSize: 13, marginBottom: 8 }}>{err}</div>}
            <button style={S.primary} disabled={busy} onClick={sendLead}>{busy ? "Sending…" : "Send my details"}</button>
            {!limited && <button style={S.linkBtn} onClick={() => setMode(messages.length > 1 ? "chat" : "start")}>← Back to the chat</button>}
          </div>
        )}

        {mode === "sent" && (
          <div style={{ ...S.card, textAlign: "center" }}>
            <div style={{ fontSize: 30, color: colour }}>✓</div>
            <div style={{ fontWeight: 700, margin: "4px 0 6px" }}>Thanks{sentName ? `, ${sentName}` : ""}. Your details are with {bot.business_name}.</div>
            <div style={{ fontSize: 13, color: "#61706d" }}>{form.best_time ? `They'll be in touch: ${form.best_time}.` : "They'll be in touch soon."}</div>
            {demo && <div style={{ fontSize: 12, color: "#61706d", marginTop: 10 }}>(Demo: on your website, this lands in your dashboard and your email.)</div>}
          </div>
        )}
      </div>

      {links.length > 0 && mode !== "sent" && (
        <div style={S.links}>
          {links.map((l) => (
            <a key={l.label} href={l.href} target={l.web ? "_blank" : "_top"} rel="noreferrer" style={S.linkPill}>{l.label}</a>
          ))}
        </div>
      )}

      {(mode === "chat" || mode === "start") && (
        <div style={S.inputRow}>
          <input style={S.input} value={input} onChange={(e) => setInput(e.target.value)} onFocus={() => mode === "start" && setMode("chat")}
            onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Type your question…" aria-label="Your message" />
          <button style={S.send} onClick={() => send()} disabled={busy || !input.trim()} aria-label="Send">→</button>
        </div>
      )}
      {mode === "chat" && messages.length > 2 && (
        <button style={{ ...S.linkBtn, margin: "0 0 8px" }} onClick={() => setMode("person")}>Talk to a real person instead</button>
      )}

      {!paid && (
        <a href="https://keptdesk.com.au/?ref=widget" target="_blank" rel="noreferrer" style={S.powered}>
          Powered by <b>KeptDesk</b>: a free website assistant
        </a>
      )}
    </div>
  );
}

function digits(s) { return String(s || "").replace(/[^\d+]/g, ""); }
function contactLinks(bot) {
  const out = [];
  const wa = digits(bot.whatsapp).replace(/^\+/, "").replace(/^0/, "61");
  if (wa.length >= 8) out.push({ label: "WhatsApp", href: `https://wa.me/${wa}`, web: true });
  const fb = String(bot.messenger || "").replace(/^@/, "").replace(/[^\w.]/g, "");
  if (fb) out.push({ label: "Messenger", href: `https://m.me/${fb}`, web: true });
  const ig = String(bot.instagram || "").replace(/^@/, "").replace(/[^\w.]/g, "");
  if (ig) out.push({ label: "Instagram", href: `https://ig.me/m/${ig}`, web: true });
  const sms = digits(bot.sms);
  if (sms.length >= 8) out.push({ label: "Text us", href: `sms:${sms}` });
  const tel = digits(bot.phone);
  if (tel.length >= 8) out.push({ label: "Call", href: `tel:${tel}` });
  return out;
}

function styles(c) {
  return {
    shell: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0, fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif", background: "#fff", color: "#0e1b2c", position: "relative" },
    head: { display: "flex", gap: 10, alignItems: "center", padding: "14px 14px", background: c, color: "#fff" },
    avatar: { width: 38, height: 38, borderRadius: "50%", background: "rgba(255,255,255,.18)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flex: "none" },
    dot: { display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: "#5fd38d", marginRight: 6, verticalAlign: "middle" },
    x: { background: "transparent", border: "none", color: "#fff", fontSize: 18, cursor: "pointer", padding: 6 },
    body: { flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 8, background: "#f6f4ee" },
    botBubble: { background: "#fff", border: "1px solid #e2e0d8", padding: "9px 12px", borderRadius: 13, borderBottomLeftRadius: 4, maxWidth: "84%", fontSize: 14.5, lineHeight: 1.45, whiteSpace: "pre-wrap" },
    userBubble: { background: c, color: "#fff", padding: "9px 12px", borderRadius: 13, borderBottomRightRadius: 4, maxWidth: "84%", fontSize: 14.5, lineHeight: 1.45, whiteSpace: "pre-wrap" },
    typing: { letterSpacing: 3, opacity: .6 },
    choice: { textAlign: "left", background: "#fff", border: "1px solid #e2e0d8", borderLeft: `3px solid ${c}`, borderRadius: 10, padding: "11px 13px", cursor: "pointer", display: "flex", flexDirection: "column", gap: 2, fontSize: 14.5, color: "#0e1b2c", fontFamily: "inherit" },
    choiceSub: { fontSize: 12.5, color: "#61706d" },
    chip: { background: "#fff", border: `1px solid ${c}`, color: c, borderRadius: 999, padding: "6px 11px", fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" },
    card: { background: "#fff", border: "1px solid #e2e0d8", borderRadius: 12, padding: 14 },
    field: { width: "100%", boxSizing: "border-box", font: "inherit", fontSize: 14, border: "1px solid #e2e0d8", borderRadius: 8, padding: "10px 11px", marginBottom: 8, outline: "none" },
    primary: { width: "100%", background: c, color: "#fff", border: "none", borderRadius: 9, padding: "11px", fontWeight: 700, fontSize: 14.5, cursor: "pointer", fontFamily: "inherit" },
    linkBtn: { background: "none", border: "none", color: "#61706d", fontSize: 12.5, cursor: "pointer", padding: 6, textDecoration: "underline", alignSelf: "center", fontFamily: "inherit" },
    links: { display: "flex", flexWrap: "wrap", gap: 6, padding: "8px 12px 0", background: "#fff", borderTop: "1px solid #eee" },
    linkPill: { fontSize: 12.5, fontWeight: 600, color: c, border: `1px solid ${c}33`, background: `${c}0d`, borderRadius: 999, padding: "5px 11px", textDecoration: "none" },
    inputRow: { display: "flex", gap: 8, padding: 12, background: "#fff" },
    input: { flex: 1, minWidth: 0, fontSize: 15, border: "1px solid #e2e0d8", borderRadius: 10, padding: "10px 12px", outline: "none", fontFamily: "inherit" },
    send: { width: 44, border: "none", borderRadius: 10, background: c, color: "#fff", fontSize: 18, cursor: "pointer" },
    powered: { display: "block", textAlign: "center", fontSize: 11.5, color: "#8a918f", padding: "0 0 9px", background: "#fff", textDecoration: "none" },
  };
}
