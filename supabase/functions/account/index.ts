// Sign-in by emailed code, Pro status, and backup. Nothing here trusts an email address on its own.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (error: string, status: number) => json({ error }, status);

async function ipHash(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'none';
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`));
  return Array.from(new Uint8Array(d).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Records this attempt, then checks the last 15 minutes. Recording first means parallel requests can't slip through.
async function limited(kind: 'send' | 'verify', email: string, ip: string, perEmail: number, perIp: number) {
  const { error } = await admin.from('login_attempts').insert({ kind, email, ip_hash: ip });
  if (error) throw error;
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const count = async (col: string, val: string) => {
    const { count, error } = await admin.from('login_attempts').select('id', { count: 'exact', head: true }).eq('kind', kind).eq(col, val).gte('created_at', since);
    if (error) throw error;
    return count ?? 0;
  };
  return (await count('email', email)) > perEmail || (await count('ip_hash', ip)) > perIp;
}

// The caller must hold a session that was opened with an emailed code, for an email we saw verified.
async function whoami(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
  if (!claims.amr?.some((a: { method: string }) => a.method === 'otp')) return null;
  const { data: row, error: e2 } = await admin.from('verified_accounts').select('email').eq('user_id', data.user.id).maybeSingle();
  if (e2) throw e2;
  return row ? { id: data.user.id, email: row.email as string } : null;
}

async function proUntil(email: string) {
  const { data, error } = await admin.from('subscribers').select('status, current_period_end').eq('email', email).maybeSingle();
  if (error) throw error;
  if (data?.status !== 'active' || !data.current_period_end || new Date(data.current_period_end) < new Date()) return null;
  return data.current_period_end as string;
}

const mail = (code: string) => ({
  subject: `${code} is your Cafify code`,
  text: `Your Cafify sign-in code is ${code}.\n\nIt works once, for the next hour. If you didn't ask for it, ignore this email.`,
  html: `<div style="font:16px/1.5 -apple-system,Segoe UI,Arial,sans-serif;color:#15171c;max-width:440px;margin:0 auto;padding:32px 20px"><p style="font-weight:700;font-size:20px;margin:0 0 24px">Cafify</p><p style="margin:0 0 12px">Your sign-in code:</p><p style="background:#ffc921;border-radius:10px;padding:16px 20px;font-size:32px;font-weight:700;letter-spacing:4px;margin:0 0 20px">${code}</p><p style="margin:0;color:#545a67">It works once, for the next hour. If you didn't ask for it, ignore this email.</p></div>`,
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === 'send-code' || action === 'verify-code') {
      const email = String(body.email ?? '').toLowerCase().trim();
      if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email) || email.length > 254) return fail('bad_email', 400);
      const ip = await ipHash(req);

      if (action === 'send-code') {
        const key = Deno.env.get('RESEND_API_KEY');
        if (!key) return fail('email_failed', 503);
        if (await limited('send', email, ip, 3, 10)) return fail('too_many', 429);
        const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
        if (error) throw error;
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({ from: Deno.env.get('RESEND_FROM') ?? 'Cafify <hello@cafify.app>', to: [email], ...mail(data.properties.email_otp) }),
        });
        if (!res.ok) {
          console.error('Resend refused the email:', res.status, (await res.text()).slice(0, 300));
          return fail('email_failed', 502);
        }
        return json({ ok: true });
      }

      if (await limited('verify', email, ip, 8, 30)) return fail('too_many', 429);
      const anon = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await anon.auth.verifyOtp({ email, token: String(body.code ?? '').replace(/\D/g, ''), type: 'email' });
      if (error || !data.session || !data.user || data.user.email?.toLowerCase() !== email) return fail('bad_code', 401);
      await admin.from('verified_accounts').delete().eq('email', email).neq('user_id', data.user.id);
      const { error: e2 } = await admin.from('verified_accounts').upsert({ user_id: data.user.id, email, verified_at: new Date().toISOString() });
      if (e2) throw e2;
      const { access_token, refresh_token, expires_in } = data.session;
      return json({ email, session: { access_token, refresh_token, expires_in } });
    }

    const me = await whoami(req);
    if (!me) return fail('signed_out', 401);
    if (action === 'status') {
      const until = await proUntil(me.email);
      return json({ email: me.email, isPro: !!until, until });
    }
    if (action === 'pull') {
      const { data, error } = await admin.from('user_data').select('entries, settings').eq('email', me.email).maybeSingle();
      if (error) throw error;
      return json(data ?? { entries: [], settings: {} });
    }
    if (action === 'push') {
      if (!(await proUntil(me.email))) return fail('not_pro', 403);
      const { entries, settings } = body;
      if (!Array.isArray(entries) || entries.length > 50_000 || typeof settings !== 'object' || !settings || JSON.stringify(body).length > 8_000_000) return fail('bad_data', 400);
      const { error } = await admin.from('user_data').upsert({ email: me.email, entries, settings, synced_at: new Date().toISOString() }, { onConflict: 'email' });
      if (error) throw error;
      return json({ ok: true });
    }
    if (action === 'delete') {
      const { error } = await admin.from('user_data').delete().eq('email', me.email);
      if (error) throw error;
      const { error: e2 } = await admin.auth.admin.deleteUser(me.id);
      if (e2) throw e2;
      return json({ ok: true });
    }
    return fail('unknown_action', 400);
  } catch (e) {
    console.error('account:', e);
    return fail('failed', 500);
  }
});
