import { entorno } from '../entorno.mjs';
import { createClient } from '@supabase/supabase-js';
const env = entorno();
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const c = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const to = `delivered+mt${Date.now()}@resend.dev`;
const t0 = Date.now() - 5000;
const clave = crypto.randomUUID() + '-Aa1'; // al azar, la cuenta es desechable
const r = await c.auth.signUp({ email: to, password: clave });
console.log('signup', r.error?.message || 'ok');
for (let i = 0; i < 20; i++) {
  const j = await (await fetch('https://api.resend.com/emails?limit=10', { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` } })).json();
  const hit = (j.data || []).find((e) => (e.to || []).includes(to));
  if (hit) {
    const full = await (await fetch(`https://api.resend.com/emails/${hit.id}`, { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` } })).json();
    console.log('asunto', full.subject);
    console.log((full.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    break;
  }
  await new Promise((s) => setTimeout(s, 3000));
}
if (r.data?.user?.id) await admin.auth.admin.deleteUser(r.data.user.id);
