-- ── KeptDesk upgrade, December 2026 ────────────────────────────────────────
-- Run this ONCE in Supabase → SQL Editor → New query → paste → Run.
-- It only ADDS things: no existing assistant, lead or account is changed or removed,
-- and running it twice is safe.

-- Each assistant's look, contact buttons and where its alerts go.
alter table chatbots add column if not exists colour      text not null default '#0e1b2c';
alter table chatbots add column if not exists website     text not null default '';
alter table chatbots add column if not exists alert_email text not null default '';
alter table chatbots add column if not exists whatsapp    text not null default '';
alter table chatbots add column if not exists messenger   text not null default '';
alter table chatbots add column if not exists instagram   text not null default '';
alter table chatbots add column if not exists sms         text not null default '';
alter table chatbots add column if not exists phone       text not null default '';

-- Every chat is kept, so the owner can read it later (and the free plan can be counted).
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  bot_id uuid not null references chatbots(id) on delete cascade,
  messages jsonb not null default '[]'::jsonb,
  lead_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_bot_created on conversations (bot_id, created_at desc);

alter table conversations enable row level security;
drop policy if exists "own conversations" on conversations;
create policy "own conversations" on conversations
  for select using (
    exists (select 1 from chatbots b where b.id = conversations.bot_id and b.owner = auth.uid())
  );

-- Leads now say how they came in, when to call back, and which chat they came from.
alter table leads add column if not exists best_time       text;
alter table leads add column if not exists source          text not null default 'chat';  -- chat | callback
alter table leads add column if not exists conversation_id uuid;
