// Configura Supabase (esquema, correos, contenido y documentos). Uso: node supabase/configura.mjs [schema|auth|content]
import fs from 'node:fs';
import { entorno } from '../entorno.mjs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const env = entorno();
const REF = env.SUPABASE_REF, SBURL = env.SUPABASE_URL, SRK = env.SUPABASE_SERVICE_ROLE_KEY, PAT = env.SUPABASE_PAT;
const SITE = 'https://ruta.acciontlalnepantla.site';
const step = process.argv[2] || 'all';
if (step !== 'auth' && !env.OWNER_EMAIL) throw new Error('Falta OWNER_EMAIL en .env');

async function mgmt(method, p, body) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}${p}`, { method, headers: { Authorization: `Bearer ${PAT}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${p} ${r.status} ${t.slice(0, 400)}`);
  try { return JSON.parse(t); } catch { return t; }
}
const sql = (query) => mgmt('POST', '/database/query', { query });
async function rest(method, p, body, extra = {}) {
  const r = await fetch(`${SBURL}${p}`, { method, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json', Prefer: 'return=representation,resolution=merge-duplicates', ...extra }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${p} ${r.status} ${t.slice(0, 400)}`);
  try { return JSON.parse(t); } catch { return t; }
}

function mail(title, intro, outro) {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f1eee5;font-family:'Source Sans 3',Segoe UI,Arial,sans-serif;color:#1d1d1b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1eee5;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbfaf7;border-radius:22px;border:1px solid #e6e1d4;overflow:hidden">
<tr><td style="padding:28px 32px 0"><div style="font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#253775;font-weight:700">Acción Política Juvenil Tlalnepantla</div>
<div style="font-family:Georgia,'Source Serif 4',serif;font-size:26px;line-height:32px;color:#253775;margin-top:14px">${title}</div>
<p style="font-size:16px;line-height:24px;color:#4a4f57;margin:12px 0 0">${intro}</p></td></tr>
<tr><td align="center" style="padding:26px 32px">
<div style="display:inline-block;padding:16px 26px;border-radius:16px;background:#ffffff;border:1px solid #dce6ec;font-family:Georgia,'Source Serif 4',serif;font-size:36px;letter-spacing:10px;color:#253775;font-weight:600">{{ .Token }}</div>
</td></tr>
<tr><td style="padding:0 32px 28px"><p style="font-size:14px;line-height:22px;color:#6b707a;margin:0">${outro}</p>
<div style="height:3px;width:44px;background:#f29a62;margin:22px 0 14px"></div>
<p style="font-size:13px;color:#6b707a;margin:0">La ruta · Plan de Trabajo · ruta.acciontlalnepantla.site</p></td></tr>
</table></td></tr></table></body></html>`;
}

async function schema() {
  await sql(fs.readFileSync(path.join(ROOT, 'esquema.sql'), 'utf8').replace('<correo de la persona dueña>', env.OWNER_EMAIL));
  console.log('esquema aplicado');
}

async function auth() {
  const cfg = {
    site_url: SITE,
    uri_allow_list: `${SITE}/**,https://ruta-apj.pages.dev/**`,
    disable_signup: false,
    external_email_enabled: true,
    mailer_autoconfirm: false,
    mailer_secure_email_change_enabled: true,
    mailer_otp_exp: 3600,
    mailer_otp_length: 6,
    password_min_length: 10,
    smtp_admin_email: 'ruta@mail.acciontlalnepantla.site',
    smtp_host: 'smtp.resend.com',
    smtp_port: '465',
    smtp_user: 'resend',
    smtp_pass: env.RESEND_API_KEY,
    smtp_sender_name: 'La ruta · Acción Política Juvenil',
    smtp_max_frequency: 30,
    rate_limit_email_sent: 120,
    mailer_subjects_confirmation: 'Tu código para entrar a La ruta',
    mailer_templates_confirmation_content: mail('Confirma tu cuenta', 'Escribe este código en la pantalla de La ruta para confirmar tu correo.', 'El código vence en una hora. Si no creaste una cuenta, ignora este correo.'),
    mailer_subjects_recovery: 'Tu código para recuperar el acceso',
    mailer_templates_recovery_content: mail('Recupera tu acceso', 'Escribe este código en La ruta para crear una contraseña nueva.', 'El código vence en una hora. Si no lo pediste, tu cuenta sigue segura y puedes ignorar este correo.'),
    mailer_subjects_magic_link: 'Tu código de acceso a La ruta',
    mailer_templates_magic_link_content: mail('Tu código de acceso', 'Escribe este código en La ruta para entrar.', 'El código vence en una hora.'),
    mailer_subjects_email_change: 'Confirma tu nuevo correo',
    mailer_templates_email_change_content: mail('Confirma tu nuevo correo', 'Escribe este código en La ruta para confirmar el cambio.', 'Si no pediste el cambio, avísale a la coordinación.'),
  };
  await mgmt('PATCH', '/config/auth', cfg);
  console.log('autenticación y correos configurados');
}

async function content() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'contenido', 'content.json'), 'utf8'));
  const existing = await rest('GET', '/rest/v1/events?select=id');
  const have = new Set(existing.map((e) => e.id));
  for (const e of data.events) {
    const row = { id: e.id, position: e.position, kind: e.kind, title: e.title, subtitle: e.subtitle, summary: e.summary, objective: e.objective, audience: e.audience, host: e.host, place: e.place, agenda: e.agenda, pending: e.pending, dates: e.dates.map((d) => ({ ...d, cur: d.orig, confirmed: false })), time_orig: e.time_orig, time_cur: e.time_orig, status: e.kind === 'proyecto' ? 'En marcha' : 'Propuesta' };
    if (have.has(e.id)) { const { dates, time_cur, ...keep } = row; await rest('PATCH', `/rest/v1/events?id=eq.${e.id}`, keep); }
    else await rest('POST', '/rest/v1/events', row);
  }
  console.log('eventos', data.events.length);
  const docs = await rest('GET', '/rest/v1/documents?select=title,event_id');
  const seen = new Set(docs.map((d) => d.event_id + '|' + d.title));
  let n = 0;
  for (const e of data.events) {
    for (const d of e.docs) {
      if (seen.has(e.id + '|' + d.title)) continue;
      const file = path.join(ROOT, 'contenido', 'docs', d.file);
      const buf = fs.readFileSync(file);
      const name = path.basename(d.file);
      const slot = crypto.randomUUID();
      const p = `oficial/${slot}/v1-${name}`;
      const mime = name.endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const r = await fetch(`${SBURL}/storage/v1/object/documentos/${p}`, { method: 'POST', headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': mime, 'x-upsert': 'false' }, body: buf });
      if (!r.ok) throw new Error('subida ' + name + ' ' + r.status + ' ' + (await r.text()));
      await rest('POST', '/rest/v1/documents', { slot, event_id: e.id, title: d.title, kind: d.kind, path: p, file_name: name, mime, size: buf.length, version: 1, status: 'approved', apply_dates: !name.endsWith('.pdf'), uploaded_by: null });
      n++;
    }
  }
  console.log('documentos subidos', n);
}

if (step === 'all' || step === 'schema') await schema();
if (step === 'all' || step === 'auth') await auth();
if (step === 'all' || step === 'content') await content();
