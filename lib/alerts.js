// Emails the business owner the moment a lead comes in.
// Sends through Resend once RESEND_API_KEY and ALERT_FROM are set in Netlify;
// until then it does nothing, and leads still appear in the dashboard.
export async function sendLeadAlert(db, bot, lead) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ALERT_FROM;
  if (!key || !from) return false;
  try {
    let to = (bot.alert_email || "").trim();
    if (!to) {
      const { data } = await db.auth.admin.getUserById(bot.owner);
      to = data?.user?.email || "";
    }
    if (!to) return false;
    const one = (s) => String(s || "").replace(/[\r\n]+/g, " ").slice(0, 200);
    const site = process.env.NEXT_PUBLIC_SITE_URL || "https://app.keptdesk.com.au";
    const text = [
      `New enquiry for ${bot.business_name}`,
      "",
      `Name: ${one(lead.name) || "not given"}`,
      `Contact: ${one(lead.contact)}`,
      lead.best_time ? `Best time: ${one(lead.best_time)}` : null,
      `About: ${String(lead.intent || "").slice(0, 800)}`,
      "",
      `See it in your dashboard: ${site}/dashboard`,
      "",
      "Sent by KeptDesk",
    ].filter((l) => l !== null).join("\n");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: one(`New enquiry: ${lead.name || "a website visitor"} (${bot.business_name})`), text }),
    });
    return res.ok;
  } catch { return false; }
}
