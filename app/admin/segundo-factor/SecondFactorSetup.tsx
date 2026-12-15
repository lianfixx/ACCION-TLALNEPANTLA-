'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';

type Prepared = { secret: string; uri: string; qr: string };
export default function SecondFactorSetup({ accountId, next }: { accountId: string; next: string }) {
  const [prepared, setPrepared] = useState<Prepared | null>(null), [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [saved, setSaved] = useState(false);
  const started = useRef(false);
  async function call(body: Record<string, unknown>) {
    const response = await fetch('/api/admin/segundo-factor', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Expected-Account-Id': accountId }, body: JSON.stringify(body) });
    return { ok: response.ok, status: response.status, data: await response.json() as Partial<Prepared> & { error?: string; codes?: string[] } };
  }
  async function prepare() {
    setMessage('');
    try { const { ok, data } = await call({ action: 'prepare' }); if (ok && data.qr) setPrepared(data as Prepared); else setMessage(data.error ?? 'No pudimos preparar el código. Actualiza la página.'); }
    catch { setMessage('No pudimos conectar. Revisa tu conexión y actualiza la página.'); }
  }
  // El QR se pide una sola vez al abrir la página; prepare se vuelve a llamar solo si el código vence.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!started.current) { started.current = true; void prepare(); } }, []);
  async function enable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setMessage('');
    try {
      const { ok, status, data } = await call({ action: 'enable', code: String(new FormData(event.currentTarget).get('code') ?? '').replace(/\s/g, '') });
      if (ok && data.codes) setCodes(data.codes);
      else { setMessage(data.error ?? 'No pudimos activarlo. Inténtalo de nuevo.'); if (status === 410) void prepare(); }
    } catch { setMessage('No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.'); }
    finally { setBusy(false); }
  }
  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([`Códigos de respaldo\nCada uno sirve una sola vez si no tienes tu teléfono.\n\n${codes!.join('\n')}\n`], { type: 'text/plain' }));
    link.download = 'codigos-de-respaldo.txt'; link.click(); URL.revokeObjectURL(link.href);
  }
  if (codes) return <div className="staff-form">
    <p className="staff-feedback" role="status">Listo, tu segundo factor quedó activo.</p>
    <p>Guarda estos códigos de respaldo en un lugar seguro, fuera de tu teléfono. Cada uno sirve una sola vez para entrar si pierdes el teléfono.</p>
    <ul className="second-factor-codes">{codes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
    <button type="button" className="button button-secondary" onClick={download}>Descargar códigos</button>
    <label className="staff-check"><input type="checkbox" checked={saved} onChange={event => setSaved(event.target.checked)} />Ya los guardé</label>
    <button type="button" className="button button-primary" disabled={!saved} onClick={() => location.assign(next)}>Continuar</button>
  </div>;
  return <form className="staff-form" onSubmit={enable} aria-busy={busy}>
    <ol className="second-factor-steps">
      <li>Abre en tu teléfono una app de autenticación, como Google Authenticator, Microsoft Authenticator o 1Password.</li>
      <li>Agrega una cuenta y escanea este código.</li>
    </ol>
    <div className="second-factor-qr" aria-busy={!prepared}>{prepared ? <span dangerouslySetInnerHTML={{ __html: prepared.qr }} /> : <span>Preparando el código…</span>}</div>
    {prepared && <details><summary>No puedo escanearlo</summary><p>Escribe esta clave en tu app, como cuenta basada en tiempo.</p><p><code className="second-factor-secret">{prepared.secret}</code></p><p><a className="text-link" href={prepared.uri}>Abrir en una app de este dispositivo</a></p></details>}
    <label>Escribe el código de 6 dígitos que muestra la app<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required /></label>
    <button className="button button-primary" disabled={busy || !prepared}>{busy ? 'Comprobando…' : 'Activar'}</button>
    <p className="staff-feedback" role="status" aria-live="polite">{message}</p>
  </form>;
}
