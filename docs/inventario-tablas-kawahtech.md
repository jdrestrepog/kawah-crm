# Inventario de Tablas de Kawah Tech para Integración con Kawah CRM

Documento técnico de solo lectura generado a partir del análisis estático del repositorio de **Kawah Tech** (`kawah-craft`): migraciones SQL (`supabase/migrations/`, 98 archivos), configuración de Supabase (`supabase/config.toml`) y servicios/consultas de aplicación (`src/`).

---

## 1. Resumen técnico

| Aspecto | Detalle | Fuente |
|---|---|---|
| **Motor de base de datos y versión** | **PostgreSQL 15** gestionado con **Supabase**. | `supabase/config.toml:44` (`major_version = 15`) |
| **ORM / librería de acceso a datos** | **Sin ORM tradicional** (no usa Prisma, Drizzle ni TypeORM). Usa `@supabase/supabase-js` (`^2.110.8`) y `@supabase/ssr` (`^0.12.3`) sobre PostgREST, combinados con funciones RPC en `PL/pgSQL` y Edge Functions (`supabase/functions/`). | `package.json:58-59`, `src/lib/supabase.ts`, `src/lib/supabase-services.ts` |
| **Migraciones y versionado del esquema** | **98 migraciones SQL** en `supabase/migrations/`, versionadas cronológicamente por prefijo de timestamp `YYYYMMDDHHMMSS_<nombre>.sql` (desde `20260725000000_kawah_tech_initial.sql` hasta `20261205000001_spec049_link_existing_serials_po.sql`). El esquema se valida en CI con `scripts/ci/replay-migrations.mjs`. | `supabase/migrations/`, `package.json:20` |
| **Modelo multiempresa** | **Base de datos y esquema `public` compartidos**, separados por columna **`tenant_id uuid`** (`references public.tenants(id)`) + **Row Level Security (RLS)** y FKs compuestas `(tenant_id, <id>)`. <br>**Excepción clave — `clients`:** el directorio `clients` tiene identidad **global única por `document`** (excepto Consumidor Final `'222222222222'`), mientras los datos comerciales por tienda viven en `client_tenant_profiles(tenant_id, client_id)` y la visibilidad RLS por tienda se controla vía `private.spec041_client_visible()`. | `supabase/migrations/20260725000000_kawah_tech_initial.sql:73-200`, `20261008000002_spec006_strong_rls.sql:507-518`, `20261105000002_spec041_clients_by_tenant.sql:1-42` |
| **Sedes / sucursales / puntos de venta** | **NO CONFIRMADO como tabla separada.** No existe tabla `branches`, `stores` ni `locations` en `supabase/migrations/`. Solo existe `tenants.stores_count int default 1` (`20260725000000_kawah_tech_initial.sql:80`). En la práctica, cada tienda/empresa es un `tenant`. | Búsqueda en las 98 migraciones de `supabase/migrations/` |

---

## 2. Inventario completo de tablas

Total: **87 tablas** en el esquema `public` (todas creadas en `supabase/migrations/`).

| Nombre | Propósito en una línea | Relevante para el CRM | Columna de empresa/tenant | Tiene fecha de creación | Tiene fecha de modificación | Borrado lógico |
|---|---|---|---|---|---|---|
| `access_profiles` | Perfiles de permisos de acceso por tienda (`20261008000007_spec007_access_profiles.sql:21`) | no | `tenant_id` | `created_at` | `updated_at` | No |
| `acquisition_channels` | Catálogo de canales de adquisición de clientes (`20261007000001_spec001_laverde_store.sql:66`) | sí | `tenant_id` (nullable para sistema) | `created_at` | No | `active` |
| `audit_log` | Registro de auditoría de cambios y eventos de seguridad (`20260725000007_audit_log.sql:25`) | tal vez | `tenant_id` | `created_at` | No | No |
| `cash_movements` | Ingresos y retiros de caja por turno (`20260725000000_kawah_tech_initial.sql:226`) | no | `tenant_id` | `created_at` | No | No |
| `cash_shift_participants` | Participantes/cajeros asociados a un turno de caja (`20261007000001_spec001_laverde_store.sql:27`) | no | `tenant_id` | `created_at` | No | No |
| `cash_shifts` | Turnos de caja diarios (`20260725000000_kawah_tech_initial.sql:206`) | no | `tenant_id` | `created_at` | No | `deleted_at` |
| `cash_witnesses` | Testigos de conteo/cierre de caja (`20261008000005_spec007_cash_witnesses.sql:2`) | no | `tenant_id` | `created_at` | `updated_at` | No |
| `client_credit_ledger` | Libro mayor inmutable de saldo a favor del cliente (`20261022000004_spec030_unified_pos.sql:54`) | sí | `tenant_id` | `created_at` | No | No (inmutable) |
| `client_tenant_profiles` | Perfil comercial y métricas del cliente por tienda (`20261008000002_spec006_strong_rls.sql:507`) | **sí** | `tenant_id` | `created_at` | `updated_at` | No |
| `client_types` | Catálogo de tipos/segmentos de cliente por tienda (`20261008000006_spec007_client_catalogs.sql:2`) | sí | `tenant_id` | `created_at` | `updated_at` | `active` |
| `clients` | Directorio maestro de clientes (identidad y datos fiscales) (`20260725000000_kawah_tech_initial.sql:178`) | **sí** | `tenant_id` (creador) | `created_at` | `updated_at` | `deleted_at` + `active` |
| `command_receipts` | Recibos de comandos transaccionales RPC (`20261008000001_spec005_transactional_security.sql:27`) | no | `tenant_id` | `created_at` | No | No |
| `commission_settlement_counters` | Consecutivos de liquidaciones de comisiones (`20261103000003_spec039_commission_documents.sql:3`) | no | `tenant_id` | No | No | No |
| `commission_settlements` | Liquidaciones de comisiones a vendedores (`20261103000002_spec038_commissions.sql:37`) | no | `tenant_id` | No | No | No |
| `consignment_counters` | Consecutivos de consignaciones (`20261106000003_spec042_consignments.sql:54`) | no | `tenant_id` | No | No | No |
| `consignment_items` | Equipos/ítems recibidos en consignación (`20261106000003_spec042_consignments.sql:77`) | no | `tenant_id` | No | No | No |
| `consignment_ledger` | Movimientos de cuenta de consignación (`20261106000003_spec042_consignments.sql:122`) | no | `tenant_id` | `created_at` | No | No |
| `consignment_settlement_lines` | Líneas de liquidación de consignación (`20261106000003_spec042_consignments.sql:114`) | no | No (vía padre) | No | No | No |
| `consignment_settlements` | Liquidaciones de consignación (`20261106000003_spec042_consignments.sql:98`) | no | `tenant_id` | `created_at` | No | No |
| `consignments` | Consignaciones de terceros/clientes (`20261106000003_spec042_consignments.sql:59`) | tal vez | `tenant_id` | No | No | No |
| `credit_entities` | Entidades financieras/crédito (Sistecrédito, Addi, etc.) (`20260909000001_business_enhancements.sql:10`) | tal vez | `tenant_id` | `created_at` | `updated_at` | `deleted_at` + `active` |
| `dane_municipalities` | Catálogo oficial de municipios DANE de Colombia (`20261016000011_spec023_dane_municipalities.sql:18`) | tal vez | No (global) | No | No | No |
| `deliveries` | Domicilios y envíos de ventas (`20261007000001_spec001_laverde_store.sql:277`) | tal vez | `tenant_id` | `created_at` | `updated_at` | No |
| `delivery_events` | Eventos de seguimiento de envíos (`20261007000001_spec001_laverde_store.sql:297`) | no | `tenant_id` | `created_at` | No | No |
| `expense_categories` | Categorías de gastos operativos (`20261015000001_spec019_expenses.sql:58`) | no | `tenant_id` | `created_at` | No | No |
| `expense_counters` | Consecutivos de gastos (`20261015000001_spec019_expenses.sql:75`) | no | `tenant_id` | No | No | No |
| `expense_voids` | Anulaciones de gastos (`20261015000001_spec019_expenses.sql:137`) | no | `tenant_id` | `created_at` | No | No |
| `expenses` | Gastos operativos de la tienda (`20261015000001_spec019_expenses.sql:84`) | no | `tenant_id` | `created_at` | No | No |
| `fe_credentials` | Credenciales cifradas de proveedor de facturación electrónica (`20261016000010_spec023_einvoicing.sql:144`) | **no (sensible)** | `tenant_id` | No | `updated_at` | No |
| `fe_credit_note_items` | Líneas de notas crédito electrónicas (`20261016000010_spec023_einvoicing.sql:370`) | sí | `tenant_id` | No | No | No |
| `fe_credit_notes` | Notas crédito electrónicas DIAN (`20261016000010_spec023_einvoicing.sql:298`) | sí | `tenant_id` | `created_at` | `updated_at` | No |
| `fe_habilitation_documents` | Documentos de pruebas de habilitación DIAN (`20261024000001_spec033_fe_habilitation.sql:10`) | no | `tenant_id` | `created_at` | `updated_at` | No |
| `fe_invoice_items` | Líneas de facturas electrónicas (`20261016000010_spec023_einvoicing.sql:272`) | sí | `tenant_id` | No | No | No |
| `fe_invoices` | Facturas electrónicas DIAN vinculadas a ventas (`20261016000010_spec023_einvoicing.sql:205`) | **sí** | `tenant_id` | `created_at` | `updated_at` | No |
| `fe_resolutions` | Resoluciones de numeración DIAN (`20261016000010_spec023_einvoicing.sql:152`) | no | `tenant_id` | `created_at` | `updated_at` | `is_active` |
| `fe_settings` | Configuración de facturación electrónica por tienda (`20261016000010_spec023_einvoicing.sql:107`) | no | `tenant_id` | `created_at` | `updated_at` | No |
| `fe_transmissions` | Log técnico de envíos/respuestas con proveedor FE (`20261016000010_spec023_einvoicing.sql:394`) | no | `tenant_id` | `created_at` | No | No |
| `financing_receipts` | Comprobantes de desembolso de entidades de crédito (`20261007000001_spec001_laverde_store.sql:152`) | tal vez | `tenant_id` | `created_at` | No | No |
| `idempotency_records` | Control de idempotencia de comandos (`20261007000002_spec002_technical_improvements.sql:126`) | no | `tenant_id` | `created_at` | No | No |
| `import_batches` | Lotes de importación masiva (CSV/Excel) (`20261016000008_spec021_import_commands.sql:128`) | no | `tenant_id` | `created_at` | No | No |
| `invoice_sequences` | Consecutivos internos de `sale_number` (`20260725000010_invoice_numbering.sql:8`) | no | `tenant_id` | No | `updated_at` | No |
| `layaway_payments` | Abonos realizados a planes separe (`20260725000000_kawah_tech_initial.sql:460`) | sí | `tenant_id` | `created_at` | No | No |
| `layaways` | Planes separe / apartados de equipos (`20260725000000_kawah_tech_initial.sql:429`) | **sí** | `tenant_id` | `created_at` | `updated_at` | `deleted_at` |
| `membership_profile_assignments` | Asignación de perfiles de acceso a usuarios (`20261008000007_spec007_access_profiles.sql:91`) | no | `tenant_id` | No | No | No |
| `operation_events` | Bitácora funcional de eventos por entidad (`20261007000001_spec001_laverde_store.sql:326`) | tal vez | `tenant_id` | `created_at` | No | No |
| `payment_destinations` | Cuentas bancarias y datáfonos de la tienda (`20261022000001_spec030_payment_destinations.sql:15`) | no (sensible) | `tenant_id` | `created_at` | `updated_at` | `active` |
| `printer_settings` | Configuración de impresora térmica por tienda (`20260725000001_printer_settings.sql:1`) | no | `tenant_id` | `created_at` | `updated_at` | No |
| `product_brands` | Catálogo de marcas de productos (`20261016000005_product_categories_brands_wholesale.sql:64`) | sí | `tenant_id` | `created_at` | `updated_at` | `active` |
| `product_categories` | Catálogo de categorías de productos (`20261016000005_product_categories_brands_wholesale.sql:15`) | sí | `tenant_id` | `created_at` | `updated_at` | `active` |
| `products` | Catálogo de productos y servicios (`20260725000000_kawah_tech_initial.sql:122`) | **sí** | `tenant_id` | `created_at` | `updated_at` | `deleted_at` + `active` |
| `profile_permissions` | Permisos granulares por perfil de acceso (`20261008000007_spec007_access_profiles.sql:74`) | no | `tenant_id` | `created_at` | No | No |
| `provisional_items` | Ítems de operaciones provisionales (`20261007000001_spec001_laverde_store.sql:204`) | no | `tenant_id` | `created_at` | No | No |
| `provisional_operations` | Operaciones provisionales/préstamos temporales (`20261007000001_spec001_laverde_store.sql:186`) | no | `tenant_id` | `created_at` | `updated_at` | No |
| `purchase_agreements` | Contratos/acuerdos de compra de retomas (`20260725000000_kawah_tech_initial.sql:414`) | no | `tenant_id` | `created_at` | No | No |
| `purchase_order_imeis` | IMEIs ingresados en órdenes de compra a proveedores (`20260725000000_kawah_tech_initial.sql:537`) | no | `tenant_id` | No | No | No |
| `purchase_order_items` | Líneas de órdenes de compra a proveedores (`20260725000000_kawah_tech_initial.sql:521`) | no | `tenant_id` | No | No | No |
| `purchase_order_payment_entries` | Pagos a proveedores en órdenes de compra (`20261008000004_spec007_purchase_payment_ledger.sql:5`) | no | `tenant_id` | `created_at` | No | No |
| `purchase_orders` | Órdenes de compra a proveedores (`20260725000000_kawah_tech_initial.sql:498`) | no | `tenant_id` | `created_at` | `updated_at` | `deleted_at` |
| `quotes` | Cotizaciones comerciales con ítems JSONB (`20261027000001_spec036_receipt_logo_and_quotes.sql:10`) | **sí** | `tenant_id` | `created_at` | `updated_at` | No |
| `receivable_counters` | Consecutivos de recibos de abono a cartera (`20261116000001_spec044_receivables.sql:253`) | no | `tenant_id` | No | No | No |
| `receivable_payments` | Abonos y reversos a ventas a crédito/cartera (`20261116000001_spec044_receivables.sql:258`) | **sí** | `tenant_id` | `created_at` | No | No (inmutable) |
| `sale_commissions` | Comisiones generadas por venta (`20261103000002_spec038_commissions.sql:52`) | no | `tenant_id` | `created_at` | No | No |
| `sale_date_changes` | Auditoría de cambios de fecha (`recorded_at`) en ventas (`20261202000001_spec047_sale_date.sql:38`) | tal vez | `tenant_id` | `changed_at` | No | No |
| `sale_items` | Detalle de productos, seriales, precios y garantías por venta (`20260725000000_kawah_tech_initial.sql:292`) | **sí** | `tenant_id` | **No** | **No** | `deleted_at` |
| `sale_payments` | Pagos desglosados por medio de pago en una venta (`20261022000001_spec030_payment_destinations.sql:82`) | tal vez | `tenant_id` | `created_at` | No | `voided` |
| `sale_refunds` | Reembolsos pendientes/confirmados al anular ventas (`20261019000002_spec028_cancel_sales.sql:14`) | sí | `tenant_id` | No (`confirmed_at`) | No | No |
| `sale_trade_ins` | Relación N:M entre ventas y equipos recibidos en retoma (`20261020000002_spec029_sales_and_product_units.sql:7`) | sí | `tenant_id` | `created_at` | No | `active` |
| `sales` | Encabezado de ventas POS (`20260725000000_kawah_tech_initial.sql:267`) | **sí** | `tenant_id` | `created_at` (+ `recorded_at`) | **No** | `deleted_at` + `voided` |
| `sellers` | Vendedores de la tienda (`20261007000001_spec001_laverde_store.sql:110`) | sí | `tenant_id` | `created_at` | `updated_at` | `deleted_at` + `active` |
| `serial_items` | Inventario serializado por unidad (IMEI / IMEI2 / serial) (`20260725000000_kawah_tech_initial.sql:149`) | **sí** | `tenant_id` | `created_at` | `updated_at` | No |
| `serial_status_changes` | Historial de bajas/restauraciones de seriales (`20261204000002_spec048_serial_removals.sql:5`) | tal vez | `tenant_id` | `changed_at` | No | No |
| `service_order_condition` | Checklist físico de recepción del equipo en taller (`20260725000000_kawah_tech_initial.sql:357`) | tal vez | No (vía `order_id`) | No | No | No |
| `service_order_parts` | Repuestos usados en una orden de servicio técnico (`20261007000001_spec001_laverde_store.sql:245`) | sí | `tenant_id` | `created_at` | No | No |
| `service_order_sequences` | Consecutivos de órdenes de servicio (`20260725000010_invoice_numbering.sql:78`) | no | `tenant_id` | No | `updated_at` | No |
| `service_orders` | Órdenes de servicio técnico / reparaciones (`20260725000000_kawah_tech_initial.sql:315`) | **sí** | `tenant_id` | `created_at` | `updated_at` | `deleted_at` + `active` |
| `shift_closures` | Arqueos y cierres de turno de caja (`20260725000000_kawah_tech_initial.sql:242`) | no | `tenant_id` | No | No | No |
| `spec007_client_catalog_reconciliation` | Tabla técnica de migración de catálogos de clientes (`20261008000006_spec007_client_catalogs.sql:63`) | no | `tenant_id` | `created_at` | No | No |
| `spec046_stock_repairs` | Tabla técnica de reparación de stock de seriales (`20261121000001_spec046_serial_stock_and_gifts.sql:165`) | no | `tenant_id` | No | No | No |
| `subscription_plans` | Planes SaaS de Kawah Tech (`20260725000000_kawah_tech_initial.sql:61`) | no | No (global) | `created_at` | `updated_at` | No |
| `suppliers` | Proveedores de mercancía (`20260725000000_kawah_tech_initial.sql:480`) | no | `tenant_id` | `created_at` | `updated_at` | No |
| `tenant_document_templates` | Plantillas de documentos/cláusulas por tienda (`20261019000001_spec027_tradein_uuid_guard_and_document_templates.sql:13`) | no | `tenant_id` | No | `updated_at` | No |
| `tenant_modules` | Módulos habilitados por tienda (`20260725000000_kawah_tech_initial.sql:91`) | no | `tenant_id` | No | `updated_at` | No |
| `tenants` | Empresas / tiendas registradas en Kawah Tech (`20260725000000_kawah_tech_initial.sql:73`) | **sí** | `id` (es el tenant) | `created_at` | `updated_at` | No (`status`) |
| `trade_in_counters` | Consecutivos de retomas (`20261020000001_spec029_trade_in_counters_and_commands.sql:5`) | no | `tenant_id` | No | `updated_at` | No |
| `trade_ins` | Equipos recibidos en parte de pago (retomas) (`20260725000000_kawah_tech_initial.sql:378`) | **sí** | `tenant_id` | `created_at` | `updated_at` | `deleted_at` |
| `users` | Usuarios del sistema (admins, cajeros, técnicos) (`20260725000000_kawah_tech_initial.sql:102`) | sí (solo metadatos) | `tenant_id` | `created_at` | `updated_at` | `active` |
| `warranty_policies` | Políticas de garantía configuradas por categoría/reparación (`20260823000003_warranties_and_tradein.sql:26`) | sí | `tenant_id` | `created_at` | `updated_at` | No |

---

## 3. Detalle de las tablas relevantes para el CRM

### a) Clientes: `clients` y `client_tenant_profiles`

- **Fuentes:** `20260725000000_kawah_tech_initial.sql:178-200`, `20260725000008_soft_deletes.sql:10`, `20260823000004_crm_enhancements.sql:7-18`, `20260823000005_global_clients_no_delete.sql:50-89`, `20260909000001_business_enhancements.sql:41`, `20261008000002_spec006_strong_rls.sql:507-518`, `20261016000001_spec020_document_type_imei2.sql:12-16`, `20261016000012_spec023_client_fiscal_data.sql:17-60`, `20261105000002_spec041_clients_by_tenant.sql:1-100`.
- **PK:** `clients.id` (`uuid`, `default uuid_generate_v4()`). En `client_tenant_profiles`: PK compuesta `(tenant_id, client_id)`.
- **Distinción persona natural vs. empresa:**
  - `document_type text` (nullable): `'CC'`, `'NIT'`, `'CE'`, `'TI'`, `'PP'`, `'PEP'`, `'PPT'`, `'DIE'`, `'NITE'`, `'RC'`, `'TE'`, `'NUIP'`.
  - `person_type text` (nullable): `'1'` = persona jurídica (empresa; razón social en `name`), `'2'` = persona natural (exige `first_name` y `last_name` no vacíos por `clients_natural_names_check`).
  - El dígito de verificación (DV) del NIT **no** se almacena; se calcula al emitir FE (`20261016000012_spec023_client_fiscal_data.sql:11`).
- **Identificadores del cliente (para cruce Kawah Tech ↔ KawahPOS):**
  - `document text not null`: **único globalmente** vía índice parcial `idx_clients_unique_document` (`where document is not null and document != '' and document != '222222222222'`, `20260823000005_global_clients_no_delete.sql:81-83`). No tiene regex estricta en BD (solo limpieza en frontend).
  - `phone text` (nullable, **no único**, formato libre).
  - `email text` (nullable, **no único**, suele venir vacío en ventas mostrador).
- **Consumidor final (venta sin cliente identificado):**
  - Se registra con `sales.client_id = NULL` o apuntando a un cliente con `document = '222222222222'` (código DIAN compartido entre tiendas; `20261105000002_spec041_clients_by_tenant.sql:19`, `src/lib/supabase-services.ts:526`, `src/routes/pos.tsx:355`).
- **Columnas principales de `clients`:**
  - `id` (`uuid`, NOT NULL, PK), `tenant_id` (`uuid`, NOT NULL, FK `tenants.id` — tienda creadora), `name` (`text`, NOT NULL), `document` (`text`, NOT NULL), `document_type` (`text`, NULL), `person_type` (`text`, NULL), `first_name` (`text`, NULL), `last_name` (`text`, NULL), `phone` (`text`, NULL), `email` (`text`, NULL), `address` (`text`, NULL), `address_details` (`text`, NULL), `city` (`text`, NULL), `department` (`text`, NULL), `dane_city_code` (`text`, NULL, FK `dane_municipalities.dane_code`), `postal_code` (`text`, NULL, 6 dígitos), `tax_regime` (`text`, NULL, `'48'`/`'49'`), `fiscal_responsibilities` (`text`, NULL), `acquisition_channel` (`text`, NULL, default `'tienda'`), `client_type` (`text`, NULL, default `'regular'`), `notes` (`text`, NULL), `purchases` (`int`, NOT NULL, default `0`), `total_spent` (`numeric(16,0)`, NOT NULL, default `0`), `active` (`boolean`, NOT NULL, default `true`), `created_at` (`timestamptz`, NOT NULL), `updated_at` (`timestamptz`, NOT NULL), `deleted_at` (`timestamptz`, NULL).
- **Columnas sensibles a NO copiar:** `clients.document_url` (foto/escaneo de documento de identidad).
- **`client_tenant_profiles`:** `tenant_id`, `client_id`, `notes`, `acquisition_channel`, `client_type`, `purchases`, `total_spent`, `import_batch_id`, `created_at`, `updated_at`. Se crea automáticamente por trigger `spec041_client_profile` al operar con el cliente (`20261105000002_spec041_clients_by_tenant.sql:44-90`).

### b) Ventas / Encabezado: `sales` (y facturación electrónica `fe_invoices`, `fe_credit_notes`)

- **Fuentes:** `20260725000000_kawah_tech_initial.sql:267-290`, `20260909000001_business_enhancements.sql:49-65`, `20261007000001_spec001_laverde_store.sql:102,141,177`, `20261016000010_spec023_einvoicing.sql:98,205-265`, `20261019000002_spec028_cancel_sales.sql:2-8`, `20261105000001_spec040_trade_in_cost_commissions_sales.sql:15-17`, `20261116000001_spec044_receivables.sql:16-17`, `20261202000001_spec047_sale_date.sql:9-19`.
- **PK:** `id` (`uuid`, `default uuid_generate_v4()`).
- **FKs:** `tenant_id -> tenants(id)`, `shift_id -> cash_shifts(id)`, `client_id -> clients(id)` (nullable), `created_by -> users(id)`, `voided_by -> users(id)`, `credit_entity_id -> credit_entities(id)`, `trade_in_id -> trade_ins(id)`, `seller_id -> sellers(id)`, `corrects_sale_id -> sales(id)`.
- **Columnas clave:** `sale_number` (`text`, NOT NULL), `method` (`payment_method`: `'cash'`, `'transfer'`, `'card'`, `'credit'`, `'mixed'`, `'store_credit'`), `total` (`numeric(14,0)`, NOT NULL), `received` (`numeric(14,0)`, NULL), `change_given` (`numeric(14,0)`, NULL), `discount` (`numeric(14,0)`, NOT NULL, default `0`), `notes` (`text`, NULL), `voided` (`boolean`, NOT NULL, default `false`), `voided_reason` (`text`, NULL), `voided_at` (`timestamptz`, NULL), `voided_by` (`uuid`, NULL), `fiscal_status` (`text`: `'confirmed'`, `'partially_invoiced'`, `'invoiced'`, `'voided'`), `disbursement_status` (`text`: `'disbursed'`, `'pending_disbursement'`, `'cancelled'`, `'receivable'`), `financed_amount` (`numeric(14,0)`), `trade_in_discount` (`numeric(14,0)`), `acquisition_channel` (`text`), `seller_id` (`uuid`), `seller_name` (`text`), `recorded_at` (`timestamptz`, NOT NULL, default `now()` — fecha comercial editable), `is_historical` (`boolean`, NOT NULL, default `false`), `created_at` (`timestamptz`, NOT NULL), `deleted_at` (`timestamptz`, NULL). **No tiene `updated_at`.**
- **Índices:** `idx_sales_tenant`, `idx_sales_client`, `idx_sales_date (tenant_id, created_at desc)`, `idx_sales_number (tenant_id, sale_number)`, `UNIQUE spec006_sales_tenant_id_uq (tenant_id, id)`.
- **`fe_invoices` / `fe_credit_notes`:** Facturas y notas crédito DIAN vinculadas a `sales(id)` y `clients(id)`. Guardan `cufe` (único), `status` (`fe_doc_status`: `'draft'`, `'queued'`, `'sending'`, `'accepted'`, `'rejected'`, `'error'`, `'voided'`), `subtotal`, `discount_total`, `tax_total`, `total` (`numeric(18,2)`), `customer_snapshot` (`jsonb`), `created_at`, `updated_at`.

### c) Detalle de venta: `sale_items`

- **Fuentes:** `20260725000000_kawah_tech_initial.sql:292-309`, `20260725000008_soft_deletes.sql:9`, `20261016000010_spec023_einvoicing.sql:66-88`, `20261022000004_spec030_unified_pos.sql:48`, `20261103000001_spec037_product_price_tiers.sql:25-28`, `20261116000002_spec044_identifier_warranty.sql:50-133`, `20261121000001_spec046_serial_stock_and_gifts.sql:13-21`.
- **PK:** `id` (`uuid`).
- **FKs:** `sale_id -> sales(id)` (N:1), `tenant_id -> tenants(id)`, `product_id -> products(id)` (N:1), `serial_id -> serial_items(id)` (N:1, nullable), `service_order_id -> service_orders(id)` (nullable).
- **Columnas clave:** `name` (`text`, NOT NULL), `qty` (`int`, NOT NULL, `> 0`), `unit_price` (`numeric(12,0)`, NOT NULL), `unit_cost` (`numeric(12,0)`, NOT NULL, default `0`), `discount` (`numeric(12,0)`, NOT NULL, default `0`), `subtotal` (`numeric(14,0)`, `GENERATED ALWAYS AS (qty * unit_price - discount) STORED`), `price_tier` (`smallint`, `1`/`2`/`3`), `is_gift` (`boolean`, NOT NULL, default `false`), `list_price` (`numeric`, NULL), `identifier_type` (`text`: `'imei'`/`'serial'`), `warranty_value` (`int`), `warranty_unit` (`text`: `'days'`/`'months'`/`'years'`), `warranty_start` (`date`), `warranty_end` (`date`), `deleted_at` (`timestamptz`, NULL). **No tiene `created_at` ni `updated_at`.**

### d) Productos y unidades serializadas: `products` y `serial_items`

- **`products`** (`20260725000000_kawah_tech_initial.sql:122-147`, `20261016000005`, `20261016000010`, `20261016000019`, `20261022000004`, `20261103000001`, `20261116000002`):
  - **PK:** `id` (`uuid`). **Único:** `(tenant_id, sku)` y `(tenant_id, id)`.
  - **Columnas clave:** `tenant_id`, `name`, `sku`, `barcode` (nullable, solo no serializados), `category` (`product_category`), `category_id` (FK `product_categories`), `brand`, `brand_id` (FK `product_brands`), `price`, `price_2`, `price_3` (`numeric(12,0)`), `cost` (`numeric(12,0)`), `stock` (`int`), `serialized` (`boolean`), `is_service` (`boolean`), `identifier_type` (`text`), `warranty_value` (`int`), `warranty_unit` (`text`), `tax_type` (`fe_tax_type`), `tax_rate` (`numeric`), `active`, `created_at`, `updated_at`, `deleted_at`.
- **`serial_items`** (`20260725000000_kawah_tech_initial.sql:149-172`, `20261016000001`, `20261105000001`, `20261116000002`, `20261204000001`, `20261205000001`):
  - **PK:** `id` (`uuid`). **Único:** `(tenant_id, imei)`.
  - **Identificadores por unidad vendida:** `imei` (`text`, NOT NULL), `imei2` (`text`, NULL, distinto de `imei`), `serial_number` (`text`, NULL).
  - **Relación con venta/cliente/garantía:** `product_id` (FK `products`), `status` (`serial_status`: `'in_stock'`, `'reserved'`, `'sold'`, `'trade_in'`, `'workshop'`, `'transferred'`, `'consigned'`, `'returned_to_supplier'`, `'written_off'`), `grade` (`'A'`/`'B'`/`'C'`), `sold_to_client` (`uuid`), `sold_at` (`timestamptz`), `warranty_until` (`date`), `trade_in_id` (`uuid`), `created_at`, `updated_at`.

### e) Estados de venta

En `sales` no hay un único enum de estado; el estado se compone de:
1. `voided` (`boolean`, default `false`) + `voided_at` / `voided_reason`: venta anulada (`20260725000000_kawah_tech_initial.sql:279`, `20261019000002_spec028_cancel_sales.sql:2`).
2. `disbursement_status` (`text`): `'disbursed'` (pagada/desembolsada), `'pending_disbursement'` (crédito con entidad pendiente de desembolso), `'receivable'` (venta a crédito/cartera directa con cliente), `'cancelled'` (`20261116000001_spec044_receivables.sql:17`).
3. `fiscal_status` (`text`): `'confirmed'`, `'partially_invoiced'`, `'invoiced'`, `'voided'` (`20261016000010_spec023_einvoicing.sql:98`).
4. **Reembolsos y correcciones:** `sale_refunds` (`status`: `'pending'`/`'confirmed'`), `sales.corrects_sale_id` (venta que corrige a otra anulada), y `fe_credit_notes` (devoluciones fiscales).

### f) Garantías

- **Configuración:** `warranty_policies` (`20260823000003_warranties_and_tradein.sql:26-35`: `tenant_id`, `category`, `repair_type`, `warranty_days`, `description`) y valores por defecto en `products` (`warranty_value`, `warranty_unit`).
- **En ventas:** `sale_items` guarda `warranty_value`, `warranty_unit`, `warranty_start` (`date`), `warranty_end` (`date`), poblados automáticamente por el trigger `spec044_fill_sale_item` y replicados a `serial_items.warranty_until` por `spec044_sale_item_warranty_to_unit` (`20261116000002_spec044_identifier_warranty.sql:130-133`). Se relacionan con cliente vía `sale_items.sale_id -> sales.client_id` y `serial_items.sold_to_client`.
- **En servicio técnico:** `service_orders.warranty_days` (`int`) y `service_orders.warranty_until` (`date`) (`20260725000000_kawah_tech_initial.sql:340-341`).

### g) Servicio técnico / reparaciones: `service_orders`, `service_order_condition`, `service_order_parts`

- **Fuentes:** `20260725000000_kawah_tech_initial.sql:315-371`, `20260823000002_service_tech_enhancements.sql:7-11`, `20261007000001_spec001_laverde_store.sql:245-265`, `20261022000002_spec030_workshop_en_reparacion.sql:5`, `20261022000004_spec030_unified_pos.sql:50`.
- **PK:** `id` (`uuid`). **Único:** `(tenant_id, order_number)`.
- **Estados (`workshop_status`):** `'recibido'`, `'diagnostico'`, `'esperando'`, `'en_reparacion'`, `'listo'`, `'entregado'`, `'devolucion'`, `'garantia'`.
- **Columnas clave:** `tenant_id`, `order_number`, `client_id` (FK `clients`, **nullable**), `client_name`, `client_doc`, `client_phone`, `brand`, `model`, `color`, `imei`, `source` (`'tienda'`/`'cliente'`), `reported_fault`, `diagnostic`, `total_cost`, `deposit`, `remaining` (generada), `status`, `technician_id`, `estimated_at`, `delivered_at`, `warranty_days`, `warranty_until`, `paid_fully`, `sale_id` (FK `sales`), `trade_in_id` (FK `trade_ins`), `created_at`, `updated_at`, `deleted_at`.
- **Columnas sensibles a NO copiar:** **`service_orders.passcode`** (PIN/clave del equipo del cliente) y **`service_orders.pattern`** (`int[]`, patrón de desbloqueo del equipo) (`20260725000000_kawah_tech_initial.sql:327-328`).

### h) Cotizaciones, apartados, créditos / cartera y retomas

- **`quotes`** (`20261027000001_spec036_receipt_logo_and_quotes.sql:10-33`): `id`, `tenant_id`, `year`, `yearly_number`, `title`, `customer_id` (FK `clients`, nullable), `client_name`, `client_phone`, `client_email`, `valid_until` (`date`), `status` (`'borrador'`, `'enviada'`, `'aceptada'`, `'vencida'`), `items` (`jsonb`), `subtotal`, `discount`, `total` (`numeric(14,2)`), `converted_sale_id`, `converted_at`, `created_at`, `updated_at`.
- **`layaways` y `layaway_payments`** (`20260725000000_kawah_tech_initial.sql:429-474`): apartados/planes separe con `client_id` (nullable), `product_id`, `serial_id`, `total`, `paid`, `remaining` (generada), `expires_at`, `status` (`'active'`, `'completed'`, `'expired'`, `'cancelled'`), `created_at`, `updated_at`, `deleted_at`.
- **Ventas a crédito / cartera (`receivable_payments` + `sales`):** ventas con `sales.disbursement_status = 'receivable'` y abonos inmutables en `receivable_payments` (`client_id`, `sale_id`, `kind`: `'payment'`/`'reversal'`, `amount`, `balance_before`, `balance_after`, `method`, `created_at`) (`20261116000001_spec044_receivables.sql:258-298`). También existe crédito con entidad externa vía `credit_entities` y `financing_receipts`.
- **`trade_ins` y `sale_trade_ins`** (`20260725000000_kawah_tech_initial.sql:378-406`, `20261020000002_spec029_sales_and_product_units.sql:7-16`): equipos recibidos en parte de pago, vinculados a `client_id`, `serial_id`, `service_order_id` y `sales`. Sensible: `trade_ins.client_doc_url`.

### i) Pagos y medios de pago (columnas sensibles a excluir)

- **`sale_payments`** (`20261022000001_spec030_payment_destinations.sql:82-103`): `method` (`'cash'`, `'transfer'`, `'card'`, `'credit'`, `'store_credit'`), `card_type` (`'credit'`/`'debit'`), `amount`, `voided`. **Sensibles a NO copiar:** `transaction_reference`, `voucher_path`, `destination_id`.
- **`payment_destinations`** (`20261022000001_spec030_payment_destinations.sql:15-31`): **NO sincronizar** — contiene `bank_name`, `account_type`, `account_last4`, `holder_name`, `provider`.
- **`fe_credentials`** (`20261016000010_spec023_einvoicing.sql:144`): **NO sincronizar** — credenciales de facturación electrónica.
- **Datos de tarjetas / tokens de pasarela:** No existen columnas de PAN/CVV ni tokens de tarjeta en el esquema.

### j) Empresas (`tenants`), usuarios (`users`) y vendedores (`sellers`)

- **`tenants`** (`20260725000000_kawah_tech_initial.sql:73-88`): `id` (`uuid`, PK), `name`, `nit` (clave natural para vincular la empresa con KawahPOS), `plan`, `status`, `stores_count`, `city`, `address`, `phone`, `email`, `logo_url`, `created_at`, `updated_at`.
- **`users`** (`20260725000000_kawah_tech_initial.sql:102-116`, `20260725000006_encrypt_user_pins.sql:11`): `id` (FK `auth.users.id`), `tenant_id`, `full_name`, `email`, `role` (`'super_admin'`, `'store_admin'`, `'technician'`, `'cashier'`, `'operator'`), `active`, `created_at`, `updated_at`. **Sensibles a NO copiar:** `users.pin` (`char(4)`) y `users.pin_hash` (`text`).
- **`sellers`** (`20261007000001_spec001_laverde_store.sql:110-124`): `id`, `tenant_id`, `user_id`, `code`, `name`, `document`, `phone`, `email`, `active`, `created_at`, `updated_at`, `deleted_at`.

---

## 4. Detección de cambios para la sincronización incremental

### Tablas con `updated_at` confiable (actualizado por trigger)

| Tabla | ¿Tiene `updated_at`? | ¿Trigger automático? | Fuente |
|---|---|---|---|
| `clients`, `products`, `serial_items`, `service_orders`, `trade_ins`, `layaways`, `tenants`, `users` | Sí | **Sí** (`trg_<tabla>_updated_at` → `handle_updated_at()`) | `20260725000000_kawah_tech_initial.sql:566-586` |
| `fe_invoices`, `fe_credit_notes`, `fe_settings`, `fe_resolutions` | Sí | **Sí** (`private.fe_touch_updated_at()`) | `20261016000010_spec023_einvoicing.sql:422-431` |
| `quotes` | Sí | **Sí** (`quotes_set_updated_at`) | `20261027000001_spec036_receipt_logo_and_quotes.sql:83` |
| `client_tenant_profiles`, `client_types`, `sellers`, `warranty_policies`, `product_categories`, `product_brands` | Sí | **NO CONFIRMADO / Sin trigger** (se actualiza manual o queda en `default now()`) | Búsqueda de `CREATE TRIGGER` en `supabase/migrations/` |
| **`sales`** | **No** | No aplica (tiene `created_at`, `recorded_at`, `voided_at`, `disbursed_at`, `deleted_at`) | `20260725000000_kawah_tech_initial.sql:267-283` |
| **`sale_items`** | **No** | No aplica (no tiene `created_at` ni `updated_at`; solo `deleted_at`) | `20260725000000_kawah_tech_initial.sql:292-304` |
| `receivable_payments`, `client_credit_ledger`, `sale_payments`, `layaway_payments` | No (son append-only) | Inmutables por trigger (`receivable_payments`, `client_credit_ledger`); cursor por `created_at` | `20261116000001_spec044_receivables.sql:298`, `20261022000004_spec030_unified_pos.sql:87` |

### Auditoría, eventos y cursores alternativos
- **`audit_log`** (`20260725000007_audit_log.sql:25,154-177`): captura `UPDATE`/`DELETE` en `sales`, `users`, `tenants`, `cash_shifts` con `table_name`, `record_id`, `old_data`, `new_data`, `created_at`. **Útil como cursor de cambios para `sales`** (que no tiene `updated_at`), aunque no cubre `INSERT` de ventas.
- **`operation_events`** (`20261007000001_spec001_laverde_store.sql:326`): bitácora funcional por `entity_type` (`'trade_in'`, `'sale'`, `'service_order'`, `'serial_item'`, `'provisional_operation'`, `'delivery'`) con `created_at`.
- **No existe** cola de eventos/outbox dedicada para integraciones externas.

### Anulaciones, devoluciones, garantías y ediciones de ventas cerradas
- **Anulación de venta:** actualiza `sales.voided = true`, `voided_at`, `voided_reason`, `disbursement_status = 'cancelled'`; el trigger `spec028_cancelled_sale` bloquea ediciones posteriores a una venta anulada (`20261019000002_spec028_cancel_sales.sql:90`). Si hubo pago con tarjeta/transferencia, crea fila en `sale_refunds`. Si tenía factura electrónica, requiere nota crédito en `fe_credit_notes` (`spec023_fe_guard_sale_void`).
- **Corrección de venta:** se anula la venta original y se crea una nueva con `sales.corrects_sale_id` apuntando a la anterior (`20261105000001_spec040_trade_in_cost_commissions_sales.sql:15`).
- **Cambio de fecha de venta:** actualiza `sales.recorded_at` y registra auditoría en `sale_date_changes` (`20261202000001_spec047_sale_date.sql:38`).
- **Cambio de producto por garantía:** **NO CONFIRMADO** como tabla dedicada; en el esquema se maneja vía `service_orders` con `status = 'garantia'` (`20260823000002_service_tech_enhancements.sql:8`) o anulación/nueva venta.

### Manejo de borrados
- **Borrado lógico (`deleted_at`):** `sales`, `sale_items`, `clients`, `products`, `service_orders`, `layaways`, `trade_ins`, `sellers`, `credit_entities`, `cash_shifts`, `purchase_orders` (`20260725000008_soft_deletes.sql`).
- **Protección contra borrado físico:** `clients` tiene el trigger `trg_prevent_client_hard_delete` que impide `DELETE` físico (`20260823000005_global_clients_no_delete.sql:50`). `receivable_payments` y `client_credit_ledger` bloquean `UPDATE` y `DELETE`. En el resto de tablas sin `deleted_at` el borrado físico es técnicamente posible según RLS.

---

## 5. Zona horaria y moneda

- **Zona horaria:** Todas las marcas de tiempo usan **`timestamptz`** (almacenado en UTC en PostgreSQL). Las fechas de calendario (garantías, vencimientos, `issue_date`) usan **`date`** sin zona horaria.
- **Moneda y tipo numérico:** **COP** (pesos colombianos; default `'COP'` en `fe_invoices.currency`, `20261016000010_spec023_einvoicing.sql:224`).
  - Tablas POS (`sales`, `sale_items`, `products`, `clients`, `layaways`, `service_orders`, `sale_payments`, `receivable_payments`, `trade_ins`): **`numeric(12,0)`, `numeric(14,0)` o `numeric(16,0)`** — **pesos enteros, NO centavos**.
  - Cotizaciones (`quotes`) y Facturación Electrónica (`fe_invoices`, `fe_credit_notes`): **`numeric(14,2)` / `numeric(18,2)`** (con 2 decimales).
- **Cálculo de totales, impuestos y descuentos:**
  - En `sale_items`: `subtotal = qty * unit_price - discount` (columna generada `STORED`, `20260725000000_kawah_tech_initial.sql:303`).
  - En `sales`: `total` refleja el neto de la venta; `discount` guarda el descuento global y `trade_in_discount` el valor cubierto por retoma.
  - Impuestos (`IVA`, `INC`, `EXCLUIDO`, `EXENTO`): se congelan al insertar `sale_items` vía trigger `spec023_sale_item_freeze_tax` (`20261016000010_spec023_einvoicing.sql:88`) y se desglosan en `fe_invoices` (`subtotal`, `discount_total`, `tax_total`, `tax_breakdown`, `total`). **Retenciones** (ReteFuente/ReteICA): **NO CONFIRMADO** en el esquema (no hay columnas de retenciones en `sales` ni `fe_invoices`).

---

## 6. Volumen y rendimiento

- **Tablas que más crecen:** `sale_items`, `sales`, `sale_payments`, `serial_items`, `operation_events`, `audit_log`, `cash_movements`, `fe_transmissions`.
- **Índices existentes útiles para lectura por lotes (tenant + fecha):**
  - `sales`: `idx_sales_date (tenant_id, created_at desc)` (`20260725000000_kawah_tech_initial.sql:289`). **Falta** índice sobre `(tenant_id, voided_at)` o `(tenant_id, recorded_at)`.
  - `service_orders`: `idx_os_created (tenant_id, created_at desc)` (`20260725000000_kawah_tech_initial.sql:354`). **Falta** índice sobre `(tenant_id, updated_at)`.
  - `clients`: `idx_clients_tenant (tenant_id)` y `idx_clients_document (tenant_id, document)`. **Falta** índice sobre `updated_at` para el job incremental cada 5 min.
  - `sale_payments`: `spec030_sale_payments_tenant_date_idx (tenant_id, created_at desc)`.
  - `fe_invoices`: `fe_invoices_tenant_date (tenant_id, issue_date desc)`.
  - `audit_log`: `idx_audit_log_tenant (tenant_id, created_at desc)` y `idx_audit_log_created (created_at desc)`.
- **Tablas críticas para la operación POS:** `sales`, `sale_items`, `products`, `serial_items`, `cash_shifts` y `sale_payments` tienen alta contención de escritura en horario comercial. Conviene leer por lotes pequeños con cursores indexados o sobre una réplica de lectura si el volumen crece.

---

## 7. Diagrama entidad-relación (tablas relevantes para el CRM)

```mermaid
erDiagram
    tenants ||--o{ client_tenant_profiles : "tiene perfiles"
    tenants ||--o{ sales : "registra"
    tenants ||--o{ products : "ofrece"
    tenants ||--o{ service_orders : "atiende"
    tenants ||--o{ quotes : "emite"
    tenants ||--o{ layaways : "gestiona"
    tenants ||--o{ sellers : "emplea"

    clients ||--o{ client_tenant_profiles : "perfil por tienda"
    clients ||--o{ sales : "compra"
    clients ||--o{ service_orders : "solicita"
    clients ||--o{ quotes : "cotiza"
    clients ||--o{ layaways : "aparta"
    clients ||--o{ trade_ins : "entrega retoma"
    clients ||--o{ receivable_payments : "abona cartera"
    clients ||--o{ client_credit_ledger : "saldo a favor"
    clients ||--o{ fe_invoices : "facturado a"

    sales ||--|{ sale_items : "contiene"
    sales ||--o{ sale_payments : "pagada con"
    sales ||--o{ sale_refunds : "reembolsa"
    sales ||--o{ sale_trade_ins : "recibe retoma"
    sales ||--o{ receivable_payments : "abonos"
    sales ||--o{ fe_invoices : "factura"
    sellers ||--o{ sales : "vende"

    products ||--o{ sale_items : "vendido en"
    products ||--o{ serial_items : "unidades"
    serial_items ||--o{ sale_items : "unidad vendida"
    trade_ins ||--o{ sale_trade_ins : "aplicada en"
    trade_ins ||--o| serial_items : "ingresa como"

    service_orders ||--o{ service_order_parts : "usa repuestos"
    service_orders ||--o| sales : "facturada en"
    layaways ||--o{ layaway_payments : "abonos"
    fe_invoices ||--o{ fe_credit_notes : "anulada/ajustada por"
```

---

## 8. Riesgos y preguntas abiertas

1. **`sales` no tiene `updated_at` y `sale_items` no tiene `created_at` ni `updated_at`:** El job incremental de compras cada 15 min no puede depender de un solo `updated_at` en `sales`. Deberá combinar `created_at`, `voided_at`, `disbursed_at`, `deleted_at` y/o consultar `audit_log` + `sale_date_changes`, además de depender de la conciliación diaria.
2. **Modelo global de `clients` vs. multiempresa:** `clients.tenant_id` es solo la tienda que creó el registro; un cliente puede comprar en varias tiendas de Kawah Tech (vinculado vía `client_tenant_profiles`). El CRM debe leer `client_tenant_profiles` (no solo `clients.tenant_id`) para saber a qué tiendas pertenece cada cliente.
3. **Cruce de identidad con KawahPOS:** `clients.document` es el mejor identificador (único globalmente en Kawah Tech), pero **no tiene validación estricta de formato en BD** (puede venir con o sin puntos/guiones en registros antiguos) y `document_type` es nullable. Se recomienda normalizar (solo alfanuméricos, sin espacios ni DV en NIT) antes de cruzar con KawahPOS.
4. **Consumidor Final (`222222222222`) y ventas sin cliente (`client_id IS NULL`):** El CRM debe decidir si excluye o agrupa estas ventas bajo un cliente anónimo para no contaminar métricas de retención ni cruzar "Consumidor Final" entre empresas.
5. **Falta de trigger `updated_at` en `client_tenant_profiles`:** Si solo cambian `notes`, `client_type` o `acquisition_channel` en `client_tenant_profiles`, el `updated_at` podría no actualizarse automáticamente si la aplicación no lo envía explícitamente.
6. **Falta de índices sobre `updated_at`:** `clients`, `service_orders` y `products` no tienen índice en `updated_at`; con alto volumen, el polling cada 5 min hará sequential scans si no se agregan índices.
7. **Órdenes de servicio, cotizaciones y apartados sin `client_id`:** `service_orders.client_id`, `quotes.customer_id`, `layaways.client_id` y `trade_ins.client_id` son nullable (guardan `client_name`/`client_doc`/`client_phone` desnormalizados). El CRM debe contemplar registros huérfanos de cliente.
8. **Seguridad de datos sensibles:** Asegurar por diseño (idealmente con una vista SQL o rol de solo lectura con permisos por columna) que el usuario de integración del CRM **nunca** tenga acceso a `service_orders.passcode`, `service_orders.pattern`, `users.pin`, `users.pin_hash`, `fe_credentials`, `payment_destinations` ni `clients.document_url`.
9. **Sedes / sucursales:** No existe tabla de sucursales en Kawah Tech (`tenants` equivale a tienda/empresa). Confirmar si una empresa en Kawah CRM puede mapear a múltiples `tenants` de Kawah Tech (identificados por `tenants.nit`).
