import { getRuntimeEnv } from './runtime-env';
import { SITE_NAME } from './site';
import { qrSvg } from './vendor/qrcode';

// Segundo factor con app de autenticación (TOTP, RFC 6238: SHA-1, 6 dígitos, 30 s, ±1 paso).
// La semilla se guarda cifrada con una llave derivada de RATE_LIMIT_SECRET; los códigos de respaldo, solo como SHA-256.
// Si RATE_LIMIT_SECRET cambia, las semillas guardadas dejan de servir y cada cuenta tiene que activarlo de nuevo.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP = 30_000;
/** Columnas que se vacían al quitar el segundo factor (restablecer, revocar o cambiar de teléfono). */
export const CLEAR_SECOND_FACTOR = 'second_factor_secret = NULL, second_factor_at = NULL, second_factor_step = NULL, second_factor_recovery = NULL, second_factor_pending = NULL, second_factor_pending_until = NULL';
export const PENDING_LIFETIME = 10 * 60 * 1000;

export type SecondFactorRow = {
  id: string; email: string; username: string | null;
  second_factor_secret: string | null; second_factor_at: number | null; second_factor_step: number | null;
  second_factor_recovery: string | null; second_factor_pending: string | null; second_factor_pending_until: number | null;
};

export function base32(bytes: Uint8Array) {
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
export function debase32(text: string) {
  const clean = text.toUpperCase().replace(/[^A-Z2-7]/g, ''), out: number[] = [];
  let bits = 0, value = 0;
  for (const char of clean) { value = (value << 5) | ALPHABET.indexOf(char); bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}

export async function totp(secret: string, step: number) {
  const key = await crypto.subtle.importKey('raw', debase32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const counter = new Uint8Array(8); let n = step;
  for (let i = 7; i >= 0; i--) { counter[i] = n & 255; n = Math.floor(n / 256); }
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter));
  const offset = mac[19] & 15;
  const number = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(number % 1_000_000).padStart(6, '0');
}

const encoder = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0));
async function cipherKey() {
  const secret = getRuntimeEnv().RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) throw new Error('second-factor-key');
  const base = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: encoder.encode('apj-segundo-factor'), info: encoder.encode('semilla-v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function sealSecret(secret: string, accountId: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(accountId) }, await cipherKey(), encoder.encode(secret)));
  return `v1.${b64(iv)}.${b64(data)}`;
}
export async function openSecret(sealed: string | null, accountId: string) {
  const parts = sealed?.split('.') ?? [];
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(parts[1]), additionalData: encoder.encode(accountId) }, await cipherKey(), unb64(parts[2]))); }
  catch { return null; }
}

export const newSecret = () => base32(crypto.getRandomValues(new Uint8Array(20)));
export function authenticatorUri(secret: string, account: string) {
  const issuer = encodeURIComponent(SITE_NAME);
  return `otpauth://totp/${issuer}:${encodeURIComponent(account)}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}
export const authenticatorQr = (uri: string) => qrSvg(uri);

const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
async function digest(text: string) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)))); }
/** Acepta mayúsculas, espacios y guiones, y 0, 1 u 8 en lugar de o, l o b. */
export const normalizeRecovery = (code: string) => code.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/8/g, 'b').replace(/[^a-z2-7]/g, '');
export async function recoveryCodes() {
  const codes = Array.from({ length: 10 }, () => base32(crypto.getRandomValues(new Uint8Array(7))).slice(0, 10).toLowerCase()).map(c => `${c.slice(0, 5)}-${c.slice(5)}`);
  return { codes, hashes: JSON.stringify(await Promise.all(codes.map(c => digest(normalizeRecovery(c))))) };
}

function same(a: string, b: string) { let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }

/** Código de 6 dígitos para una semilla que todavía no se guarda (alta). */
export async function matchesSecret(secret: string, code: unknown) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code.replace(/\s/g, ''))) return null;
  const value = code.replace(/\s/g, ''), now = Math.floor(Date.now() / STEP);
  for (const step of [now - 1, now, now + 1]) if (same(await totp(secret, step), value)) return step;
  return null;
}

/** Comprueba el código de la app o un código de respaldo y lo gasta en la misma operación. */
export async function spendSecondFactor(row: SecondFactorRow, code: unknown): Promise<null | { kind: 'app' } | { kind: 'recovery'; left: number }> {
  if (typeof code !== 'string' || code.length > 40 || !row.second_factor_at) return null;
  const db = getRuntimeEnv().DB!;
  if (/^\s*\d{3}\s?\d{3}\s*$/.test(code)) {
    const secret = await openSecret(row.second_factor_secret, row.id);
    const step = secret ? await matchesSecret(secret, code) : null;
    if (step === null || (row.second_factor_step !== null && step <= row.second_factor_step)) return null;
    const used = await db.prepare('UPDATE staff_accounts SET second_factor_step=? WHERE id=? AND second_factor_at IS NOT NULL AND (second_factor_step IS NULL OR second_factor_step<?)').bind(step, row.id, step).run();
    return used.meta.changes ? { kind: 'app' } : null;
  }
  const normalized = normalizeRecovery(code);
  if (normalized.length !== 10) return null;
  const hash = await digest(normalized), list: string[] = JSON.parse(row.second_factor_recovery || '[]');
  if (!list.includes(hash)) return null;
  const rest = JSON.stringify(list.filter(h => h !== hash));
  const used = await db.prepare('UPDATE staff_accounts SET second_factor_recovery=? WHERE id=? AND second_factor_recovery=?').bind(rest, row.id, row.second_factor_recovery).run();
  return used.meta.changes ? { kind: 'recovery', left: list.length - 1 } : null;
}

export const recoveryLeft = (row: Pick<SecondFactorRow, 'second_factor_recovery'>) => (JSON.parse(row.second_factor_recovery || '[]') as string[]).length;

/** Estado para la pantalla de la cuenta: si está activo, desde cuándo y cuántos códigos de respaldo quedan. */
export async function secondFactorStatus(accountId: string) {
  const row = await getRuntimeEnv().DB?.prepare('SELECT second_factor_at,second_factor_recovery FROM staff_accounts WHERE id=?').bind(accountId).first<Pick<SecondFactorRow, 'second_factor_at' | 'second_factor_recovery'>>();
  return { active: Boolean(row?.second_factor_at), since: row?.second_factor_at ?? null, recoveryLeft: row ? recoveryLeft(row) : 0 };
}
