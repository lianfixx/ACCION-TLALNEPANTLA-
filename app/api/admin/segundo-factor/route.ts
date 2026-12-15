import { emailHasPanelRole } from '@/lib/authz';
import { getRuntimeEnv } from '@/lib/runtime-env';
import { consumeRateLimit } from '@/lib/rate-limit';
import { getStaffIdentity } from '@/lib/staff-auth';
import { jsonBodyErrorResponse, matchesExpectedAccount, noStoreJson, readJsonBody, requestHasJsonContentType, requestIsSameOrigin } from '@/lib/security';
import { CLEAR_SECOND_FACTOR, PENDING_LIFETIME, authenticatorQr, authenticatorUri, matchesSecret, newSecret, openSecret, recoveryCodes, sealSecret, spendSecondFactor, type SecondFactorRow } from '@/lib/second-factor';

// Segundo factor de la cuenta con sesión abierta: preparar, activar, códigos de respaldo nuevos y quitarlo (cambiar de teléfono).
const reply = (error: string, status = 400) => noStoreJson({ error }, { status });
type Row = SecondFactorRow & { self_registered: number };

export async function POST(request: Request) {
  if (!requestHasJsonContentType(request)) return reply('Envía el formulario desde la página.', 415);
  if (!requestIsSameOrigin(request)) return reply('No pudimos comprobar el origen de la solicitud.', 403);
  let input: Record<string, unknown>;
  try { input = await readJsonBody(request, 2000); } catch (error) { return jsonBodyErrorResponse(error); }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return reply('Revisa los datos del formulario.');
  const db = getRuntimeEnv().DB, actor = await getStaffIdentity();
  if (!db) return reply('El servicio no está disponible. Inténtalo más tarde.', 503);
  if (!actor) return reply('Tu sesión terminó. Vuelve a entrar.', 401);
  if (!matchesExpectedAccount(request, actor.accountId)) return reply('La sesión corresponde a otra cuenta. Vuelve a entrar.', 412);
  const action = input.action;
  // Mostrar el QR cuesta poco; cada código que se comprueba cuenta contra el mismo límite que al entrar.
  if (!await consumeRateLimit(action === 'prepare' ? 'staff-second-factor-prepare' : 'staff-second-factor', actor.accountId, action === 'prepare' ? 30 : 10, 10 * 60_000)) return reply('Has realizado varios intentos. Espera unos minutos antes de volver a intentarlo.', 429);
  const row = await db.prepare('SELECT id,email,username,self_registered,second_factor_secret,second_factor_at,second_factor_step,second_factor_recovery,second_factor_pending,second_factor_pending_until FROM staff_accounts WHERE id=?').bind(actor.accountId).first<Row>();
  if (!row) return reply('Tu sesión terminó. Vuelve a entrar.', 401);
  const now = Date.now();
  try {
    if (action === 'prepare') {
      if (row.second_factor_at) return reply('Tu segundo factor ya está activo.', 409);
      const secret = newSecret(), uri = authenticatorUri(secret, row.username || row.email);
      await db.prepare('UPDATE staff_accounts SET second_factor_pending=?,second_factor_pending_until=? WHERE id=? AND second_factor_at IS NULL').bind(await sealSecret(secret, row.id), now + PENDING_LIFETIME, row.id).run();
      return noStoreJson({ secret: secret.match(/.{1,4}/g)!.join(' '), uri, qr: authenticatorQr(uri) });
    }
    if (action === 'enable') {
      if (row.second_factor_at) return reply('Tu segundo factor ya está activo.', 409);
      const seed = (row.second_factor_pending_until ?? 0) > now ? await openSecret(row.second_factor_pending, row.id) : null;
      if (!seed) return reply('El código QR venció. Actualiza la página para ver uno nuevo.', 410);
      const step = await matchesSecret(seed, input.code);
      if (step === null) return reply('El código no coincide. Escribe el que muestra ahora tu app, sin espacios.');
      const recovery = await recoveryCodes();
      const [updated] = await db.batch([
        db.prepare('UPDATE staff_accounts SET second_factor_secret = ?, second_factor_at = ?, second_factor_step = ?, second_factor_recovery = ?, second_factor_pending = NULL, second_factor_pending_until = NULL WHERE id = ? AND second_factor_at IS NULL AND second_factor_pending = ?').bind(row.second_factor_pending, now, step, recovery.hashes, row.id, row.second_factor_pending),
        // Esta sesión queda comprobada; las demás se cierran porque no pasaron por el código.
        db.prepare('UPDATE staff_sessions SET second_factor=1 WHERE token_hash=? AND EXISTS (SELECT 1 FROM staff_accounts WHERE id=? AND second_factor_at=?)').bind(actor.sessionHash, row.id, now),
        db.prepare('DELETE FROM staff_sessions WHERE account_id=? AND token_hash<>? AND EXISTS (SELECT 1 FROM staff_accounts WHERE id=? AND second_factor_at=?)').bind(row.id, actor.sessionHash, row.id, now),
        audit(row.email, 'staff.second_factor_enabled', row.id, now),
      ]);
      if (!updated.meta.changes) return reply('La cuenta cambió mientras activabas. Actualiza la página e inténtalo de nuevo.', 409);
      return noStoreJson({ codes: recovery.codes });
    }
    if (action === 'recovery' || action === 'remove') {
      if (!row.second_factor_at) return reply('Tu segundo factor no está activo.', 409);
      const used = await spendSecondFactor(row, input.code);
      if (!used) return reply('El código no coincide o ya se usó. Escribe el que muestra ahora tu app, o uno de tus códigos de respaldo.');
      if (action === 'recovery') {
        const recovery = await recoveryCodes();
        await db.batch([
          db.prepare('UPDATE staff_accounts SET second_factor_recovery=? WHERE id=? AND second_factor_at=?').bind(recovery.hashes, row.id, row.second_factor_at),
          audit(row.email, 'staff.second_factor_recovery_renewed', row.id, now),
        ]);
        return noStoreJson({ codes: recovery.codes });
      }
      await db.batch([
        db.prepare(`UPDATE staff_accounts SET ${CLEAR_SECOND_FACTOR} WHERE id=? AND second_factor_at=?`).bind(row.id, row.second_factor_at),
        db.prepare('UPDATE staff_sessions SET second_factor=0 WHERE account_id=?').bind(row.id),
        audit(row.email, 'staff.second_factor_removed', row.id, now),
      ]);
      // Quien entra al panel lo activa de nuevo con el teléfono nuevo antes de seguir.
      const panel = await emailHasPanelRole(row.email, Boolean(row.self_registered));
      return noStoreJson({ redirect: panel ? '/admin/segundo-factor' : null, message: panel ? '' : 'Quitaste el segundo factor. Puedes activarlo de nuevo cuando quieras.' });
    }
    return reply('Esta función no está disponible.', 404);
  } catch {
    return reply('No pudimos guardar el cambio. Inténtalo de nuevo.', 500);
  }
}

function audit(email: string, action: string, id: string, at: number) {
  return getRuntimeEnv().DB!.prepare("INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,created_at) VALUES(?,?,?,'staff_account',?,?)").bind(crypto.randomUUID(), email, action, id, at);
}
