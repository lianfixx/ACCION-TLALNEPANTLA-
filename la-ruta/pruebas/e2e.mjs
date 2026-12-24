// Prueba real de punta a punta: correos, códigos, permisos, documentos, fechas, notas, bitácora y recuperación.
import { entorno } from '../entorno.mjs';
import { createClient } from '@supabase/supabase-js';
import JSZip from 'jszip';

const env = entorno();
const U = env.SUPABASE_URL, ANON = env.SUPABASE_ANON_KEY, SRK = env.SUPABASE_SERVICE_ROLE_KEY;
const admin = createClient(U, SRK, { auth: { persistSession: false } });
const client = () => createClient(U, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
const results = [];
const ok = (name, cond, extra = '') => { results.push([cond ? 'OK ' : 'FALLA', name, extra]); console.log(cond ? 'OK   ' : 'FALLA', name, extra); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = Date.now();
const CLAVES = [1, 2, 3].map((n) => 'Prueba-' + n + '-' + crypto.randomUUID()); // al azar en cada corrida
const memberEmail = `delivered+miembro${stamp}@resend.dev`;
const ownerEmail = `prueba-coord-${stamp}@example.com`;
let ownerId, memberId;

async function codeFor(to, after, subj) {
  for (let i = 0; i < 25; i++) {
    const r = await fetch('https://api.resend.com/emails?limit=20', { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` } });
    const j = await r.json();
    const hit = (j.data || []).filter((e) => (e.to || []).includes(to) && (!subj || (e.subject || '').includes(subj))).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
    if (hit) {
      const full = await (await fetch(`https://api.resend.com/emails/${hit.id}`, { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` } })).json();
      const m = (full.html || '').match(/>\s*(\d{6})\s*</);
      return { code: m && m[1], subject: full.subject, from: full.from, status: hit.last_event };
    }
    await sleep(3000);
  }
  return {};
}

try {
  // ---------- cuenta de coordinación de prueba
  const o = await admin.auth.admin.createUser({ email: ownerEmail, password: CLAVES[0], email_confirm: true, user_metadata: { name: 'Prueba Coordinación' } });
  ownerId = o.data.user.id;
  await admin.from('profiles').update({ role: 'owner', status: 'active' }).eq('id', ownerId);
  const owner = client();
  await owner.auth.signInWithPassword({ email: ownerEmail, password: CLAVES[0] });

  // ---------- registro real con código por correo
  const t0 = Date.now() - 5000;
  const m = client();
  const su = await m.auth.signUp({ email: memberEmail, password: CLAVES[1], options: { data: { name: 'Persona de Prueba' } } });
  ok('Registro crea la cuenta sin sesión hasta confirmar', !su.error && !su.data.session, su.error?.message || '');
  const mail1 = await codeFor(memberEmail, t0, 'entrar');
  ok('Llega el correo con código de 6 dígitos', !!mail1.code, `${mail1.subject || ''} · ${mail1.from || ''}`);
  const bad = await m.auth.verifyOtp({ email: memberEmail, token: '000000', type: 'signup' });
  ok('Un código equivocado se rechaza', !!bad.error);
  const v = await m.auth.verifyOtp({ email: memberEmail, token: mail1.code, type: 'signup' });
  ok('El código correcto confirma y abre sesión', !v.error && !!v.data.session, v.error?.message || '');
  memberId = v.data.user?.id;

  // ---------- pendiente de aprobación
  const prof = await m.from('profiles').select('*').eq('id', memberId).single();
  ok('La cuenta nueva queda pendiente', prof.data?.status === 'pending' && prof.data?.role === 'member');
  const evPend = await m.from('events').select('id');
  ok('Pendiente no ve eventos', (evPend.data || []).length === 0);
  const docPend = await m.from('documents').select('id');
  ok('Pendiente no ve documentos', (docPend.data || []).length === 0);
  const selfApprove = await m.from('profiles').update({ status: 'active' }).eq('id', memberId);
  const recheck = await admin.from('profiles').select('status').eq('id', memberId).single();
  ok('No puede aprobarse a sí misma', recheck.data.status === 'pending', selfApprove.error?.message || '');

  // ---------- aprobación por coordinación
  const ap = await owner.from('profiles').update({ status: 'active', approved_at: new Date().toISOString() }).eq('id', memberId);
  ok('Coordinación aprueba la cuenta', !ap.error, ap.error?.message || '');
  const evs = await m.from('events').select('*').order('position');
  ok('Aprobada ve los 11 eventos', evs.data?.length === 11, String(evs.data?.length));
  const docs = await m.from('documents').select('*').eq('status', 'approved');
  ok('Aprobada ve los 22 documentos', docs.data?.length === 22, String(docs.data?.length));

  // ---------- descarga y fechas
  const fmt = docs.data.find((d) => d.title.includes('Un día en el Cabildo'));
  const dl = await m.storage.from('documentos').download(fmt.path);
  ok('Descarga un Formato desde el almacenamiento privado', !dl.error && dl.data?.size > 10000, String(dl.data?.size));
  const roleChange = await m.from('profiles').update({ role: 'owner' }).eq('id', memberId);
  const r2 = await admin.from('profiles').select('role').eq('id', memberId).single();
  ok('Equipo no puede darse permisos', r2.data.role === 'member', roleChange.error?.message || '');
  const cab = evs.data.find((e) => e.id === 'cabildo');
  const memberEdit = await m.from('events').update({ time_cur: '11:00' }).eq('id', 'cabildo').select();
  ok('Equipo no puede cambiar fechas', (memberEdit.data || []).length === 0);
  const nd = structuredClone(cab.dates); nd[0].cur = '2026-12-10';
  const ownerEdit = await owner.from('events').update({ dates: nd, time_cur: '10:00' }).eq('id', 'cabildo').select().single();
  ok('Coordinación cambia fecha y hora', !ownerEdit.error && ownerEdit.data.dates[0].cur === '2026-12-10');
  const { replaceInDocxXml } = await import('./fechas.mjs');
  const zip = await JSZip.loadAsync(await dl.data.arrayBuffer());
  const xml = await zip.file('word/document.xml').async('string');
  const [out, n] = replaceInDocxXml(xml, ownerEdit.data);
  ok('El Word sale con la fecha y el programa recorridos', n > 5 && out.includes('jueves 10 de diciembre de 2026') && out.includes('10:00 – 10:20'), `${n} cambios`);
  zip.file('word/document.xml', out);
  const regen = await zip.generateAsync({ type: 'nodebuffer' });
  const z2 = await JSZip.loadAsync(regen);
  ok('El Word regenerado abre y conserva sus partes', !!z2.file('word/header1.xml') && !!z2.file('word/styles.xml') && Object.keys(z2.files).length === Object.keys(zip.files).length);
  await owner.from('events').update({ dates: cab.dates, time_cur: cab.time_orig }).eq('id', 'cabildo');

  // ---------- subir y aprobar
  const p = `usuarios/${memberId}/prueba-${stamp}.txt`;
  const up = await m.storage.from('documentos').upload(p, new Blob(['prueba']), { contentType: 'text/plain' });
  ok('Equipo sube a su carpeta', !up.error, up.error?.message || '');
  const upBad = await m.storage.from('documentos').upload(`oficial/hack-${stamp}.txt`, new Blob(['x']), { contentType: 'text/plain' });
  ok('Equipo no puede subir a la carpeta oficial', !!upBad.error);
  const ins = await m.from('documents').insert({ title: 'Documento de prueba', kind: 'otro', event_id: 'posada', path: p, file_name: 'prueba.txt', mime: 'text/plain', size: 6, status: 'pending', uploaded_by: memberId }).select().single();
  ok('El documento queda en revisión', !ins.error && ins.data.status === 'pending', ins.error?.message || '');
  const selfOk = await m.from('documents').update({ status: 'approved' }).eq('id', ins.data.id).select();
  ok('Equipo no puede aprobar su propio documento', (selfOk.data || []).length === 0);
  const sneaky = await m.from('documents').insert({ title: 'x', kind: 'otro', path: p, file_name: 'x', status: 'approved', uploaded_by: memberId });
  ok('Equipo no puede publicar sin revisión', !!sneaky.error);
  const seeP = await owner.from('documents').select('id').eq('status', 'pending');
  ok('Coordinación ve lo pendiente', (seeP.data || []).some((d) => d.id === ins.data.id));
  const apD = await owner.from('documents').update({ status: 'approved', reviewed_by: ownerId, reviewed_at: new Date().toISOString() }).eq('id', ins.data.id);
  ok('Coordinación aprueba el documento', !apD.error);

  // ---------- notas
  const note = await m.from('notes').insert({ event_id: 'posada', body: 'Nota de prueba', author: memberId }).select().single();
  ok('Equipo deja una nota', !note.error, note.error?.message || '');
  const done = await owner.from('notes').update({ status: 'done', resolved_by: ownerId, resolved_at: new Date().toISOString() }).eq('id', note.data.id);
  ok('Coordinación resuelve la nota', !done.error);

  // ---------- bitácora
  await m.from('activity').insert({ actor: memberId, action: 'entrada', target: 'prueba' });
  const fake = await m.from('activity').insert({ actor: ownerId, action: 'entrada', target: 'suplantación' });
  ok('Nadie puede registrar movimientos a nombre de otro', !!fake.error);
  const actOwner = await owner.from('activity').select('*').order('created_at', { ascending: false }).limit(50);
  const acts = new Set((actOwner.data || []).map((a) => a.action));
  ok('La bitácora registra entradas, fechas, documentos, notas y aprobaciones', ['entrada', 'fecha_cambiada', 'documento_subido', 'documento_approved', 'nota_creada', 'nota_done', 'usuario_active'].every((a) => acts.has(a)), [...acts].join(', '));
  const actMember = await m.from('activity').select('actor');
  ok('Equipo solo ve sus propios movimientos', (actMember.data || []).every((a) => a.actor === memberId));

  // ---------- recuperar contraseña
  const t1 = Date.now() - 5000;
  const rp = await client().auth.resetPasswordForEmail(memberEmail);
  ok('Pedir recuperación', !rp.error, rp.error?.message || '');
  const mail2 = await codeFor(memberEmail, t1, 'recuperar');
  ok('Llega el código de recuperación', !!mail2.code, mail2.subject || '');
  const rc = client();
  const vr = await rc.auth.verifyOtp({ email: memberEmail, token: mail2.code, type: 'recovery' });
  ok('El código de recuperación abre sesión', !vr.error, vr.error?.message || '');
  const np = await rc.auth.updateUser({ password: CLAVES[2] });
  ok('Se guarda la contraseña nueva', !np.error, np.error?.message || '');
  const li = await client().auth.signInWithPassword({ email: memberEmail, password: CLAVES[2] });
  ok('Entra con la contraseña nueva', !li.error);
  const old = await client().auth.signInWithPassword({ email: memberEmail, password: CLAVES[1] });
  ok('La contraseña anterior ya no sirve', !!old.error);
} catch (e) {
  ok('Error inesperado', false, e.message);
} finally {
  // ---------- limpieza
  if (memberId) {
    const { data: objs } = await admin.storage.from('documentos').list(`usuarios/${memberId}`);
    if (objs?.length) await admin.storage.from('documentos').remove(objs.map((o) => `usuarios/${memberId}/${o.name}`));
    await admin.from('documents').delete().eq('uploaded_by', memberId);
    await admin.from('notes').delete().eq('author', memberId);
    await admin.from('activity').delete().eq('actor', memberId);
  }
  if (ownerId) { await admin.from('activity').delete().eq('actor', ownerId); await admin.from('documents').update({ reviewed_by: null }).eq('reviewed_by', ownerId); await admin.from('notes').update({ resolved_by: null }).eq('resolved_by', ownerId); await admin.from('events').update({ updated_by: null }).eq('updated_by', ownerId); }
  await admin.from('activity').delete().is('actor', null);
  for (const id of [memberId, ownerId].filter(Boolean)) {
    await admin.from('profiles').update({ role: 'member' }).eq('id', id).then(() => {}, () => {});
    const del = await admin.auth.admin.deleteUser(id);
    if (del.error) console.log('limpieza', del.error.message);
  }
  const fails = results.filter((r) => r[0] !== 'OK ');
  console.log(`\nRESUMEN ${results.length - fails.length}/${results.length} correctas`);
}
