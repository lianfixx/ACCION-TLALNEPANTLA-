import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
export const ownerPassword='Cuenta solo para pruebas locales 938';
const token='c'.repeat(64);
export const ownerConfig={OWNER_ACCOUNT_EMAIL:'owner@example.test',OWNER_SETUP_HASH:createHash('sha256').update(token).digest('hex'),OWNER_SETUP_EXPIRES_AT:String(Date.now()+86400000),RATE_LIMIT_SECRET:'test-account-isolated-secret-'.repeat(3)};
export const cookieOf=r=>r.headers.get('set-cookie')?.split(';')[0];
export function totpNow(secret,offset=0){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',bits=[...secret.replace(/\s/g,'').toUpperCase()].map(c=>alphabet.indexOf(c).toString(2).padStart(5,'0')).join('');
  const key=Buffer.from(bits.match(/.{8}/g).map(b=>parseInt(b,2))),counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)+offset));
  const mac=createHmac('sha1',key).update(counter).digest(),o=mac[19]&15;
  return String((mac.readUInt32BE(o)&0x7fffffff)%1000000).padStart(6,'0');
}
/** Activa el segundo factor con la sesión dada, como lo haría la persona al escanear el QR. */
export async function enrollSecondFactor(f,cookie){
  const call=(body)=>f.fetchUrl('https://example.test/api/admin/segundo-factor',{method:'POST',headers:{origin:'https://example.test','content-type':'application/json',cookie},body:JSON.stringify(body)});
  const prepared=await call({action:'prepare'});assert.equal(prepared.status,200,await prepared.clone().text());
  const {secret}=await prepared.json();
  const enabled=await call({action:'enable',code:totpNow(secret)});assert.equal(enabled.status,200,await enabled.clone().text());
  const token=cookie.split('=')[1],hash=createHash('sha256').update(token).digest('hex');
  const {username}=f.db.prepare('SELECT a.username FROM staff_sessions s JOIN staff_accounts a ON a.id=s.account_id WHERE s.token_hash=?').get(hash);
  (f.secondFactors??=new Map()).set(username,secret);
  return {secret,codes:(await enabled.json()).codes};
}
/**
 * Entra con usuario y contraseña como lo haría la persona: escribe el código si su cuenta lo pide
 * y activa el segundo factor si el panel la manda a hacerlo. La prueba de que un código no se puede
 * repetir vive en second-factor.test.mjs; aquí se borra el último paso usado para entrar varias veces en 30 segundos.
 */
export async function panelLogin(f,username,password,extra={}){
  const stored=username.trim().toLowerCase();
  const send=(body)=>f.call('/api/admin/access/login','POST',{username,password,...extra,...body},null);
  let response=await send({});
  if(response.status===401&&(await response.clone().json()).needCode){
    const secret=f.secondFactors?.get(stored);assert.ok(secret,`no second factor recorded for ${stored}`);
    f.db.prepare('UPDATE staff_accounts SET second_factor_step=NULL WHERE username=?').run(stored);
    response=await send({code:totpNow(secret)});
  }
  if(response.status===200&&(await response.clone().json()).redirect==='/admin/segundo-factor')await enrollSecondFactor(f,cookieOf(response));
  return response;
}
export async function bootstrapOwner(f){const response=await f.call('/api/admin/access/activate','POST',{token,username:'owner',password:ownerPassword},null);assert.equal(response.status,200,await response.clone().text());const cookie=cookieOf(response);await enrollSecondFactor(f,cookie);return cookie;}
export function accountVersions(f,email){return{expectedAccountUpdatedAt:f.db.prepare('SELECT updated_at FROM staff_accounts WHERE email=?').get(email)?.updated_at??null,expectedRoleUpdatedAt:f.db.prepare('SELECT COALESCE(updated_at,created_at) n FROM user_roles WHERE email=?').get(email)?.n??null};}
