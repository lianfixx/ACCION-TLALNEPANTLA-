// Crea dos cuentas de prueba en la base real para revisar la interfaz. Bórralas al terminar. Las contraseñas son al azar y solo salen en la terminal.
import { randomUUID } from 'node:crypto';
import { entorno } from '../entorno.mjs';
import { createClient } from '@supabase/supabase-js';
const env = entorno();
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const clave = 'Prueba-' + randomUUID();
const r = await admin.auth.admin.createUser({ email: 'revision-ui@example.com', password: clave, email_confirm: true, user_metadata: { name: 'Revisión Interfaz' } });
await admin.from('profiles').update({ role: 'owner', status: 'active' }).eq('id', r.data.user.id);
const m = await admin.auth.admin.createUser({ email: 'revision-equipo@example.com', password: clave, email_confirm: true, user_metadata: { name: 'Ana Prueba' } });
console.log('revision-ui@example.com y revision-equipo@example.com, contraseña', clave); console.log('ok', r.error?.message || '', m.error?.message || '');
