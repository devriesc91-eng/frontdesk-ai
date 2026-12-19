// The free plan: 50 chats a month across an owner's assistants, with a
// "Powered by KeptDesk" link. A paid plan has neither.
export const FREE_CHATS = 50;

export function monthStart() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
}

export async function planFor(db, owner) {
  const { data: sub } = await db.from("subscriptions").select("status").eq("owner", owner).maybeSingle();
  const paid = sub?.status === "active";
  if (paid) return { paid, used: 0, limited: false };
  const { data: bots } = await db.from("chatbots").select("id").eq("owner", owner);
  const ids = (bots || []).map((b) => b.id);
  let used = 0;
  if (ids.length) {
    const { count, error } = await db.from("conversations").select("id", { count: "exact", head: true })
      .in("bot_id", ids).gte("created_at", monthStart());
    if (!error) used = count || 0;
  }
  return { paid, used, limited: used >= FREE_CHATS };
}
