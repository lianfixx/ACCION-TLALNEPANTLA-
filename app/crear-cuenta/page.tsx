import { enlacesState } from "@/lib/enlaces";
import Link from 'next/link';
import {membershipConfiguration} from '@/lib/membership';
import {signInPath} from '@/lib/account-paths';
import {isCommission} from '@/lib/commissions';
import Signup from './Signup';
import {headers} from 'next/headers';
import {registrationServices} from '@/lib/registration-verification';
export const dynamic='force-dynamic';
export const metadata={title:'Crear mi cuenta',description:'Crea tu cuenta para enviar tu solicitud a una comisión y ver su seguimiento.',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){const q=await searchParams;const enlaces=q.destino==='enlaces';const cfg=await membershipConfiguration();const state=await enlacesState();const open=cfg.enabled||state.paused||(enlaces&&state.phase==='open');const services=registrationServices();const nonce=(await headers()).get('x-nonce')??undefined;return <main className="staff-access-shell" id="main-content"><section className="staff-access-card"><Link href="/" className="text-link">Acción Política Juvenil Tlalnepantla</Link><h1>Crea tu cuenta</h1><p>Con ella podrás enviar tu solicitud y consultar el seguimiento.</p>{open&&services.ready?<Signup noticeToken={cfg.noticeToken} commission={isCommission(q.comision)?q.comision:''} destination={enlaces?'enlaces':''} siteKey={services.siteKey} nonce={nonce}/>:<p>El registro no está abierto en este momento.</p>}<Link href={signInPath(enlaces?'/cuenta/enlaces':isCommission(q.comision)?`/participacion?comision=${q.comision}#registro`:'/participacion#registro')}>Ya tengo una cuenta</Link></section></main>}
