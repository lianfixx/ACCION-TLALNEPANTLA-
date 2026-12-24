// Lee la-ruta/.env. Los valores nunca van al repositorio.
import fs from 'node:fs';
export function entorno() {
  const archivo = new URL('.env', import.meta.url);
  if (!fs.existsSync(archivo)) throw new Error('Falta la-ruta/.env. Copia .env.example y escribe los valores.');
  return Object.fromEntries(fs.readFileSync(archivo, 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
}
