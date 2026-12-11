# AGENTS.md — Kawah CRM

Guía para agentes de IA que trabajan en este repositorio. La fuente de verdad del producto es `docs/spec-kawah-crm.md` (spec v0.4). Si este archivo y el spec se contradicen, manda el spec; avisa la contradicción.

## 1. Qué es

CRM multiempresa de la suite Kawah. Kawah es la primera empresa que lo usa (fase 0). Después se vende como módulo adicional a clientes de KawahPOS (restaurantes, bares, cafeterías) y Kawah Tech (tiendas de tecnología). KawahPOS y Kawah Tech son dos POS distintos: nunca mezclarlos.

## 2. Stack confirmado

- Frontend: React.
- Backend y datos: Supabase (PostgreSQL), con base de datos propia del CRM, separada de las de los POS.
- Ambientes: DEV y PROD en proyectos Supabase separados.
- Herramientas de build, librería de UI, router y testing: NO DEFINIDAS. Proponer antes de instalar; por defecto, alinear con el repo `fe-app` de KawahPOS.

## 3. Reglas que no se negocian

1. **Aislamiento por empresa.** Toda tabla de negocio lleva `company_id` NOT NULL y RLS activa. Ninguna consulta, reporte, importación o exportación cruza empresas. Cada tabla nueva llega con pruebas de aislamiento.
2. **Roles:** administrador, gerente, vendedor, soporte. Visibilidad: vendedor ve lo propio y lo compartido con su equipo; gerente y administrador, toda la empresa. Matriz completa en el spec.
3. **Sistema de origen.** Clientes, vínculos, compras, casos y actividades que vienen de un POS guardan `source_system` (`kawahpos` | `kawahtech`) y el ID original.
4. **Los POS son solo lectura.** El CRM nunca escribe en KawahPOS ni en Kawah Tech. Las vistas del CRM nunca consultan los POS en vivo: leen la copia local que llena la sincronización.
5. **Datos sensibles que nunca se copian** (lista completa en el spec, sección Integraciones): tarjetas o pagos, PIN y hashes, credenciales DIAN, cuentas bancarias, `offline_payload`, `internal_notes`, clave y patrón de equipos (`service_orders.passcode`, `pattern`), fotos de documentos.
6. **Sin unión automática de clientes** si hay duda. Solo sugerencias.
7. **Acceso de Kawah a datos de un cliente:** solo con autorización, temporal, auditado.
8. **Migraciones en los repos de los POS:** nunca sin aprobación explícita del propietario.

## 4. Convenciones

- Interfaz en español, adaptable a celular.
- Montos en COP, pesos enteros, mostrados como `$1.250.000` con números tabulares.
- Fechas en `timestamptz` (UTC); mostrar y agrupar por día en `America/Bogota`.
- Migraciones SQL en `supabase/migrations/YYYYMMDDHHMMSS_descripcion.sql`.
- Identidad visual: sistema de diseño de la familia Kawah en [docs/spec-diseno.md](docs/spec-diseno.md) (Figtree, acento Petróleo #0F766E, botones primarios en Grafito, sin degradados). Ícono en `docs/assets/icono-crm-1024.png`.

## 5. Alcance actual: fase 0

Núcleo para el equipo de ventas de Kawah: leads, cuentas, contactos, oportunidades con el pipeline de Kawah, actividades (incluye registro manual de WhatsApp), tareas y vista "Mi día", casos, reportes estándar, importación CSV, roles y equipos.

La integración con KawahPOS espera decisiones abiertas (ver "Decisiones y preguntas abiertas" en el spec). No construirla hasta que estén resueltas; el modelo de datos sí debe dejarle espacio (vínculos POS, compras, sedes futuras).

## 6. Forma de trabajar

- Antes de un cambio grande: plan corto y esperar aprobación.
- No inventar requisitos. Si el spec no lo dice, preguntar o marcarlo como supuesto.
- Cada PR: migración + RLS + pruebas de aislamiento + tipos generados, cuando aplique.
- **Git:** el propietario sube siempre los cambios. El agente puede hacer commits locales, pero nunca hace `push`, no abre PR ni hace merge. Al terminar cada ajuste, deja el trabajo listo y avisa qué commits quedan pendientes de subir.

## 7. Centro de ayuda

La ayuda para clientes vive en el CRM, en `src/features/help/content/` (spec: [docs/spec-centro-ayuda.md](docs/spec-centro-ayuda.md)). Todo cambio que modifica una pantalla o un flujo actualiza su página de ayuda en el mismo PR. Guía de escritura en `src/features/help/README.md`.

## 8. Lineamientos de frontend

Los lineamientos de ingeniería de frontend son obligatorios para todo el código del cliente y están definidos en [docs/lineamientos-frontend.md](docs/lineamientos-frontend.md).
