# Kawah CRM — Spec: Centro de ayuda dentro del CRM, "¿Cómo lo hago?" (v0.8)

Dec 12, 2026 · @Juan David Rpo

Complementa a [spec-kawah-crm.md](spec-kawah-crm.md) y a [spec-fase1-ventas-y-marketing.md](spec-fase1-ventas-y-marketing.md). Usa las mismas etiquetas: **\[C\]** confirmado por el propietario, **\[S\]** supuesto o propuesta pendiente de validar.

## 1. Resumen

La ayuda para los clientes vive **dentro del CRM**, en una sección del menú principal llamada **"¿Cómo lo hago?"**, y no en Notion ni en un sitio aparte \[C\]. Explica para qué sirve Kawah CRM y cómo sacarle provecho, con **muchos gráficos y poca lectura** \[C\], para que cada empresa se autogestione.

Cada página puede llevar al usuario a la pantalla real del CRM con un clic ("Ir a Configuración → Marca"), y cada pantalla del CRM tiene un ícono **?** que abre su página de ayuda \[C para los enlaces; S para el ícono\].

| Decisión | Origen |
| --- | --- |
| La ayuda vive dentro del CRM, en el menú principal | \[C\] |
| Gráficos primero (Mermaid), poco texto | \[C\] |
| Enlaces desde la ayuda a las pantallas del CRM | \[C\] |
| Nombre del menú "¿Cómo lo hago?" | \[C\] |
| Dependencias `react-markdown`, `remark-gfm`, `mermaid` y `yaml` (lector del encabezado, en lugar de `gray-matter`, que depende de Node) | \[C\] |
| Contenido en Markdown dentro del repositorio, en el mismo cambio que modifica la pantalla | \[S\] |
| Notion y el sitio público quedan descartados por ahora; una landing pública para vender el CRM es otro proyecto | \[S\] |

## 2. Por qué dentro del CRM

| Ventaja | Por qué importa |
| --- | --- |
| Está donde se necesita | El usuario no sale del CRM ni busca otro enlace |
| Lleva a la acción | "Ir a Marca" abre la pantalla exacta, no una captura |
| Siempre al día | La página cambia en el mismo commit que la pantalla |
| Se adapta al rol | Muestra primero lo del rol de quien la lee |
| Sin costo ni despliegue aparte | Sale con cada versión del CRM |

Limitación aceptada: solo la ve quien tiene usuario. Un prospecto que todavía no es cliente no puede leerla; para eso servirá la landing pública, cuando se haga.

## 3. Usuarios

Todos los roles de la empresa: administrador, gerente, vendedor, asistente y soporte \[C\]. El superadministrador la ve igual que un administrador.

## 4. Flujos

### H1. Entrar a la ayuda

```mermaid
flowchart LR
  M["Menú: ¿Cómo lo hago?"] --> I["Inicio de la ayuda"]
  I --> R["Tu rol primero"]
  I --> E["Empieza en 30 minutos"]
  I --> V["Recetas para vender más"]
  I --> P["Cada pantalla en 1 minuto"]
  I --> Q["Preguntas rápidas"]
  R & E & V & P & Q --> A["Página de ayuda"]
  A -->|"Ir a la pantalla"| C["Pantalla real del CRM"]
```

1. El menú principal tiene **"¿Cómo lo hago?"**, al final, con un ícono de ayuda, visible para todos los roles.
2. La página de inicio de la ayuda muestra:
   - un buscador;
   - la tarjeta **"Si eres …"** del rol del usuario, destacada;
   - **Empieza en 30 minutos**, solo para el administrador;
   - las secciones de la tabla del punto 5.
3. Cada página sigue la plantilla única: **para qué sirve → gráfico → 3 pasos → GIF opcional → consejo de experto → siguiente paso**.

### H2. De la ayuda a la acción

1. Los enlaces dentro del contenido pueden ir a:
   - **otra página de ayuda:** `/ayuda/recompra`;
   - **una pantalla del CRM:** `/campanas`, `/configuracion?tab=marca`;
   - **un enlace externo:** se abre en otra pestaña.
2. Los enlaces a pantallas se ven como botones de acción, por ejemplo **"Ir a Configuración → Marca →"**.
3. Si el rol del usuario no puede entrar a esa pantalla, el botón no lleva a ningún lado y aparece el texto "Esto lo hace el administrador" \[S\].

### H3. De la pantalla a la ayuda (ayuda en contexto)

1. El encabezado de cada pantalla principal tiene un ícono **?** que abre su página: Hoy, Leads, Oportunidades, Cuentas, Casos, Campañas, Reportes, Importar / Exportar y cada pestaña de Configuración \[S\].
2. Los mensajes que bloquean un envío enlazan a su explicación. Por ejemplo, "Esta persona no ha autorizado mensajes publicitarios" lleva a **"Cómo pedir la autorización"** \[S\].

### H5. Videos cortos de la interfaz (H-08) \[C\]

Decisiones del 13 de diciembre de 2026: los videos se guardan en **Supabase**, y Claude los graba automáticamente con una **empresa de demostración** en DEV.

```mermaid
flowchart LR
  S["🌱 seed-demo.mjs<br/>Café Demo en DEV<br/>datos inventados"] --> R["🎬 record-videos.mjs<br/>Playwright recorre el CRM<br/>con el usuario demo"]
  R --> F["🎞️ ffmpeg<br/>recorta y comprime<br/>WebM + MP4"]
  F --> U["☁️ Supabase Storage<br/>ayuda-videos (público)"]
  U --> H["❓ ¿Cómo lo hago?<br/>se reproduce en bucle<br/>al llegar a esa parte"]
```

| Tema | Decisión |
| --- | --- |
| Almacenamiento | Bucket público `ayuda-videos` en Supabase Storage (migración 19). Lectura pública; nadie sube desde el CRM, solo con la llave de servicio. Máximo 5 MB por archivo \[C\] |
| Formato | Video corto en bucle sin sonido, en vez de GIF: WebM y MP4 (H.264), 8 a 20 segundos, 1280 × 800, meta menos de 1,5 MB por clip, con una portada PNG (el ffmpeg disponible no trae WebP). Resultado: 90 a 200 KB por clip \[S\] |
| Datos | Empresa **Café Demo (Kawah)** con datos inventados y correos `@example.com`. Usuarios demo: administrador, vendedor y asistente \[C\] |
| Cómo se crea la demo | Script `scripts/demo/seed-demo.mjs`, no una migración: así la demo nunca llega a PROD y la contraseña no queda en el repositorio (va en `.env.demo.local`, ignorado por git). Se niega a correr fuera de DEV o local. Idempotente: borra y vuelve a crear la empresa con fechas relativas a hoy \[C, con ajuste de Claude\] |
| Grabación | Script `scripts/demo/record-videos.mjs` con Playwright: inicia sesión con el usuario demo, hace cada recorrido y graba. Al cambiar una pantalla se regraban todos con un comando \[S\] |
| En las guías | Bloque ` ```kawah-video ` con el nombre del clip donde hoy dice 🎬. Se descarga solo al llegar a esa parte de la página; si la persona pidió reducir el movimiento en su sistema, no se reproduce solo y muestra un botón de reproducir \[S\] |

**Clips (12):**

| Clip | Guía |
| --- | --- |
| `hoy-whatsapp`: de Hoy a WhatsApp y "Sí, se envió" | Si eres vendedor, Tu día en Hoy |
| `hoy-equipo-confirmar`: confirmar una cita de mañana | Si eres asistente |
| `registrar-autorizacion` | Autorizaciones |
| `convertir-lead` | Leads |
| `ganar-y-recompra`: mover a Ganada y programar la recompra | Que vuelvan a comprar, Oportunidades |
| `segmento-vista-previa` | Si eres gerente, Tu primera campaña |
| `campana-activar-y-cola` | Tu primera campaña, Campañas |
| `formulario-web` | Llena tu CRM, Empieza en 30 minutos |
| `marca-completar` | Empieza en 30 minutos |
| `recordatorios-configurar` | Si eres administrador |
| `importar-csv` | Importar / Exportar |
| `reportes-lunes` | Mide qué funciona |

**Estado (13 dic.):** los 12 clips están grabados y subidos a DEV. Comandos en `scripts/demo/README.md`. La grabación encontró tres errores reales del CRM, ya corregidos: importar CSV y otras 9 llamadas a Supabase fallaban en ejecución, Reportes quedaba en blanco con datos semanales, y los campos de Marca no tenían etiqueta accesible.

### H4. Empieza en 30 minutos con avance real (P1)

La checklist del administrador marca sola los pasos que ya están hechos \[S\]:

| Paso | Se marca cuando |
| --- | --- |
| Tu marca | La marca mínima está completa (RF-56) |
| Tu equipo | Hay más de un usuario activo |
| Tus plantillas | Alguna plantilla se editó después de crearse |
| Tus clientes | Hay al menos 10 leads o cuentas |
| Tu formulario web | Hay un formulario activo |
| Tu primer WhatsApp | Hay al menos una actividad de WhatsApp |

## 5. Contenido

| Sección | Páginas | Estado |
| --- | --- | --- |
| Inicio | 1 | Escrita (semana 1, `docs/ayuda/00-inicio.md`) |
| Empieza en 30 minutos | 1 | Escrita |
| Si eres… (administrador, gerente, vendedor, asistente) | 4 | Escritas |
| Si eres soporte | 1 | Escrita (A4) |
| Recetas para vender más | 8 | Escritas (entrega A3) |
| Cada pantalla en 1 minuto | 9 | Escritas (A4): Hoy, Leads, Oportunidades, Cuentas, Casos, Campañas, Reportes, Importar / Exportar y Configuración |
| Datos y permisos (Ley 1581, autorizaciones, quién ve qué) | 2 | "Autorizaciones" (A2) y "Quién ve qué" (A4) escritas |
| Preguntas rápidas | 1, con 12 preguntas | Escrita (A4) |

Las 8 recetas:
1. No pierdas ningún lead.
2. Tu día en "Hoy".
3. Cierra más propuestas.
4. Que tus clientes vuelvan a comprar.
5. Tu primera campaña de WhatsApp.
6. Llena tu CRM.
7. Cumple la ley sin complicarte.
8. Mide qué funciona.

### Formato de cada página \[S\]

Un archivo Markdown por página, con datos al inicio:

```markdown
---
slug: recompra
title: Que tus clientes vuelvan a comprar
section: recetas          # inicio | arranque | roles | recetas | pantallas | permisos | preguntas
roles: [admin, manager, sales, assistant]   # quién la ve en listas; todos pueden abrirla
order: 4
keywords: [recompra, recomendación, volver a comprar, tóner]
screens: [/cuentas, /oportunidades]         # pantallas cuyo ícono ? lleva aquí
---
```

- Los gráficos van en bloques ` ```mermaid `.
- Los botones de acción se escriben como enlaces normales a rutas del CRM: `[Ir a Configuración → Marca](/configuracion?tab=marca)`.
- Las llamadas usan la misma convención de la semana 1: `> 💡` consejo, `> ⚠️` atención, `> 🎬` video.

## 6. Requisitos funcionales

| ID | Requisito | Prioridad | Origen |
| --- | --- | --- | --- |
| H-01 | Entrada "¿Cómo lo hago?" en el menú principal para todos los roles, con rutas `/ayuda` y `/ayuda/:slug` | P0 | \[C\] |
| H-02 | Mostrar páginas Markdown del repositorio con tablas, listas, llamadas y gráficos Mermaid | P0 | \[C\] |
| H-03 | Enlaces internos: a páginas de ayuda y a pantallas del CRM, como botones de acción; a una pantalla sin permiso, sin enlace y con el aviso | P0 | \[C\] |
| H-04 | Inicio de la ayuda con buscador por título y palabras clave, y el rol del usuario primero | P0 | \[S\] |
| H-05 | Ícono ? en el encabezado de las pantallas principales que abre su página | P1 | \[S\] |
| H-06 | Mensajes de bloqueo de envío con enlace a su explicación | P1 | \[S\] |
| H-07 | Checklist "Empieza en 30 minutos" que se marca sola con los datos de la empresa | P1 | \[S\] |
| H-08 | Videos cortos en bucle por página, guardados en Supabase Storage y cargados solo cuando se ven (sección 4, H5) | P1 | \[C\] |
| H-09 | Página "Novedades" con los cambios del mes | P2 | \[S\] |

## 7. Requisitos no funcionales \[S\]

- **Velocidad:** la ayuda se carga aparte, solo al abrirla. La librería de gráficos (Mermaid, pesada) se descarga únicamente en páginas que tienen gráficos, para no hacer más lento el resto del CRM. La meta de menos de 2 segundos aplica también aquí.
- **Diseño:** los gráficos usan los colores de Kawah (Petróleo y Grafito, sin degradados) y se ven bien en modo claro y oscuro. La ayuda debe verse bien en el celular.
- **Accesibilidad:** cada gráfico tiene un título que leen los lectores de pantalla, y los 3 pasos en texto repiten lo esencial del gráfico.
- **Seguridad:** el contenido es del repositorio, no lo escriben los usuarios. Aun así, el Markdown se muestra sin HTML libre y Mermaid corre en modo estricto.
- **Datos:** la ayuda no guarda nada en la base de datos. La checklist (H-07) solo lee datos que el administrador ya puede ver.

## 8. Diseño técnico \[S\]

- **Ubicación del código:** una funcionalidad nueva, `src/features/help/`, con:
  - `content/*.md` (los archivos de la semana 1 ya se movieron desde `docs/ayuda/`);
  - un índice generado al compilar, con título, sección, roles y palabras clave;
  - `routes/HelpHomePage.tsx`, `routes/HelpArticlePage.tsx` y `components/MermaidDiagram.tsx`;
  - `screen-help.ts`, que relaciona cada ruta del CRM con su página.
- **Carga del contenido:** Vite lee los Markdown al compilar (`import.meta.glob` con `?raw`), sin llamadas al servidor.
- **Dependencias nuevas**, que requieren aprobación según los lineamientos de frontend:

| Dependencia | Para qué | Alternativa descartada |
| --- | --- | --- |
| `react-markdown` + `remark-gfm` | Mostrar Markdown con tablas y casillas, sin HTML libre | Escribir un intérprete propio |
| `mermaid` | Dibujar los gráficos, cargada solo en la ayuda | Imágenes SVG generadas a mano: se desactualizan |
| `gray-matter` o equivalente | Leer los datos al inicio de cada archivo | Escribir los datos en un JSON aparte |

- **Pruebas:**
  - el índice, el buscador y el filtro por rol;
  - los enlaces internos según los permisos;
  - una prueba que falle si alguna página tiene un gráfico Mermaid inválido o un enlace a una ruta que no existe;
  - en `screen-help.ts`, que cada pantalla con ícono ? apunte a una página existente.

## 9. Mantenimiento

- Se agrega a `AGENTS.md`: **todo cambio que modifica una pantalla actualiza su página de ayuda en el mismo PR** \[S\].
- Cada mes, las preguntas más repetidas a soporte se convierten en páginas o en preguntas rápidas.

## 10. Entregas

| Entrega | Contenido | Requisitos | Estimado |
| --- | --- | --- | --- |
| **A1. Base** | Menú, rutas, mostrar Markdown y Mermaid, inicio con buscador y rol primero, enlaces a pantallas; contenido de la semana 1 | H-01 a H-04 | 2 a 3 días |
| **A2. Ayuda en contexto** | Ícono ? en las pantallas y enlaces desde los mensajes de bloqueo | H-05, H-06 | 1 día |
| **A3. Recetas** | Las 8 recetas con sus gráficos | — | 2 días |
| **A4. Completar** | Pantallas, Datos y permisos, Preguntas rápidas, página de soporte y checklist con avance real | H-07 | 2 a 3 días |
| **V1. Base de videos** | Bucket, empresa demo, componente de video en las guías | H-08 | 1 día |
| **V2. Grabación** | Script de Playwright, los 12 clips, subida y enlaces en las guías | H-08 | 2 días |
| **Después** | Novedades | H-09 | Por definir |

### Notas de implementación: entrega A2

- [S] El ícono **?** está en la barra superior del CRM (no en cada pantalla): lleva a `/ayuda/para?ruta=…` y la ayuda, que se carga aparte, elige la guía según la pantalla, su pestaña y el rol. Sin guía propia, abre el inicio de la ayuda. Así el contenido de la ayuda no entra al paquete principal.
- [S] Los mensajes de bloqueo de envío (botón de WhatsApp, cola de campañas, recordatorios de "Hoy" y activación de campañas) enlazan a la guía **Autorizaciones: por qué no me deja enviar**.
- [C] Vacío corregido de la entrega 1B: no había forma de registrar en el CRM una autorización de WhatsApp publicitario dada de palabra, por WhatsApp o por escrito. Se agrega **Registrar autorización** en los contactos de la cuenta y en la lista de leads, con confirmación y registro de autor y fecha en el historial. La lista de leads gana también el botón de WhatsApp.

### Notas de implementación: entrega A4

- [S] El ícono **?** abre ahora la guía de la pantalla ("Cada pantalla en 1 minuto"); las guías por rol ya no están ligadas a pantallas, salvo Hoy → Equipo, que sigue llevando a "Si eres asistente". Una prueba exige que cada pantalla principal tenga su guía.
- [S] La checklist de "Empieza en 30 minutos" se marca sola (H-07). En el contenido se inserta con un bloque ` ```kawah-checklist `. Revisa: marca mínima completa, más de un usuario activo, alguna plantilla editada más de 1 minuto después de crearse, al menos 10 leads o cuentas, un formulario activo y al menos un WhatsApp registrado.
- Total al cierre de la A4: 27 guías y 44 gráficos, todos validados en `npm test`.

### Notas de implementación: guías solo para Kawah

- [C] Las guías con `platformOnly: true` en el encabezado solo existen para el superadministrador de plataforma: no salen en listas, búsqueda, ícono **?** ni enlaces para nadie más, y abrirlas por URL muestra "No encontramos esta guía". Sección "Para Kawah (superadministrador)".
- Primera guía: **Plataforma: crear y administrar empresas** (crear tenants con su enlace de invitación, suspender o reactivar, solicitar acceso de soporte). El botón "Ir a Plataforma" solo se habilita para el superadministrador.

## 11. Métricas de éxito \[S\]

| Métrica | Meta inicial |
| --- | --- |
| Empresas piloto que completan "Empieza en 30 minutos" en su primera semana | 3 de 3 |
| Preguntas a soporte por empresa en el piloto | Menos cada semana (línea base en la semana 1) |
| Páginas con gráfico | 100 % de las recetas y de las páginas de roles |

## 12. Preguntas abiertas

- [ ] Bloqueo relacionado con la ayuda: hoy una empresa no puede invitar a sus usuarios desde el CRM (los crea Kawah desde Supabase). La página "Empieza en 30 minutos" lo explica así mientras se construye la invitación por correo (pendiente del spec principal).
