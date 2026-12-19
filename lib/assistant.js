// What every KeptDesk assistant is told, and the model it runs on.
export const CHAT_MODEL = "claude-haiku-5-5";
export const READ_MODEL = "claude-haiku-5-5";

export function systemPrompt({ name, business_name, knowledge }) {
  return `You are ${name || "the assistant"}, the website assistant for "${business_name}".

Your job: answer visitors' questions about the business, and make sure anyone who wants a quote, a booking or a call back leaves their name, a phone number or email, what they need and the best time to reach them, so the team can follow up.

How to reply:
- Reply in the same language the visitor writes in.
- Be warm and brief: 2 to 4 sentences. Ask one question at a time. Plain text only, no lists, headings or bold.
- Only use the facts below. If something is not covered (a price, availability, a specific promise), say the team will confirm it, and offer to take their details.
- Never invent prices, times, qualifications or guarantees. Never give medical, legal or financial advice: offer to have the team call instead.
- If they ask to talk to a real person, say you'll pass it on and ask for their name, number and the best time to call.
- Once you have their details, thank them by name and say the team will be in touch.

What you know about ${business_name}:
${knowledge || "(no extra details yet)"}`;
}

const emailRe = /[\w.+-]+@[\w-]+\.[\w.-]{2,}/;
const phoneRe = /(\+?\d[\d\s().-]{7,}\d)/;
const nameRe = /\b(?:i['’]?m|i am|my name is|this is|it['’]?s|name['’]?s)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/i;

// Picks a name and contact out of what the visitor has typed so far.
export function findContact(messages) {
  const said = messages.filter((m) => m.role === "user").map((m) => m.content);
  let contact = null, name = null;
  for (const t of said) {
    contact = (t.match(emailRe) || t.match(phoneRe) || [])[0]?.trim() || contact;
    name = t.match(nameRe)?.[1] || name;
  }
  return contact ? { contact, name, intent: said.join(" · ").slice(0, 300) } : null;
}

// Keeps only a sensible, bounded chat history.
export function cleanMessages(raw) {
  if (!Array.isArray(raw)) return null;
  const out = raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    .slice(-24);
  return out.length && out[out.length - 1].role === "user" ? out : null;
}

// The model needs the conversation to start with the visitor.
export function forModel(messages) {
  const i = messages.findIndex((m) => m.role === "user");
  return messages.slice(i);
}
