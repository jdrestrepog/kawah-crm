# Contrato común de eventos POS → Kawah CRM (`v1`)

Contrato único para **KawahPOS** y **Kawah Tech**. El POS envía eventos firmados desde su *outbox* hacia la Edge Function `pos-events-ingest` del CRM. El CRM nunca escribe en los POS ni consulta los POS desde sus vistas.

## 1. Transporte y seguridad
- **Endpoint:** `POST /functions/v1/pos-events-ingest`
- **Headers obligatorios:**
  - `Content-Type: application/json`
  - `X-Kawah-Connection-Id`: UUID de la conexión en `pos_connections`
  - `X-Kawah-Timestamp`: timestamp Unix en segundos (ventana máxima ±5 min)
  - `X-Kawah-Signature`: `sha256=<hex>` de `HMAC-SHA256(signing_secret, "${timestamp}.${rawBody}")`
- **Idempotencia:** cada evento lleva `event_id` (UUID). Si `event_id` ya fue procesado para esa conexión, el CRM responde `200 OK` sin duplicar datos.

## 2. Sobre común (`envelope`)
```json
{
  "contract_version": "1.0",
  "event_id": "uuid",
  "event_type": "customer.upserted | sale.upserted | sale.voided",
  "source_system": "kawahpos | kawahtech",
  "occurred_at": "2026-12-10T15:00:00Z",
  "payload": {}
}
```

## 3. Payloads permitidos (nunca datos sensibles)

> **Prohibido enviar o almacenar:** tarjetas/pagos, `offline_payload`, `internal_notes`, `admin_pin`, `pin_hash`, credenciales DIAN, cuentas bancarias, `passcode`, `pattern`, `document_url`.

### `customer.upserted`
- `external_customer_id` (string, obligatorio)
- `name` (string, obligatorio)
- `document_type` (string | null)
- `document` (string | null — se excluyen `222222222222` y `SN-*`)
- `phone` (string | null)
- `email` (string | null)
- `is_active` (boolean, default `true`)

### `sale.upserted`
- `external_sale_id` (string, obligatorio)
- `external_customer_id` (string | null — si es nulo o consumidor final, no se vincula a cuenta)
- `sale_number` (string, obligatorio)
- `purchased_at` (ISO-8601 UTC, obligatorio)
- `total_cop` (entero COP, obligatorio)
- `status` (string, obligatorio)
- `branch_name` (string | null — reservado para sedes futuras)
- `items`: lista opcional de `{ external_product_id, product_name, quantity, unit_price_cop, total_cop }`

### `sale.voided`
- `external_sale_id` (string, obligatorio)
- `voided_at` (ISO-8601 UTC, obligatorio)
- `reason` (string | null)
