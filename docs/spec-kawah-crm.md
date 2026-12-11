# Kawah CRM — Spec inicial (v0.9)

Dec 7, 2026 · @Juan David Rpo

## Resumen

Kawah CRM es un CRM multiempresa con un núcleo común (leads, cuentas, contactos, oportunidades, actividades, tareas, casos de soporte y reportes), conectado a KawahPOS y Kawah Tech. Se usará primero dentro de Kawah y después se venderá a clientes de ambos POS.

Cada línea de este spec lleva una etiqueta de origen:

- **\[C\] Confirmado**: lo dijo el equipo de Kawah en el pedido inicial o en las respuestas del 7 de diciembre de 2026.
- **\[S\] Supuesto**: propuesta de producto pendiente de validar; puede cambiar sin romper lo confirmado.

| Hecho confirmado | Origen |
| --- | --- |
| CRM multiempresa; Kawah es el primer usuario y lo usará para un proceso de ventas agresivo | \[C\] |
| Clientes futuros: negocios de KawahPOS (restaurantes, bares, cafeterías) y de Kawah Tech (tiendas de tecnología) | \[C\] |
| KawahPOS y Kawah Tech son dos POS distintos; una empresa puede usar uno o ambos | \[C\] |
| Núcleo: leads, cuentas, contactos, oportunidades, actividades, tareas, casos y reportes | \[C\] |
| Permisos y aislamiento por empresa; roles administrador, gerente, vendedor y soporte | \[C\] |
| El CRM tiene base de datos propia y se conecta de forma segura con ambos POS | \[C\] |
| Stack: React y Supabase | \[C\] |
| Se vende como módulo adicional: tarifa base por empresa y posibles cargos por usuarios o sedes | \[C\] |
| Prioridades: simplicidad, uso diario por equipos pequeños, arquitectura vendible a varios clientes | \[C\] |

Dos rondas de respuestas del 7 de diciembre de 2026 confirmaron stack, roles, permisos, pipeline, metas de ventas, sincronización, precio hipótesis y piloto. La viabilidad técnica de la integración se confirma cuando Kawah comparta los inventarios de tablas de ambos POS.

## Problema

Kawah y sus clientes no tienen un lugar único donde ver quién es cada cliente, qué ha comprado y qué atención ha recibido. Los datos de compra viven en el POS y la relación comercial vive dispersa.

- **Kawah (uso interno) \[S\]**: el seguimiento de prospectos de KawahPOS y Kawah Tech, demos, cierres y soporte posventa probablemente se hace en WhatsApp, hojas de cálculo o memoria del equipo. Sin visibilidad del embudo ni de casos abiertos.
- **Restaurantes, bares y cafeterías (clientes KawahPOS) \[S\]**: venden a diario pero no conocen a sus clientes frecuentes, no hacen seguimiento a eventos o pedidos corporativos y no registran quejas de forma ordenada.
- **Tiendas de tecnología (clientes Kawah Tech) \[S\]**: manejan cotizaciones, garantías y servicio técnico sin historial unificado por cliente.
- **CRMs existentes \[S\]**: suelen ser complejos o caros para equipos de 1 a 10 personas y no se conectan con KawahPOS ni Kawah Tech.

Oportunidad \[S\]: un CRM simple que ya trae el historial de compras del POS ofrece un valor que un CRM genérico no da sin integración adicional.

## Usuarios

El usuario principal es un equipo pequeño que usa el CRM a diario desde el computador o el celular \[S\]. Los cuatro roles de empresa están confirmados \[C\]; el superadministrador es un supuesto \[S\].

| Rol | Quién es | Qué hace a diario | Origen |
| --- | --- | --- | --- |
| Administrador | Dueño o gerente del negocio | Configura usuarios, permisos, etapas y conexión a los POS; ve todo en la empresa | \[C\] |
| Gerente | Jefe de ventas o de punto | Revisa embudo, carga de casos y desempeño; ve todo en la empresa | \[C\] |
| Vendedor | Asesor de Kawah, encargado de eventos en un restaurante, vendedor en tienda de tecnología | Registra leads, avanza oportunidades, agenda tareas; ve sus registros y los compartidos con su equipo | \[C\] |
| Soporte | Soporte de Kawah, mesero líder, técnico de tienda | Gestiona solicitudes de soporte, consultas e incidentes; consulta historial de compras | \[C\] |
| Superadministrador de plataforma | Equipo Kawah que opera el SaaS (el primero es el propietario del producto) | Crea una o muchas empresas, invita a su administrador, las suspende o reactiva; entra a una empresa cliente solo con autorización y auditoría | \[C\] |

Segmentos de empresa cliente:

1. Kawah (tenant interno, primer usuario; usa KawahPOS para sus clientes y el CRM para un proceso de ventas agresivo) \[C\]
2. Restaurantes, bares y cafeterías que usan KawahPOS \[C\]
3. Tiendas de tecnología que usan Kawah Tech \[C\]

## Objetivos

El MVP debe lograr que el equipo de Kawah gestione todo su ciclo comercial y de soporte en el CRM, con una base lista para recibir otras empresas.

1. **Un solo registro por cliente** con contactos, oportunidades, actividades, casos y compras del POS \[C\].
2. **Uso diario sin capacitación larga**: un usuario nuevo registra un lead y una tarea en su primer día \[S\].
3. **Multiempresa desde el día uno**: Kawah es el primer tenant, no un caso especial \[C\].
4. **Aislamiento verificable**: ninguna empresa ve datos de otra \[C\].
5. **Impulsar las ventas de Kawah**: que el equipo comercial gestione un volumen alto de leads y seguimientos sin perder ninguno \[C\].

Además, el CRM debe mostrar compras y casos de cada cliente con su sistema de origen (KawahPOS o Kawah Tech) \[C\].

### No-objetivos del MVP \[S\]

- Editores de flujos de marketing o secuencias programables. Las campañas, el WhatsApp asistido y los recordatorios en "Hoy" (cumpleaños, citas) sí entran al PMV; el correo automático se aplazó a una fase posterior (decisión del 10 de diciembre de 2026, ver [spec-fase1-ventas-y-marketing.md](spec-fase1-ventas-y-marketing.md)) \[C\].
- Facturación, inventario o funciones que ya resuelve el POS.
- Personalización avanzada (campos y objetos personalizados ilimitados, flujos programables).
- Programas de fidelización o puntos.
- Escritura hacia el POS: el CRM solo lee del POS en el MVP.
- App móvil nativa: web adaptable a celular.

## Alcance del MVP

El MVP cubre el núcleo completo con funciones básicas, multiempresa y lectura desde un POS; las fases y su orden son una propuesta \[S\].

| Fase | Para quién | Incluye | Inicio y criterio de salida |
| --- | --- | --- | --- |
| 0. MVP interno | Kawah \[C\] | Núcleo completo, cuatro roles, aislamiento por empresa, pipeline de ventas de Kawah, reportes estándar, importación CSV, registro manual de WhatsApp, sincronización con KawahPOS \[C\] | Empieza cuando Kawah comparta los inventarios de tablas \[C\]. Sale cuando el equipo de Kawah gestiona todo su proceso de ventas en el CRM \[S\] |
| 1. Piloto | 2 clientes de KawahPOS y 1 de Kawah Tech; se suma un cliente con ambos POS si se identifica \[C\] | Alta de empresas por Kawah, sincronización con Kawah Tech, empresas con ambos POS \[C\]; plantillas por vertical \[S\] | Dura 4 a 6 semanas, gratis por 60 días; su calendario detallado se estima al cerrar la fase 0 \[C\]. Sale con pilotos activos semanalmente y sin incidentes de aislamiento \[S\] |
| 2. Comercial | Clientes de ambos POS \[C\] | Módulo adicional con precio validado en el piloto \[C\]; alta autoservicio y facturación del SaaS \[S\] | Por definir con negocio |

### Precio (hipótesis para validar después del piloto)

El CRM se vende como módulo adicional con un plan base por empresa; los valores se validarán con clientes antes de fijarlos \[C\].

| Concepto | Precio mensual | Incluye |
| --- | --- | --- |
| Plan base por empresa | $39.900 COP | 3 usuarios y 1 sede; conexión con KawahPOS, Kawah Tech o ambos sin cargo por integración en esta etapa |
| Usuario adicional | $7.900 COP | 1 usuario |
| Sede adicional | $14.900 COP | 1 sede (cuando los POS manejen sedes) |

Como referencia aproximada aportada por Kawah, algunos POS colombianos publican planes desde $39.900 al mes con hasta 5 usuarios y otros desde $89.900 con hasta 3 ([Tabloa](https://tabloa.com/es), [Comanzi](https://www.comanzi.com/precios)). Son precios de POS, no de CRM, y no se verificaron para este spec.

### Dentro del MVP (fase 0)

- Leads, cuentas, contactos, oportunidades, actividades, tareas, casos y reportes estándar \[C\].
- Empresas aisladas, usuarios y roles administrador, gerente, vendedor y soporte \[C\].
- Vista de cliente 360 con compras desde KawahPOS, indicando el sistema de origen \[C\].
- Pipeline configurable en etapas; tipos y estados de caso configurables \[S\].
- Búsqueda global, filtros y vistas guardadas simples \[S\].
- Importación y exportación CSV \[S\].
- Notificaciones internas de tareas vencidas y casos asignados \[S\].

### Fuera del MVP \[S\]

- Integración automática de WhatsApp: en el MVP las conversaciones se registran manualmente o con el botón de WhatsApp asistido \[C\]. Bandeja de correo integrada (leer y responder correos desde el CRM) \[S\].
- Campos personalizados avanzados, automatizaciones y API pública.
- Reportes personalizados por el usuario.
- Escritura en el POS y sincronización bidireccional.

## Flujos principales

Seis flujos cubren el uso diario; todos ocurren dentro de una sola empresa y respetan sus permisos \[S\].

### F1. De lead a cliente

1. El vendedor crea un lead (manual, importado o desde formulario) con nombre, origen y contacto.
2. Registra actividades (llamada, visita, conversación de WhatsApp registrada a mano) y agenda tareas de seguimiento.
3. Al calificarlo, lo convierte: se crean cuenta, contacto y, si aplica, oportunidad, sin duplicar datos.
4. Si no califica, lo descarta con motivo.

### F2. Gestión de oportunidades

1. El pipeline de Kawah tiene estas etapas: Nuevo → Intento de contacto → Contactado → Calificado → Demostración agendada → Demostración realizada → Propuesta → Negociación → Ganado o Perdido \[C\]. Los prospectos que aún no están listos pasan a Seguimiento futuro \[C\].
2. Cada cambio de etapa queda en el historial.
3. Se cierra como Ganado o Perdido; Perdido exige motivo \[C\]. Ganado actualiza la cuenta a cliente \[S\].

### F3. Caso de soporte

1. Un agente abre un caso ligado a una cuenta y contacto, con tipo (solicitud de soporte, consulta o incidente) \[C\], prioridad, responsable y sistema de origen \[C\].
2. Consulta en la ficha del cliente sus compras recientes desde el POS para contexto.
3. Registra actividades y cambia el estado hasta resolverlo; se guarda fecha de cierre.

### F4. Vista 360 del cliente

1. Desde una cuenta o contacto se ve en una sola pantalla: datos, contactos, oportunidades, casos, actividades, tareas y compras del POS.
2. El vínculo usa el ID del cliente en el POS junto con su sistema de origen (KawahPOS o Kawah Tech) \[C\]. Si aún no existe, el CRM sugiere coincidencias por documento, teléfono o correo y el usuario las acepta o vincula a mano; nunca se unen registros automáticamente si hay duda \[C\].

### F5. Mi día

1. Al entrar, cada usuario ve sus tareas de hoy y vencidas, casos asignados y oportunidades sin actividad reciente.
2. Marca tareas como hechas o las reprograma en un clic.

### F6. Alta de una empresa y entrada como soporte

1. El superadministrador abre el panel de plataforma y ve el directorio de empresas: nombre, NIT, estado y fecha de alta. No ve sus registros \[C\].
2. Crea una empresa con nombre, NIT y correo y nombre de su administrador inicial. La empresa nace con el pipeline de Ventas y los motivos de pérdida por defecto \[C\].
3. El administrador recibe la invitación. Al registrarse con ese correo, queda dentro de su empresa con rol administrador. Si el correo ya tenía usuario sin empresa, se vincula de inmediato \[C\].
4. Puede suspender una empresa: sus usuarios pierden el acceso hasta que se reactive. La empresa interna de Kawah no se suspende \[C\].
5. **Entrar a una empresa** \[C\]:
   - **Kawah (empresa interna):** el superadministrador también es su administrador y entra directo.
   - **Empresa cliente:** el administrador del cliente autoriza el acceso con motivo, alcance (solo lectura o lectura y escritura) y duración. Con la autorización vigente, el superadministrador elige "Entrar como soporte" y trabaja dentro de esa empresa con un aviso visible permanente y un botón para salir.
   - **Emergencia:** sin autorización previa, solo con motivo escrito; queda registrada y se notifica al administrador del cliente.
   - Toda entrada y salida queda en el registro de auditoría con usuario, empresa, motivo, alcance y duración.

## Entidades y relaciones

La cuenta es el centro del modelo: agrupa contactos, oportunidades y casos, y se vincula con el cliente del POS para traer sus compras \[S para la forma; C para las entidades\].

```mermaid
flowchart LR
  subgraph Empresa["Empresa · registros aislados por empresa"]
    Lead -- convierte --> Cuenta
    Cuenta -- 1:N --> Contacto
    Cuenta -- 1:N --> Oportunidad
    Cuenta -- 1:N --> Caso
    Lead & Cuenta & Contacto & Oportunidad & Caso --> Actividades["Actividades y tareas"]
  end
  subgraph POS["POS (solo lectura): KawahPOS y/o Kawah Tech"]
    ClientePOS["Cliente POS"] -- 1:N --> Compras
  end
  Cuenta -- vínculo --> ClientePOS
```

Todas las entidades pertenecen a una sola empresa; no existen registros compartidos entre empresas \[C\].

| Entidad | Qué representa | Relaciones clave | Origen |
| --- | --- | --- | --- |
| Empresa | Cliente del SaaS (Kawah, un restaurante, una tienda) | Dueña de todos los demás registros; puede tener KawahPOS, Kawah Tech o ambos | \[C\] |
| Sede | Punto de venta de una empresa | N:1 empresa; no se implementa en el MVP, pero el modelo debe permitir agregarla | \[C\] |
| Usuario y rol | Persona con acceso a una empresa; rol administrador, gerente, vendedor o soporte | Pertenece a 1 empresa; dueño de leads, oportunidades, tareas y casos | \[C\] |
| Equipo | Grupo de vendedores que comparte registros | N:1 empresa; define la visibilidad del vendedor | \[C visibilidad; S entidad\] |
| Lead | Prospecto sin calificar | Se convierte en cuenta + contacto (+ oportunidad) | \[C\] |
| Cuenta | Registro principal del cliente (persona o negocio) | 1:N contactos, oportunidades, casos; 0 o 1 vínculo por cada POS | \[C\] |
| Contacto | Persona dentro de una cuenta | N:1 cuenta | \[C\] |
| Oportunidad | Posible venta con etapa y valor estimado | N:1 cuenta; N:1 pipeline; motivo obligatorio si se pierde | \[C\] |
| Actividad | Llamada, visita, conversación de WhatsApp o nota ya ocurrida | Ligada a un registro; indica sistema de origen cuando aplica | \[C\] |
| Tarea | Acción pendiente con fecha y responsable | Ligada a un registro; asignada a un usuario | \[C\] |
| Caso | Solicitud de soporte, consulta o incidente | N:1 cuenta; N:1 contacto; indica sistema de origen | \[C\] |
| Vínculo POS | Relación entre una cuenta y un cliente de un POS | Guarda ID original del cliente + etiqueta del POS de origen; la cuenta puede tener uno de KawahPOS, uno de Kawah Tech o ambos | \[C\] |
| Compra POS | Copia de lectura de una venta del POS | N:1 vínculo; fecha, total, estado, sede cuando exista; productos y cantidades bajo demanda; sin datos de tarjeta ni de pago sensibles | \[C\] |
| Resumen de compras | Acumulado por cuenta: total comprado, cantidad de compras, última compra, ticket promedio | 1:1 cuenta y POS | \[C\] |
| Registro de auditoría | Acceso de Kawah a datos de un cliente | Guarda usuario, empresa, motivo, alcance y duración | \[C\] |
| Superadministrador | Persona del equipo Kawah con acceso a la plataforma | Independiente de las empresas; puede ser además usuario de la empresa interna | \[C\] |
| Invitación | Alta pendiente de un usuario en una empresa | N:1 empresa; correo, nombre, rol; vence a los 14 días \[S\]; se acepta al registrarse | \[C\] |
| Reporte | Vista agregada sobre las entidades | Lee datos de la empresa actual únicamente; filtrable por sistema de origen | \[C aislamiento; S filtro\] |

La atención (solicitudes de soporte, consultas e incidentes) se gestiona en el CRM como casos \[C\]. Una misma cuenta puede tener vínculos con KawahPOS y con Kawah Tech; cómo se muestran juntas sus compras se define con el inventario de tablas.

## Requisitos funcionales

La prioridad indica qué entra al MVP: P0 = imprescindible, P1 = deseable en el MVP, P2 = posterior. Las prioridades son propuesta \[S\]; el origen indica si el requisito está confirmado.

| ID | Requisito | Prioridad | Origen |
| --- | --- | --- | --- |
| RF-01 | Crear, editar, buscar y archivar leads, cuentas, contactos, oportunidades, actividades, tareas y casos | P0 | \[C\] |
| RF-02 | Convertir un lead en cuenta + contacto (+ oportunidad) sin reescribir datos | P0 | \[S\] |
| RF-03 | Detectar posibles duplicados por documento, teléfono o correo; sin unión automática si hay duda | P0 | \[C\] |
| RF-04 | Pipeline con las etapas de Kawah, etapa Seguimiento futuro y vista tipo tablero; etapas configurables por empresa | P0 | \[C etapas; S configurable y tablero\] |
| RF-05 | Motivo obligatorio al marcar una oportunidad como Perdido | P0 | \[C\] |
| RF-06 | Casos de tipo solicitud de soporte, consulta o incidente, con prioridad, estado, responsable y fechas | P0 | \[C tipos; S campos\] |
| RF-07 | Tareas con fecha, responsable y recordatorio interno; vista "Mi día" | P0 | \[C tareas; S vista\] |
| RF-08 | Medir el tiempo entre la creación de un lead entrante y su primer contacto humano, en horas hábiles | P0 | \[C meta; S cómo se mide\] |
| RF-09 | Vista 360: resumen de compras (total, cantidad, última compra, ticket promedio), 20 compras más recientes e historial completo paginado | P0 | \[C\] |
| RF-10 | Detalle de compra: fecha, total, estado, productos, cantidades y sede cuando exista; productos y cantidades se cargan bajo demanda | P0 | \[C\] |
| RF-11 | Vincular una cuenta con un cliente de KawahPOS, uno de Kawah Tech o ambos, guardando ID original y etiqueta de origen | P0 | \[C\] |
| RF-12 | Guardar y mostrar el sistema de origen en clientes y registros relacionados, como casos y actividades | P0 | \[C\] |
| RF-13 | Visibilidad: vendedores ven sus registros y los compartidos con su equipo; gerentes y administradores ven toda la empresa | P0 | \[C\] |
| RF-14 | Permiso de exportación configurable: administrador sí; gerente según permiso; vendedor sin exportación masiva; soporte no | P0 | \[C\] |
| RF-15 | Registrar manualmente conversaciones de WhatsApp como actividad | P0 | \[C\] |
| RF-16 | Reportes estándar: embudo por etapa, ganados/perdidos con motivo, prospectos y demostraciones por vendedor por semana, cumplimiento de primer contacto, casos abiertos y tiempo de resolución, clientes con más compras | P0 | \[C metas; S lista\] |
| RF-17 | Filtros por fecha, responsable, estado y sistema de origen en reportes | P1 | \[S\] |
| RF-18 | Importar leads, cuentas y contactos desde CSV con validación | P0 | \[S\] |
| RF-19 | Administrar usuarios, roles, permisos, equipos y etapas dentro de la empresa | P0 | \[C\] |
| RF-20 | El superadministrador crea una o muchas empresas con su administrador inicial, las lista, suspende y reactiva | P0 | \[C\] |
| RF-20a | Invitaciones de usuario por correo: el superadministrador invita al administrador inicial; el administrador invita al resto | P0 | \[C\] |
| RF-20b | Entrar a una empresa como soporte: directo en Kawah; en clientes con autorización vigente o emergencia; aviso visible y salida en un clic | P0 | \[C\] |
| RF-21 | Acceso de soporte de Kawah a datos de un cliente solo con autorización del cliente, motivo, alcance y duración; solo lectura cuando baste; auditado | P0 | \[C\] |
| RF-22 | Registrar y notificar al cliente los accesos urgentes por excepción | P0 | \[C\] |
| RF-23 | Interfaz en español, adaptable a celular | P0 | \[S\] |
| RF-24 | Plantillas por vertical (restaurante/bar/cafetería y tienda de tecnología) | P1 | \[S\] |
| RF-25 | Planes y límites por empresa: usuarios y sedes incluidos y adicionales | P1 | \[C precio; S cuándo se aplica\] |
| RF-26 | Sedes por empresa | P2 | \[C a futuro\] |
| RF-27 | Integración automática de WhatsApp | P2 | \[C a futuro\] |
| RF-28 | Campos personalizados simples por entidad | P2 | \[S\] |

## Requisitos no funcionales, permisos y multiempresa

El aislamiento entre empresas no admite excepciones \[C\]. El stack es React y Supabase, con base de datos propia para el CRM \[C\]; rendimiento y disponibilidad tienen metas provisionales confirmadas.

### Multiempresa y aislamiento

- Cada registro pertenece a exactamente una empresa; toda lectura, búsqueda, reporte, importación y exportación se filtra por la empresa del usuario \[C\].
- El aislamiento se aplica en la base de datos y el servidor, no solo en la interfaz \[C aislamiento; S dónde se aplica\].
- Un usuario pertenece a una empresa en el MVP; usuarios en varias empresas quedan para después \[S\]. El superadministrador es la excepción: no pertenece a ninguna empresa cliente y solo entra a ellas como soporte (F6) \[C\].
- Una empresa suspendida no da acceso a ninguno de sus usuarios \[C\].
- Las conexiones con los POS son seguras y sus credenciales son por empresa \[C conexión segura; S por empresa\].
- El modelo de datos deja espacio para sedes dentro de una empresa \[C\].
- Pruebas automatizadas de aislamiento antes de cada versión \[S\].

### Permisos

| Acción | Administrador | Gerente | Vendedor | Soporte |
| --- | --- | --- | --- | --- |
| Ver registros | Toda la empresa | Toda la empresa | Propios y compartidos con su equipo | Lo necesario para atender casos |
| Gestionar leads, cuentas y oportunidades | Sí | Sí, y asigna trabajo | Propios y de su equipo | No administra oportunidades |
| Gestionar casos | Sí | Sí | Solo ver \[S\] | Sí |
| Ver compras de los POS | Sí | Sí | Sí \[S\] | Lo necesario para atender casos |
| Reportes | Todos | Todos | Propios \[S\] | Casos \[S\] |
| Exportar datos | Sí | Según permiso | Sin exportación masiva | No |
| Configurar empresa, usuarios y permisos | Sí | No | No | No |

La matriz está confirmada \[C\] salvo las celdas marcadas \[S\].

### Acceso de Kawah a datos de clientes

El superadministrador de Kawah no tiene acceso rutinario ni abierto por defecto al contenido de las empresas cliente \[C\].

- Para soporte se requiere autorización del cliente, con motivo y alcance definidos \[C\].
- El acceso es temporal y de solo lectura cuando sea suficiente \[C\].
- Cada acceso queda auditado con usuario, empresa, motivo y duración \[C\].
- Las excepciones urgentes también se registran y se notifican al cliente \[C\].

### Calidad y operación

- **Stack**: React en el frontend y Supabase como plataforma de datos \[C\].
- **Rendimiento**: vistas comunes cargan en menos de 2 segundos (meta provisional) \[C\].
- **Disponibilidad**: 99,5 % mensual (meta provisional) \[C\].
- **Simplicidad**: las acciones diarias (crear lead, registrar actividad, cerrar tarea) en 3 clics o menos \[S\].
- **Seguridad**: acceso con usuario y contraseña, cifrado en tránsito, registro de accesos administrativos \[S\].
- **Datos personales**: validar y documentar los roles de Kawah y de sus clientes en el tratamiento, junto con avisos, autorizaciones y acuerdos \[C\]; el marco aplicable es la normativa colombiana de protección de datos \[S\].
- **Respaldo**: copias de seguridad periódicas y exportación completa de datos por empresa \[S\].
- **Escalabilidad comercial**: agregar una empresa nueva no requiere cambios de código ni despliegues aparte \[S\].

## Identidad visual

> La referencia vigente de diseño es [spec-diseno.md](spec-diseno.md), alineada con la familia Kawah. Ahí se resolvieron el fondo, las sombras, el foco, los colores de estado y los radios (decisiones del 7 de diciembre de 2026). Esta sección se conserva como resumen.

Kawah CRM pertenece a la suite de gestión de Kawah (Finanzas, ERP, CRM), que comparte el color Petróleo \[C\]. El estilo es sobrio y minimalista: mucho aire, sin degradados, sombras decorativas ni íconos ilustrados \[C\]; solo los elementos flotantes llevan sombra sutil.

### Logo

![Ícono de app de Kawah CRM](assets/icono-crm-1024.png)

Ícono de app (1024 px): K clara sobre fondo #1D1D1F, pierna en Petróleo para fondo oscuro.

- K abierta de trazo grueso con extremos redondos, en retícula de 100 u y trazo de 14 u: barra (28,16)→(28,84), brazo (72,16)→(35,53) y pierna separada (53,65)→(72,84).
- Barra y brazo en Grafito #1D1D1F (#F2F2F4 sobre oscuro); solo la pierna en Petróleo #0F766E (#5EEAD4 sobre oscuro).
- Firma: K + "kawah" (Figtree 700, −4 %) + "crm" (Figtree 500, gris #6E6E73), en minúsculas. En textos se escribe "Kawah CRM".
- Como es parte de la suite, la K nunca va sola sin "crm" al lado.
- Favicon (16–32 px): trazo de 16 u y pierna desde (56,68). Ícono de app: K clara sobre fondo #1D1D1F.

### Color

| Uso | Claro | Oscuro |
| --- | --- | --- |
| Fondo | #FFFFFF | #191A1C |
| Paneles | #F5F5F7 | #242528 |
| Texto | #1D1D1F | #F2F2F4 |
| Texto secundario | #6E6E73 | #A1A1A6 |
| Bordes | #E3E3E8 | #333438 |
| Marca Petróleo | #0F766E | #5EEAD4 |

- Petróleo se usa en menú activo (barra de 3 px), pestaña activa, foco, enlaces, etapas del embudo y serie principal de gráficos.
- Los botones primarios van en Grafito, nunca en Petróleo ni en verde.
- Los estados usan solo verde #15803D (ganado), ámbar #B45309 (en riesgo) y rojo #DC2626 (perdido), siempre acompañados de texto o ícono.

### Tipografía

| Elemento | Fuente | Tamaño / peso |
| --- | --- | --- |
| Título | Figtree | 28 / 700 |
| Sección | Figtree | 20 / 600 |
| Cuerpo | Figtree | 15 / 400 |
| Etiqueta | Figtree, mayúsculas, gris | 12 / 600 |
| IDs, NIT y referencias | IBM Plex Mono | — |

Montos y cifras usan números tabulares, alineados a la derecha, en COP ($1.250.000).

### Componentes base

- Tarjetas con borde de 1 px y radio de 16 px, sin sombra.
- Inputs de 40 px de alto con fondo #F5F5F7.
- Chips con radio de 999 px.
- Sidebar en Grafito.
- Estados vacíos con una frase y un botón.

## Integraciones

El CRM sincroniza clientes y compras de KawahPOS y Kawah Tech hacia su base de datos propia en segundo plano; las vistas del CRM nunca consultan las bases de los POS \[C\]. El mecanismo se ajusta cuando Kawah comparta los inventarios de tablas.

| Aspecto | KawahPOS (restaurantes, bares, cafeterías) | Kawah Tech (tiendas de tecnología) | Origen |
| --- | --- | --- | --- |
| Datos que se sincronizan | Clientes y compras | Clientes y compras | \[C\] |
| Identificador de cliente | ID original en KawahPOS + etiqueta de origen | ID original en Kawah Tech + etiqueta de origen | \[C\] |
| Fase en que se conecta | Fase 0 (Kawah usa KawahPOS) | Fase 1 | \[C\] |
| Dirección | Solo lectura | Solo lectura | \[C\] |
| Inventario de tablas | Recibido el 7 de diciembre de 2026 | Recibido el 7 de diciembre de 2026 | \[C\] |

### Arquitectura de conexión (decisión del 10 de diciembre de 2026)

Los POS **envían** los cambios al CRM; el CRM no lee las bases de los POS \[C\]. La conexión la inicia el administrador de la empresa desde el CRM y la autoriza en el POS.

```mermaid
sequenceDiagram
  participant A as Admin de la empresa
  participant CRM as Kawah CRM
  participant POS as KawahPOS / Kawah Tech
  A->>CRM: Configuración → Integraciones → Conectar
  CRM->>POS: Redirige a la pantalla de autorización
  A->>POS: Inicia sesión en el POS y autoriza lectura
  POS->>CRM: Entrega llave de conexión (solo lectura, un tenant, revocable)
  POS-->>CRM: Carga inicial del historial
  loop Cada cambio
    POS-->>CRM: Evento firmado (cliente o venta)
  end
  CRM->>POS: Conciliación diaria por API de solo lectura
```

1. **Autorización tipo OAuth, por empresa** \[C\]. El usuario se autentica en el POS, nunca en el CRM; el CRM no guarda contraseñas del POS. La llave de conexión es de solo lectura, limitada a un tenant del POS, revocable desde ambos lados y auditada (quién conectó, cuándo, qué alcance). Se guarda cifrada y solo la usan funciones de servidor.
2. **Envío por eventos (push)** \[C\]. Cada alta o cambio de cliente o venta escribe un evento en una tabla de salida (outbox) del POS dentro de la misma transacción. Un proceso del POS lo envía firmado (HMAC) a una función del CRM, con reintentos. El CRM procesa cada evento una sola vez (idempotencia por ID de evento) y en orden por registro (versión o `updated_at` del POS). Los borrados y anulaciones viajan como eventos.
3. **Conciliación diaria (pull)** \[C\]. El CRM pide al POS, por una API de solo lectura, los totales y los IDs por empresa y rango de fechas; corrige faltantes y diferencias. Los totales de ambos sistemas deben cuadrar.
4. **Contrato común** \[C\]. KawahPOS y Kawah Tech emiten el mismo formato de cliente y de venta (con `source_system` e ID original). Cada POS traduce su modelo y **filtra los datos sensibles antes de enviarlos**: lo que no está en el contrato nunca sale del POS. Un tercer POS solo necesita su propio traductor.
5. **Desconectar** \[S\]. Revoca la llave y detiene los eventos; los datos ya copiados quedan como historial de solo lectura, marcados como desconectados.
6. **Estado visible** \[S\]. La pantalla de integraciones muestra estado, última sincronización, eventos pendientes y errores. Se promete "datos al último sincronizado", no tiempo real.
7. **CRM sin POS** \[C\]. La conexión es opcional: el CRM se vende solo, y para clientes de KawahPOS o Kawah Tech es un plus que se activa con un clic.

Frecuencias objetivo \[S\]: eventos en menos de 1 minuto; conciliación diaria en horario de baja carga. Reemplazan la lectura periódica de clientes cada 5 minutos y compras cada 15.

Cambios que requiere cada POS (necesitan aprobación del propietario): tabla outbox con triggers en clientes y ventas, proceso de envío, pantalla de autorización con emisión y revocación de llaves, y API de solo lectura para la conciliación. Con el outbox ya no son imprescindibles las columnas `updated_at` que faltan, aunque siguen siendo recomendables.

### Vista 360 con datos del POS \[S\]

- Encabezado con indicadores: total comprado, número de compras, última compra, ticket promedio y estado de recencia (activo, en riesgo, inactivo; umbrales por vertical, por definir).
- Una sola línea de tiempo con compras, casos, actividades y, en Kawah Tech, garantías y servicio técnico; cada elemento con la marca de su sistema de origen.
- Alertas que crean tareas en Mi día, por ejemplo "45 días sin comprar" o "garantía vence en 10 días".

### Reglas de integración

- Una empresa puede usar KawahPOS, Kawah Tech o ambos; cada cliente y registro relacionado lleva su sistema de origen \[C\].
- La cuenta del CRM es el registro principal; puede vincularse con un cliente de cada POS \[C\].
- El CRM sugiere coincidencias por documento, teléfono o correo, pero no une registros automáticamente si hay duda \[C\].
- La empresa solo ve datos de sus propios POS \[C\].
- La atención (solicitudes de soporte, consultas e incidentes) vive en el CRM, no se lee del POS \[C\].
- El POS es la fuente de verdad de compras; el CRM no las edita \[C\].
- Si la sincronización falla, el CRM sigue funcionando y muestra la fecha del último dato disponible \[S\].
- Ventas sin cliente identificado (consumidor final) no se vinculan a ninguna cuenta \[S\].
- Una capa de integración común permite agregar un tercer POS después \[S\].

### Hallazgos del inventario de KawahPOS

KawahPOS permite la sincronización planeada para ventas, pero no para clientes: `clients` no tiene `updated_at` ni `company_id`, así que sus ediciones no se detectan cada 5 minutos. Fuente: inventario del repositorio de KawahPOS, análisis de código sin acceso a datos, 7 de diciembre de 2026. KawahPOS corre en PostgreSQL 15 sobre Supabase, con un solo esquema y aislamiento por `company_id` o por `user_id`.

| Hallazgo | Impacto en el CRM | Propuesta \[S\] |
| --- | --- | --- |
| `clients` sin `company_id` ni `updated_at`; la empresa se deduce por `user_id` → `user_profiles`; offline puede traer `created_at` antiguos | Solo se detectan clientes nuevos, y no siempre; las ediciones no se ven | Migración en KawahPOS: `updated_at` con trigger (e idealmente `company_id`) en `clients`. Mientras tanto, conciliación diaria por hash |
| `sales.updated_at` es confiable (trigger), pero no hay índice `(company_id, updated_at)` | Leer ventas cada 15 min es costoso | Crear ese índice en KawahPOS |
| `sale_items`, `products` e `invoices` sin `updated_at`; al editar una venta, sus líneas se borran y reinsertan | El detalle no se puede leer por línea de forma incremental | Usar `sales.updated_at` como cursor, releer todas las líneas de la venta y copiarlas a la base del CRM |
| Ventas `draft` y `cancelled` se borran físicamente; no hay CDC, outbox ni tombstones | Los borrados no se ven en la sincronización incremental | Conciliación diaria por empresa y rango de fechas |
| Unicidad de cliente por `(user_id, nit)`; consumidor final `222222222222` (uno por usuario) y placeholders `SN-*` | Un mismo NIT puede existir varias veces en una empresa | Excluir `222222222222` y `SN-*`; deduplicar por NIT normalizado y luego por correo o teléfono |
| Estados `draft`, `confirmed`, `invoiced`, `partially_invoiced`, `cancelled`, `voided`; devoluciones parciales solo como nota crédito | El total comprado puede quedar inflado | Definir qué estados cuentan como compra y si se restan las notas crédito |
| No se sabe si `total` incluye `service_amount` (servicio o propina) | Ticket promedio ambiguo | Confirmarlo en el código de KawahPOS |
| No hay réplica de lectura ni rol de solo lectura; Android y PC escriben en producción | Leer cada 5 min compite con el POS en hora pico | Rol de solo lectura y vistas dedicadas al CRM, compatibles con Android y PC |
| Montos `numeric` en COP con 0 decimales; fechas `timestamptz` en UTC; lógica de negocio en `America/Bogota` | Reportes por día deben usar la hora de Bogotá | Guardar en UTC y mostrar en hora de Bogotá |
| No existen sedes, reservas ni quejas | Confirma que las sedes son a futuro y la atención vive en el CRM | Ninguna |
| `pre_orders` y `route_visits` son interacciones con clientes | Podrían mostrarse como actividades | Evaluar para fase 1 |

El CRM no copia: `sales.offline_payload`, `sales.internal_notes` (mezcla pagos mixtos con auditoría que incluye correos), `products.cost`, `companies.admin_pin`, `operator_profiles.pin_hash`, `dian_settings`, `dian_full_response` de facturas y notas, `supplier_bank_accounts`, `subscription_payments` y las sesiones de operador.

### Hallazgos del inventario de Kawah Tech

Con Kawah Tech, los clientes se pueden sincronizar de forma incremental, pero las ventas no: `clients` tiene `updated_at` con trigger y `sales` no. Fuente: inventario del repositorio de Kawah Tech, análisis de código sin acceso a datos, 7 de diciembre de 2026. Kawah Tech también corre en PostgreSQL 15 sobre Supabase, con `tenant_id` en todas las tablas y RLS.

| Hallazgo | Impacto en el CRM | Propuesta \[S\] |
| --- | --- | --- |
| `clients` es un directorio global, único por `document` en todas las tiendas; los datos por tienda viven en `client_tenant_profiles` | Leer solo `clients.tenant_id` mostraría clientes de otra tienda o perdería clientes compartidos | Sincronizar solo clientes que tengan perfil en el tenant de la empresa |
| `clients`, `products`, `serial_items`, `service_orders`, `quotes` y `layaways` tienen `updated_at` con trigger, pero sin índice en `updated_at` | Lectura incremental viable, pero costosa con volumen | Crear índices `(tenant_id, updated_at)` en `clients`, `products` y `service_orders` |
| `client_tenant_profiles` tiene `updated_at` sin trigger | Cambios en tipo de cliente o notas pueden pasar inadvertidos | Agregar el trigger |
| `sales` sin `updated_at`; `sale_items` sin `created_at` ni `updated_at` | Ventas anuladas o cambiadas no se detectan por fecha de modificación | Migración: `updated_at` con trigger en `sales`. Mientras tanto, combinar `created_at`, `voided_at`, `deleted_at`, `audit_log` (cubre `UPDATE` y `DELETE` de ventas) y la conciliación diaria |
| Borrado lógico con `deleted_at` en ventas, líneas, clientes y productos; `clients` no admite borrado físico | Los borrados sí son visibles | Leer `deleted_at` en cada sincronización |
| El estado de la venta combina `voided`, `disbursement_status` y `fiscal_status`; una corrección anula la venta y crea otra con `corrects_sale_id`; existen `sale_refunds` y notas crédito | Riesgo de contar dos veces una venta corregida | Excluir ventas anuladas y definir qué estados cuentan como compra |
| Consumidor final con `document = '222222222222'` o `client_id` nulo | Ventas anónimas | Excluirlas de la identidad de cliente |
| Garantías en `sale_items` (`warranty_start`, `warranty_end`) y por unidad en `serial_items` (IMEI, serial) | Valor alto para la vista 360 de tiendas de tecnología | Mostrar equipos comprados con IMEI o serial y garantía vigente |
| Servicio técnico en `service_orders` con estados de taller; `client_id` nulo en algunos registros (guardan nombre, documento y teléfono) | Es atención que ya vive en el POS; puede haber órdenes sin cliente vinculado | Decidir cómo se relaciona con los casos del CRM; vincular huérfanos por documento |
| Cotizaciones (`quotes`), apartados (`layaways`), cartera (`receivable_payments`) y retomas (`trade_ins`) | Información comercial útil, fuera del alcance acordado | Evaluar para fase 1 |
| Montos en pesos enteros (`numeric(..,0)`); cotizaciones y facturas con 2 decimales; fechas en `timestamptz` | Coherente con KawahPOS | Guardar en UTC y mostrar en hora de Bogotá |
| No hay sedes; cada tienda es un `tenant`, con `tenants.nit` y `stores_count` | Una empresa podría tener varios tenants | Mapear empresa del CRM a tenants por NIT |

El CRM no copia: `service_orders.passcode` y `service_orders.pattern` (clave y patrón del equipo del cliente), `users.pin`, `users.pin_hash`, `fe_credentials`, `payment_destinations`, `clients.document_url`, `trade_ins.client_doc_url`, y de `sale_payments` las columnas `transaction_reference`, `voucher_path` y `destination_id`. Se recomienda impedirlo por diseño con vistas o permisos por columna.

### KawahPOS frente a Kawah Tech

| Aspecto | KawahPOS | Kawah Tech |
| --- | --- | --- |
| Aislamiento | `company_id` o `user_id` según la tabla | `tenant_id` en todas las tablas |
| Empresa | `companies` (con `nit`) | `tenants` (con `nit`) |
| Documento del cliente | `clients.nit`, único por usuario; DV aparte en `digit_check` | `clients.document`, único global; DV no se guarda; `document_type` opcional |
| Clientes incrementales | No: sin `updated_at` | Sí: `updated_at` con trigger |
| Ventas incrementales | Sí: `sales.updated_at` con trigger | No: sin `updated_at` |
| Detalle al editar | Se borra y reinserta | Borrado lógico; corrección con venta nueva |
| Borrado de ventas | Físico (`draft`, `cancelled`) | Lógico (`deleted_at`) |
| Consumidor final | `222222222222` y `SN-*` | `222222222222` o sin cliente |
| Atención en el POS | No existe | Servicio técnico y garantías |
| Sedes | No existen | No existen (`stores_count` en tenant) |

### Identidad de cliente entre ambos POS \[S\]

1. **Empresa**: se relaciona por NIT normalizado entre `companies.nit` (KawahPOS) y `tenants.nit` (Kawah Tech).
2. **Cliente**: la clave principal es el documento normalizado (solo dígitos y letras, sin puntos, guiones ni DV), junto con el tipo de documento cuando exista.
3. **Exclusiones**: no se usan como identidad `222222222222`, `SN-*` ni ventas sin cliente.
4. **Coincidencia secundaria**: teléfono o correo solo generan sugerencias; nunca se unen registros automáticamente si hay duda \[C\].
5. **Vínculo**: cada vínculo guarda el ID original y la etiqueta del POS \[C\].

### Otras integraciones

WhatsApp se registra manualmente en el MVP; la integración automática queda para una fase posterior \[C\]. El envío de correo automático a clientes se aplazó a una fase posterior y se hará con Resend; en el PMV se comunica por WhatsApp asistido (ver spec de fase 1) \[C\]. Calendario y facturación del SaaS quedan fuera del MVP \[S\].

## Métricas de éxito

Las metas de ventas de Kawah son valores iniciales confirmados que se revisan después del primer mes con datos reales \[C\]. Las métricas marcadas \[S\] son propuestas.

| Métrica | Qué mide | Meta | Fase |
| --- | --- | --- | --- |
| Prospectos nuevos por vendedor por semana | Volumen del proceso de ventas | 20 \[C\] | 0 |
| Demostraciones realizadas por vendedor por semana | Avance comercial | Al menos 5 \[C\] | 0 |
| Prospectos entrantes con primer contacto humano en menos de 1 hora hábil | Velocidad de seguimiento | Al menos 90 % \[C\] | 0 |
| Conversión por etapa del pipeline y motivos de pérdida | Eficacia comercial | Por definir tras el primer mes \[S\] | 0 |
| % de oportunidades y casos de Kawah gestionados en el CRM | Adopción interna | 100 % al cierre de la fase 0 \[S\] | 0 |
| Usuarios activos diarios / usuarios con licencia | Uso diario real | Por definir \[S\] | 0 y 1 |
| % de cuentas con vínculo a un POS | Valor de la integración | Por definir \[S\] | 0 y 1 |
| Tiempo de resolución de casos | Calidad de atención | Por definir con línea base \[S\] | 1 |
| Pilotos activos semanalmente | Valor para clientes | Los 3 pilotos \[S\] | 1 |
| Pilotos dispuestos a pagar el precio propuesto | Validación de precio | Por definir \[S\] | 1 |
| Carga de vistas comunes | Rendimiento | Menos de 2 segundos \[C\] | Todas |
| Disponibilidad mensual | Operación | 99,5 % \[C\] | Todas |
| Incidentes de fuga de datos entre empresas | Aislamiento | 0, sin excepciones \[C\] | Todas |
| Retención mensual de empresas de pago | Viabilidad comercial | Por definir \[S\] | 2 |

## Riesgos

El mayor riesgo es la integración con los POS: su forma técnica es desconocida y condiciona el valor diferencial del producto.

| Riesgo | Impacto | Mitigación propuesta |
| --- | --- | --- |
| El inventario de tablas revela modelos de cliente distintos o incompletos, o que los POS no permiten un cursor de cambios | Alto: sincronización inviable o vínculos pobres | Revisar ambos inventarios antes de construir; vínculo manual como respaldo |
| Un mismo cliente existe en ambos POS con IDs distintos | Medio: cuentas duplicadas | Cuenta como registro principal con un vínculo por POS; sugerencias sin unión automática |
| Muchas ventas sin cliente identificado (consumidor final), sobre todo en restaurantes | Medio: pocas compras visibles por cliente | Medir el % de ventas con cliente en la fase 0 |
| La sincronización carga la operación del POS o deja datos desactualizados | Alto: el POS es crítico para operar | Proceso incremental por lotes; ajustar frecuencias en el piloto; mostrar fecha del último dato |
| Cargar productos y cantidades bajo demanda obliga a consultar el POS desde la vista | Medio: contradice la regla de no consultar los POS desde el CRM | Definir si esos detalles se sincronizan a la copia local o se piden en segundo plano |
| Fuga de datos entre empresas o acceso no autorizado de Kawah | Crítico: pérdida de confianza y riesgo legal | Aislamiento en base de datos y servidor, pruebas automáticas, acceso de soporte autorizado y auditado |
| El precio hipótesis no cubre costos o no es aceptado por los clientes | Medio: módulo poco rentable o poco adoptado | Validar con los pilotos antes de fijarlo |
| Diseñar a la medida del proceso de ventas de Kawah y no para clientes externos | Medio: retrabajo al vender | Etapas configurables por empresa; plantillas por vertical |
| Alcance que crece hacia un CRM complejo | Medio: el producto pierde simplicidad | No-objetivos explícitos; cada nueva función se valida contra uso diario |
| Agregar sedes después obliga a migrar datos | Medio | Reservar la relación empresa → sede en el modelo desde el MVP |
| Uso real bajo en equipos pequeños de restaurantes | Medio: churn | Vista "Mi día", celular primero, pilotos acompañados |
| Responsabilidades legales sobre datos personales de clientes finales | Alto | Documentar roles, avisos, autorizaciones y acuerdos antes del piloto \[C\] |

## Decisiones y preguntas abiertas

Las preguntas de las dos primeras versiones quedaron resueltas el 7 de diciembre de 2026. Siguen abiertas las que dependen de los inventarios de tablas y tres definiciones de producto.

### Decisiones del 7 de diciembre de 2026

| Tema | Decisión |
| --- | --- |
| Conexión con los POS | El CRM tiene base de datos propia; Kawah compartirá los inventarios de tablas más adelante |
| Sincronización | En segundo plano, incremental, por lotes, con cursor de cambios: clientes cada 5 min, compras cada 15 min, conciliación diaria (valores iniciales). Reemplazada el 10 de diciembre por eventos enviados por el POS + conciliación diaria |
| Conexión con los POS (10 dic.) | El POS envía eventos al CRM (outbox); la empresa conecta desde el CRM autorizando en el POS (tipo OAuth), sin guardar contraseñas; contrato común para ambos POS; el CRM también se vende sin POS |
| Identificador de cliente | ID original del cliente en el POS + etiqueta de origen |
| Cuenta con ambos POS | La cuenta es el registro principal y puede vincularse con un cliente de cada POS; sin unión automática si hay duda |
| Vista 360 | Resumen de compras, 20 compras recientes, historial paginado; sin datos de pago sensibles |
| Atención | El CRM gestiona solicitudes de soporte, consultas e incidentes |
| Uso interno | Kawah usa KawahPOS para gestionar a sus clientes |
| Roles y permisos | Administrador, gerente, vendedor y soporte, con la matriz de permisos y exportación acordada |
| Visibilidad | Vendedores: propios y compartidos con su equipo; gerentes y administradores: toda la empresa |
| Acceso de Kawah | Solo con autorización del cliente, temporal, auditado; excepciones urgentes registradas y notificadas |
| Superadministrador | Rol confirmado. Crea una o muchas empresas e invita a su administrador; entra a Kawah directo y a clientes como soporte autorizado (F6) |
| Pipeline | Nuevo → Intento de contacto → Contactado → Calificado → Demostración agendada → Demostración realizada → Propuesta → Negociación → Ganado o Perdido; Seguimiento futuro; motivo obligatorio en Perdido |
| Metas de ventas | Por vendedor: 20 prospectos y 5 demostraciones por semana; primer contacto en menos de 1 hora hábil en el 90 % de entrantes |
| Sedes | No existen hoy en los POS; el modelo debe poder incorporarlas |
| Ambos POS | Una empresa puede usar los dos; clientes y registros relacionados indican su origen |
| Precio | Hipótesis: $39.900 COP/mes por empresa (3 usuarios, 1 sede), $7.900 por usuario y $14.900 por sede adicional; integración sin cargo |
| Piloto | Kawah primero; luego 4 a 6 semanas con 2 clientes de KawahPOS y 1 de Kawah Tech, gratis por 60 días |
| WhatsApp | Registro manual en el MVP; integración automática después |
| Stack y aislamiento | React y Supabase, base propia, aislamiento por empresa, conexiones seguras con los POS |
| Rendimiento y disponibilidad | Vistas comunes en menos de 2 segundos; 99,5 % mensual (provisionales) |
| Datos personales | Validar y documentar roles de Kawah y clientes, avisos, autorizaciones y acuerdos |

### Pendientes de integración

- [ ] Aprobar migraciones en KawahPOS: `updated_at` con trigger y `company_id` en `clients` (y `updated_at` en `products` e `invoices`); índices `sales (company_id, updated_at)` y `clients (user_id, created_at)`.
- [ ] Aprobar migraciones en Kawah Tech: `updated_at` con trigger en `sales`, `created_at` y `updated_at` en `sale_items`, trigger de `updated_at` en `client_tenant_profiles`, índices `(tenant_id, updated_at)` en `clients`, `products` y `service_orders`.
- [ ] Aprobar en ambos POS: outbox con triggers, proceso de envío firmado, pantalla de autorización con llaves revocables y API de solo lectura para la conciliación.
- [ ] Definir el contrato común de eventos (campos de cliente y venta, versión del contrato).
- [ ] Cuenta con varios clientes de KawahPOS: el mismo NIT puede repetirse en una empresa. ¿Se permiten varios vínculos del mismo POS por cuenta? Hoy el spec dice uno.
- [ ] Qué estados de venta cuentan como compra en cada POS y si se restan notas crédito y reembolsos.
- [ ] Si `total` incluye `service_amount` en KawahPOS.
- [ ] Servicio técnico de Kawah Tech: ¿se muestra en la vista 360 como historial de solo lectura, o cada orden genera o se liga a un caso del CRM?
- [ ] ¿Garantías, IMEI y servicio técnico entran en la vista 360 del MVP? ¿Y cotizaciones, apartados, cartera y retomas?
- [ ] ¿Una empresa del CRM puede agrupar varios tenants de Kawah Tech con el mismo NIT?
- [ ] Confirmar la propuesta de copiar las líneas de venta a la base del CRM en lugar de cargarlas bajo demanda.

### Pendientes de producto y negocio

- [ ] Pipeline: ¿las etapas Nuevo a Calificado son estados del lead y la oportunidad nace en Calificado, o todo el recorrido es un solo pipeline?
- [ ] Horario hábil de Kawah para medir el primer contacto en menos de 1 hora.
- [ ] Exportación del gerente: ¿activada o desactivada por defecto?
- [x] Invitaciones (decisión del 14 de diciembre de 2026): por **enlace de un solo uso** que el administrador envía por WhatsApp desde Configuración → Usuarios y permisos; la persona elige su contraseña y entra. La cuenta la crea la Edge Function `invitation-accept` (correo ya confirmado), porque el correo de Supabase no llega a clientes sin SMTP propio. Al crear una empresa, Kawah recibe el enlace del administrador inicial. Cuando llegue el correo (Resend), el mismo enlace se enviará también por correo \[C\].
- [x] Contraseña olvidada (14 de diciembre de 2026): el administrador genera en Configuración → Usuarios y permisos un **enlace de restablecimiento** (un solo uso, 24 horas) y lo envía por WhatsApp; lo aplica la Edge Function `password-reset`. Cada persona puede cambiar su contraseña con la sesión abierta. El superadministrador puede generarlo para cualquier usuario por la función (sin pantalla todavía). Cuando llegue el correo, se agregará la recuperación por correo \[C\].
- [ ] Tablero de oportunidades: muestra ganadas y perdidas de los últimos 30 días, marca como estancada una oportunidad con 14 días o más en la misma etapa y calcula el valor ponderado con la probabilidad de cada etapa (10 %, 25 %, 40 %, 60 %, 80 %). Valores supuestos para validar con el equipo de ventas \[S\].
- [ ] Actividades y Mi día: registrar una llamada, WhatsApp, visita, correo o reunión sobre un lead en Nuevo lo pasa a Intento de contacto y fija el primer contacto con la hora en que ocurrió; una nota no cuenta como contacto. Una oportunidad abierta sin actividad en 7 días aparece en Mi día. El recordatorio de tareas es la propia vista Mi día (vencidas y de hoy); no hay notificaciones push ni por correo en el MVP. Valores supuestos para validar \[S\].
- [ ] Casos: estados Abierto, En curso, Esperando al cliente, Resuelto y Cerrado; prioridades Baja, Normal, Alta y Urgente; número consecutivo por empresa; resolver o cerrar exige escribir la resolución; la primera actividad (no nota) o el primer cambio de estado cuenta como primera respuesta. El vendedor ve los casos de sus cuentas sin poder editarlos. Estados fijos por ahora; el spec pide configurables \[S\].
- [ ] Orígenes de lead: la lista sugerida (registro manual, WhatsApp, formulario web, referido, evento, redes sociales, importación, otro) es un supuesto; ¿se configura por empresa? \[S\]

### Notas de implementación: reportes (fase 0)

- [S] Una oportunidad cuenta como "demo" cuando entra a una etapa marcada `counts_as_demo` (por defecto, "Demo realizada").
- [S] Las semanas van de lunes a domingo en America/Bogota. La semana en curso se muestra como parcial.
- [S] Los tiempos de casos (primera respuesta y resolución) se miden en horas calendario, no en horas hábiles.
- [S] El rango por defecto son las últimas 4 semanas. "Clientes con más compras" queda pendiente de la integración con KawahPOS.
