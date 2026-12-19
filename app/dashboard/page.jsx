"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "../../lib/supabaseBrowser";

const FREE_CHATS = 50;
const BLANK = { name: "Ava", business_name: "", website: "", greeting: "Hi! How can I help you today?", knowledge: "",
  colour: "#0e1b2c", alert_email: "", phone: "", sms: "", whatsapp: "", messenger: "", instagram: "" };
const BASE_FIELDS = ["name", "business_name", "greeting", "knowledge"];
const NEW_FIELDS = ["website", "colour", "alert_email", "phone", "sms", "whatsapp", "messenger", "instagram"];

function monthStart() { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString(); }

export default function Dashboard() {
  const router = useRouter();
  const [supabase] = useState(() => supabaseBrowser());
  const [bots, setBots] = useState([]);
  const [active, setActive] = useState(null);
  const [leads, setLeads] = useState([]);
  const [convos, setConvos] = useState([]);
  const [openConvo, setOpenConvo] = useState(null);
  const [tab, setTab] = useState("leads");
  const [editing, setEditing] = useState(null); // null | "new" | bot id
  const [form, setForm] = useState(BLANK);
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState("");
  const [plan, setPlan] = useState({ paid: false, used: 0 });
  const [siteUrl, setSiteUrl] = useState("");
  const [needsUpgrade, setNeedsUpgrade] = useState(false);

  useEffect(() => { setSiteUrl(window.location.origin); }, []);

  const loadBots = useCallback(async (selectId) => {
    const { data } = await supabase.from("chatbots").select("*").order("created_at", { ascending: false });
    setBots(data || []);
    if (data && data.length) {
      if (data[0] && !("colour" in data[0])) setNeedsUpgrade(true);
      setActive((cur) => data.find((b) => b.id === (selectId || cur?.id)) || data[0]);
    }
    return data || [];
  }, [supabase]);

  const loadPlan = useCallback(async () => {
    const { data: sub } = await supabase.from("subscriptions").select("status").maybeSingle();
    const { count, error } = await supabase.from("conversations").select("id", { count: "exact", head: true }).gte("created_at", monthStart());
    if (error) setNeedsUpgrade(true);
    setPlan({ paid: sub?.status === "active", used: count || 0 });
  }, [supabase]);

  // First visit after "Put it on my website": open the assistant built on the try page.
  useEffect(() => {
    (async () => {
      const list = await loadBots();
      await loadPlan();
      try {
        const draft = JSON.parse(localStorage.getItem("kd_draft") || "null");
        if (draft && draft.business_name) {
          setForm({ ...BLANK, ...draft }); setEditing("new");
          setNote(list.length ? "We've filled this in from your website. Check it, then save." : "Welcome! We've filled this in from your website. Check it, then save, and your assistant is ready.");
        } else if (!list.length) { setEditing("new"); }
      } catch {}
    })();
  }, [loadBots, loadPlan]);

  useEffect(() => {
    if (!active) return;
    supabase.from("leads").select("*").eq("bot_id", active.id).order("created_at", { ascending: false }).limit(100)
      .then(({ data }) => setLeads(data || []));
    supabase.from("conversations").select("*").eq("bot_id", active.id).order("created_at", { ascending: false }).limit(50)
      .then(({ data }) => setConvos(data || []));
  }, [active, supabase]);

  function startEdit(bot) {
    setForm(bot ? { ...BLANK, ...Object.fromEntries(Object.entries(bot).filter(([, v]) => v !== null)) } : BLANK);
    setEditing(bot ? bot.id : "new"); setNote("");
  }

  async function fillFromWebsite() {
    if (!form.website.trim()) { setNote("Type your website address first."); return; }
    setReading(true); setNote("Reading your website… this takes about 20 seconds.");
    try {
      const res = await fetch("/api/read-site", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: form.website }) });
      const data = await res.json();
      if (!res.ok) { setNote(data.error || "We couldn't read that website."); return; }
      const a = data.assistant;
      setForm((f) => ({ ...f, business_name: f.business_name || a.business_name, greeting: a.greeting, knowledge: a.knowledge, website: a.website,
        phone: f.phone || a.phone, whatsapp: f.whatsapp || a.whatsapp, messenger: f.messenger || a.messenger, instagram: f.instagram || a.instagram }));
      setNote("Done. Check what it learned below, change anything that's wrong, then save.");
    } catch { setNote("We couldn't read that website. Please try again."); }
    finally { setReading(false); }
  }

  async function save() {
    if (!form.business_name.trim()) { setNote("Add your business name."); return; }
    const { data: { user } } = await supabase.auth.getUser();
    const fields = Object.fromEntries([...BASE_FIELDS, ...(needsUpgrade ? [] : NEW_FIELDS)].map((k) => [k, String(form[k] ?? "").trim()]));
    if (!/^#[0-9a-f]{6}$/i.test(fields.colour || "#000000")) fields.colour = "#0e1b2c";
    const q = editing === "new"
      ? supabase.from("chatbots").insert({ ...fields, owner: user.id }).select().single()
      : supabase.from("chatbots").update(fields).eq("id", editing).select().single();
    const { data, error } = await q;
    if (error) {
      if (/column/i.test(error.message)) { setNeedsUpgrade(true); setNote("One setup step is still needed for colours and contact buttons (see the yellow note). Your text was not saved: press Save again to save it without them."); return; }
      setNote("Could not save: " + error.message); return;
    }
    try { localStorage.removeItem("kd_draft"); } catch {}
    setEditing(null); setNote("");
    await loadBots(data.id);
  }

  async function upgrade() {
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: "solo" }) });
    const data = await res.json().catch(() => ({}));
    if (data.url) window.location.href = data.url; else alert(data.error || "Please try again.");
  }

  async function signOut() { await supabase.auth.signOut(); router.push("/login"); }

  const snippet = active
    ? `<script src="${siteUrl}/embed.js" data-bot="${active.id}" data-colour="${active.colour || "#0e1b2c"}" async></script>`
    : "";
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const pct = Math.min(100, Math.round((plan.used / FREE_CHATS) * 100));

  return (
    <div className="wrap">
      <header className="nav">
        <div className="brand"><i /> Kept<b>Desk</b></div>
        <button className="btn btn-ghost" onClick={signOut}>Sign out</button>
      </header>

      {plan.paid ? (
        <div className="plan"><span><b>Solo plan</b> · unlimited chats, no KeptDesk link on your chat</span></div>
      ) : (
        <div className="plan">
          <div>
            <b>Free plan</b> · {plan.used} of {FREE_CHATS} chats this month
            <div className="bar"><i style={{ width: pct + "%" }} /></div>
            {plan.used >= FREE_CHATS && <div style={{ fontSize: 12, marginTop: 6 }}>Your chat now takes callback details only, so you still get every lead.</div>}
          </div>
          <button className="btn btn-gold" onClick={upgrade}>Upgrade: unlimited chats, A$39/month</button>
        </div>
      )}

      {needsUpgrade && (
        <div className="card" style={{ background: "#fff8e6", borderColor: "#e9d49a", marginBottom: 18 }}>
          <strong>One setup step left.</strong> <span className="muted">Run the file <code>supabase/upgrade-2026-12.sql</code> once in Supabase (SQL Editor → paste → Run) to switch on colours, contact buttons, saved chats and the free plan count.</span>
        </div>
      )}

      <div className="grid cols-2" style={{ alignItems: "start" }}>
        <div>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 24 }}>Your assistants</h2>
            {!editing && <button className="btn btn-solid" onClick={() => startEdit(null)}>+ New</button>}
          </div>

          {editing && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h3>{editing === "new" ? "New assistant" : "Edit assistant"}</h3>
              {note && <p className="ok" style={{ margin: "4px 0 14px" }}>{note}</p>}
              <label className="field"><span>Your website</span>
                <div className="row" style={{ gap: 8 }}>
                  <input style={{ flex: 1 }} value={form.website} placeholder="yourbusiness.com.au" onChange={set("website")} />
                  <button className="btn btn-line" onClick={fillFromWebsite} disabled={reading}>{reading ? "Reading…" : "Fill in from my website"}</button>
                </div>
              </label>
              <div className="two">
                <label className="field"><span>Business name</span><input value={form.business_name} placeholder="e.g. Harbour Plumbing" onChange={set("business_name")} /></label>
                <label className="field"><span>Assistant name</span><input value={form.name} onChange={set("name")} /></label>
              </div>
              <label className="field"><span>First message</span><input value={form.greeting} onChange={set("greeting")} /></label>
              <label className="field"><span>What it knows (services, area, hours, prices, FAQs)</span>
                <textarea style={{ minHeight: 180 }} value={form.knowledge} placeholder="Open Mon–Fri 7–5. Blocked drains, hot water, leaking taps. Northern Beaches. Call-out fee $99."
                  onChange={set("knowledge")} /></label>
              <p className="hint">It only answers from this. Anything not here, it offers to have you call them.</p>

              <div className="eyebrow" style={{ marginTop: 8 }}>Alerts and look</div>
              <div className="two">
                <label className="field"><span>Send new leads to (email)</span><input type="email" value={form.alert_email} placeholder="Your sign-in email if blank" onChange={set("alert_email")} /></label>
                <label className="field"><span>Chat colour</span><input type="color" value={form.colour || "#0e1b2c"} onChange={set("colour")} style={{ height: 44, padding: 4 }} /></label>
              </div>

              <div className="eyebrow" style={{ marginTop: 8 }}>Contact buttons (leave blank to hide)</div>
              <div className="two">
                <label className="field"><span>Phone (Call button)</span><input value={form.phone} placeholder="02 9000 0000" onChange={set("phone")} /></label>
                <label className="field"><span>Mobile for texts</span><input value={form.sms} placeholder="0400 000 000" onChange={set("sms")} /></label>
                <label className="field"><span>WhatsApp number</span><input value={form.whatsapp} placeholder="0400 000 000" onChange={set("whatsapp")} /></label>
                <label className="field"><span>Facebook page name (Messenger)</span><input value={form.messenger} placeholder="harbourplumbing" onChange={set("messenger")} /></label>
                <label className="field"><span>Instagram handle</span><input value={form.instagram} placeholder="@harbourplumbing" onChange={set("instagram")} /></label>
              </div>

              <div className="row" style={{ marginTop: 6 }}>
                <button className="btn btn-solid" style={{ flex: 1 }} onClick={save}>{editing === "new" ? "Create assistant" : "Save changes"}</button>
                {bots.length > 0 && <button className="btn btn-ghost" onClick={() => { setEditing(null); setNote(""); }}>Cancel</button>}
              </div>
            </div>
          )}

          {bots.map((b) => (
            <div key={b.id} className="card" onClick={() => setActive(b)}
              style={{ marginBottom: 10, cursor: "pointer", padding: 18, borderColor: active?.id === b.id ? "var(--brass)" : "var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <span><strong>{b.name}</strong> · <span className="muted">{b.business_name}</span></span>
              {!editing && <button className="btn btn-ghost" style={{ padding: "7px 12px" }} onClick={(e) => { e.stopPropagation(); setActive(b); startEdit(b); }}>Edit</button>}
            </div>
          ))}

          {active && !editing && (
            <div className="card" style={{ marginTop: 8 }}>
              <div className="eyebrow">Put it on your website</div>
              <p className="muted" style={{ marginTop: 0 }}>Paste this line just before <code>&lt;/body&gt;</code> on your website, or send it to whoever looks after your site. A chat bubble appears in the corner.</p>
              <div className="snippet">{snippet}</div>
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn btn-line" onClick={() => navigator.clipboard?.writeText(snippet)}>Copy</button>
                <a className="btn btn-line" href={`/c/${active.id}`} target="_blank" rel="noreferrer">Try your chat →</a>
              </div>
            </div>
          )}
        </div>

        <div>
          <h2 style={{ fontSize: 24 }}>{active ? active.business_name : "Enquiries"}</h2>
          <div className="tabs">
            <button className={tab === "leads" ? "on" : ""} onClick={() => setTab("leads")}>Leads ({leads.length})</button>
            <button className={tab === "chats" ? "on" : ""} onClick={() => setTab("chats")}>Chats ({convos.length})</button>
          </div>
          {!active && <p className="muted">Create your assistant to start catching enquiries.</p>}

          {tab === "leads" && active && (
            <>
              {leads.length === 0 && <p className="muted">No leads yet. Open &ldquo;Try your chat&rdquo; and leave a name and number to see one arrive.</p>}
              {leads.map((l) => (
                <div key={l.id} className="lead">
                  <div className="top">
                    <span className="name">{l.name || "Visitor"}{l.source === "callback" && <span className="tag">Wants a call</span>}</span>
                    <span className="when">{new Date(l.created_at).toLocaleString()}</span>
                  </div>
                  <div className="contact">{l.contact || "—"}</div>
                  {l.best_time && <div style={{ fontSize: 13, marginBottom: 4 }}><b>Best time:</b> {l.best_time}</div>}
                  <div className="muted" style={{ fontSize: 13 }}>{l.intent}</div>
                  {l.conversation_id && <button className="btn btn-ghost" style={{ padding: "5px 10px", marginTop: 8, fontSize: 12 }} onClick={() => { setTab("chats"); setOpenConvo(l.conversation_id); }}>Read the chat</button>}
                </div>
              ))}
            </>
          )}

          {tab === "chats" && active && (
            <>
              {convos.length === 0 && <p className="muted">No chats yet. Every conversation on your website will appear here.</p>}
              {convos.map((c) => {
                const msgs = Array.isArray(c.messages) ? c.messages : [];
                const first = msgs.find((m) => m.role === "user")?.content || "(no message)";
                const open = openConvo === c.id;
                return (
                  <div key={c.id} className="convo" onClick={() => setOpenConvo(open ? null : c.id)}>
                    <div className="lead top" style={{ border: 0, padding: 0, margin: 0, display: "flex", justifyContent: "space-between", gap: 10 }}>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{first.slice(0, 70)}{first.length > 70 ? "…" : ""}{c.lead_id && <span className="tag">Lead</span>}</span>
                      <span className="muted" style={{ fontSize: 11, whiteSpace: "nowrap" }}>{new Date(c.created_at).toLocaleString()}</span>
                    </div>
                    {open && (
                      <div className="msgs">{msgs.map((m, i) => <div key={i} className={`m ${m.role}`}>{m.content}</div>)}</div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
