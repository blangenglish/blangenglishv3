// ============================================================================
//  Baja de la lista de correo — API
//
//  La página que ve la persona es /#/baja en la propia web; esta función solo
//  apunta la baja. Se hace así, y no con una página servida desde aquí, para
//  que el enlace del correo sea de blangenglish.com y no una URL de Supabase:
//  queda mejor y los filtros de spam lo miran con mejores ojos.
//
//  Cada enlace lleva la dirección y una firma HMAC hecha con una clave que
//  solo existe en el servidor. Sin esa firma nadie puede dar de baja a otro
//  escribiendo su correo en la URL.
//
//  verify_jwt queda en true: la web la llama con la clave pública, igual que
//  cualquier otra consulta del navegador.
// ============================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, apikey, Content-Type',
};

/** Firma de la dirección. admin-campanas usa esta misma fórmula al armar el enlace. */
async function firmar(email: string, secreto: string): Promise<string> {
  const clave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const firma = await crypto.subtle.sign(
    'HMAC',
    clave,
    new TextEncoder().encode(`baja:${email.trim().toLowerCase()}`),
  );
  return Array.from(new Uint8Array(firma))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

/** Comparación en tiempo constante: no delata cuántos caracteres acertó quien prueba. */
function igualSeguro(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i += 1) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return dif === 0;
}

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const cuerpo = await req.json().catch(() => ({}));
    const email = String(cuerpo.email ?? '').trim().toLowerCase();
    const token = String(cuerpo.token ?? '').trim();

    if (!email || !token) {
      return json({ ok: false, motivo: 'incompleto' }, 400);
    }

    const secreto = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    if (!igualSeguro(token, await firmar(email, secreto))) {
      return json({ ok: false, motivo: 'firma' }, 400);
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, secreto, {
      auth: { persistSession: false },
    });

    // Idempotente: volver a pulsar el enlace no es un error.
    const { error } = await supabase
      .from('email_optouts')
      .upsert({ email, motivo: 'baja desde el correo' }, { onConflict: 'email' });

    if (error) {
      console.error('[email-baja]', error);
      return json({ ok: false, motivo: 'base' }, 500);
    }

    return json({ ok: true, email });
  } catch (e) {
    console.error('[email-baja] fatal:', e);
    return json({ ok: false, motivo: 'inesperado' }, 500);
  }
});
