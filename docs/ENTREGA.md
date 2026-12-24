# Guía de entrega

Para quien reciba este proyecto, sea otra persona que programe u otra IA. Corte del 24 de diciembre de 2026. Este repositorio es público, así que aquí solo hay código y materiales que se pueden ver.

## 1. Qué hay aquí

| Pieza | Código | Dónde está publicada | Dónde viven sus datos |
|---|---|---|---|
| Sitio público y administración | `app/`, `lib/`, `worker/`, `db/`, `drizzle/`, `public/` | Worker `accion-juvenil-tlalnepantla` de Cloudflare, https://acciontlalnepantla.site | D1 `apj-tlalnepantla` y R2 `apj-tlalnepantla-privado` |
| Portal interno La ruta | `la-ruta/` | Pages `ruta-apj`, https://ruta.acciontlalnepantla.site | Supabase, proyecto de La ruta |
| Panel privado de Emi | `panel/` | Claude | La base del propio panel |
| Revisión diaria | `.github/workflows/revision-diaria.yml` | GitHub Actions | Abre un aviso en Issues si algo falla |
| Eventos, comunicación e identidad | `.agents/skills/accion-tlalnepantla/`, `public/documentos/` | En la skill y en el sitio | Aquí |

La asociación que Emi constituye es otra organización, con su propio repositorio privado. No se mezclan bases, archivos, cuentas ni dominio.

## 2. Empezar

Node 22.13 o posterior, en Linux o en macOS con las herramientas GNU (`flock`, `timeout`).

```bash
git clone https://github.com/lianfixx/ACCION-TLALNEPANTLA- && cd ACCION-TLALNEPANTLA-
sh ia/instalar.sh            # activa los frenos de git, una vez por copia
npm ci
npm test                     # compila el sitio y corre sus 235 pruebas
npm run lint && npm run typecheck
npm run dev                  # abre el sitio en local
```

La ruta y el panel tienen sus pasos en `la-ruta/README.md` y `panel/README.md`.

## 3. Publicar

Publicar siempre requiere el sí de Emi, y después se comprueba en la dirección real.

Con las variables `APJ_*` y las dos `CLOUDFLARE_*` de `.env.example` cargadas en la terminal.

```bash
npm ci && npm run build
npx wrangler d1 migrations apply "$APJ_D1_DATABASE_NAME" --remote --config dist/server/wrangler.json   # solo si hay migraciones nuevas
npx wrangler deploy --config dist/server/wrangler.json
```

La historia completa del alojamiento está en `docs/migracion-cloudflare.md`.

La convocatoria Enlaces está en pausa por decisión de Emi. Esa pausa vive en `lib/enlaces.ts` y no se quita sin él.

## 4. Accesos que hay que dar

Aquí no hay ninguna contraseña ni llave. Quien reciba el proyecto necesita que Emi lo invite a cada servicio, con su propio correo.

| Servicio | Para qué |
|---|---|
| GitHub | Escribir en este repositorio |
| Cloudflare | Worker, Pages, D1, R2, Turnstile y el DNS del dominio. La cuenta tiene otros proyectos de Emi, así que conviene limitar el permiso |
| Supabase | Base, cuentas y archivos de La ruta |
| Resend | Correos del sitio y del portal |
| Alibaba Cloud | El dominio, que vence el 19 de octubre de 2027 |

Los nombres de las variables están en `.env.example` y en `la-ruta/.env.example`. El valor de un secreto ya cargado no se puede leer de vuelta en Cloudflare. Si se pierde, se genera otro.

## 5. Lo que no está aquí, y por qué

- Llaves, contraseñas y enlaces de activación.
- Registros, expedientes, identificaciones y cuentas. Están solo en D1, R2 y Supabase. Sus respaldos van a un lugar privado, nunca a GitHub.
- El Plan de Trabajo y los oficios e invitaciones de La ruta, porque traen nombres de personas. Están en el portal.
- Lo que Emi escribe en su panel.
- `dist/`, `node_modules/` y `la-ruta/public/app.js`. Se generan.

## 6. Seguir con otra IA

Vale igual para Claude, ChatGPT, Codex, Gemini o cualquier otra. Orden de lectura.

1. `AGENTS.md`, lo que Emi pide siempre.
2. `ia/REGLAS.md` e `ia/PROTOCOLO.md`, lo prohibido, lo que necesita su sí y cómo se registra cada cambio.
3. `.agents/skills/accion-tlalnepantla/SKILL.md` y `references/estado-fuentes.md`, qué está decidido, publicado y pendiente.
4. Las últimas entradas de `CHANGELOG.md`.

Para pasar un encargo están `ia/plantillas/PETICION.md` y `ia/plantillas/ENTREGA.md`. Una IA sin acceso a GitHub puede trabajar con el ZIP del repositorio y termina con un «Registro pendiente para el repositorio».
