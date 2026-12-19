// The chat behind every KeptDesk widget: answers the visitor, keeps the whole
// conversation, picks up a lead when the visitor leaves a number or email, and
// alerts the owner. Also answers for the signed demo on the "try it" page.
import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "../../../lib/supabase";
import { CHAT_MODEL, systemPrompt, findContact, cleanMessages, forModel } from "../../../lib/assistant";
import { readDemo } from "../../../lib/demo";
import { planFor } from "../../../lib/plan";
import { sendLeadAlert } from "../../../lib/alerts";
import { json, preflight, insertTolerant } from "../../../lib/http";

export const runtime = "nodejs";
export const maxDuration = 26;

const DEMO_TURNS = 8;
const LEAD_BASE = ["bot_id", "name", "contact", "intent"];

export async function OPTIONS() { return preflight(); }

async function ask(bot, messages) {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const resp = await anthropic.messages.create({
    model: CHAT_MODEL,
    max_tokens: 500,
    system: systemPrompt(bot),
    messages: forModel(messages),
  });
  return resp.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => null);
    const messages = cleanMessages(body?.messages);
    if (!messages) return json({ error: "Bad request" }, 400);

    // The demo on the "try it" page: nothing is saved.
    if (body.demo) {
      const demo = readDemo(body.demo);
      if (!demo) return json({ error: "This demo has expired. Build it again to keep chatting." }, 403);
      if (messages.filter((m) => m.role === "user").length > DEMO_TURNS) {
        return json({ reply: "That's the end of the demo. Create your free account to put this assistant on your website, where it can keep going all day and night." });
      }
      return json({ reply: await ask(demo, messages) || "Sorry, could you say that another way?" });
    }

    if (!body.botId || typeof body.botId !== "string") return json({ error: "Bad request" }, 400);
    const db = supabaseAdmin();
    const { data: bot } = await db.from("chatbots").select("*").eq("id", body.botId).single();
    if (!bot) return json({ error: "Assistant not found" }, 404);

    // A new conversation counts towards the free plan.
    let convId = typeof body.convId === "string" ? body.convId : null;
    let conv = null;
    if (convId) {
      const r = await db.from("conversations").select("id,lead_id").eq("id", convId).eq("bot_id", bot.id).maybeSingle();
      conv = r.data; if (!conv) convId = null;
    }
    if (!convId) {
      const plan = await planFor(db, bot.owner);
      if (plan.limited) return json({ limited: true });
      const r = await db.from("conversations").insert({ bot_id: bot.id, messages }).select("id,lead_id").single();
      if (!r.error) { conv = r.data; convId = conv.id; }
    }

    // A lead, once per conversation; later details update it.
    const found = findContact(messages);
    if (found) {
      if (conv?.lead_id) {
        await db.from("leads").update({ name: found.name, contact: found.contact, intent: found.intent }).eq("id", conv.lead_id).eq("bot_id", bot.id);
      } else {
        const { data: lead } = await insertTolerant(db, "leads",
          { bot_id: bot.id, name: found.name, contact: found.contact, intent: found.intent, source: "chat", conversation_id: convId }, LEAD_BASE);
        if (lead && convId) await db.from("conversations").update({ lead_id: lead.id }).eq("id", convId);
        if (lead) await sendLeadAlert(db, bot, lead);
      }
    }

    const reply = (await ask(bot, messages)) || "Sorry, could you say that another way?";
    if (convId) {
      await db.from("conversations").update({ messages: [...messages, { role: "assistant", content: reply }], updated_at: new Date().toISOString() }).eq("id", convId);
    }
    return json({ reply, convId });
  } catch {
    return json({ error: "Something went wrong. Please leave your name and number and the team will call you back." }, 500);
  }
}
