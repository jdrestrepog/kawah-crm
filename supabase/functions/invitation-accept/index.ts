// Edge Function: acepta una invitación por enlace (RF-20a, migración 22).
// Valida el enlace, crea la cuenta con el correo de la invitación ya
// confirmado (la llave de servicio nunca sale del servidor) y la liga a la
// empresa de ESE enlace. El enlace se quema al usarlo.
//
// POST { token: string, password: string }
//   200 { ok: true, email }      → el navegador inicia sesión con esa contraseña
//   409 { code: 'account_exists' } → "inicia sesión y acepta la invitación"
//   4xx { code, message }        → enlace inválido o contraseña débil

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { code: 'method', message: 'Método no permitido' });

  let token = '';
  let password = '';
  try {
    const body = await req.json();
    token = typeof body.token === 'string' ? body.token.trim() : '';
    password = typeof body.password === 'string' ? body.password : '';
  } catch {
    return json(400, { code: 'bad_request', message: 'Solicitud inválida' });
  }
  if (!/^[0-9a-f]{48}$/.test(token)) {
    return json(400, { code: 'invalid_token', message: 'El enlace de invitación no es válido.' });
  }
  if (password.length < 8 || password.length > 72) {
    return json(400, {
      code: 'weak_password',
      message: 'La contraseña debe tener entre 8 y 72 caracteres.',
    });
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const { data: inv, error: invError } = await admin
    .from('company_invitations')
    .select('id, email, accepted_at, revoked_at, expires_at')
    .eq('token_hash', await sha256Hex(token))
    .maybeSingle();
  if (invError) return json(500, { code: 'server', message: 'No pudimos revisar la invitación.' });
  if (!inv || inv.accepted_at || inv.revoked_at || new Date(inv.expires_at) <= new Date()) {
    return json(410, {
      code: 'invalid_token',
      message: 'La invitación ya se usó, se revocó o venció. Pide un enlace nuevo.',
    });
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: inv.email,
    password,
    email_confirm: true,
    user_metadata: { invited: true },
  });
  if (createError || !created.user) {
    const exists = /already|registered|exists/i.test(createError?.message ?? '');
    return exists
      ? json(409, {
          code: 'account_exists',
          message: 'Ya existe una cuenta con este correo. Inicia sesión y acepta la invitación.',
        })
      : json(500, { code: 'server', message: 'No pudimos crear la cuenta.' });
  }

  const { error: acceptError } = await admin.rpc('accept_invitation_for_user', {
    p_token: token,
    p_user_id: created.user.id,
  });
  if (acceptError) {
    // Sin empresa la cuenta no sirve: se borra para que pueda intentarlo de nuevo
    await admin.auth.admin.deleteUser(created.user.id);
    return json(500, { code: 'server', message: 'No pudimos completar la invitación.' });
  }

  return json(200, { ok: true, email: inv.email });
});
