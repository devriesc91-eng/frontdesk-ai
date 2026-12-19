// "Talk to a real person": the visitor leaves their details and a best time,
// and the owner gets the lead straight away. Works on the free plan even after
// its 50 chats, so a lead is never turned away.
import { supabaseAdmin } from "../../../lib/supabase";
import { sendLeadAlert } from "../../../lib/alerts";
import { json, preflight, insertTolerant } from "../../../lib/http";

export const runtime = "nodejs";

export async function OPTIONS() { return preflight(); }

export async function POST(req) {
  const b = await req.json().catch(() => null);
  if (!b) return json({ error: "Bad request" }, 400);
  if (b.website) return json({ ok: true }); // a field only robots fill in

  const s = (v, n) => String(v || "").trim().slice(0, n);
  const best = s(b.best_time, 80);
  const lead = { name: s(b.name, 80), contact: s(b.contact, 120), best_time: best,
    intent: [s(b.about, 600) || "Asked to talk to a real person", best && `Best time: ${best}`].filter(Boolean).join(" · ") };
  if (lead.contact.length < 5) return json({ error: "Please add a phone number or email so they can reach you." }, 400);

  if (b.demo) return json({ ok: true, demo: true }); // the "try it" page saves nothing

  if (!b.botId || typeof b.botId !== "string") return json({ error: "Bad request" }, 400);
  const db = supabaseAdmin();
  const { data: bot } = await db.from("chatbots").select("*").eq("id", b.botId).single();
  if (!bot) return json({ error: "Assistant not found" }, 404);

  let convId = null;
  if (typeof b.convId === "string") {
    const { data } = await db.from("conversations").select("id").eq("id", b.convId).eq("bot_id", bot.id).maybeSingle();
    convId = data?.id || null;
  }
  const { data: saved, error } = await insertTolerant(db, "leads",
    { bot_id: bot.id, ...lead, source: "callback", conversation_id: convId }, ["bot_id", "name", "contact", "intent"]);
  if (error || !saved) return json({ error: "We couldn't send that just now. Please try again." }, 500);
  if (convId) await db.from("conversations").update({ lead_id: saved.id }).eq("id", convId);
  await sendLeadAlert(db, bot, { ...saved, best_time: lead.best_time });
  return json({ ok: true });
}
