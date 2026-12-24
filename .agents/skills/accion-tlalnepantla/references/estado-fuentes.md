# Estado verificado y fuentes

## Corte de auditoría

- Corte del 24 de diciembre de 2026 (Claude, claude-opus-5-6). El código publicado del sitio es el mismo de este repositorio (commit `5a1cc16`; lo posterior son documentos y la revisión diaria). El código de La ruta ya está aquí, en `la-ruta/`. Nunca se había guardado su archivo de origen; se recuperó de lo publicado y al compilarlo da un programa equivalente. Sus permisos y tablas coinciden con los de producción. El programa del panel privado está en `panel/`, sin sus datos. Los documentos originales de La ruta no se suben porque este repositorio es público. La guía para entregarlo es `docs/ENTREGA.md`. Corrige el corte del 12 de noviembre en un punto, `.openai/hosting.json` sí está en el repositorio.

- Segundo corte del 21 de diciembre de 2026 (Claude, claude-opus-5-6). El portal La ruta cargaba su portada y no dejaba entrar, porque su base de Supabase se había pausado por falta de uso. Se reactivó ese día y sus servicios responden. En el portal, Enlaces y la toma de protesta quedaron sin efecto, la Posada como no realizada, el hospital para enero sin día y el Cabildo tentativo para la primera semana de febrero. Las precampañas locales van del 21 de enero al 12 de febrero de 2027 y las campañas del 29 de abril al 2 de junio, según el calendario del INE y del IEEM, así que el Cabildo con la Regidora cae dentro. Que la portada de un sitio responda 200 no prueba que su base funcione.

- Corte del 21 de diciembre de 2026 (Claude, claude-fable-5-2). La Posada del 19 no se llevó a cabo y la visita al hospital del 22 tampoco; Emi las pasa a enero de 2027. Plantea como primera actividad el 6 de enero, Día de Reyes; falta decidir si sale a nombre de APJ o de la asociación. APJ no recibió postulaciones de Enlaces, así que no hay datos que trasladar. El sitio público responde 200 en portada, enlaces, participación, agenda e ingreso del panel, y `/enlaces` muestra el aviso vigente.

- Corte del 16 de diciembre de 2026 (Claude, claude-fable-5-2). «Un día en el Cabildo» no se llevó a cabo el 3 de diciembre; Emi lo reprogramó para la primera semana de febrero de 2027, día por fijar. La Posada del 19 y la visita al hospital del 22 siguen por confirmar. El aviso de pausa de Enlaces dice que las fechas de las bases quedaron sin efecto y que la convocatoria pasa a una asociación juvenil en constitución, que la abre el 6 de enero de 2027; publicado como versión `7a7fe916` desde `5a1cc16`. El panel exige segundo factor desde el 15 de diciembre. Abierto: qué pasa con las postulaciones ya recibidas, porque pasarlas a la asociación es una transferencia de datos personales. La computadora en la nube desde la que se publica se quedó sin saldo ese día.

Actualización del **12 de noviembre de 2026** (Claude Code):

- El sitio publicado coincide con la v45 en las rutas revisadas; `/confirmar-correo` responde 404, así que la corrección de registro del 23-oct no está publicada.
- En la rama `claude/kind-davinci-64007v` se integró esa corrección y se construyó Enlaces APJ (`/enlaces`, postulación y cartas). Ver `docs/enlaces-apj.md`. Nada de esto está desplegado.
- `.openai/hosting.json` no está en el repositorio; compilar exige una copia local sin versionar.
- Decisión de Emi: migrar el alojamiento a su cuenta de Cloudflare. Plan en `docs/migracion-cloudflare.md`, sin ejecutar.
- «La ruta · Plan maestro y Formatos de Evento» (Drive, 5-nov-2026) es la ficha vigente de los eventos de diciembre a marzo; todo en estado de propuesta.

Corte anterior:

Estado observado el **3 de noviembre de 2026**:

- No existía una skill local o en el repositorio que reuniera eventos, comunicación, presentaciones, sitio, podcast, datos y formularios.
- El proyecto de ChatGPT se identificaba como **ACCIÓN NACIONAL TLALNEPANTLA**.
- El sitio **Acción Política Juvenil Tlalnepantla** estaba activo y público en Sites, versión 45.
- `https://acciontlalnepantla.site` y rutas públicas principales respondían; `/crear-cuenta` mostraba el registro disponible en esa consulta.
- El repositorio público `lianfixx/ACCION-TLALNEPANTLA-` contenía una importación de 283 archivos de la versión 45 y una sola confirmación histórica de importación. No contenía `SKILL.md`.
- El código incluía seis comisiones, agenda, publicaciones, registro, cuentas, panel, documentos, actividades, formularios, pruebas y PDFs de operación.
- La publicación de versión 45 figuraba como despliegue exitoso. Eso no acredita por sí solo cada flujo autenticado, correo, captcha, carga, respaldo o integración.

Estado observado el **15 de diciembre de 2026**, sin sustituir el corte anterior:

- `https://acciontlalnepantla.site/enlaces` dice que la convocatoria Enlaces APJ 2027 y el registro a comisiones están en pausa. El texto de las bases conserva el 6 y el 17 de diciembre.
- Lo publicado no está en `main`. La pausa quedó en la rama `claude/kind-davinci-64007v`, con último commit del 30 de noviembre. `main` va al 4 de noviembre.
- Por decisión de Emi del 23 y el 30 de noviembre, comisiones, registros, Enlaces y el programa La ruta pasan a la asociación en constitución, que tiene repositorio propio (`lianfixx/sitio-asociacion`). APJ se conserva activa. No mezclar requisitos ni datos entre ambos.
- El portal interno `https://ruta.acciontlalnepantla.site` responde. La rama `transfer-ruta` sigue en el remoto y solo Emi puede autorizar borrarla.
- Emi tiene un panel privado en Claude, `https://claude.ai/artifact/T7QbLnwUaphVxdr1kVajyb`. Desde el 21 de diciembre lleva solo lo de APJ, con cómo va, pendientes, accesos, material y personas. Al cerrar un encargo de APJ, actualizarlo.
- Las actividades que pasaron a la asociación se llevan solo en el espacio de ella, con sus fechas y documentos. La ruta conserva los documentos originales, y desde el 21 de diciembre esas actividades dicen «Pasó a Nepantla Joven» y ya no llevan fecha ahí. Solo sigue abierto el show de magia para todo público.
- Desde el 21 de diciembre hay una revisión diaria en GitHub, `.github/workflows/revision-diaria.yml`. Si algo no responde abre un aviso en Issues. GitHub apaga las revisiones programadas de un repositorio público tras 60 días sin cambios.

Este corte caduca. Revalida antes de afirmar que algo está “actualizado”, “funciona”, “está publicado” o “está confirmado”.

## Jerarquía de fuentes del proyecto

1. Instrucción actual del usuario y archivos aportados para el encargo.
2. Estado real del repositorio, despliegue, dominio y datos autorizados.
3. Documentación vigente dentro de `lianfixx/ACCION-TLALNEPANTLA-`, especialmente `AGENTS.md`, `README.md`, `docs/comisiones-operacion.md`, `docs/requisitos-activos.md` y documentos específicos del módulo.
4. Conversación **Recuperar código contexto reglas** del proyecto de ChatGPT.
5. Formato APJ-F01 y guías de comisión en `public/documentos`.
6. Materiales históricos de Cafecito Juvenil, Parlamento Juvenil, la presentación original y Voces 360.
7. Fuentes oficiales o académicas actuales para hechos externos.

Una fuente posterior y específica puede sustituir una anterior, pero registra la decisión y no borres el antecedente si explica un material histórico.

## Contradicciones conocidas

- La iniciativa universitaria se describió como independiente y apartidista; la identidad vigente del sitio está vinculada con Acción Nacional.
- Cafecito Juvenil usó un ajolote; la mascota vigente es un cacomixtle.
- Documentos históricos del evento contenían horarios diferentes.
- Auditorías antiguas describieron canales cerrados, acceso externo o estados previos que luego cambiaron.
- El repositorio importó el contenido de Sites, pero su commit de importación no es el mismo identificador del código fuente de Sites.

Resuelve estas contradicciones por encargo, fecha y evidencia. No elijas silenciosamente la versión que convenga al diseño.

## Comprobaciones mínimas por resultado

- **Documento**: contenido, formato, render, páginas y archivo editable.
- **Flyer**: datos, identidad, tamaños, contraste, permisos, enlace y QR.
- **Presentación**: narrativa, fuentes, notas, render de todas las diapositivas y exportación.
- **Sitio**: código, pruebas, build, despliegue terminal, URL y flujo real autorizado.
- **Podcast**: fuentes, derechos, audio, metadatos, publicación por plataforma y correcciones.
- **Datos/formularios**: aviso, validación, seguridad, acuse, almacenamiento, exportación y recepción real.
- **Evento**: autorización, confirmaciones, operación, asistencia, evidencias, resultados y pendientes.

## Actualización de la memoria operativa

Cuando el usuario cambie una regla o se confirme un hecho, actualiza la referencia específica y la fecha de corte. No conviertas una preferencia de una pieza en regla universal sin comprobar que el usuario la quiere para el sistema completo.
