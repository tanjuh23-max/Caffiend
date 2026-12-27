// Reminder delivery. "send-due" is safe for anyone to call: it only sends what is already due, once.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const TEXT: Record<string, { title: string; body: string }> = {
  cutoff: { title: 'Last coffee soon', body: 'After about 15 minutes, a regular coffee could still be in you at bedtime.' },
  clear: { title: 'You’re under your bedtime line', body: 'By our estimate, your caffeine is low enough for bed.' },
};
// Only real browser push services, so this can't be used to send requests anywhere else.
const HOSTS = [/^fcm\.googleapis\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
const goodEndpoint = (s: unknown) => {
  try {
    const u = new URL(String(s));
    return u.protocol === 'https:' && !u.port && String(s).length < 1000 && HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
};

async function keys() {
  const read = async () => {
    const { data, error } = await db.from('push_keys').select('public_key, private_key').maybeSingle();
    if (error) throw error;
    return data;
  };
  const found = await read();
  if (found) return found;
  const k = webpush.generateVAPIDKeys();
  await db.from('push_keys').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true });
  return (await read())!;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === 'key') return json({ key: (await keys()).public_key });

    if (body.action === 'set') {
      const { endpoint, keys: k } = body.subscription ?? {};
      if (!goodEndpoint(endpoint) || typeof k?.p256dh !== 'string' || typeof k?.auth !== 'string' || k.p256dh.length > 200 || k.auth.length > 100) return json({ error: 'bad_subscription' }, 400);
      const now = Date.now();
      const rows = (Array.isArray(body.reminders) ? body.reminders : [])
        .filter((r: { kind: string; at: number }) => TEXT[r?.kind] && Number.isFinite(r.at) && r.at > now - 60_000 && r.at < now + 9 * 86_400_000)
        .slice(0, 10)
        .map((r: { kind: string; at: number }) => ({ endpoint, kind: r.kind, send_at: new Date(r.at).toISOString() }));
      const a = await db.from('push_subscriptions').upsert({ endpoint, p256dh: k.p256dh, auth: k.auth, updated_at: new Date().toISOString() });
      if (a.error) throw a.error;
      const b = await db.from('push_reminders').delete().eq('endpoint', endpoint).is('sent_at', null);
      if (b.error) throw b.error;
      if (rows.length) {
        const c = await db.from('push_reminders').insert(rows);
        if (c.error) throw c.error;
      }
      return json({ ok: true, reminders: rows.length });
    }

    if (body.action === 'remove') {
      await db.from('push_subscriptions').delete().eq('endpoint', String(body.endpoint ?? ''));
      return json({ ok: true });
    }

    if (body.action === 'send-due') {
      // Marking as sent before sending means two calls at once can never double up.
      const { data, error } = await db.from('push_reminders').update({ sent_at: new Date().toISOString() }).is('sent_at', null).lte('send_at', new Date().toISOString()).select('kind, send_at, push_subscriptions(endpoint, p256dh, auth)');
      if (error) throw error;
      const fresh = (data ?? []).filter((r) => Date.now() - new Date(r.send_at).getTime() < 30 * 60_000);
      if (!fresh.length) return json({ sent: 0 });
      const k = await keys();
      webpush.setVapidDetails('mailto:hello@cafify.app', k.public_key, k.private_key);
      let sent = 0;
      let failed = 0;
      await Promise.all(fresh.map(async (r) => {
        const s = r.push_subscriptions as unknown as { endpoint: string; p256dh: string; auth: string };
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...TEXT[r.kind], tag: r.kind }), { TTL: 1800, timeout: 10_000 });
          sent++;
        } catch (e) {
          failed++;
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
          else console.error('push failed', code ?? String(e));
        }
      }));
      return json({ sent, failed });
    }
    return json({ error: 'unknown_action' }, 400);
  } catch (e) {
    console.error('push:', e);
    return json({ error: 'failed' }, 500);
  }
});
