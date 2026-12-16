import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkerFixture} from './helpers/worker-fixture.mjs';

// Pause of Enlaces APJ 2027 and of the commission registry (decision of Emi, 26-nov-2026).
// The production default is paused; these tests run without overriding it.
const realNow=Date.now;
const base={MEMBERSHIP_ENABLED:'0',MEMBERSHIP_RETENTION_DAYS:'90',MEMBERSHIP_NOTICE_APPROVED:'1',MEMBERSHIP_DIRECT_CONSENT:'1',DATA_CONTROLLER_REGIME:'private',DATA_CONTROLLER_NAME:'Responsable de prueba',DATA_CONTROLLER_ADDRESS:'Domicilio de prueba',ARCO_EMAIL:'privacy@example.test',RIGHTS_PROCEDURE:'Procedimiento de prueba aislada.',PRIVACY_NOTICE_VERSION:'registro-test',RATE_LIMIT_SECRET:'r'.repeat(40)};
const notice='La convocatoria Enlaces APJ 2027 y el registro a comisiones están en pausa. Las fechas que aparecen en las bases quedaron sin efecto. La convocatoria pasa a una asociación juvenil en constitución, que la abrirá el 6 de enero de 2027. Las postulaciones recibidas se conservan y nadie pierde su lugar. Te avisaremos por correo cuando haya novedades.';
const main=html=>html.slice(html.indexOf('<main'),html.indexOf('</main>')).replaceAll('<!-- -->','');
const bucket=()=>({files:new Map(),async put(k,v){this.files.set(k,v);return{};},async get(){return{body:new Response(new TextEncoder().encode('%PDF-1.4')).body};},async delete(){}});

async function fixture(){const at=Date.parse('2026-11-30T18:00:00Z');Date.now=()=>at;return createWorkerFixture({...base,BUCKET:bucket()});}
const done=f=>{f.close();Date.now=realNow;};

test('the pause closes every applicant write on the server and keeps what was saved',async()=>{const f=await fixture();try{
 f.seedAccount('ana@example.test');const id=f.db.prepare("SELECT id FROM staff_accounts WHERE email='ana@example.test'").get().id;
 const now=Date.now();
 f.db.prepare("INSERT INTO enlaces_applications(id,account_id,cycle,track,commission,status,reference_code,notice_version,notice_snapshot,consent_at,submitted_at,motives_text,created_at,updated_at,retention_until) VALUES('e1',?,'2027','comision','gobierno','submitted','ENL27-PRUEBA01','enlaces-2027.1','{}',?,?,'Mis motivos guardados.',?,?,?)").run(id,now,now,now,now,now+100*86400000);
 for(const body of [{action:'start',consent:true,noticeToken:'x'},{action:'save',fields:{},expectedUpdatedAt:now},{action:'submit',fields:{},expectedUpdatedAt:now},{action:'withdraw',expectedUpdatedAt:now},{action:'delete-documents'},{action:'unpublish-name',expectedUpdatedAt:now}]){
  const r=await f.call('/api/enlaces','POST',body,'ana@example.test');assert.equal(r.status,409,body.action);assert.equal((await r.json()).error,notice);
 }
 const up=await f.callRaw('/api/enlaces/documentos?category=recommendation_letter',new TextEncoder().encode('%PDF-1.4 prueba'),'ana@example.test',{'content-type':'application/pdf'});assert.equal(up.status,409);assert.equal((await up.json()).error,notice);
 const row=f.db.prepare("SELECT status,motives_text,retention_until FROM enlaces_applications WHERE id='e1'").get();
 assert.deepEqual({...row},{status:'submitted',motives_text:'Mis motivos guardados.',retention_until:now+100*86400000},'nothing changes and nothing is deleted');
 const account=main(await(await f.call('/cuenta/enlaces','GET',undefined,'ana@example.test')).text());
 assert.ok(account.includes(notice));assert.match(account,/ENL27-PRUEBA01/);assert.match(account,/Mis motivos guardados\./);
 assert.doesNotMatch(account,/Retirar mi postulación|Guardar cambios|Enviar mi postulación|<textarea|<input/,'read only');
}finally{done(f);}});

test('the public page keeps the bases with the notice, without buttons, calendar or PDF',async()=>{const f=await fixture();try{
 f.db.prepare("INSERT INTO site_documents(slug,object_key,file_name,size_bytes,sha256,uploaded_at,uploaded_by) VALUES('convocatoria-enlaces-apj-2027','k','c.pdf',8,'a',1,'owner@example.test')").run();
 const html=main(await(await f.call('/enlaces','GET',undefined,null)).text());
 assert.ok(html.includes(notice));assert.match(html,/Objeto/);assert.match(html,/Disposiciones finales/);
 assert.doesNotMatch(html,/Postularme|Ya empecé mi postulación|Calendario|convocatoria-enlaces-apj-2027\.pdf|Recibimos postulaciones hasta/);
 assert.equal((await f.call('/archivos/convocatoria-enlaces-apj-2027.pdf','GET',undefined,null)).status,404,'the PDF is withdrawn from the public');
 const home=await(await f.call('/','GET',undefined,null)).text();assert.match(home,/href="\/enlaces"/,'the menu keeps the entry');assert.doesNotMatch(home,/Convocatoria abierta/);
 assert.doesNotMatch(main(await(await f.call('/comisiones','GET',undefined,null)).text()),/está abierta/);
 for(const path of ['/participacion']){assert.ok(main(await(await f.call(path,'GET',undefined,null)).text()).includes(notice),path);}
 assert.ok((await(await f.call('/mi-comision','GET',undefined,'ana@example.test')).text()).replaceAll('<!-- -->','').includes(notice),'/mi-comision');
 assert.equal((await f.call('/admin/enlaces','GET',undefined,'owner@example.test')).status,200,'administration still consults');
}finally{done(f);}});

test('the commission registry stays closed while creating an account remains available',async()=>{const f=await fixture();try{
 const html=(await(await f.call('/crear-cuenta','GET',undefined,null)).text()).replaceAll('\\"','"');
 const noticeToken=html.match(/"noticeToken":"([a-f0-9]{64})"/)?.[1];assert.ok(noticeToken,'the account form is still offered');
 const r=await f.call('/api/registro-cuenta','POST',{'cf-turnstile-response':'x',name:'Persona Nueva',email:'nueva@example.test',username:'nueva.persona',password:'Una frase privada para estas pruebas 82',adult:true,consent:true,noticeToken},null,{'CF-Connecting-IP':'192.0.2.50'});
 assert.equal(r.status,201,await r.clone().text());
 f.seedAccount('nueva2@example.test');
 const sent=await f.call('/api/incorporaciones','POST',{name:'Persona Nueva',commission:'gobierno',consent:true},'nueva2@example.test');assert.ok([400,409,503].includes(sent.status),'no new applications to commissions');
}finally{done(f);}});

test('the pause answers even without a session, so it can be checked from outside',async()=>{const f=await fixture();try{
 const r=await f.call('/api/enlaces','POST',{action:'start'},null);assert.equal(r.status,409);assert.equal((await r.json()).error,notice);
 const d=await f.callRaw('/api/enlaces/documentos?category=ine_front',new Uint8Array(10),null,{'content-type':'application/pdf'});assert.equal(d.status,409);
}finally{done(f);}});
