-- Accounts: an email counts as verified only after a code sent to it has been entered.
create table if not exists public.verified_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  verified_at timestamptz not null default now()
);
create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('send', 'verify')),
  email text not null,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_recent on public.login_attempts (created_at);

-- Reminders: where to send, when, and which fixed message. No drink data.
create table if not exists public.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null
);
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.push_reminders (
  id bigint generated always as identity primary key,
  endpoint text not null references public.push_subscriptions (endpoint) on delete cascade,
  kind text not null check (kind in ('cutoff', 'clear')),
  send_at timestamptz not null,
  sent_at timestamptz
);
create index if not exists push_reminders_due on public.push_reminders (send_at) where sent_at is null;
create index if not exists push_reminders_endpoint on public.push_reminders (endpoint);

-- Only the server's own functions may touch these.
do $$ declare t text; begin
  foreach t in array array['verified_accounts','login_attempts','push_keys','push_subscriptions','push_reminders'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Every minute, wake the push function only if something is due.
select cron.schedule('cafify-reminders', '* * * * *', $$
  select net.http_post(
    url := 'https://lgcvivyrsdigtoqquxwr.supabase.co/functions/v1/push',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"action":"send-due"}'::jsonb)
  where exists (select 1 from public.push_reminders where sent_at is null and send_at <= now());
$$);
select cron.schedule('cafify-tidy', '17 3 * * *', $$
  delete from public.push_reminders where coalesce(sent_at, send_at) < now() - interval '1 day';
  delete from public.push_subscriptions where updated_at < now() - interval '60 days';
  delete from public.login_attempts where created_at < now() - interval '1 day';
$$);
