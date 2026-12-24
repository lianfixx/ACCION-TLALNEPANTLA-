// Enviador de correos de La ruta. Supabase Auth lo llama (Send Email Hook) con el código y aquí se envía por Resend.
const enc = new TextEncoder();

function b64ToBytes(b64) { const bin = atob(b64); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
function bytesToB64(buf) { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
function safeEq(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

async function verify(req, body, secret) {
  const id = req.headers.get('webhook-id'), ts = req.headers.get('webhook-timestamp'), sigs = req.headers.get('webhook-signature');
  if (!id || !ts || !sigs) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', b64ToBytes(secret.replace(/^v1,/, '').replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = bytesToB64(await crypto.subtle.sign('HMAC', key, enc.encode(`${id}.${ts}.${body}`)));
  return sigs.split(' ').some((s) => safeEq(s.split(',')[1] || '', mac));
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function html(title, intro, code, outro) {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f1eee5;font-family:Segoe UI,Arial,sans-serif;color:#1d1d1b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1eee5;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbfaf7;border-radius:22px;border:1px solid #e6e1d4">
<tr><td style="padding:30px 32px 0"><div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#253775;font-weight:700">Acción Política Juvenil Tlalnepantla</div>
<div style="font-family:Georgia,serif;font-size:26px;line-height:32px;color:#253775;margin-top:14px">${title}</div>
<p style="font-size:16px;line-height:24px;color:#4a4f57;margin:12px 0 0">${intro}</p></td></tr>
<tr><td align="center" style="padding:26px 32px"><div style="display:inline-block;padding:16px 26px;border-radius:16px;background:#ffffff;border:1px solid #dce6ec;font-family:Georgia,serif;font-size:36px;letter-spacing:10px;color:#253775;font-weight:600">${esc(code)}</div></td></tr>
<tr><td style="padding:0 32px 30px"><p style="font-size:14px;line-height:22px;color:#6b707a;margin:0">${outro}</p>
<div style="height:3px;width:44px;background:#f29a62;margin:22px 0 14px"></div>
<p style="font-size:13px;color:#6b707a;margin:0">La ruta · Plan de Trabajo · ruta.acciontlalnepantla.site</p></td></tr>
</table></td></tr></table></body></html>`;
}

const COPY = {
  signup: ['Tu código para entrar a La ruta', 'Confirma tu cuenta', 'Escribe este código en la pantalla de La ruta para confirmar tu correo.', 'Vence en una hora. Si no creaste una cuenta, ignora este correo.'],
  recovery: ['Tu código para recuperar el acceso', 'Recupera tu acceso', 'Escribe este código en La ruta para crear una contraseña nueva.', 'Vence en una hora. Si no lo pediste, tu cuenta sigue segura.'],
  magiclink: ['Tu código de acceso a La ruta', 'Tu código de acceso', 'Escribe este código en La ruta para entrar.', 'Vence en una hora.'],
  email_change: ['Confirma tu nuevo correo', 'Confirma tu nuevo correo', 'Escribe este código en La ruta para confirmar el cambio.', 'Si no pediste el cambio, avísale a la coordinación.'],
  reauthentication: ['Tu código de verificación', 'Confirma que eres tú', 'Escribe este código en La ruta para continuar.', 'Vence en unos minutos.'],
  invite: ['Te invitaron a La ruta', 'Te invitaron a La ruta', 'Usa este código para activar tu cuenta.', 'Vence en una hora.'],
};

export async function onRequestPost({ request, env }) {
  const body = await request.text();
  if (!(await verify(request, body, env.SEND_EMAIL_HOOK_SECRET || ''))) return new Response(JSON.stringify({ error: { http_code: 401, message: 'firma inválida' } }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  const { user, email_data: d } = JSON.parse(body);
  const type = d.email_action_type in COPY ? d.email_action_type : 'magiclink';
  const sends = [[user.email, d.token]];
  if (type === 'email_change' && user.new_email && d.token_new) sends.push([user.new_email, d.token_new]);
  for (const [to, code] of sends) {
    if (!to || !code) continue;
    const [subject, title, intro, outro] = COPY[type];
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'La ruta · Acción Política Juvenil <ruta@mail.acciontlalnepantla.site>', to: [to], subject, html: html(title, intro, code, outro), text: `${title}\n\n${intro}\n\n${code}\n\n${outro}` }),
    });
    if (!r.ok) return new Response(JSON.stringify({ error: { http_code: 500, message: 'No se pudo enviar el correo' } }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
  return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
}

export async function onRequest() { return new Response('Método no permitido', { status: 405 }); }
