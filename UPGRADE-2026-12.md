# KeptDesk upgrade, December 2026

What changed (test copy: https://widget-test--keptdesk-app.netlify.app):

- **Try it on your website** (`/try`, `app/api/read-site`): type a website, KeptDesk reads it
  (home page plus up to 3 about/services/contact pages; never private addresses) and builds a demo
  assistant you can chat to before signing up. "Put it on my website, free" carries it into sign-up.
- **New chat widget** (`app/c/[botId]/ChatWidget.jsx`, `public/embed.js`): "Get a quick answer" or
  "Talk to a real person" (callback form with best time), WhatsApp / Messenger / Instagram / Text /
  Call buttons, the business's colour, replies in the visitor's language, a greeting bubble after 8s,
  full screen on phones. Old embed snippets keep working.
- **Free plan** (`lib/plan.js`): 50 chats a month across an owner's assistants with a
  "Powered by KeptDesk" link. After 50 the chat takes callback details only, so no lead is lost.
- **Saved chats and better leads**: every conversation is kept; one lead per chat; callback leads
  marked "Wants a call" with the best time.
- **Email alerts** (`lib/alerts.js`): sent through Resend once `RESEND_API_KEY` and `ALERT_FROM`
  are set in Netlify. Until then leads only appear in the dashboard.
- **Dashboard**: edit assistants, "Fill in from my website", colour, alert email, contact buttons,
  plan usage, Leads and Chats tabs.
- **Payments** (`app/api/checkout`): plans now Solo / Team / Growth to match keptdesk.com.au.
  Needs `STRIPE_SECRET_KEY`, `STRIPE_PRICE_SOLO` / `_TEAM` / `_GROWTH`, `STRIPE_WEBHOOK_SECRET`.
- Styles, front page and logo now match the published app (navy and brass).

## To go live

1. Run `supabase/upgrade-2026-12.sql` once in Supabase (SQL Editor). It only adds things.
2. Publish this folder to the `keptdesk-app` Netlify site, and push it to GitHub
   (`devriesc91-eng/frontdesk-ai`): Netlify also builds from GitHub, and the GitHub copy is older.
3. Publish `~/keptdesk-site` (the sales site with the website box) to the `keptdesk` Netlify site.
