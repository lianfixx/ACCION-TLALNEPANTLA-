import Link from 'next/link';
import { redirect } from 'next/navigation';
import PanMark from '@/app/PanMark';
import { getStaffIdentity } from '@/lib/staff-auth';
import { emailHasPanelRole } from '@/lib/authz';
import SecondFactorSetup from './SecondFactorSetup';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Segundo factor', robots: { index: false, follow: false, noarchive: true } };

export default async function SecondFactorPage() {
  const user = await getStaffIdentity();
  if (!user) redirect('/admin/ingresar');
  const panel = await emailHasPanelRole(user.email, Boolean(user.selfRegistered));
  const next = panel ? '/admin' : '/cuenta';
  return <main className="staff-access-shell" id="main-content"><section className="staff-access-card">
    <Link href="/" className="staff-brand" aria-label="Volver al inicio"><PanMark className="aj-header-logo" /><span>Acción Política Juvenil<small>Tlalnepantla</small></span></Link>
    <h1>Segundo factor</h1>
    {user.secondFactorAt
      ? <><p>Tu segundo factor ya está activo. Cada vez que entres te pediremos el código de tu app.</p><Link className="button button-primary" href={next}>Continuar</Link></>
      : <><p>{panel ? 'Para entrar al panel, además de tu contraseña, te pediremos un código de 6 dígitos que cambia cada 30 segundos en tu teléfono.' : 'Además de tu contraseña, te pediremos un código de 6 dígitos que cambia cada 30 segundos en tu teléfono.'}</p>
        <SecondFactorSetup accountId={user.accountId} next={next} /></>}
  </section></main>;
}
