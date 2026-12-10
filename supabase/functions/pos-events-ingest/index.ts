// Edge Function receptora de eventos firmados desde KawahPOS y Kawah Tech (contrato v1).
// Verifica firma HMAC-SHA256, ventana de timestamp (±5 min), idempotencia por event_id
// y escribe en la copia local de solo lectura del CRM.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const encoder = new TextEncoder();

async function verifyHmacSignature(
  secret: string,
  timestamp: string,
  rawBody: string,
  providedSignature: string,
): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${rawBody}`));
  const expected =
    'sha256=' +
    Array.from(new Uint8Array(mac))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

  if (expected.length !== providedSignature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ providedSignature.charCodeAt(i);
  }
  return diff === 0;
}

function isAnonymousDocument(doc: string | null | undefined): boolean {
  if (!doc) return true;
  const clean = doc.trim().toUpperCase();
  return clean === '' || clean === '222222222222' || clean.startsWith('SN-');
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const connectionId = req.headers.get('x-kawah-connection-id');
  const timestamp = req.headers.get('x-kawah-timestamp');
  const signature = req.headers.get('x-kawah-signature');

  if (!connectionId || !timestamp || !signature) {
    return new Response(JSON.stringify({ error: 'Faltan headers de autenticación' }), {
      status: 401,
    });
  }

  const tsNum = Number(timestamp);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
    return new Response(JSON.stringify({ error: 'Timestamp fuera de ventana (±5 min)' }), {
      status: 401,
    });
  }

  const rawBody = await req.text();

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: conn, error: connErr } = await supabase
    .from('pos_connections')
    .select('id, company_id, source_system, status, signing_secret')
    .eq('id', connectionId)
    .maybeSingle();

  if (connErr || !conn || conn.status !== 'connected') {
    return new Response(JSON.stringify({ error: 'Conexión inválida o revocada' }), { status: 401 });
  }

  const valid = await verifyHmacSignature(conn.signing_secret, timestamp, rawBody, signature);
  if (!valid) {
    return new Response(JSON.stringify({ error: 'Firma HMAC inválida' }), { status: 401 });
  }

  const event = JSON.parse(rawBody);
  if (event.contract_version !== '1.0' || !event.event_id || event.source_system !== conn.source_system) {
    return new Response(JSON.stringify({ error: 'Sobre de evento inválido' }), { status: 400 });
  }

  // Idempotencia: si event_id ya existe, devolver 200 OK
  const { error: inboxErr } = await supabase.from('pos_inbox_events').insert({
    event_id: event.event_id,
    company_id: conn.company_id,
    connection_id: conn.id,
    source_system: conn.source_system,
    event_type: event.event_type,
  });

  if (inboxErr) {
    if (inboxErr.code === '23505') {
      return new Response(JSON.stringify({ ok: true, duplicate: true }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: inboxErr.message }), { status: 500 });
  }

  try {
    if (event.event_type === 'customer.upserted') {
      const p = event.payload;
      if (!isAnonymousDocument(p.document)) {
        await supabase.from('pos_customer_links').upsert(
          {
            company_id: conn.company_id,
            source_system: conn.source_system,
            external_customer_id: String(p.external_customer_id),
            external_name: String(p.name),
            external_document: p.document ?? null,
            external_phone: p.phone ?? null,
            external_email: p.email ?? null,
          },
          { onConflict: 'company_id,source_system,external_customer_id' },
        );
      }
    } else if (event.event_type === 'sale.upserted') {
      const p = event.payload;
      let accountId: string | null = null;
      if (p.external_customer_id) {
        const { data: link } = await supabase
          .from('pos_customer_links')
          .select('account_id')
          .eq('company_id', conn.company_id)
          .eq('source_system', conn.source_system)
          .eq('external_customer_id', String(p.external_customer_id))
          .eq('link_status', 'linked')
          .maybeSingle();
        accountId = link?.account_id ?? null;
      }

      const { data: purchase, error: pErr } = await supabase
        .from('pos_purchases')
        .upsert(
          {
            company_id: conn.company_id,
            account_id: accountId,
            source_system: conn.source_system,
            external_sale_id: String(p.external_sale_id),
            external_customer_id: p.external_customer_id ? String(p.external_customer_id) : null,
            sale_number: String(p.sale_number),
            purchased_at: p.purchased_at,
            total_cop: Math.round(Number(p.total_cop)),
            status: String(p.status),
            branch_name: p.branch_name ?? null,
            synced_at: new Date().toISOString(),
          },
          { onConflict: 'company_id,source_system,external_sale_id' },
        )
        .select('id')
        .single();

      if (pErr) throw pErr;

      if (Array.isArray(p.items) && purchase) {
        await supabase.from('pos_purchase_items').delete().eq('purchase_id', purchase.id);
        if (p.items.length > 0) {
          await supabase.from('pos_purchase_items').insert(
            p.items.map((it: Record<string, unknown>) => ({
              company_id: conn.company_id,
              purchase_id: purchase.id,
              external_product_id: it.external_product_id ? String(it.external_product_id) : null,
              product_name: String(it.product_name),
              quantity: Number(it.quantity),
              unit_price_cop: Math.round(Number(it.unit_price_cop)),
              total_cop: Math.round(Number(it.total_cop)),
            })),
          );
        }
      }
    } else if (event.event_type === 'sale.voided') {
      const p = event.payload;
      await supabase
        .from('pos_purchases')
        .update({ is_voided: true, status: 'voided', synced_at: new Date().toISOString() })
        .eq('company_id', conn.company_id)
        .eq('source_system', conn.source_system)
        .eq('external_sale_id', String(p.external_sale_id));
    }

    await supabase
      .from('pos_inbox_events')
      .update({ processed_at: new Date().toISOString() })
      .eq('event_id', event.event_id);

    await supabase
      .from('pos_connections')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('id', conn.id);

    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error procesando evento';
    await supabase
      .from('pos_inbox_events')
      .update({ error_message: message })
      .eq('event_id', event.event_id);
    return new Response(JSON.stringify({ error: message }), { status: 500 });
  }
});
