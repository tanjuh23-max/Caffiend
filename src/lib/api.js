const URL_ = 'https://lgcvivyrsdigtoqquxwr.supabase.co';
// Public anon key: safe to ship, row level security blocks direct table access.
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxnY3Zpdnlyc2RpZ3RvcXF1eHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM3NTg1MTAsImV4cCI6MjA4OTMzNDUxMH0.kT9rJE5P1EyM92JYcA_T8h4zrBR5gLs8fDnZX5voDv0';
const SESSION = 'cafify_session';

export class ApiError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

async function post(path, body, token) {
  let res;
  try {
    res = await fetch(`${URL_}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: ANON, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('offline', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? 'failed', res.status);
  return data;
}

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION));
  } catch {
    return null;
  }
}
function setSession(s) {
  if (s) localStorage.setItem(SESSION, JSON.stringify(s));
  else localStorage.removeItem(SESSION);
}
export const signOut = () => setSession(null);

const toSession = (d, email) => ({
  access: d.access_token,
  refresh: d.refresh_token,
  expires: Date.now() + (d.expires_in ?? 3600) * 1000,
  email,
});

let refreshing = null;
async function token() {
  const s = getSession();
  if (!s) throw new ApiError('signed_out', 401);
  if (s.expires - Date.now() > 60_000) return s.access;
  refreshing ??= post('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh })
    .then((d) => {
      setSession(toSession(d, s.email));
      return d.access_token;
    })
    .catch((e) => {
      if (e.status >= 400 && e.status < 500) {
        setSession(null);
        throw new ApiError('signed_out', 401);
      }
      throw e;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export const sendCode = (email) => post('/functions/v1/account', { action: 'send-code', email });
export async function verifyCode(email, code) {
  const d = await post('/functions/v1/account', { action: 'verify-code', email, code });
  setSession(toSession(d.session, d.email));
  return d;
}
const authed = async (action, body = {}) => post('/functions/v1/account', { action, ...body }, await token());
export const accountStatus = () => authed('status');
export const pullData = () => authed('pull');
export const pushData = (entries, settings) => authed('push', { entries, settings });
export const deleteAccount = () => authed('delete').then(signOut);

export const push = (body) => post('/functions/v1/push', body);
export const logEvent = (body) => post('/functions/v1/log-event', body).catch(() => {});
export const logSession = (body) => post('/functions/v1/log-session', body).catch(() => {});
