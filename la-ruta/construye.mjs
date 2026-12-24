// Compila src/app.js en public/app.js. Uso: npm run construye
import { build } from 'esbuild';
import { entorno } from './entorno.mjs';
const env = entorno();
for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY']) if (!env[k]) throw new Error('Falta ' + k + ' en .env');
await build({
  entryPoints: ['src/app.js'], outfile: 'public/app.js', bundle: true, minify: true, format: 'esm',
  define: { __SUPABASE_URL__: JSON.stringify(env.SUPABASE_URL), __SUPABASE_ANON__: JSON.stringify(env.SUPABASE_ANON_KEY) },
});
console.log('public/app.js listo');
