import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkerFixture} from './helpers/worker-fixture.mjs';
import {ownerConfig,ownerPassword,cookieOf,enrollSecondFactor,totpNow,accountVersions} from './helpers/owner-account.mjs';

const path=a=>`/api/admin/access/${a}`,token='c'.repeat(64);
const login=(f,username,password,code)=>f.call(path('login'),'POST',{username,password,...(code===undefined?{}:{code})},null);
const sf=(f,cookie,body)=>f.call('/api/admin/segundo-factor','POST',body,null,{cookie});

test('the panel requires the second factor and the code is asked on every sign-in',async()=>{
 const f=await createWorkerFixture(ownerConfig);try{
  const activated=await f.call(path('activate'),'POST',{token,username:'owner',password:ownerPassword},null);
  assert.equal(activated.status,200);assert.equal((await activated.clone().json()).redirect,'/admin/segundo-factor');
  const pending=cookieOf(activated);
  // Without the second factor the session sees no panel data and cannot change anything.
  assert.equal((await f.call('/api/admin/settings','PATCH',{},null,{cookie:pending})).status,403);
  const home=await f.call('/admin','GET',undefined,null,{cookie:pending});assert.equal(home.status,307);assert.match(home.headers.get('location'),/\/admin\/segundo-factor$/);
  const setupPage=await f.call('/admin/segundo-factor','GET',undefined,null,{cookie:pending});assert.match(await setupPage.text(),/Segundo factor/);
  // A wrong code does not activate it, and the seed is stored encrypted.
  const prepared=await (await sf(f,pending,{action:'prepare'})).json();assert.match(prepared.uri,/^otpauth:\/\/totp\//);assert.match(prepared.qr,/^<svg/);
  const stored=f.db.prepare('SELECT second_factor_pending FROM staff_accounts').get().second_factor_pending;assert.match(stored,/^v1\./);assert.ok(!stored.includes(prepared.secret.replace(/\s/g,'')));
  assert.equal((await sf(f,pending,{action:'enable',code:'000000'===totpNow(prepared.secret)?'111111':'000000'})).status,400);
  const enabled=await sf(f,pending,{action:'enable',code:totpNow(prepared.secret)});assert.equal(enabled.status,200);
  const {codes}=await enabled.json();assert.equal(codes.length,10);
  const account=f.db.prepare('SELECT * FROM staff_accounts').get();assert.ok(account.second_factor_at);assert.ok(!account.second_factor_recovery.includes(codes[0]));
  // The session that activated it keeps working.
  assert.equal((await f.call('/admin','GET',undefined,null,{cookie:pending})).status,200);
  // Password alone is no longer enough.
  const noCode=await login(f,'owner',ownerPassword);assert.equal(noCode.status,401);assert.equal((await noCode.json()).needCode,true);assert.equal(noCode.headers.get('set-cookie'),null);
  assert.equal((await login(f,'owner','incorrecta y bastante larga',totpNow(prepared.secret))).status,401);
  const code=totpNow(prepared.secret,1);
  const ok=await login(f,'owner',ownerPassword,code);assert.equal(ok.status,200,await ok.clone().text());assert.equal((await ok.clone().json()).redirect,'/admin');
  assert.equal((await f.call('/admin','GET',undefined,null,{cookie:cookieOf(ok)})).status,200);
  // The same code cannot be used twice.
  assert.equal((await login(f,'owner',ownerPassword,code)).status,401);
  // A recovery code works once, however it is typed.
  const typed=codes[0].toUpperCase().replace(/o/gi,'0').replace(/l/gi,'1').replace('-',' ');
  assert.equal((await login(f,'owner',ownerPassword,typed)).status,200);
  assert.equal((await login(f,'owner',ownerPassword,codes[0])).status,401);
  const settings=await f.call('/admin/cuenta','GET',undefined,null,{cookie:cookieOf(ok)});assert.match(await settings.text(),/quedan 9 códigos(<!-- -->)? de respaldo/);
 }finally{f.close();}
});

test('changing phone and owner reset clear the second factor; participants may skip it',async()=>{
 const f=await createWorkerFixture(ownerConfig);try{
  const owner=cookieOf(await f.call(path('activate'),'POST',{token,username:'owner',password:ownerPassword},null));
  const {secret}=await enrollSecondFactor(f,owner);
  // Participant: no code asked, optional activation from their account page.
  assert.equal((await f.call(path('create'),'POST',{email:'person@example.test',username:'persona',name:'Persona',role:'participant',password:ownerPassword,currentPassword:ownerPassword},null,{cookie:owner})).status,200);
  const person=await login(f,'persona',ownerPassword);assert.equal(person.status,200);assert.equal((await person.clone().json()).redirect,'/mi-comision');
  assert.match(await (await f.call('/cuenta','GET',undefined,null,{cookie:cookieOf(person)})).text(),/Activar el segundo factor/);
  // Editor: the panel waits until they activate it.
  assert.equal((await f.call(path('create'),'POST',{email:'editor@example.test',username:'editora',name:'Editora',role:'editor',password:ownerPassword,currentPassword:ownerPassword},null,{cookie:owner})).status,200);
  const editor=await login(f,'editora',ownerPassword);assert.equal((await editor.clone().json()).redirect,'/admin/segundo-factor');
  const editorSecret=(await enrollSecondFactor(f,cookieOf(editor))).secret;
  assert.equal((await login(f,'editora',ownerPassword)).status,401);
  // The owner resets the editor's password, which also clears the lost phone.
  const reset=await f.call(path('reset'),'POST',{email:'editor@example.test',password:'contraseña nueva para la editora 44',confirmation:'contraseña nueva para la editora 44',currentPassword:ownerPassword,...accountVersions(f,'editor@example.test')},null,{cookie:owner});
  assert.equal(reset.status,200,await reset.clone().text());
  assert.equal(f.db.prepare("SELECT second_factor_at FROM staff_accounts WHERE email='editor@example.test'").get().second_factor_at,null);
  assert.equal((await (await login(f,'editora','contraseña nueva para la editora 44')).json()).redirect,'/admin/segundo-factor');
  assert.ok(editorSecret);
  // The owner changes phone: needs a current code, then must enroll again before the panel.
  assert.equal((await sf(f,owner,{action:'remove',code:'123'})).status,400);
  const removed=await sf(f,owner,{action:'remove',code:totpNow(secret,1)});assert.equal(removed.status,200);assert.equal((await removed.json()).redirect,'/admin/segundo-factor');
  assert.equal((await f.call('/api/admin/settings','PATCH',{},null,{cookie:owner})).status,403);
  await enrollSecondFactor(f,owner);
  assert.equal((await f.call('/admin','GET',undefined,null,{cookie:owner})).status,200);
 }finally{f.close();}
});
