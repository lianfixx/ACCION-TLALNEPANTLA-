'use client';
import Link from 'next/link';
import {useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import type {StaffAccountView} from '@/lib/staff-accounts';
import DraftForm from './DraftForm';
import VersionedForm from './VersionedForm';

const roleLabels:Record<string,string>={participant:'Participación',admin:'Administración',editor:'Edición',moderator:'Moderación'};
function RoleOptions(){return <><option value="participant">Solo su solicitud de incorporación</option><option value="editor">Agenda y publicaciones</option><option value="moderator">Moderación de opiniones</option><option value="admin">Incorporaciones y administración general</option></>;}
function PasswordFields(){return <><label>Contraseña<input type="password" name="password" autoComplete="new-password" minLength={15} maxLength={128} required/></label><label>Repite la contraseña<input type="password" name="confirmation" autoComplete="new-password" minLength={15} maxLength={128} required/></label><p className="staff-help">Entre 15 y 128 caracteres. Puedes usar una frase de varias palabras.</p></>;}
type SecondFactor={active:boolean;recoveryLeft:number;panel:boolean};
/** Estado del segundo factor de la propia cuenta, con códigos de respaldo nuevos y cambio de teléfono. */
function SecondFactorSection({accountId,state}:{accountId:string;state:SecondFactor}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[codes,setCodes]=useState<string[]|null>(null);
 async function run(event:FormEvent<HTMLFormElement>,action:'recovery'|'remove'){
  event.preventDefault();if(busy)return;const form=event.currentTarget;
  if(action==='remove'&&!window.confirm(state.panel?'Vas a quitar el segundo factor de este teléfono y activarlo en el nuevo. ¿Continuar?':'¿Quitar el segundo factor de tu cuenta?'))return;
  setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/admin/segundo-factor',{method:'POST',headers:{'Content-Type':'application/json','X-Expected-Account-Id':accountId},body:JSON.stringify({action,code:String(new FormData(form).get('code')??'')})});
   const data=await response.json() as {error?:string;message?:string;codes?:string[];redirect?:string|null};
   if(!response.ok){setMessage(data.error??'No pudimos guardar el cambio.');return;}
   form.reset();
   if(data.codes){setCodes(data.codes);setMessage('Tus códigos de respaldo anteriores ya no sirven. Guarda estos.');return;}
   if(data.redirect){location.assign(data.redirect);return;}
   setMessage(data.message??'Cambio guardado.');location.reload();
  }catch{setMessage('No pudimos conectar. Inténtalo de nuevo.');}
  finally{setBusy(false);}
 }
 const codeField=<label>Código de tu app o uno de respaldo<input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={24} required/></label>;
 return <section className="staff-settings-section"><h2>Segundo factor</h2>
  {state.active?<>
   <p>Activo. Al entrar te pedimos el código de tu app de autenticación. Te {state.recoveryLeft===1?'queda 1 código':`quedan ${state.recoveryLeft} códigos`} de respaldo.</p>
   {codes&&<ul className="second-factor-codes">{codes.map(code=><li key={code}><code>{code}</code></li>)}</ul>}
   <details><summary>Códigos de respaldo nuevos</summary><form className="staff-form" onSubmit={e=>run(e,'recovery')}>{codeField}<button className="button button-secondary" disabled={busy}>Crear códigos nuevos</button></form></details>
   <details><summary>{state.panel?'Cambiar de teléfono':'Quitar el segundo factor'}</summary><form className="staff-form" onSubmit={e=>run(e,'remove')}>{codeField}<p className="staff-help">{state.panel?'Después escaneas un código nuevo con el otro teléfono antes de volver al panel.':'Podrás activarlo de nuevo cuando quieras.'}</p><button className="button button-secondary" disabled={busy}>{state.panel?'Cambiar de teléfono':'Quitar'}</button></form></details>
  </>:<><p>{state.panel?'Falta activarlo. Es obligatorio para entrar al panel.':'Además de tu contraseña, puedes pedir un código de tu teléfono al entrar.'}</p><Link className="button button-secondary" href="/admin/segundo-factor">Activar el segundo factor</Link></>}
  <div className="staff-feedback" role="status" aria-live="polite">{message}</div>
 </section>;
}
export default function AccountSettings({accountId,email,username,owner,accounts,collection,secondFactor}:{accountId:string;email:string;username?:string|null;owner:boolean;accounts:StaffAccountView[];collection?:{q:string;total:number;pages:number;page:number};secondFactor?:SecondFactor}){
 const router=useRouter(),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[ownerPassword,setOwnerPassword]=useState('');
 async function change(action:string,body:Record<string,unknown>){
  if(busy)return false;
  if(body.password!==undefined&&body.password!==body.confirmation){setMessage('Las contraseñas no coinciden.');return false;}
  setBusy(true);setMessage('');
  try{const response=await fetch(`/api/admin/access/${action}`,{method:'POST',headers:{'Content-Type':'application/json','X-Expected-Account-Id':accountId},body:JSON.stringify(body)}),data=await response.json() as {error?:string;message?:string};setMessage(data.error??data.message??'Cambio guardado.');if(response.ok||response.status===409)router.refresh();return response.ok;}
  catch{setMessage('No pudimos guardar. Lo que escribiste sigue aquí.');return false;}
  finally{setBusy(false);}
 }
 async function ownPassword(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget;if(await change('password',Object.fromEntries(new FormData(form))))form.reset();}
 async function create(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget;if(await change('create',{...Object.fromEntries(new FormData(form)),currentPassword:ownerPassword}))form.reset();}
 async function edit(event:FormEvent<HTMLFormElement>,account:StaffAccountView,action:'reset'|'role'|'create'){
  event.preventDefault();const form=event.currentTarget;
  const result=await change(action,{...Object.fromEntries(new FormData(form)),email:account.email,name:account.name,expectedAccountUpdatedAt:account.accountUpdatedAt,expectedRoleUpdatedAt:account.roleUpdatedAt,currentPassword:ownerPassword});
  if(result)form.reset();return result;
 }
 async function revoke(account:StaffAccountView){if(!window.confirm(`¿Revocar el acceso de ${account.name}? Sus sesiones se cerrarán.`))return;await change('revoke',{email:account.email,expectedAccountUpdatedAt:account.accountUpdatedAt,expectedRoleUpdatedAt:account.roleUpdatedAt,currentPassword:ownerPassword});}
 return <div className="staff-settings">
  <section className="staff-settings-section"><h2>Tu contraseña</h2><p>Tu usuario es {username||email}.</p><DraftForm className="staff-form" onSubmit={ownPassword}><label>Contraseña actual<input type="password" name="currentPassword" autoComplete="current-password" required maxLength={128}/></label><PasswordFields/><button className="button button-primary" disabled={busy}>{busy?'Guardando…':'Guardar contraseña'}</button></DraftForm><Link href="/admin/recuperar" className="staff-home-link">Olvidé mi contraseña</Link></section>
  <div className="staff-feedback" role="status" aria-live="polite">{message}</div>
  {secondFactor&&<SecondFactorSection accountId={accountId} state={secondFactor}/>}
  {owner&&<section className="staff-settings-section"><h2>Usuarios y permisos</h2><p>Crea cada usuario y su contraseña. Elige si podrá administrar el sitio o únicamente presentar y consultar su solicitud.</p>
   <label className="staff-owner-confirmation">Tu contraseña para confirmar los cambios<input type="password" value={ownerPassword} onChange={e=>setOwnerPassword(e.target.value)} autoComplete="current-password" maxLength={128}/></label>
   <details className="staff-add"><summary>Crear una cuenta</summary><DraftForm className="staff-form" onSubmit={create}><label>Nombre completo<input name="name" required maxLength={120}/></label><label>Usuario<input name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={40} pattern={'[a-zA-Z0-9][a-zA-Z0-9._\\-]{2,39}'} required/></label><label>Correo de la persona<input name="email" type="email" autoComplete="off" required maxLength={254}/></label><PasswordFields/><label>Permisos<select name="role" defaultValue="participant"><RoleOptions/></select></label><button className="button button-primary" disabled={busy}>Crear cuenta</button></DraftForm></details>
   {collection&&<div className="admin-collection-controls"><form action="/admin/cuenta" method="get"><label className="admin-field">Buscar una cuenta<input type="search" name="q" defaultValue={collection.q} maxLength={120}/></label><button className="button button-secondary">Buscar</button></form><nav aria-label="Páginas de cuentas"><span>{collection.total} {collection.total===1?'cuenta':'cuentas'} · página {collection.page} de {collection.pages}</span><div>{collection.page>1&&<Link href={`/admin/cuenta?${new URLSearchParams({q:collection.q,page:String(collection.page-1)})}`}>Anterior</Link>}{collection.page<collection.pages&&<Link href={`/admin/cuenta?${new URLSearchParams({q:collection.q,page:String(collection.page+1)})}`}>Siguiente</Link>}</div></nav></div>}
   <div className="staff-account-list">{accounts.filter(a=>a.email!==email).map(account=>{
    const inactive=Boolean(account.disabledAt)||!account.hasPassword;
    const role=account.role&&account.roleRevokedAt===null?account.role:'participant';
    const record={...account,updatedAt:JSON.stringify([account.accountUpdatedAt,account.roleUpdatedAt])};
    return <article key={account.email}><div><h3>{account.name}</h3><p>{account.username||account.email}</p><small>{inactive?'Sin acceso activo':'Cuenta activa'} · {roleLabels[role]}</small></div><div className="staff-account-actions">
     {inactive?<details><summary>Activar cuenta</summary><VersionedForm record={record} onSubmit={(e,a)=>edit(e,a,'create')}>{snapshot=><><label>Usuario<input name="username" defaultValue={snapshot.username??''} minLength={3} maxLength={40} pattern={'[a-zA-Z0-9][a-zA-Z0-9._\\-]{2,39}'} required/></label><PasswordFields/><label>Permisos<select name="role" defaultValue={role}><RoleOptions/></select></label><button className="button button-secondary" disabled={busy}>Activar con esta contraseña</button></>}</VersionedForm></details>:<>
      <details><summary>Cambiar permisos</summary><VersionedForm record={record} onSubmit={(e,a)=>edit(e,a,'role')}>{()=> <><label>Permisos<select name="role" defaultValue={role}><RoleOptions/></select></label><button className="button button-secondary" disabled={busy}>Guardar permisos</button></>}</VersionedForm></details>
      <details><summary>Restablecer contraseña</summary><p className="staff-help">También quita su segundo factor, por si perdió el teléfono. Lo activa de nuevo al entrar.</p><VersionedForm record={record} onSubmit={(e,a)=>edit(e,a,'reset')}>{()=> <><PasswordFields/><button className="button button-secondary" disabled={busy}>Restablecer contraseña</button></>}</VersionedForm></details>
      <button className="staff-revoke" disabled={busy} onClick={()=>revoke(account)}>Revocar acceso</button>
     </>}
    </div></article>;
   })}</div>
  </section>}
 </div>;
}
