# La ruta

Portal interno de Acción Política Juvenil Tlalnepantla, https://ruta.acciontlalnepantla.site. Guarda los eventos del Plan de Trabajo con sus documentos, fechas y notas. Cada Word se descarga con la fecha vigente, sin mover su formato.

Es independiente del sitio público. Tiene su propia base, sus cuentas y su publicación.

| Pieza | Aquí | Publicada |
|---|---|---|
| Página | `src/app.js`, `public/` | Cloudflare Pages, proyecto `ruta-apj` |
| Correos con código | `functions/api/send-email.js` | La misma publicación, en `/api/send-email` |
| Base, permisos y archivos | `supabase/esquema.sql` | Supabase, proyecto de La ruta |
| Correos y contenido inicial | `supabase/configura.mjs` | Se corre una vez al instalar |

## De dónde sale `src/app.js`

El archivo con el que se hizo la página nunca se guardó. El 24 de diciembre de 2026 se recuperó de lo publicado. Se restituyeron los nombres de sus funciones en español, se separó en secciones y la dirección y la llave pública pasaron a `.env`. Al compilarlo, el programa resultante es equivalente al publicado, comprobado estructura por estructura. De aquí en adelante este archivo es el original y se edita con normalidad. Los nombres cortos que quedan dentro de cada función vienen de esa recuperación.

## Trabajar en él

Node 22.13 o posterior.

```bash
cd la-ruta && npm ci
cp .env.example .env      # y escribir los valores; .env nunca se sube
npm run construye         # crea public/app.js
npx wrangler@4.131.1 pages dev public
```

## Publicar

Requiere el sí de Emi. Necesita `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` en la terminal.

```bash
npm run publica
```

El proyecto de Pages tiene dos secretos, `RESEND_API_KEY` y `SEND_EMAIL_HOOK_SECRET`. El segundo es el que Supabase da al configurar el gancho «Send Email» hacia `/api/send-email`.

## Instalarlo desde cero

1. Crear un proyecto de Supabase y llenar `.env`.
2. `node supabase/configura.mjs schema`, y después `node supabase/configura.mjs auth`.
3. Cargar los eventos y documentos con `node supabase/configura.mjs content`, que los toma de `supabase/contenido/`.
4. Cambiar la dirección de Supabase en `public/_headers`, publicar la página y configurar el gancho de correos.

`content` vuelve a escribir los textos de los eventos. No se corre sobre el portal publicado, porque borraría los cambios hechos ahí desde diciembre.

## Lo que no está aquí

`supabase/contenido/` no se sube porque este repositorio es público. Lleva `content.json` con el Plan de Trabajo y `docs/` con los formatos, oficios e invitaciones, que traen nombres de personas. Los originales están en el portal y con Emi.

`content.json` tiene una lista `events`. Cada evento lleva `id`, `position`, `kind`, `title`, `subtitle`, `summary`, `objective`, `audience`, `host`, `place`, `agenda`, `pending`, `dates` (con `orig` en AAAA-MM-DD), `time_orig` y `docs`, donde cada documento es `title`, `kind` y `file`.

## Pruebas

`pruebas/e2e.mjs` recorre cuentas, permisos, documentos, fechas, notas y recuperación. Crea y borra sus propias cuentas, manda correos de prueba por Resend y al final borra los movimientos sin autor de la bitácora. Conviene correrla en un proyecto de Supabase aparte y no en el publicado. `pruebas/fechas.mjs` trae aparte las reglas con las que se cambian las fechas de los Word, para probarlas sin navegador. Son las mismas de `src/app.js`, y si cambian se cambian en los dos.

## Si no deja entrar

El plan gratuito de Supabase pausa un proyecto tras una semana sin uso, y la portada sigue abriendo aunque la base esté dormida. Lo primero es revisar que el proyecto esté activo. La revisión diaria del repositorio avisa si pasa.
