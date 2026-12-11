# Kawah CRM — Spec fase 1: Vender más (v0.10)

Dec 10, 2026 · @Juan David Rpo

Complementa a [spec-kawah-crm.md](spec-kawah-crm.md) (v0.7). Aprobado por el propietario el 10 de diciembre de 2026; las decisiones están en la sección 12. Usa las mismas etiquetas: **\[C\]** confirmado por el propietario, **\[S\]** supuesto o propuesta pendiente de validar.

> **Decisión del 10 de diciembre de 2026 \[C\]:** campañas y WhatsApp asistido entran al PMV; el correo automático se aplazó ese mismo día a una fase posterior (con Resend). El spec principal pasó a v0.7 y sus no-objetivos se actualizaron.

## 1. Resumen

El objetivo de la fase 1 es uno: **que las empresas que usan el CRM vendan más** \[C\]. En un negocio pequeño, las ventas se pierden por tres razones, en este orden:

1. **No se hace el seguimiento.** El lead escribió, nadie volvió a llamar. La cotización se envió y nadie preguntó.
2. **No se vuelve a contactar a quien ya compró.** El cliente de hace 60 días no ha vuelto y nadie lo nota.
3. **No se aprovechan los momentos.** Cumpleaños, fin de garantía, temporada, producto nuevo.

Por eso la fase 1 no empieza por "enviar correos masivos". Empieza por **una pantalla de inicio que le dice a cada persona a quién contactar hoy y le deja hacerlo en un clic**, y luego agrega campañas y automatizaciones que alimentan esa misma pantalla.

Lo que se construye, en orden:

| Bloque | Qué resuelve | Origen |
| --- | --- | --- |
| A. Inicio "Hoy" (personal y del equipo) | La secretaria o el gerente ven todo lo programado para hoy en la empresa | \[C\] |
| B. Contactar en un clic por WhatsApp con plantillas | Enviar uno a uno sin copiar y pegar, y que quede registrado | \[C\] |
| C. Segmentos y campañas con cola de envío uno a uno | Crear una campaña, elegir a quién, y trabajarla persona por persona | \[C\] |
| D. Recordatorios por WhatsApp asistido: cumpleaños, citas de mañana, cotizaciones sin respuesta | Contactar en el momento justo sin que nadie tenga que acordarse | \[C\] |
| E. Medición: qué campaña produjo ventas | Saber qué funciona para repetirlo | \[S\] |
| G. Configuración de marca de cada empresa | Las plantillas usan los datos de la empresa; logo y colores se usarán en el correo, cuando llegue | \[C\] |
| F. Correo automático con Resend y WhatsApp automático (API oficial) | Envío sin intervención humana | \[C a futuro\] |

## 2. Diagnóstico: dónde está el CRM hoy (fin de fase 0)

| Ya existe | Falta para vender más |
| --- | --- |
| Leads, cuentas, contactos, oportunidades con pipeline y tablero | No hay fecha de nacimiento ni consentimiento de comunicaciones en contactos ni leads |
| Actividades (incluye WhatsApp manual) y tareas | Registrar un WhatsApp exige ir a WhatsApp, volver y escribir la actividad a mano |
| "Mi día": tareas de hoy y vencidas, casos, oportunidades sin actividad en 7 días | "Mi día" es solo personal; nadie ve la agenda de todo el equipo |
| Notificaciones internas | No hay envío de correo a clientes ni infraestructura de envío programado |
| Reportes estándar del embudo y de actividad | No se puede agrupar clientes (segmentos) ni medir el efecto de una acción comercial |
| Base para POS: vínculos, compras, resumen por cuenta | Las compras aún no fluyen; sin ellas no hay recompra ni recomendaciones reales |
| Importación CSV | Se puede usar para cargar bases de clientes de los pilotos, con su consentimiento |

Conclusión: el núcleo de registro está completo. Lo que falta es la parte **proactiva**: que el sistema diga a quién contactar y facilite contactarlo.

## 3. Principios de esta fase \[S\]

1. **Todo termina en una conversación registrada.** Cada envío (WhatsApp o correo) crea una actividad en la ficha del cliente. Si no queda registrado, no existe para los reportes.
2. **Uno a uno primero, automático después.** El envío asistido (un clic por persona) funciona desde el día uno, no tiene costo por mensaje y no arriesga el número de WhatsApp de la empresa.
3. **WhatsApp es el canal principal en Colombia; el correo es complementario.** El correo sirve para lo automático y lo formal (cumpleaños, recordatorios, cotizaciones); el WhatsApp para vender.
4. **Consentimiento antes que volumen.** Ley 1581 de 2012 (habeas data): solo se envía publicidad a quien la autorizó, y toda comunicación permite dejar de recibirla. El sistema lo hace cumplir, no lo deja a criterio del usuario.
5. **Simple.** Sin editores de flujos ni constructores visuales. Automatizaciones de una lista cerrada, con interruptor de encendido y apagado.

## 4. Usuarios y lo que hacen en esta fase

| Quién | Qué necesita | Origen |
| --- | --- | --- |
| Secretaria / asistente comercial | Al entrar, ver todas las actividades y tareas programadas para hoy en la empresa, de todos los responsables; llamar o escribir en nombre del equipo; reprogramar | \[C\] |
| Vendedor | Su lista de hoy: seguimientos, leads nuevos sin contacto, cola de la campaña asignada | \[S\] |
| Gerente / administrador | Crear campañas y plantillas, encender automatizaciones, ver resultados | \[S\] |
| Cliente final (persona que recibe) | Mensajes pertinentes y poder darse de baja | \[S\] |

**Rol asistente \[C\]:** se crea el rol "asistente" para la secretaria o asistente comercial. Ve la agenda y los registros de toda la empresa, registra actividades, envía por WhatsApp, crea, reprograma y reasigna tareas; no ve reportes, no exporta, no administra usuarios ni configura campañas o automatizaciones. Edita leads, cuentas y contactos, pero no crea ni mueve oportunidades; al convertir un lead crea cuenta y contacto sin oportunidad (opción A, decisión del 10 de diciembre de 2026) \[C\]. Se suma a la matriz de permisos del spec principal.

## 5. Flujos

### F7. Inicio "Hoy"

1. Al entrar, la página de inicio es "Hoy". Tiene dos pestañas: **Mío** (lo que hoy es "Mi día") y **Equipo** (solo para quien ve toda la empresa o para el rol asistente).
2. "Equipo" muestra, agrupado por hora y luego por responsable: tareas que vencen hoy, tareas vencidas, reuniones y demostraciones agendadas, cumpleaños del día, envíos pendientes de campañas asignados para hoy y leads nuevos sin primer contacto (con el contador de la hora hábil).
3. Cada fila tiene acciones en un clic: **WhatsApp**, **Llamar** (enlace `tel:`), **Correo**, **Hecho**, **Reprogramar** (mañana, en 3 días, próxima semana, fecha), **Reasignar**.
4. Arriba, una franja de números del día: pendientes, hechas, vencidas, leads sin contacto. Sin gráficos.
5. Filtros: responsable, tipo, equipo.

### F8. Enviar por WhatsApp en un clic

1. Desde cualquier lead, contacto, fila de "Hoy" o cola de campaña, el usuario pulsa **WhatsApp**.
2. Elige una plantilla (o ninguna). El sistema rellena las variables: `{nombre}`, `{empresa}`, `{vendedor}`, `{producto}`, `{fecha_ultima_compra}`, etc.
3. Ve el texto final, lo puede editar y pulsa **Abrir WhatsApp**. Se abre `https://wa.me/57XXXXXXXXXX?text=...` (WhatsApp Web en computador, la app en celular).
4. Al volver al CRM, un aviso pregunta: **¿Se envió?** Sí / No / Respondió. Con "Sí" se crea la actividad tipo WhatsApp con el texto enviado, ligada al registro y, si aplica, a la campaña. Esto también cuenta como primer contacto del lead (regla ya existente).
5. Si el contacto no tiene teléfono válido o no autorizó publicidad y la plantilla es de tipo publicitario, el botón se desactiva con el motivo.

El CRM no confirma que el mensaje se entregó: depende de que el usuario responda el aviso. Es la limitación aceptada del envío asistido.

### F9. Campaña con cola uno a uno

1. El gerente crea una campaña: nombre, objetivo (texto), canal (WhatsApp asistido; el correo llega en una fase posterior), plantilla, segmento, responsables, fechas de inicio y fin, meta (ej. 10 demostraciones).
2. Al activarla, el sistema "congela" el segmento en una lista de destinatarios. Por defecto toda la lista queda a cargo de un solo responsable (quien crea la campaña o quien elija), porque las empresas pequeñas tienen equipos de 1 a 3 personas \[C\]. Opcional, si es sencillo: repartir por dueño del registro o en partes iguales entre varios responsables \[C, prioridad baja\].
3. Cada responsable ve su **cola**: una persona a la vez, con su contexto (última actividad, última compra, oportunidades abiertas) y los botones Enviar, Saltar, No contactar.
4. Por cada destinatario se guarda el estado: pendiente → enviado → respondió → convertido (creó oportunidad o compró) o descartado / baja.
5. Canal correo: queda para la fase posterior con Resend. En el PMV toda campaña se trabaja por WhatsApp asistido \[C\].
6. El gerente ve el avance: enviados, respuestas, oportunidades creadas, ventas ganadas y valor, por responsable.

### F10. Automatizaciones (lista cerrada)

Cada empresa activa o desactiva cada una y elige su plantilla. **En el PMV no hay envíos automáticos ni procesos programados \[C\]:** cada automatización se calcula al abrir "Hoy" y aparece como una fila con el botón de WhatsApp y la plantilla ya elegida, para que el responsable (o la asistente) la envíe en un clic. No se crean tareas por adelantado, así que no hay procesos que puedan fallar de noche. Cuando llegue Resend, las mismas automatizaciones podrán además enviar un correo.

| Automatización | Disparador | Acción por defecto | Necesita | Origen |
| --- | --- | --- | --- | --- |
| Cumpleaños | Fecha de nacimiento del contacto o lead = hoy (Bogotá) | Sección "Cumpleaños de hoy" en "Hoy" con plantilla de WhatsApp de cumpleaños; solo si autorizó WhatsApp publicitario | Fecha de nacimiento y consentimiento | \[C\] |
| Recordatorio de cita | Reunión o demostración agendada para mañana | Fila "Confirmar cita" en "Hoy" con plantilla de WhatsApp de recordatorio (transaccional) | Tareas con tipo reunión/demo y teléfono del contacto | \[C\] |
| Lead sin contacto | Lead nuevo sin primer contacto a los 30 min hábiles | Aviso al responsable y al gerente | Ya existe la medición | \[S\] |
| Cotización sin respuesta | Oportunidad en Propuesta sin actividad en 3 días | Tarea de seguimiento | Pipeline actual | \[S\] |
| Bienvenida | Oportunidad ganada | Correo de bienvenida y tarea de llamada a los 7 días | — | \[S\] |
| Cliente inactivo / recompra | Sin compras en N días (por empresa; 45 sugerido para restaurantes, 90 para tecnología) | Tarea de WhatsApp con plantilla "te extrañamos" | Compras del POS | \[C recomendaciones; S regla\] |
| Recomendación | Compró producto de la categoría X hace N días | Correo o tarea con productos complementarios configurados a mano | Compras con productos del POS | \[C\] |
| Aniversario de cliente | Un año desde la primera compra o el cierre | Correo de agradecimiento | — | \[S\] |

"Recomendaciones" en esta fase son **reglas configuradas** por la empresa (si compró A, sugerir B), no recomendaciones calculadas por algoritmo. Las calculadas quedan para después, cuando haya volumen de compras.

### F11. Darse de baja y consentimiento

1. Cada contacto y lead tiene consentimiento por canal: WhatsApp publicitario, correo publicitario. Valores: autorizado, no autorizado, desconocido; con fecha, origen (formulario, verbal registrado, importación, POS) y quién lo registró.
2. Los mensajes **transaccionales** (recordatorio de cita, bienvenida tras una compra) no requieren autorización publicitaria; los **publicitarios** (campañas, recompra, recomendaciones) sí. Cada plantilla se marca como una u otra. Cumpleaños se trata como publicitario \[S\].
3. Toda plantilla de WhatsApp publicitaria termina con un texto de baja editable (ej. "Responde NO para no recibir más mensajes"). Si la persona responde NO, el usuario pulsa **No contactar** en su ficha o en "Hoy" y queda registrada la baja con fecha y autor. El enlace público de baja llega con el correo.
4. Una baja registrada excluye a la persona de toda campaña y automatización publicitaria de esa empresa, de inmediato.
5. La importación CSV acepta columnas de consentimiento; si no vienen, queda "desconocido" y no se usa para publicidad.
6. **Registrar autorización** \[C\]: en la ficha del lead o del contacto se registra la autorización dada de palabra, por WhatsApp o por escrito, con una casilla de confirmación; queda en el historial con autor y fecha. Si la persona había pedido "No contactar", el botón dice "Volvió a autorizar". (Faltaba desde la entrega 1B; se agregó el 12 de diciembre de 2026.)

### F13. Recompra y recomendación programadas a mano \[C\]

Decisión del 12 de diciembre de 2026: recompra y recomendación entran al PMV de forma manual, sin esperar al POS. El vendedor sabe cuándo se le acaba el producto al cliente o qué le conviene después; el POS solo pondrá esas fechas automáticamente más adelante.

1. Se programa desde la ficha de la cuenta ("Programar recompra") o al marcar una oportunidad como Ganada, donde aparece "¡Ganada! ¿Programar recompra?" con la opción "Ahora no" \[C\].
2. Campos: tipo (recompra o recomendación), producto o servicio (variable `{producto}`), cuándo (en 15, 30, 60, 90 o 180 días, o una fecha), repetir (no, cada 15 días, cada 1, 2, 3 o 6 meses) \[C\], contacto al que se escribe, plantilla de WhatsApp (por defecto la de Configuración → Recordatorios) y responsable.
3. Ese día, y mientras siga pendiente, aparece en "Hoy" en "Recompras de hoy" o "Recomendaciones de hoy", con el WhatsApp asistido y el mensaje armado.
4. Son publicidad: solo se envían a quien autorizó WhatsApp publicitario y respetan el tope de 1 mensaje por semana. Si no se puede, la fila muestra el motivo.
5. Al enviarla (o marcarla como hecha) queda cerrada; si se repite, se programa la siguiente contando desde hoy.
6. Cuando llegue la integración con el POS (RF-42), el POS creará estas mismas recompras y recomendaciones a partir de las compras (por ejemplo, sin compras en 45 días). Cambia quién las crea, no cómo se ven ni cómo se envían.

### F12. Configuración de marca \[C\]

Cada empresa configura su imagen corporativa una vez, y todo lo que sale hacia sus clientes la usa. Un cliente final debe reconocer al restaurante o a la tienda, no a Kawah.

1. El administrador entra a **Configuración → Marca**. Solo el administrador puede editarla; el resto de roles la ve en las vistas previas \[S\].
2. Carga y completa:

| Grupo | Campos | Obligatorio |
| --- | --- | --- |
| Logo | Logo principal (horizontal) y logo cuadrado (ícono) | Principal sí, cuadrado no |
| Colores | Color principal y color de acento (selector + código hex) | No; si faltan, se usa un gris neutro |
| Identidad | Nombre comercial, razón social, NIT | Nombre comercial sí |
| Contacto | Teléfono, WhatsApp, correo de contacto (también `Reply-To` de los correos), dirección, ciudad, sitio web, horario de atención | WhatsApp o teléfono, y correo |
| Redes | Instagram, Facebook, TikTok (enlaces) | No |
| Firma y pie | Firma por defecto de los mensajes, texto del pie del correo, enlace a la política de tratamiento de datos | Política sí, antes de enviar publicidad |

3. **Vista previa en vivo:** al lado del formulario se ve un mensaje de WhatsApp de ejemplo (cumpleaños) y, cuando llegue el correo, un correo de ejemplo, con las variables ya reemplazadas, en celular y escritorio.
4. **Dónde se usa:**
   - **Correos (fase posterior, con Resend):** encabezado con el logo, botones y enlaces con el color principal, pie con datos de contacto, redes, política de datos y enlace de baja. Nombre visible del remitente = nombre comercial.
   - **Plantillas de WhatsApp:** variables de marca `{empresa}`, `{telefono_empresa}`, `{whatsapp_empresa}`, `{direccion}`, `{sitio_web}`, `{horario}`, `{firma}`. WhatsApp asistido no lleva imágenes en el texto; el logo aplica solo al correo.
   - **Página pública de baja y de preferencias (fase posterior, con el correo):** logo, nombre y colores de la empresa.
   - **Formulario web de captura** (RF-48): logo y colores.
5. **Plantilla base de correo única** para todas las empresas, con zonas de marca. No hay editor de diseño libre: la empresa cambia logo, colores y textos, y el sistema garantiza que el correo se vea bien en Gmail, Outlook y celular \[S\].
6. **Contraste:** si el color principal no alcanza contraste suficiente con texto blanco (WCAG AA, 4,5:1), el sistema usa texto oscuro en los botones y avisa al administrador.
7. **Sin marca configurada no se envía publicidad:** las campañas y recordatorios publicitarios piden al menos nombre comercial, WhatsApp o teléfono de la empresa y política de datos. Cuando llegue el correo, también el logo. Los mensajes transaccionales usan el nombre de la empresa aunque falte el resto.
8. La interfaz del CRM sigue con la identidad de Kawah ([spec-diseno.md](spec-diseno.md)); la marca de la empresa aplica solo a lo que sale hacia sus clientes. La marca blanca del CRM queda fuera de alcance \[S\].

**Reglas de archivos \[S\]:**

- Formatos: PNG o JPG (SVG no, porque Gmail y Outlook no lo muestran). Máximo 1 MB. Logo principal recomendado de 600 × 200 px con fondo transparente; cuadrado de 512 × 512 px.
- Se guardan en Supabase Storage, en un bucket `company-branding` con ruta `{company_id}/...`. Lectura pública (los correos necesitan una URL accesible; un logo no es dato sensible); escritura solo para el administrador de esa empresa, con política de Storage por `company_id` y prueba de aislamiento.
- Al reemplazar un logo se crea un archivo nuevo con nombre único; los correos ya enviados siguen mostrando el anterior.

## 6. Requisitos funcionales

Continúan la numeración del spec principal. P0 = imprescindible para salir de la fase 1, P1 = deseable, P2 = posterior.

| ID | Requisito | Prioridad | Origen |
| --- | --- | --- | --- |
| RF-29 | Página de inicio "Hoy" con pestañas Mío y Equipo; acciones en un clic (WhatsApp, llamar, correo, hecho, reprogramar, reasignar) | P0 | \[C\] |
| RF-30 | Agenda del equipo: actividades y tareas de hoy y vencidas de toda la empresa, agrupadas por hora y responsable, con filtros | P0 | \[C\] |
| RF-31 | Tareas con tipo (llamada, WhatsApp, reunión, demostración, otro) y hora, para ordenar la agenda | P0 | \[S\] |
| RF-32 | Fecha de nacimiento (día y mes obligatorios, año opcional) en contactos y leads; importable por CSV | P0 | \[C\] |
| RF-33 | Consentimiento por canal con fecha, origen y autor; historial de cambios | P0 | \[S, exigido por ley\] |
| RF-34 | Plantillas de mensaje por empresa: canal, tipo (transaccional / publicitaria), texto con variables, vista previa | P0 | \[C\] |
| RF-35 | Botón WhatsApp asistido (`wa.me`) con plantilla, edición previa y confirmación que crea la actividad | P0 | \[C\] |
| RF-36 | Segmentos guardados con filtros: tipo de registro, etapa, origen, dueño, equipo, ciudad, etiquetas, consentimiento, días sin actividad, días sin compra, total comprado, cumpleaños del mes | P0 | \[S\] |
| RF-37 | Campañas: crear, activar, pausar, terminar; destinatarios congelados al activar; un responsable por defecto | P0 | \[C\] |
| RF-37a | Reparto de destinatarios entre varios responsables (por dueño o partes iguales) | P1 | \[C\] |
| RF-38 | Cola de envío uno a uno por responsable con contexto del cliente y estados por destinatario | P0 | \[C\] |
| RF-39 | Envío de correo desde el servidor con Resend, en lotes, con registro de entregado, rebotado, abierto y baja | P2 | \[C, aplazado\] |
| RF-40 | Recordatorios en "Hoy" por WhatsApp asistido: cumpleaños y confirmación de cita de mañana, calculados al abrir la vista | P0 | \[C\] |
| RF-41 | Recordatorios en "Hoy": lead sin contacto, cotización sin respuesta en 3 días, bienvenida tras ganar | P1 | \[S\] |
| RF-42 | Automatizaciones con datos del POS: inactivo / recompra y recomendación por reglas; crean las mismas tareas de RF-42a | P1 | \[C\], depende de la integración |
| RF-42a | Recompra y recomendación programadas a mano por cliente, con repetición, plantilla y aviso al ganar una oportunidad (F13) | P0 | \[C\] |
| RF-43 | Marcar "No contactar" en un clic con fecha y autor; exclusión inmediata de toda comunicación publicitaria. Enlace público de baja: con el correo (P2) | P0 | \[S, exigido por ley\] |
| RF-44 | Etiquetas libres en leads, cuentas y contactos para segmentar | P1 | \[S\] |
| RF-45 | Reporte de campañas: enviados, respuestas, oportunidades creadas, ganadas y valor en COP, por responsable | P0 | \[S\] |
| RF-46 | Atribución: una oportunidad o compra se atribuye a la última campaña que tocó al cliente en los 30 días previos | P1 | \[S\] |
| RF-47 | Tope de mensajes publicitarios por persona (máx. 1 por semana por defecto). Límite de correos por empresa: con el correo (P2) | P0 | \[S\] |
| RF-48 | Formulario web de captura de leads (enlace o código para pegar) con consentimiento incluido | P1 | \[S\] |
| RF-49 | WhatsApp automático con la API oficial de WhatsApp Business (plantillas aprobadas por Meta) | P2 | \[C a futuro\] |
| RF-50 | Recomendaciones calculadas por historial de compras | P2 | \[S\] |
| RF-51 | Configuración de marca por empresa: identidad, contacto, redes, firma y política de datos en el PMV; logos, colores y pie de correo con el correo (P2); solo el administrador edita | P0 | \[C\] |
| RF-52 | Carga de logos a Storage aislado por empresa, con validación de formato, tamaño y dimensiones | P2 | \[C\] |
| RF-53 | Plantilla base de correo con la marca de la empresa y vista previa en vivo | P2 | \[C\] |
| RF-54 | Variables de marca disponibles en las plantillas de WhatsApp y correo | P0 | \[C\] |
| RF-55 | Página pública de baja y formulario web con la marca de la empresa | P0 | \[C\] |
| RF-55 | Página pública de baja y formulario web con la marca de la empresa | P2 | \[C\] |

## 7. Modelo de datos (propuesta)

Todas las tablas llevan `company_id` NOT NULL, RLS activa y pruebas de aislamiento, según AGENTS.md.

| Tabla | Para qué | Campos clave |
| --- | --- | --- |
| `contacts`, `leads` (cambio) | Cumpleaños | `birth_day`, `birth_month`, `birth_year` (nullable) |
| `tasks` (cambio) | Agenda | `task_type`, `due_at` con hora (hoy es fecha), `campaign_id` nullable |
| `communication_consents` | Consentimiento vigente por persona y canal | `subject_type` (lead/contact), `subject_id`, `channel` (whatsapp/email), `status`, `source`, `granted_at`, `recorded_by` |
| `communication_consent_history` | Prueba legal de cada cambio | Igual, solo inserción |
| `message_templates` | Plantillas | `channel`, `purpose` (transactional/marketing), `name`, `subject` (correo), `body`, `active` |
| `segments` | Filtros guardados | `name`, `entity`, `filters jsonb`, `owner_id` |
| `campaigns` | Campaña | `name`, `goal`, `channel`, `template_id`, `segment_id`, `status`, `starts_at`, `ends_at`, `target` |
| `campaign_recipients` | Cola y resultado por persona | `campaign_id`, `subject_type`, `subject_id`, `assigned_to`, `status`, `sent_at`, `responded_at`, `activity_id`, `opportunity_id` |
| `automations` | Encendido y configuración por empresa | `kind` (lista cerrada), `enabled`, `action` (email/task), `template_id`, `send_time`, `params jsonb` |
| `automation_runs` | Evitar duplicados y auditar | `automation_id`, `subject_id`, `run_date`, `result`; único por (automatización, persona, fecha) |
| `email_messages` | Cola de salida y estado | `to`, `template_id`, `rendered_subject`, `status`, `provider_id`, `campaign_id`, `automation_id`, `error`, `sent_at`, `opened_at` |
| `company_branding` | Marca de la empresa, 1:1 con `companies` | `logo_path`, `logo_square_path`, `primary_color`, `accent_color`, `trade_name`, `legal_name`, `tax_id`, `phone`, `whatsapp`, `contact_email`, `address`, `city`, `website`, `business_hours`, `social_links jsonb`, `signature`, `email_footer`, `privacy_policy_url`, `updated_by` |
| Storage `company-branding` | Archivos de logo | Ruta `{company_id}/{uuid}.png`; lectura pública, escritura del administrador de la empresa |
| `unsubscribe_tokens` | Baja sin sesión | token firmado de un solo propósito, por persona y empresa |

`activities` ya existe: cada envío crea una con `campaign_id` (columna nueva, nullable).

## 8. Arquitectura del envío \[S\]

- **Programación (PMV):** sin procesos programados. Los recordatorios se calculan en consultas al abrir "Hoy", en hora de `America/Bogota`. Con el correo llegará `pg_cron` cada 5 minutos para evaluar automatizaciones y encolar correos en `email_messages`.
- **Envío de correo (fase posterior, aplazado el 10 de diciembre de 2026):** una Edge Function toma lotes de la cola y los envía con **Resend** \[C\]. Motivos: API simple con SDK oficial para Deno y Supabase, plantillas en React (mismo stack del CRM), webhooks firmados de entregado, rebote, apertura y queja, verificación de dominios por API (sirve para el dominio propio por empresa en la fase comercial) y plan gratuito de 3.000 correos al mes para DEV y el piloto. Si el volumen crece mucho, Amazon SES es más barato por correo; el envío queda detrás de una interfaz para poder cambiar de proveedor. La llave de Resend vive solo en los secretos de las Edge Functions, una por ambiente. Webhooks del proveedor actualizan entregado, rebote, apertura y queja.
- **Remitente:** en el piloto, un dominio de Kawah (ej. `notificaciones@...`) con el nombre de la empresa cliente como nombre visible y `Reply-To` al correo de la empresa. Dominio propio por empresa (SPF/DKIM) queda para la fase comercial.
- **WhatsApp asistido:** solo frontend (`wa.me`), sin servidor ni costo.
- **WhatsApp automático (P2):** API oficial de WhatsApp Business Cloud. Requiere número verificado por empresa, plantillas aprobadas por Meta y tiene costo por conversación. No se usan librerías no oficiales: arriesgan el bloqueo del número del cliente.
- **Aislamiento:** las funciones de servidor procesan una empresa a la vez y filtran siempre por `company_id`; las pruebas de aislamiento cubren la cola de correos.

## 9. Plan por entregas

Cada entrega se puede usar por sí sola. Duraciones estimadas para una persona con apoyo de IA; validar.

| Entrega | Contenido | RF | Estimado | Valor inmediato |
| --- | --- | --- | --- | --- |
| **1A. Hoy y WhatsApp en un clic** | Inicio "Hoy" con pestaña Equipo, tipo y hora en tareas, plantillas de WhatsApp, botón asistido con registro automático, rol asistente, datos básicos de marca (nombre comercial, contacto, firma) para las variables | RF-29 a 31, 34, 35, 51 (datos) | 1,5 a 2 semanas | La secretaria trabaja la agenda del día; los vendedores escriben más rápido y todo queda registrado |
| **1B. Datos para comunicar** | Cumpleaños, consentimiento e historial, "No contactar" en un clic, política de datos en la marca, columnas nuevas en importación CSV | RF-32, 33, 43, 56 | 1 semana | Base legal y datos para todo lo que sigue |
| **1C. Segmentos y campañas uno a uno** | Segmentos, campañas, cola por responsable, reporte de campañas, topes | RF-36 a 38, 45, 47 | 2 semanas | Primera campaña real de Kawah a su base |
| **1D. Recordatorios por WhatsApp** | Secciones en "Hoy": cumpleaños de hoy y citas de mañana por confirmar, con su plantilla; plantillas de ejemplo precargadas | RF-40 | 0,5 a 1 semana | Cumpleaños y confirmaciones sin que nadie tenga que acordarse |
| **1E. Seguimiento** | Lead sin contacto, cotización sin respuesta, bienvenida, etiquetas, formulario web, atribución | RF-41, 44, 46, 48 | 1,5 semanas | Menos oportunidades olvidadas |
| **1F manual. Recompra y recomendación** | Programar por cliente, repetición, aviso al ganar, sección en "Hoy" | RF-42a | 3 a 4 días | Vender otra vez a quien ya compró, sin esperar al POS |
| **1F con POS** | Las recompras y recomendaciones se crean solas desde las compras | RF-42 | 1 semana tras la integración | El diferencial frente a un CRM genérico |
| **Después: correo** | Resend, cola de salida, webhooks, plantilla de correo con logo y colores, página pública de baja, campañas y automatizaciones por correo | RF-39, 47 (correo), 51 a 53, 55 | 2 semanas | Envío sin intervención humana |
| **Después** | WhatsApp automático con API oficial, recomendaciones calculadas | RF-49, 50 | Por definir | — |

Orden: **1A → 1B → 1C → 1D → 1E**. Ninguna entrega del PMV depende de servicios externos. Limitación aceptada: sin correo, nada sale si nadie abre "Hoy"; por eso la pestaña Equipo es la pieza central del PMV.

## 10. Métricas de éxito

| Métrica | Meta inicial | Origen |
| --- | --- | --- |
| Tareas de "Hoy" cerradas el mismo día | ≥ 80 % | \[S\] |
| Tareas vencidas por usuario al final de la semana | ≤ 5 | \[S\] |
| Leads entrantes con primer contacto en < 1 hora hábil | ≥ 90 % (ya confirmado) | \[C\] |
| Mensajes enviados desde el CRM / mensajes registrados a mano | ≥ 70 % al mes de 1A | \[S\] |
| Tasa de respuesta de campañas por WhatsApp | Línea base en el primer mes | \[S\] |
| Oportunidades y ventas atribuidas a campañas o automatizaciones | Línea base, luego +20 % trimestral | \[S\] |
| Rebote de correo (cuando llegue el correo) | < 3 % | \[S\] |
| Quejas por spam y bajas por envío | < 0,1 % y < 1 % | \[S\] |
| Clientes inactivos reactivados (con POS) | Línea base en el piloto | \[S\] |

## 11. Riesgos

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| Enviar publicidad sin autorización (Ley 1581, SIC) | Alto: sanciones al cliente y a Kawah | Consentimiento obligatorio por canal, baja en un clic, historial, plantillas marcadas como publicitarias |
| Reputación del dominio de correo compartido entre empresas | Alto: los correos de todos caen en spam | Límites diarios, tope por persona, solo destinatarios con consentimiento, suspensión automática con rebote o queja altos, dominio propio en fase comercial |
| El usuario no confirma el envío de WhatsApp | Medio: métricas incompletas | Confirmación en un clic al volver; "Hoy" muestra envíos sin confirmar |
| Cumpleaños y recompra sin datos | Medio: automatizaciones vacías | Campo en formularios e importación; leer fecha de nacimiento del POS si existe (verificar en inventarios) |
| Recompra y recomendaciones dependen de la integración con el POS, aún pendiente | Medio | Dejarlas para 1F; todo lo demás funciona sin POS |
| Logos pesados, en SVG o con poco contraste dañan el correo | Medio: correos rotos o ilegibles | Validación de formato y tamaño, revisión de contraste, plantilla base probada en Gmail, Outlook y celular |
| Crecer hacia una herramienta de marketing compleja | Medio | Lista cerrada de automatizaciones; sin editor de flujos |
| Costo del proveedor de correo y de la API de WhatsApp | Medio | Incluir un volumen en el plan base; cobrar envíos adicionales (definir en precio) |

## 12. Decisiones y preguntas abiertas

### Decisiones del 10 de diciembre de 2026

| Tema | Decisión |
| --- | --- |
| Alcance | Campañas y WhatsApp asistido entran al PMV; el correo automático se aplaza |
| Secretaria | Nuevo rol "asistente" (ver sección 4) |
| Reparto de campañas | Un responsable por defecto; reparto entre varios solo si es sencillo (RF-37a, P1) |
| Proveedor de correo | Resend, cuando llegue el correo |
| Correo en el PMV | Aplazado. El PMV comunica solo por WhatsApp asistido; cumpleaños y recordatorios aparecen en "Hoy" con su plantilla |
| Correos incluidos | 1.000 al mes en el plan base de $39.900, cuando llegue el correo; paquetes adicionales por definir |
| Año de nacimiento | Opcional |
| Cumpleaños | Mensaje publicitario: requiere autorización |
| Tope publicitario | Un mensaje publicitario por persona por semana |
| Rol asistente: edición | Opción A: edita leads, cuentas y contactos; no crea ni mueve oportunidades |
| Formulario web (12 dic.) | Página pública del CRM (`/f/:enlace`), campo oculto contra robots con límite por IP y responsable fijo por formulario |
| Recompra y recomendación (12 dic.) | Entran al PMV de forma manual (F13), con repetición y aviso al ganar; el POS las automatiza después |
| Marca por empresa | Cada empresa carga su logo, colores y datos básicos; se usan en todo lo que sale hacia sus clientes |

### Notas de implementación: recordatorios en "Hoy" (entrega 1D)

- [S] Se configuran en Configuración → Recordatorios: encendido y plantilla por recordatorio. Cada empresa nace con dos plantillas de ejemplo ("Cumpleaños", publicitaria, y "Confirmar cita de mañana", transaccional) y ambos recordatorios encendidos.
- [S] "Citas de mañana por confirmar" son las tareas abiertas de tipo reunión o demostración con fecha de mañana. Variables nuevas: `{fecha_cita}` y `{hora_cita}`.
- [S] Los cumpleaños del 29 de febrero aparecen el 28 en años no bisiestos.
- [S] Un recordatorio se marca "Enviado hoy" si ese día ya hay un WhatsApp registrado para esa persona. En Mío salen los registros propios (dueño del lead o de la cuenta, tarea asignada); en Equipo, los de toda la empresa.

### Notas de implementación: seguimiento y etiquetas (entrega 1E)

- [S] Los tres seguimientos de RF-41 aparecen en "Hoy" con su plantilla transaccional y se configuran en Configuración → Recordatorios:
  - **Leads esperando primer contacto:** leads entrantes en Nuevo sin primer contacto tras 30 minutos hábiles (configurable). Fila con Llamar y WhatsApp.
  - **Propuestas sin respuesta:** oportunidades abiertas en la etapa elegida (por defecto "Propuesta") sin actividad en 3 días (configurable).
  - **Bienvenida:** oportunidades ganadas en los últimos 7 días a las que no se ha escrito por WhatsApp desde que se ganaron. La llamada de seguimiento a los 7 días queda fuera.
- [S] Etiquetas libres en leads, cuentas y contactos: minúsculas, sin repetir, máximo 10 de hasta 40 caracteres. Al escribir se sugieren las de la empresa. Los segmentos filtran por "alguna de estas etiquetas"; en contactos cuenta también la etiqueta de la cuenta. Al convertir un lead, sus etiquetas no pasan a la cuenta.
- [C] RF-46 (atribución de 30 días) quedó en el reporte de campañas de la entrega 1C.

### Notas de implementación: formulario web (entrega 1E, RF-48)

- [S] Configuración → Formularios (solo administrador): nombre interno, título, texto de presentación, interés, responsable y mensaje de gracias. Cada formulario tiene un enlace aleatorio que no se puede adivinar; se puede desactivar.
- [S] Campos para el visitante: nombre, apellido, celular o WhatsApp, correo, ciudad y mensaje. Exige teléfono o correo y la autorización de tratamiento de datos (Ley 1581), con enlace a la política de la empresa. La autorización de WhatsApp publicitario es una casilla aparte y opcional.
- [S] El lead llega como entrante, con origen "Formulario web", el interés del formulario y el mensaje en notas, asignado al responsable; entra a la meta de primer contacto y a "Leads esperando primer contacto".
- [S] Contra spam: campo oculto (si un robot lo llena, se responde "ok" sin guardar nada), máximo 5 envíos por hora desde la misma IP y 300 al día por formulario. La IP se guarda cifrada (SHA-256) junto con la fecha de la autorización, como evidencia.
- [S] La página pública lee y envía con dos funciones de la base de datos; el visitante no lee ninguna tabla.

### Notas de implementación: recompra y recomendación manual (entrega 1F manual)

- [S] Son tareas con tipo `repurchase` o `recommendation`, producto, plantilla y cada cuántos días se repiten. No salen en las listas de tareas de "Hoy" ni en la agenda del equipo, para no duplicarlas: salen en sus secciones de recordatorios. En la ficha de la cuenta sí aparecen entre sus tareas.
- [S] Para una cuenta hay que elegir el contacto al que se escribe (se propone el principal), porque la autorización es por persona.
- [S] Configuración → Recordatorios permite apagarlas y elegir la plantilla por defecto de cada una.

### Pendientes

- [ ] (Con el correo) Dominio remitente (ej. `notificaciones@` en un dominio de Kawah) y su verificación en Resend (SPF, DKIM, DMARC).
- [ ] (Con el correo) Precio de los paquetes adicionales de correo.
- [ ] ¿Los POS guardan fecha de nacimiento y autorización de datos del cliente? Revisar en los inventarios; si sí, agregarlos al contrato de eventos.
- [ ] Días de inactividad por vertical para recompra (sugeridos: 45 restaurantes, 90 tecnología).
- [ ] Texto legal de autorización de tratamiento de datos que cada empresa muestra a sus clientes; ¿lo provee Kawah como plantilla?
