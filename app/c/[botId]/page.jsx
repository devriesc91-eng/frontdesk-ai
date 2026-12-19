import ChatWidget from "./ChatWidget";
import { supabaseAdmin } from "../../../lib/supabase";
import { planFor } from "../../../lib/plan";

export const dynamic = "force-dynamic";

// The page the widget's bubble opens. Only the fields a visitor may see leave the server.
export default async function PublicChat({ params }) {
  const db = supabaseAdmin();
  const { data: bot } = await db.from("chatbots").select("*").eq("id", params.botId).maybeSingle();
  if (!bot) return <div style={{ fontFamily: "system-ui", padding: 40 }}>Assistant not found.</div>;

  const plan = await planFor(db, bot.owner);
  const pub = {
    id: bot.id, name: bot.name, business_name: bot.business_name, greeting: bot.greeting,
    colour: bot.colour, whatsapp: bot.whatsapp, messenger: bot.messenger, instagram: bot.instagram, sms: bot.sms, phone: bot.phone,
  };
  return (
    <div style={{ height: "100vh" }}>
      <ChatWidget bot={pub} paid={plan.paid} limited={plan.limited} />
    </div>
  );
}
