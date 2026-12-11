// Edge Function: cambia la contraseña con un enlace de restablecimiento
// (migración 23). Valida y quema el enlace, y actualiza la contraseña con la
// llave de servicio (que nunca sale del servidor).
//
// POST { token: string, password: string }
//   200 { ok: true, email }  → el navegador inicia sesión con la nueva contraseña
//   4xx { code, message }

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
    return json(400, { code: 'invalid_token', message: 'El enlace no es válido.' });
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

  const { data: userId, error } = await admin.rpc('consume_password_reset_link', { p_token: token });
  if (error || typeof userId !== 'string') {
    return json(410, {
      code: 'invalid_token',
      message: 'El enlace ya se usó o venció. Pide uno nuevo a tu administrador.',
    });
  }

  const { data: updated, error: updateError } = await admin.auth.admin.updateUserById(userId, {
    password,
  });
  if (updateError || !updated.user) {
    return json(500, { code: 'server', message: 'No pudimos cambiar la contraseña.' });
  }
  return json(200, { ok: true, email: updated.user.email });
});
