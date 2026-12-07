# Inventario de tablas de KawahPOS para la integración con Kawah CRM

- **Fecha de análisis:** 2026-12-07
- **Alcance:** repositorio `fe-app` (web/PWA y backend Supabase).
- **Método:** solo lectura del código. No hubo conexión a ninguna base de datos.
- **Fuente principal del esquema:** `supabase/migrations/20261029120000_baseline.sql` (en adelante **BL**). Es un volcado completo del esquema de producción.
- **Migraciones posteriores:** 8 archivos en `supabase/migrations/`, desde `20261030…` hasta `20261206…`.

> **Nota sobre la última migración:** `20261206120000_support_documents.sql` (Documento Soporte) está en el repositorio pero **no está aplicada en ningún ambiente** a la fecha. Sus tablas aparecen marcadas con (*).

---

## 1. Resumen técnico

| Tema | Hallazgo | Fuente |
|---|---|---|
| Motor | PostgreSQL 15, gestionado por Supabase (Auth, Storage, Realtime, Edge Functions) | `supabase/config.toml` (`major_version = 15`); `AGENTS.md` §1.2 |
| Acceso a datos | No hay ORM. El frontend usa `@supabase/supabase-js` (PostgREST) desde `src/services/*.ts`. La lógica crítica está en funciones RPC PL/pgSQL y en Edge Functions de Deno (`supabase/functions/*`). | `src/services/sales.ts`, `supabase/functions/offline-sync/index.ts` |
| Migraciones | SQL plano en `supabase/migrations/YYYYMMDDHHMMSS_descripcion.sql`. El esquema arranca de un *baseline* (BL). `supabase/migrations/archive/` es histórico y no se ejecuta. Supabase CLI registra las migraciones aplicadas en `supabase_migrations.schema_migrations`. | `AGENTS.md` §2.1; `docs/reference/MIGRATIONS.md` |
| Ambientes | DEV y PROD en proyectos Supabase separados. Las migraciones se aplican vía GitHub Actions o manualmente por el propietario. | `AGENTS.md` §2.1 |
| Seeds | `supabase/seed.sql` (6 sentencias `INSERT`) y `supabase/seed/storage_buckets.sql`. No se usaron como fuente de datos. | — |

**Modelo multiempresa:** una sola base y un solo esquema (`public`). Los datos se separan por columna y RLS, pero **el modelo es mixto**:

1. **Por `company_id`.** La columna apunta a `companies.id`. Así funcionan `sales`, `invoices`, `products`, `purchases`, `cash_shifts`, `restaurant_tables` y la mayoría de las tablas nuevas.
2. **Por `user_id`.** La columna apunta a `auth.users.id`, y la empresa se deduce con `user_profiles.company_id` (función `current_user_company_id()`).
   - **`clients` no tiene `company_id`** (BL:3802-3821). Su RLS "company" resuelve la empresa a través de `user_profiles` (BL:7474).
   - Lo mismo ocurre con `credit_notes`, `dian_settings`, `payment_transactions` y `activity_logs`.
3. **Sin columna propia.** Las tablas hijas (`sale_items`, `invoice_items`, `credit_note_items`) heredan la empresa por la FK del padre.

En varias tablas `company_id` es **nullable**: `sales`, `products`, `invoices`, `cash_shifts`, `user_profiles` y `suppliers`.
- En `sales`, los triggers `trg_sales_set_company_id` y `sales_validate_and_snapshot_creator` rellenan `company_id` desde `user_profiles` (BL:2538-2584, 6315, 6318).
- En `invoices` lo hace `trg_invoices_set_company_id` (BL:6306), solo en `INSERT`.

---

## 2. Inventario completo de tablas

Convenciones:
- **Empresa:** columna de tenant. "vía X" significa que se deriva por FK o por `user_profiles`.
- **Creación / Modificación:** existencia de `created_at` / `updated_at`. "(trigger)" indica que un trigger actualiza `updated_at`; sin esa marca, solo lo actualiza el código, o nada.
- **Borrado lógico:** columna `is_active` o un estado equivalente. "No" significa borrado físico.

### 2.1 Esquema `public`

| Tabla | Propósito | CRM | Empresa | Creación | Modificación | Borrado lógico |
|---|---|---|---|---|---|---|
| activity_logs | Bitácora genérica de acciones (old/new jsonb) | tal vez | vía `user_id` | sí | no | no |
| cash_shifts | Turnos de caja | no | `company_id` (nullable) | sí | sí (sin trigger) | no (`status` open/closed) |
| client_bulk_payments | Abonos masivos de cartera por cliente | tal vez | `company_id` | sí | no | no |
| **clients** | Clientes (personas o empresas) | **sí** | **vía `user_id`** | sí | **no** | `is_active` |
| **companies** | Empresas (tenant) | **sí** | es el tenant | sí | sí (trigger) | no |
| company_recurring_payment_events | Eventos de cobros recurrentes de la empresa | no | `company_id` | sí | no | no |
| company_recurring_payment_settings | Configuración de cobro recurrente | no | `company_id` | sí | sí | `is_active` |
| company_subscriptions | Suscripción SaaS de la empresa a Kawah | no | `company_id` | sí | sí (trigger) | no (`status`) |
| consignment_items | Ítems de consignación | no | vía `consignments` | sí | no | no |
| consignments | Consignaciones | no | `company_id` | sí | sí | no (`status`) |
| **credit_note_items** | Líneas de nota crédito DIAN | **sí** | vía `credit_notes` | sí | no | no |
| **credit_notes** | Notas crédito electrónicas (devoluciones y anulaciones fiscales) | **sí** | vía `user_id` | sí | sí (trigger) | no (`status`) |
| dian_logs | Log de envíos DIAN | no | vía `user_id` | sí | no | no |
| dian_settings | Resolución y credenciales de facturación electrónica | no (sensible) | vía `user_id` | sí | sí | no |
| expenses | Gastos | no | `company_id` | sí | sí (trigger) | no |
| **invoice_items** | Líneas de factura electrónica | **sí** | vía `invoices` | no | no | no |
| invoice_send_events | Bitácora de envíos de factura | no | `company_id` | sí | no | no |
| **invoices** | Facturas electrónicas DIAN | **sí** | `company_id` (nullable) | sí | **no** | no (`status`) |
| invoices_company_backfill_20261024 | Respaldo técnico de un backfill | no | — | no | no | no |
| kitchen_orders | Comandas de cocina (KDS) | no | `company_id` | sí | no | no |
| operator_profile_permissions | Permisos de perfiles de operador | no | vía perfil | no | no | no |
| **operator_profiles** | Perfiles de operador (cajero/mesero con PIN) | tal vez | `company_id` | sí | no | `is_active` |
| **payment_transactions** | Pagos y abonos aplicados a una venta | tal vez | vía `sales` | sí | sí (trigger) | no |
| pre_order_items | Ítems de prepedido (rutas) | tal vez | vía `pre_orders` | no | no | no |
| pre_orders | Prepedidos de clientes en rutas | tal vez | `company_id` | sí | sí | no (`status`) |
| print_jobs | Cola de impresión | no | `company_id` | sí | no | no |
| printer_config | Configuración de impresoras | no | `company_id` | sí | sí (trigger) | no |
| product_combo_items | Componentes de combos | tal vez | `company_id` | sí | sí (sin trigger) | no |
| product_modifiers | Adiciones y opciones de producto | tal vez | `company_id` | sí | no | `is_active` |
| **products** | Catálogo de productos | **sí** | `company_id` (nullable) + `user_id` | sí | **no** | `is_active` (migración `20261121120100`) |
| products_price_backup_20261024 | Respaldo técnico de precios | no | `company_id` | no | no | no |
| purchase_items | Líneas de compra a proveedor | no | vía `purchases` | sí | no | no |
| purchase_payments | Pagos a proveedor | no | `company_id` | sí | sí | no |
| purchases | Compras a proveedores | no | `company_id` | sí | sí (trigger) | no |
| receipt_config | Configuración del recibo impreso | no | `company_id` | sí | sí | no |
| recipe_items | Insumos de una receta | no | vía `recipes` | sí | no | no |
| recipes | Recetas de producto | no | `company_id` | sí | sí (trigger) | no |
| recurring_payment_plans | Planes de cobro recurrente | no | NO CONFIRMADO | sí | sí | `is_active` |
| restaurant_tables | Mesas y domicilios del modo resto-bar | tal vez (sede/punto) | `company_id` | sí | sí (trigger) | no |
| restaurant_zones | Zonas del salón | no | `company_id` | sí | sí | no |
| route_visits | Visitas de vendedor a clientes | tal vez | vía `routes` | sí | sí | no |
| routes | Rutas de venta | tal vez | `company_id` | sí | sí | no |
| sale_date_corrections | Auditoría de cambios de fecha de venta | **sí** (eventos) | `company_id` | sí | no | no |
| sale_inventory_operations | Idempotencia del descuento de inventario | no | `company_id` | no | no | no |
| **sale_items** | Detalle de venta | **sí** | vía `sales` | sí | **no** | no |
| **sales** | Encabezado de venta / orden | **sí** | `company_id` (nullable, rellenado por trigger) | sí | sí (trigger) | no (`status`) |
| subscription_payments | Pagos de suscripción SaaS (Wompi) | no (sensible) | `company_id` | sí | sí (trigger) | no |
| subscription_plans | Planes de suscripción vendidos por el comercio | tal vez | NO CONFIRMADO | sí | no | `is_active` |
| subscription_renewals | Renovaciones de suscripción | no | `company_id` | sí | no | no |
| subscriptions | Suscripciones de clientes del comercio | tal vez | NO CONFIRMADO | sí | sí (trigger) | no (`status`) |
| supplier_bank_accounts | Cuentas bancarias de proveedores | no (sensible) | `company_id` | sí | sí | no |
| suppliers | Proveedores | no | `company_id` (nullable) | sí | sí (trigger) | no |
| supplies | Insumos | no | `company_id` | sí | sí (trigger) | no |
| supply_alert_dismissals | Alertas de stock descartadas | no | `company_id` | no | no | no |
| supply_alert_episodes | Episodios de alerta de stock | no | `company_id` | no | sí | no |
| supply_inventory_operations | Idempotencia del inventario de insumos | no | `company_id` | sí | no | no |
| supply_movements | Kardex de insumos | no | `company_id` | sí | no | no |
| supply_purchase_items | Líneas de compra de insumos | no | vía padre | sí | no | no |
| supply_purchase_operations | Idempotencia de compras de insumos | no | `company_id` | sí | no | no |
| supply_purchase_payments | Pagos de compras de insumos | no | `company_id` | sí | sí | no |
| supply_purchases | Compras de insumos | no | `company_id` | sí | sí (trigger) | no |
| supply_recipe_items | Subrecetas de insumos | no | `company_id` | sí | no | no |
| support_access_log | Accesos de soporte de la plataforma | no | NO CONFIRMADO | sí | no | no |
| support_document_settings (*) | Resolución del documento soporte | no | `company_id` | no | sí | no |
| support_documents (*) | Documentos soporte a proveedores | no | `company_id` | sí | sí | no (`status`) |
| support_document_lines (*) | Líneas del documento soporte | no | vía padre | no | no | no |
| support_document_send_events (*) | Bitácora de envíos del documento soporte | no | `company_id` | sí | no | no |
| **user_profiles** | Usuario ↔ empresa, rol y nombre | **sí** | `company_id` (nullable) | sí | sí (trigger) | `is_active` |
| user_roles | Roles del sistema (super admin) | no | vía `user_id` | sí | sí | no |
| waste | Mermas | no | `company_id` | sí | no | no |
| zones | Zonas geográficas de clientes (rutas) | tal vez | `company_id` | sí | sí | no |

### 2.2 Esquemas privados

Estos esquemas no se exponen por la API.

| Tabla | Propósito | CRM | Empresa | Creación | Modificación | Borrado lógico |
|---|---|---|---|---|---|---|
| operator_private.sessions | Sesiones de perfil de operador | no (sensible) | `company_id` | sí | no | no |
| admin_private.platform_owner | Dueño de la plataforma | no | — | no | no | no |
| admin_private.user_provisioning_operations | Operaciones de alta de usuarios | no | NO CONFIRMADO | sí | sí | no |

Total: 72 tablas en `public` y 3 en esquemas privados.

- **Cómo se obtuvo:** con un barrido de `CREATE TABLE` en `supabase/migrations/*.sql`.
- **Columna "Empresa":** sale de buscar `company_id` y `user_id` en cada definición, incluidas las de `ALTER TABLE ADD COLUMN`.
- **"NO CONFIRMADO":** la definición no tiene ni `company_id` ni `user_id`, y no revisé cómo las aísla su RLS.

---

## 3. Detalle de las tablas relevantes para el CRM

Todas las llaves primarias son **UUID**, en la columna `id`.
- Se generan con `gen_random_uuid()` o con `extensions.uuid_generate_v4()`.
- Excepción: `user_profiles.id` no tiene default, porque es igual a `auth.users.id`.
- **No hay enteros autoincrementales.** Los consecutivos visibles (`sale_number`, `invoice_number`, `credit_notes.consecutive`) son columnas de negocio, no PK.

### 3.a `clients` — Clientes (BL:3802-3821)

| Columna | Tipo | Nulo | Default | Descripción |
|---|---|---|---|---|
| id | uuid | no | `uuid_generate_v4()` | PK. Las apps offline pueden generarlo en el cliente. |
| user_id | uuid | no | — | FK a `auth.users`. Es el **dueño**; la empresa se deriva de él. |
| name | text | no | — | Nombre o razón social |
| nit | text | no | — | Documento. Puede ser `222222222222` (consumidor final) o un placeholder `SN-*`. |
| email | text | sí | — | Correo |
| phone | text | sí | — | Teléfono |
| address | text | sí | — | Dirección |
| created_at | timestamptz | no | `timezone('utc', now())` | Creación. Offline la sobrescribe con la fecha del dispositivo. |
| tipo_documento_id | text | sí | — | Tipo de documento DIAN |
| regimen_fiscal_id | text | sí | — | Régimen fiscal |
| obligaciones_fiscales_codigos | text | sí | — | Responsabilidades fiscales |
| city_id | text | sí | — | Código de ciudad DIAN |
| person_type | text | sí | `'2'` | Tipo de persona (natural o jurídica). Codificación NO CONFIRMADA. |
| digit_check | text | sí | — | Dígito de verificación |
| is_active | boolean | no | `true` | Borrado lógico |
| lat, lng | numeric(10,7) | sí | — | Geolocalización (rutas) |
| zone_id | uuid | sí | — | FK a `zones` (`ON DELETE SET NULL`) |

**Llaves e índices**
- Restricción única `clients_user_id_nit_key (user_id, nit)` (BL:5437). La unicidad es **por usuario, no por empresa**: dos usuarios de la misma empresa pueden registrar el mismo NIT.
- Índices `idx_clients_user_id` e `idx_clients_is_active` (BL:5772-5775). **No hay índice por `created_at`.**

**Relaciones 1:N** desde `clients` hacia:
- `sales.client_id` (sin `ON DELETE`, es decir `NO ACTION`)
- `invoices.client_id`
- `credit_notes.client_id` (`RESTRICT`)
- `client_bulk_payments.client_id`
- `pre_orders.client_id` (`CASCADE`)
- `route_visits.client_id` (`CASCADE`)

**Identificadores del cliente**
- `nit`: obligatorio, pero no único por empresa.
- `email` y `phone`: opcionales, sin restricción de unicidad ni de formato. Es probable que vengan vacíos con frecuencia, porque el POS no los exige. Su frecuencia real está NO CONFIRMADA (requiere datos).

**Columnas sensibles:** ninguna de pago. Los datos personales (`nit`, `email`, `phone`, `address`, `lat/lng`) requieren base legal según la Ley 1581 de 2012.

**Sin fecha de modificación.** No hay `updated_at` ni trigger. Las ediciones hechas desde la web (`src/services/clients.ts`) y desde `offline-sync` (`upsertOfflineClient`, `supabase/functions/offline-sync/index.ts:696-748`) **no dejan rastro temporal**.

### 3.b `sales` — Encabezado de venta (BL:4924-4961)

| Columna | Tipo | Nulo | Default | Descripción |
|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK |
| user_id | uuid | no | — | FK a `auth.users` (`CASCADE`). Cuenta que registró la venta. |
| sale_number | text | no | — | Consecutivo interno. Único por `(user_id, sale_number)` (BL:5729). |
| client_id | uuid | **no** | — | FK a `clients`. Toda venta tiene un cliente. |
| date | timestamptz | no | `now()` | Fecha de negocio. Se puede corregir (ver `sale_date_corrections`). |
| status | text | no | — | `draft`, `confirmed`, `invoiced`, `partially_invoiced`, `cancelled`, `voided` (CHECK, BL:4956) |
| subtotal | numeric(12,2) | no | — | Base antes de impuestos |
| total_iva | numeric(12,2) | no | 0 | Impuestos (IVA o INC) |
| total_discount | numeric(12,2) | no | 0 | Descuentos |
| total | numeric(12,2) | no | — | Total |
| payment_method | text | sí | — | Medio de pago (texto libre). Los pagos mixtos se guardan como JSON en `internal_notes`. |
| payment_status | text | sí | — | **Sin CHECK.** En código: `pending`, `partial`, `paid` (`src/services/sales.ts`). |
| paid_amount | numeric(12,2) | sí | 0 | Monto pagado |
| notes | text | sí | — | Notas visibles |
| internal_notes | text | sí | — | Texto o JSON: pagos mixtos, `is_delivery`, auditoría de cancelación |
| created_at | timestamptz | sí | `now()` | Creación |
| updated_at | timestamptz | sí | `now()` | Modificación, con trigger `sales_updated_at_trigger` (BL:6285) |
| company_id | uuid | sí | — | FK a `companies`. Lo rellena un trigger si viene nulo. |
| table_id | uuid | sí | — | FK a `restaurant_tables` (`SET NULL`) |
| table_name | text | sí | — | Snapshot del nombre de la mesa |
| paid_at | timestamptz | sí | — | Fecha de pago |
| offline_id | text | sí | — | Identificador de la app offline. Único por `(company_id, offline_id)` (BL:6249). |
| offline_device_id | text | sí | — | Dispositivo de origen |
| offline_synced_at | timestamptz | sí | — | Fecha de sincronización |
| offline_payload | jsonb | sí | — | Payload original de la venta offline. **No copiar.** |
| delivery_status | text | sí | — | `pending`, `dispatched`, `delivered` |
| service_amount | numeric | no | 0 | Servicio o propina |
| operator_profile_id | uuid | sí | — | FK a `operator_profiles` (cajero o mesero) |
| operator_profile_name_snapshot | text | sí | — | Nombre del operador al momento de la venta |

**Índices:**
- `idx_sales_company_id`, `idx_sales_client`, `idx_sales_status`, `idx_sales_payment_status`, `idx_sales_user_date (user_id, date DESC)`, `idx_sales_table` e `idx_sales_sale_number`, entre otros (BL:6039-6072).
- **No hay índice sobre `updated_at` ni sobre `(company_id, updated_at)`.**

**Relaciones 1:N** desde `sales` hacia:
- `sale_items` (`CASCADE`), `payment_transactions` (`CASCADE`), `kitchen_orders` (`CASCADE`) y `sale_date_corrections` (`CASCADE`).
- `invoices.sale_id` (sin cascade) y `sale_inventory_operations` (`RESTRICT`).

**Columnas sensibles o que no conviene copiar:** `offline_payload` y `internal_notes`, que mezcla JSON operativo con texto de auditoría que incluye el correo del usuario (`src/services/sales.ts:1076-1084`).

### 3.c `sale_items` — Detalle de venta (BL:4871-4903)

| Columna | Tipo | Nulo | Default | Descripción |
|---|---|---|---|---|
| id | uuid | no | `gen_random_uuid()` | PK |
| sale_id | uuid | no | — | FK a `sales` (`CASCADE`) |
| product_id | uuid | **sí** | — | FK a `products`. Puede ser nulo (ítem libre). |
| product_name | text | no | — | Snapshot del nombre |
| product_code | text | sí | — | Snapshot del código |
| description | text | sí | — | Descripción |
| quantity | numeric(10,2) | no | — | Mayor que 0 |
| unit_price | numeric(12,2) | no | — | Precio unitario |
| iva_rate | numeric(5,2) | no | 19 | Tarifa de impuesto |
| discount_rate | numeric(5,2) | sí | 0 | % de descuento |
| subtotal, iva_amount, discount_amount, total | numeric(12,2) | no / sí | — | Montos de la línea |
| invoiced_quantity | numeric(10,2) | sí | 0 | Cantidad ya facturada |
| created_at | timestamptz | sí | `now()` | Creación |
| subscription_plan_id | uuid | sí | — | FK a `subscription_plans` |
| notes | text | sí | — | Notas de la línea |
| tax_type | text | sí | `'IVA'` | IVA o INC |
| addons_data | jsonb | sí | — | Adiciones u opciones elegidas |
| category | text | sí | — | Snapshot de la categoría |
| combo_components | jsonb | sí | — | Snapshot de los componentes del combo |

- **Índices:** `idx_sale_items_sale_id` e `idx_sale_items_product_id` (BL:6033-6036).
- **Sin `updated_at`.** Al editar una venta, el servicio **inserta las líneas nuevas y borra físicamente las anteriores** (`src/services/sales.ts:900-925`). Los IDs de línea no son estables entre ediciones.

### 3.d `products` — Catálogo (BL:4554-4576)

Columnas:
- `id` (uuid), `user_id` (no nulo) y `company_id` (nullable).
- `code`: único por `(user_id, code)`, BL:5569.
- `name`, `description`.
- `price` (numeric), `iva` (numeric, default 19).
- `category`: texto libre; no hay tabla de categorías.
- `created_at`, `unidad_medida_id`, `impuestos_tarifa_porcentaje`.
- `stock_actual` (integer), `track_inventory`.
- `product_type`: `DISCRETE`, `CONSUMPTION`, `RECIPE_ON_SALE`, `CUSTOMIZABLE`, `COMBO`, `simple` o `subscription`.
- `image_url`, `tax_type`, `max_free_accompaniments`, `print_comanda`, `send_to_kds`.
- `cost`: numeric, nullable, migración `20261105150000`. Es interno; no conviene llevarlo al CRM.
- `is_active`: boolean, no nulo, default `true`, migración `20261121120100`.

Índices y relaciones:
- Índices `idx_products_company_id`, `idx_products_user_id`, `idx_products_type` y `products_company_active_idx (company_id, is_active)`.
- **Sin `updated_at`.**
- Relaciones 1:N hacia `sale_items`, `invoice_items`, `product_modifiers` y `product_combo_items`.

### 3.e Estados de venta

No hay tabla de estados: son columnas `text` con CHECK.

| Concepto | Columna | Valores | Fuente |
|---|---|---|---|
| Ciclo de venta | `sales.status` | `draft` (abierta o en mesa), `confirmed`, `invoiced`, `partially_invoiced`, `cancelled` (anulada internamente), `voided` (anulada fiscalmente por nota crédito) | BL:4956 |
| Cobro | `sales.payment_status` | `pending`, `partial`, `paid` (sin CHECK en BD) | `src/services/sales.ts` |
| Domicilio | `sales.delivery_status` | `pending`, `dispatched`, `delivered` | BL:4954 |
| Factura DIAN | `invoices.status` | `draft`, `pending`, `accepted`, `rejected` | BL:4290 |
| Nota crédito | `credit_notes.status` | `draft`, `pending`, `accepted`, `rejected`, `cancelled` | BL:4082 |

**Cambios automáticos de estado:** el trigger `update_sale_status_on_fiscal_documents` (BL:3400-3484), sobre `invoices` y `credit_notes`, recalcula `sales.status`:
- Pasa a `invoiced` o `partially_invoiced` según el total facturado.
- Pasa a `voided` si las notas crédito cubren el total menos el servicio.
- En todos los casos también actualiza `updated_at`.

### 3.f Pagos y medios de pago

- **`payment_transactions`** (BL:4391-4403):
  - Columnas: `sale_id` (`CASCADE`), `user_id`, `amount` numeric(10,2), `payment_method` varchar(50), `payment_date`, `notes`, `created_at`, `updated_at` (trigger) y `bulk_payment_id` (FK a `client_bulk_payments`).
  - **No guarda tarjetas, tokens ni datos bancarios**, solo el nombre del medio.
- **`client_bulk_payments`** (BL:3787-3799):
  - Abonos de cartera por cliente. `result jsonb` contiene la distribución del abono.
  - Unicidad por `(company_id, operation_id)`.
- **Tablas sensibles que el CRM NO debe copiar:**
  - `dian_settings`: `technical_key` y `matias_api_token`, que son credenciales del proveedor de facturación electrónica.
  - `companies.admin_pin`.
  - `operator_profiles.pin_hash`, `failed_attempts` y `locked_until`.
  - `operator_private.sessions`, que guarda hashes de tokens de sesión.
  - `supplier_bank_accounts`, con cuentas bancarias.
  - `subscription_payments` (`wompi_transaction_id`).
  - `sales.offline_payload`.
  - En facturas y notas: `invoices.dian_full_response` y `credit_notes.dian_full_response`.

### 3.g Usuarios, empresas y puntos de venta

- **`companies`** (BL:3830-3866):
  - Tenant. Columnas útiles: `id`, `name`, `nit`, `business_type` (`standard` o `pos_resto`), `currency_code` (default `COP`), `decimal_places` (default 0), `country` (default `CO`), `created_at` y `updated_at` (trigger).
  - El resto son banderas de funcionalidad.
  - Columna sensible: `admin_pin`.
- **`user_profiles`** (BL:5358-5368):
  - Columnas: `id` (= `auth.users.id`), `company_id`, `full_name`, `role` (`admin` o `user`), `is_active`, `phone`, `created_at` y `updated_at` (trigger).
  - El correo del usuario vive en `auth.users`, que está fuera del esquema `public`.
- **`operator_profiles`** (BL:4377-4388): cajeros y meseros dentro de una cuenta. `sales.operator_profile_id` los referencia.
- **Sedes y sucursales: NO EXISTE el concepto.** Busqué tablas `branch`, `store`, `location` y `sede` en las migraciones y no hay ninguna.
  - Lo más parecido es `restaurant_tables` (mesas y domicilios), con `restaurant_zones`/`zones` para las zonas del salón o de las rutas.
  - Para el dispositivo de origen está `sales.offline_device_id`.
  - Cada empresa opera como una única sede.

### 3.h Reservas, quejas y soporte

- **Reservas, quejas y PQR: NO EXISTEN.** Busqué `reserv`, `complaint`, `queja`, `pqr` y `ticket` en `CREATE TABLE`, sin resultados.
- **`support_access_log`** registra los accesos del soporte de la plataforma a una cuenta. No es atención al cliente final.
- **`pre_orders` y `route_visits`** sí son interacciones con el cliente (prepedidos y visitas de vendedor) y pueden interesar al CRM.

### Venta sin cliente identificado (consumidor final)

- `sales.client_id` es **NOT NULL**, así que siempre se asocia un registro de `clients`.
- El consumidor final es un **registro normal de `clients` con `nit = '222222222222'`**: `src/lib/sale-client-utils.ts:1-5` y `src/lib/invoice-to-matias.ts:101-102`.
- Como la unicidad es `(user_id, nit)`, **puede haber uno por usuario**, y por tanto varios por empresa.
- Las ventas offline pueden traer clientes locales con NIT placeholder `SN-*` (`AGENTS.md` §4.5; `src/lib/sale-client-utils.ts:8-11`).
- **Recomendación para el CRM:** excluir `222222222222` y `SN-*` de la identidad de cliente.

---

## 4. Detección de cambios para la sincronización incremental

| Tabla | `updated_at` confiable | Mecanismo |
|---|---|---|
| sales | **Sí** | Trigger `BEFORE UPDATE` (BL:6285). El trigger fiscal también lo actualiza. |
| payment_transactions | Sí | Trigger (BL:6288) |
| companies, user_profiles, credit_notes | Sí | Trigger `update_updated_at_column` (BL:6327-6342) |
| **clients** | **No existe** | — |
| **products** | **No existe** | — |
| **sale_items** | **No existe** | Se reemplaza borrando e insertando |
| **invoices** | **No existe** | Cambian `status`, `dian_state_date`, `has_credit_note`, etc. sin fecha de modificación |
| invoice_items, credit_note_items | No existe | Inmutables en la práctica (NO CONFIRMADO) |
| client_bulk_payments | No existe | Solo inserción (NO CONFIRMADO) |

**Cursores de cambio disponibles**
- **No hay CDC ni outbox.** No existen una tabla de eventos de dominio ni una cola de cambios.
- La publicación `supabase_realtime` solo incluye `kitchen_orders` y `print_jobs` (BL:8216-8220).
- `activity_logs` (old/new jsonb) existe, pero **no hay triggers que la llenen automáticamente**. Su cobertura es NO CONFIRMADA.
- Bitácoras parciales:
  - `sale_date_corrections`: cambios de fecha de una venta.
  - `invoice_send_events`: envíos a la DIAN.
  - `offline_synced_at` en `sales`: re-sincronizaciones desde PC o Android.

**Anulaciones, devoluciones y ediciones**
- **Cancelación interna:** `sales.status = 'cancelled'`, con una línea de auditoría añadida a `internal_notes` (`src/services/sales.ts:1068-1090`). Actualiza `updated_at`.
- **Anulación o devolución fiscal:** se crea una `credit_notes` (con sus `credit_note_items`) contra la factura. El trigger pasa la venta a `voided` cuando la nota cubre el total.
  - Las devoluciones parciales **no cambian las líneas de `sale_items`**. Solo existen como nota crédito.
- **Edición de una venta:** se actualiza el encabezado (y su `updated_at`) y se reemplazan las líneas. El CRM debe releer **todas** las líneas de cada venta cuyo `updated_at` cambie.
- **Re-sync offline:** se hace un patch ligero por `offline_id` (`AGENTS.md` §4.5). Actualiza `updated_at` por el trigger.

**Borrados**

| Tabla | Tipo de borrado |
|---|---|
| sales | **Físico**. La RLS permite `DELETE` solo en `draft` y `cancelled` (BL:7063); el código lo hace en `src/services/sales.ts:1015-1019`. Arrastra en cascada `sale_items`, `payment_transactions`, `kitchen_orders` y `sale_date_corrections`. |
| clients | Lógico (`is_active`), pero también existe una política de `DELETE` físico (BL:7046, 7161). |
| products | Lógico (`is_active`), con política de `DELETE` físico (BL:7173). |

**No hay tabla de tombstones.** Para detectar borrados hace falta la conciliación diaria, comparando los IDs por empresa y rango de fechas.

---

## 5. Zona horaria y moneda

**Zona horaria**
- Todas las fechas relevantes son `timestamp with time zone`, así que PostgreSQL las guarda como instantes UTC.
- Algunas columnas usan el default `timezone('utc', now())`. Ese default produce un `timestamp` sin zona que se reinterpreta con la zona de la sesión; en Supabase es UTC, de modo que el resultado es correcto (NO CONFIRMADO en sesiones con otra zona).
- La **lógica de negocio usa `America/Bogota`** para calcular "hoy", la semana y el mes (BL:1009, 1080, 1508-1510).
- `offline-sync` normaliza las fechas locales con `normalizeColombiaTimestamp`.
- `credit_notes.date` y `invoice_date` son `date`, sin hora.

**Moneda**
- La moneda es por empresa: `companies.currency_code`, con default `COP` y `decimal_places = 0`.
- Los montos son **decimales, no centavos enteros**:
  - `sales` y `sale_items` usan `numeric(12,2)`.
  - `invoices` y `products.price` usan `numeric` sin escala.
  - `credit_notes` usa `numeric(18,2)`.
  - `payment_transactions.amount` usa `numeric(10,2)`.
  - La excepción es `subscription_payments.amount_cents`, un entero.

**Totales**
- **Por línea:** `subtotal`, `iva_amount` (con `iva_rate` y `tax_type` IVA o INC), `discount_amount` y `total`.
- **En el encabezado:** `subtotal`, `total_iva`, `total_discount` y `total`, más **`service_amount`** (servicio o propina).
  - El trigger fiscal trata `total - service_amount` como el monto facturable (BL:3437-3461).
  - Si `total` incluye o no `service_amount` está NO CONFIRMADO; habría que revisar el cálculo en `src/services/sales.ts` y en `usePosCart`.
- `invoice_items.quantity` es **integer** y su `subtotal` es una columna generada (`quantity * unit_price`). Puede diferir de `sale_items.quantity`, que es decimal.

---

## 6. Volumen y rendimiento

Sin acceso a datos, el volumen es una deducción y no una medición.

**Tablas que más crecen**
- `sale_items`
- `sales`
- `kitchen_orders`
- `print_jobs`
- `payment_transactions`
- `supply_movements`
- `activity_logs`
- `dian_logs`
- `invoice_send_events`

**Índices útiles para leer por lotes**
- `idx_sales_company_id` e `idx_sales_user_date (user_id, date DESC)`.
- `idx_invoices_created_at` e `idx_invoices_company_id`.
- `idx_credit_notes_created_at`.
- `client_bulk_payments_company_client (company_id, client_id, created_at DESC)`.
- `idx_payment_transactions_payment_date`.

**Índices faltantes para el CRM**
- `sales (company_id, updated_at)` para leer ventas cambiadas.
- `clients (user_id, created_at)` para leer clientes nuevos.
- No conviene crearlos sin aprobación: requieren una migración.

**Tablas críticas que conviene no cargar**
- `sales` y `sale_items` en hora pico. El POS escribe con frecuencia, y `restaurant_tables` cambia de estado en cada pedido.
- La función `offline-sync`, que es la vía de entrada de PC y Android.
- **No usar las RPC del POS para leer.** Lo recomendable es una réplica de lectura o vistas dedicadas.

---

## 7. Diagrama entidad-relación (tablas relevantes para el CRM)

```mermaid
erDiagram
    companies ||--o{ user_profiles : "company_id"
    companies ||--o{ sales : "company_id"
    companies ||--o{ products : "company_id"
    companies ||--o{ invoices : "company_id"
    companies ||--o{ operator_profiles : "company_id"
    user_profiles ||--o{ clients : "user_id (dueño)"
    clients ||--o{ sales : "client_id"
    clients ||--o{ invoices : "client_id"
    clients ||--o{ credit_notes : "client_id"
    clients ||--o{ client_bulk_payments : "client_id"
    clients ||--o{ pre_orders : "client_id"
    zones ||--o{ clients : "zone_id"
    sales ||--o{ sale_items : "sale_id"
    sales ||--o{ payment_transactions : "sale_id"
    sales ||--o{ invoices : "sale_id"
    sales ||--o{ sale_date_corrections : "sale_id"
    operator_profiles ||--o{ sales : "operator_profile_id"
    restaurant_tables ||--o{ sales : "table_id"
    products ||--o{ sale_items : "product_id"
    products ||--o{ invoice_items : "product_id"
    invoices ||--o{ invoice_items : "invoice_id"
    invoices ||--o{ credit_notes : "invoice_id"
    credit_notes ||--o{ credit_note_items : "credit_note_id"
    client_bulk_payments ||--o{ payment_transactions : "bulk_payment_id"
    pre_orders ||--o{ pre_order_items : "pre_order_id"

    companies { uuid id PK text name text nit text currency_code timestamptz updated_at }
    user_profiles { uuid id PK uuid company_id FK text role bool is_active }
    clients { uuid id PK uuid user_id FK text nit text email text phone bool is_active timestamptz created_at }
    sales { uuid id PK uuid company_id FK uuid client_id FK text status text payment_status numeric total timestamptz date timestamptz updated_at }
    sale_items { uuid id PK uuid sale_id FK uuid product_id FK numeric quantity numeric total }
    products { uuid id PK uuid company_id FK text code text name numeric price bool is_active }
    invoices { uuid id PK uuid sale_id FK text status text cufe numeric total }
    credit_notes { uuid id PK uuid invoice_id FK text status numeric total timestamptz updated_at }
    payment_transactions { uuid id PK uuid sale_id FK numeric amount text payment_method timestamptz payment_date }
```

---

## 8. Riesgos y preguntas abiertas

1. **`clients` no tiene `company_id` ni `updated_at`.**
   - La sincronización cada 5 minutos solo puede detectar clientes **nuevos** (por `created_at`), y ni siquiera de forma confiable, porque `offline-sync` escribe la fecha original del dispositivo, que puede ser antigua.
   - Las **ediciones solo se detectan** en la conciliación diaria (comparando hashes) o agregando `updated_at` y su trigger con una migración, lo que requiere aprobación del propietario.
2. **Clientes duplicados.**
   - La unicidad es `(user_id, nit)`, no por empresa, así que un mismo NIT puede existir varias veces en una empresa con varios usuarios.
   - Hay consumidores finales `222222222222` (uno por usuario) y placeholders `SN-*`.
   - El CRM necesita reglas de deduplicación: NIT normalizado (solo dígitos, sin DV) y, en segundo lugar, correo o teléfono.
3. **Faltan `updated_at` en `products`, `sale_items` e `invoices`.**
   - Para `sale_items`, lo correcto es usar `sales.updated_at` como cursor y releer todas las líneas de la venta.
   - Las facturas cambian de estado sin fecha de modificación.
4. **Los borrados físicos de ventas** (`draft` y `cancelled`), con cascada a las líneas, no dejan rastro. Solo la conciliación los detecta.
5. **`company_id` nullable** en `sales`, `products` e `invoices`.
   - Los triggers mitigan el problema en `sales` y en el `INSERT` de `invoices`, pero puede haber filas históricas con `company_id` nulo.
   - Se puede resolver por `user_id → user_profiles.company_id`. Es NO CONFIRMADO cuántas filas lo tienen nulo hoy.
6. **`payment_status` sin CHECK y `payment_method` como texto libre.**
   - Los pagos mixtos se guardan como JSON en `internal_notes`, y ese texto también incluye la auditoría de cancelación (con el correo del usuario).
   - No conviene parsearlo sin una especificación.
7. **El tratamiento de `service_amount` dentro de `total` está NO CONFIRMADO** (ver §5).
8. **Precisión de cantidades.** `invoice_items.quantity` es un entero; las cantidades facturadas pueden no coincidir con las vendidas.
9. **Sin sedes.** Si el CRM necesita "punto de venta", habrá que usar la empresa, o derivarlo de `offline_device_id` u `operator_profile_id`.
10. **Consumidores de la misma base.**
    - Android escribe directamente en Supabase de producción, y PC sincroniza vía `offline-sync` (`AGENTS.md`, sección Ecosistema).
    - Cualquier vista, índice o columna nueva para el CRM debe ser compatible con esos clientes.
11. **Sin réplica de lectura documentada.**
    - Leer desde producción cada 5 minutos compite con el POS.
    - La credencial que se use (`service_role` o un rol dedicado) debe ser de **solo lectura** y no está definida. Es NO CONFIRMADO si existe un rol así.
12. **Tablas con empresa no confirmada:** `subscriptions`, `subscription_plans`, `recurring_payment_plans`, `support_access_log` y `admin_private.user_provisioning_operations`. Falta revisar su RLS si el CRM las necesita.
