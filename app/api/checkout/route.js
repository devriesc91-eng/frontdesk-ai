import Stripe from "stripe";
import { supabaseServer } from "../../../lib/supabase";

export const runtime = "nodejs";

// The plans on keptdesk.com.au: Solo A$39, Team A$69, Growth A$149 a month.
const PRICE = {
  solo: process.env.STRIPE_PRICE_SOLO,
  team: process.env.STRIPE_PRICE_TEAM,
  growth: process.env.STRIPE_PRICE_GROWTH,
};

export async function POST(req) {
  try {
    const { plan } = await req.json();
    if (!(plan in PRICE)) return Response.json({ error: "Unknown plan" }, { status: 400 });
    if (!process.env.STRIPE_SECRET_KEY || !PRICE[plan]) {
      return Response.json({ error: "Online payment isn't switched on yet. Email portjacksongroup@gmail.com and we'll upgrade you by hand today." }, { status: 503 });
    }

    const supabase = supabaseServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const site = process.env.NEXT_PUBLIC_SITE_URL;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: PRICE[plan], quantity: 1 }],
      customer_email: user.email,
      client_reference_id: user.id,
      metadata: { user_id: user.id, plan },
      success_url: `${site}/dashboard?paid=1`,
      cancel_url: `${site}/dashboard?canceled=1`,
    });
    return Response.json({ url: session.url });
  } catch {
    return Response.json({ error: "We couldn't open the payment page. Please try again." }, { status: 500 });
  }
}
